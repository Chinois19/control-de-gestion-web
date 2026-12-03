# -*- coding: utf-8 -*-
"""
build_propuesta_homologacion_no_medicos.py
Genera:
  1) src/data/Programación Hospital de Villarrica 2026/Propuesta_Homologacion_No_Medicos_2026.xlsx
  2) Resumen en JSON/stdout para construir el artefacto de revisión del usuario.
Cruza:
  - 1° Semestre: Reprogramación 19-03-2026 (2).xlsx -> 'Programación No Medica' (col '1 Sem')
  - 2° Semestre: Programacion.RRHH.230626.xlsx (o copia temporal si está abierta) -> 'Programación No Medica' (col '2 Sem')
  - Catálogo RCE: Tablas de actividad RCE 2026/Profesionales_No_Medicos_RCE.xlsx
  - Producción 2026: public/data/profesionales_aps_cached.json.gz (estado_atencion == 'SE PRESENTO')
"""
import json, gzip, re, shutil, tempfile, unicodedata, collections
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / 'src' / 'data' / 'Programación Hospital de Villarrica 2026'
F_S1 = D / 'Reprogramación 19-03-2026 (2).xlsx'
F_S2 = D / 'Programacion.RRHH.230626.xlsx'
F_S2_FALLBACK = Path(tempfile.gettempdir()) / 's2_copy.xlsx'
F_CAT = D / 'Tablas de actividad RCE 2026' / 'Profesionales No Medicos RCE.json'
F_RUP = ROOT / 'public' / 'data' / 'profesionales_aps_cached.json.gz'
OUT_XLSX = D / 'Propuesta_Homologacion_No_Medicos_2026.xlsx'
OUT_JSON = ROOT / 'scratch' / 'propuesta_no_medicos_stats.json'

def norm(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return ' '.join(s.upper().replace('?', '').split())

def is_compra_policlinico(pol):
    p = norm(pol)
    if any(k in p for k in ('RESOLUTIV', 'PRIVAD')):
        return False
    return bool(re.search(r'\b(COMPRA|LICITACION|LICITAC|RELE|CONVENIO|OPERATIVO)\b', p)) or 'COMPRA DE SERVICIO' in p

AG_TO_PROF = {
    'Asistente Social': 'Asistente Social',
    'Enfermera(o)': 'Enfermero(a)',
    'Fonoaudiologo': 'Fonoaudiólogo(a)',
    'Kinesiologo': 'Kinesiólogo(a)',
    'Matron(a)': 'Matrón(a)',
    'Nutricionista': 'Nutricionista',
    'Psicologia': 'Psicólogo(a) Clínica',
    'Quimico Farmaceutico': 'Químico(a)-Farmacéutico(a)',
    'Tecnologo Medico': 'Tecnólogo(a) Médico(a)',
    'Terapeuta Ocupacional': 'Terapeuta Ocupacional',
}
PROF_TO_AG = {v: k for k, v in AG_TO_PROF.items()}

# ─── REGLAS DE HOMOLOGACIÓN RUP APS (agrupacion, tipo_consulta, actividad) -> (id_prog, nombre_prog, nota) ───
def map_rup_key_to_prog(prof, tc, ga, ac):
    # Medicina complementaria (igual que en Médicos)
    if tc.startswith('MEDICINA COMPLEMENTARIA'):
        return ('SIN_PROG', 'No dispone de actividades de programación', 'Medicina Complementaria / Integrativa')

    # --- SALUD MENTAL COMÚN (Asistente Social, Psicólogo, Terapeuta Ocupacional, Enfermero, Fonoaudiólogo) ---
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ac == 'PSICOTERAPIA INDIVIDUAL ESPECIALIDAD':
        return ('75', 'Psicoterapia Individual (SM) (incluye presencial y remoto)', 'Homologación directa Glosario')
    if tc == 'SALUD MENTAL APS' and ac == 'PSICOTERAPIA INDIVIDUAL':
        return ('75', 'Psicoterapia Individual (SM) (incluye presencial y remoto)', 'Variante APS Psicoterapia Individual')
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ac == 'PSICODIAGNOSTICO ESPECIALIDAD':
        return ('159', 'Psicodiagnóstico', 'Homologación directa Glosario')
    if tc == 'SALUD MENTAL APS' and ac == 'PSICODIAGNOSTICO':
        return ('159', 'Psicodiagnóstico', 'Variante APS Psicodiagnóstico')
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ('INTERVENCION PSICOSOCIAL GRUPAL' in ac):
        return ('78', 'Intervención Psicosocial Grupal (SM)(incluye presencial y remoto)', 'Incluye titular y acompañante')
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ac.startswith('PSICOTERAPIA GRUPAL'):
        return ('76', 'Psicoterapia Grupal (SM) (incluye presencial y remoto)', 'Homologación directa Glosario')
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ac.startswith('PSICOTERAPIA FAMILIAR'):
        return ('77', 'Psicoterapia Familiar (SM) (incluye presencial y remoto)', 'Homologación directa Glosario')
    if tc in ('SALUD MENTAL ESPECIALIDAD', 'SALUD MENTAL APS') and ('CONTROL SALUD MENTAL' in ac):
        return ('211', 'Consulta Control Salud Mental / #256 Consulta Control Presencial (SM)', 'Control SM (agrupable #211 y #256)')
    if tc == 'SALUD MENTAL ESPECIALIDAD' and ('CONSULTA NUEVA SALUD MENTAL (INGRESO)' in ac):
        return ('66', 'Consulta Ingreso Equipo de Salud Mental', 'Ingreso SM (unip., dos prof., multip., acomp.)')
    if tc == 'SALUD MENTAL ESPECIALIDAD/ENLACE' and ac in ('INTERCONSULTA EN SALA', 'CONSULTA O INTERCONSULTAS EN UEH'):
        return ('5', 'Atención de Enlace o Interconsulta a sala', 'Enlace sala hospitalizado / UEH')
    if tc in ('SALUD MENTAL ESPECIALIDAD', 'SALUD MENTAL ESPECIALIDAD/ENLACE') and ac in ('GESTION DE CASOS', 'REVISION O ANALISIS DE CASO'):
        if prof == 'Psicólogo(a) Clínica':
            return ('231', 'Gestión de Casos SM', 'Gestión y análisis de casos SM')
        return ('14', 'Gestión de Casos', 'Gestión y análisis de casos')
    if tc in ('SALUD MENTAL ESPECIALIDAD', 'SALUD MENTAL ESPECIALIDAD/ENLACE') and (ac == 'TRABAJO INTERSECTORIAL' or ac in ('ESTABLECIMIENTOS EDUCACIONALES', 'PENALES', 'OFICINA LOCAL DE LA NIEZ/ OFICINA PROTECCION DE DERECHOS DE LA INFANCIA', 'REUNIONES CON INSTITUCIONES DEL INTERSECTOR ACOMPAAMIENTO PSICOSOCIAL')):
        return ('86', 'Trabajo intersectorial (SM)', 'Coordinación intersectorial SM')
    if tc == 'SALUD MENTAL ESPECIALIDAD/ENLACE' and ac == 'INTERVENCION FAMILIAR':
        return ('65', 'Intervención Familiar Hospital de Día y UHCIP (SM)', 'Intervención familiar SM / Enlace')
    if tc in ('SALUD MENTAL ESPECIALIDAD', 'SALUD MENTAL APS') and ac == 'DE FAMILIA':
        return ('65', 'Intervención Familiar Hospital de Día y UHCIP (SM)', 'Intervención / atención familiar SM')
    if tc == 'SALUD MENTAL ESPECIALIDAD/ENLACE' and ac == 'INTERVENCION EN CRISIS':
        return ('236', 'Intervención en Crisis', 'Homologación directa Diccionarios')
    if tc == 'SALUD MENTAL ESPECIALIDAD/ENLACE' and ac == 'DERIVACION ASISTIDA':
        return ('221', 'Derivación Asistida SM', 'Homologación directa Diccionarios')
    if (tc == 'SALUD MENTAL ESPECIALIDAD/ENLACE' and ac == 'RESCATE TELEFONICO') or ('RESCATE TELEFONICO' in ac):
        return ('79', 'Rescate no presencial (SM)', 'Rescate telefónico SM / establecimiento')

    # --- VISITAS INTEGRALES Y DOMICILIARIAS ---
    if tc == 'VISITAS OTRAS INTEGRALES' and ('VISITA' in ac):
        if prof in ('Asistente Social', 'Psicólogo(a) Clínica', 'Terapeuta Ocupacional', 'Enfermero(a)', 'Fonoaudiólogo(a)'):
            return ('80', 'Visita Integral de Salud Mental (SM) / #9 Visita Domiciliaria', 'Visita integral domicilio (1 o >=2 prof.)')
        return ('9', 'Visita Domiciliaria', 'Visita integral domicilio')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('VISITA DOMICILIARIA' in ac):
        return ('9', 'Visita Domiciliaria', 'Visita domiciliaria Cuidados Paliativos')
    if tc == 'CONTROL - EN DOMICILIO':
        return ('9', 'Visita Domiciliaria', 'Control en domicilio')

    # --- ACCIONES REMOTAS / TELESALUD ---
    if tc == 'ACTIVIDADES DE ATENCION DE SALUD REMOTA' and ('CONTROL SALUD MENTAL - LLAMADA TELEFONICA' in ac or 'LLAMADA TELEFONICA' in ac):
        if prof in ('Asistente Social', 'Psicólogo(a) Clínica', 'Terapeuta Ocupacional'):
            return ('79', 'Rescate no presencial (SM) / #115 Contacto telefónico: Consulta Control', 'Llamada telefónica / rescate SM')
        return ('115', 'Contacto telefónico: Consulta Control / #117 Consulta Abreviada', 'Atención remota telefónica')
    if tc == 'CONTROL - A DISTANCIA':
        return ('115', 'Contacto telefónico: Consulta Control', 'Control seguimiento a distancia (G2/G3)')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('TELECONSULTA' in ac):
        return ('117', 'Contacto telefónico: Consulta Abreviada / #115 Consulta Control', 'Teleconsulta Cuidados Paliativos')

    # --- CUIDADOS PALIATIVOS ---
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('CONSULTA ABREVIADA' in ac):
        return ('11', 'Consulta Abreviada no Médica', 'Consulta abreviada Cuidados Paliativos')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('CONTROL DE SEGUIMIENTO' in ac):
        return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Control seguimiento Cuidados Paliativos')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('CONSULTAS NUEVAS' in ac):
        return ('1', 'Consulta Nueva Presencial (ESPECIALIDADES)', 'Consulta nueva Cuidados Paliativos')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('ATENCION EN SALA' in ac):
        return ('5', 'Atención de Enlace o Interconsulta a sala', 'Atención en sala Cuidados Paliativos')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('ATENCION A FAMILIARES' in ac):
        return ('25', 'Consejeria en salud / Atención a Familiares', 'Atención a familiares Cuidados Paliativos')
    if tc == 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' and ('TALLERES' in ac):
        return ('13', 'Taller Grupal', 'Talleres presenciales Cuidados Paliativos')

    # --- REHABILITACIÓN (Kinesiología, Terapia Ocupacional, Fonoaudiología) ---
    if tc.startswith('PROGRAMA DE REHABILITACION'):
        if 'EVALUACION INICIAL' in ac:
            return ('29', 'Evaluación inicial PRESENCIAL', 'Evaluación inicial rehabilitación')
        if 'EVALUACION INTERMEDIA' in ac:
            return ('30', 'Evaluación intermedia PRESENCIAL', 'Evaluación intermedia rehabilitación')
        if 'A DISTANCIA' in ac and 'SESIONES DE REHABILITACION' in ac:
            return ('121', 'Sesión de rehabilitación vía remota (Telerehabilitación)', 'Sesión rehabilitación a distancia')
        if any(w in ac for w in ('ANDADORES', 'BASTONES', 'SILLAS DE RUEDAS', 'COJIN ANTI ESCARAS', 'COLCHON ANTI ESCARAS', 'PROTESIS')):
            return ('286', 'Entrega de Ayuda Técnica (NUEVA )', 'Entrega de ayuda técnica (andador, bastón, silla, cojín, colchón)')
        if 'CONFECCION DE ORTESIS' in ac or 'REPARACION DE ORTESIS' in ac:
            return ('286', 'Entrega de Ayuda Técnica (NUEVA ) / #287 Entrenamiento', 'Confección / reparación de órtesis y adaptaciones')
        if ac == 'EDUCACION A USUARIO/A, CUIDADOR/A Y/O FAMILIA':
            return ('15', 'Educación Individual (o subactividad de #31 Rehabilitación)', 'Confirmar: imputar a #15 Educación Individual o a #31 Sesiones')
        if any(w in ac for w in (
            'SESIONES DE REHABILITACION INDIVIDUAL', 'EJERCICIOS TERAPEUTICOS', 'ACTIVIDADES TERAPEUTICAS',
            'ACTIVIDAD FISICA', 'FISIOTERAPIA', 'TRATAMIENTO COMPRESIVO',
            'INTERVENCION EN ACTIVIDADES DE LA VIDA DIARIA', 'ESTIMULACION SENSORIAL',
            'ESTIMULACION COGNITIVA', 'INTEGRACION SENSORIAL', 'REHABILITACION DE LA VOZ',
            'REHABILITACION DEGLUCION'
        )):
            return ('31', 'Sesiones de Rehabilitación PRESENCIAL', 'Subactividad de sesión de rehabilitación (cuenta cada subactividad)')
        if ac.startswith('EGRESO POR'):
            return ('30', 'Evaluación intermedia PRESENCIAL / Egreso Rehabilitación', 'Egreso por alta / abandono rehabilitación')
        if any(w in ac for w in ('TRAUMATOLOGICOS', 'ONCOLOGICOS', 'RECIEN NACIDO', 'ATAQUE CEREBRO', 'NEURODESARROLLO', 'NEUROLOGICAS', 'QUIRURGICOS', 'NEUROMUSCULARES', 'POST-UCI', 'CARDIACAS')):
            return ('29', 'Evaluación inicial PRESENCIAL (Ingreso por patología)', 'Clasificación diagnóstica ingreso rehabilitación')

    # --- ENLACE ECICEP ---
    if tc.startswith('ACTIVIDADES DE PROFESIONAL DE ENLACE'):
        return ('14', 'Gestión de Casos', 'Gestión profesional de enlace ECICEP (G2/G3)')

    # --- FARMACIA (Químico Farmacéutico) ---
    if tc.startswith('ATENCION FARMACEUTICA'):
        return ('201', 'Atención Farmacéutica (#201/#202/#204/#206 Resumen)', 'Atención farmacéutica ambulatoria/hospitalizado (agrupa conciliación, revisión, educación y seguimiento)')
    if tc.startswith('FARMACOVIGILANCIA'):
        return ('230', 'farmacovigilancia - notificación RAM / eventos (#229/#230)', 'Farmacovigilancia nivel hospitalario')

    # --- MATRONERÍA ---
    if prof == 'Matrón(a)':
        if 'ARO' in ac or 'MORBILIDAD OBSTETRICA' in ac or 'CONTROL PUERPERA' in ac:
            return ('154', 'Consulta Matrona ARO', 'Consulta / control Alto Riesgo Obstétrico')
        if tc == 'CONSULTA' and ac == 'CONSULTA ABREVIADA' or (tc == 'PROGRAMACION' and ac == 'CONSULTA ABREVIADA NO MEDICA'):
            return ('11', 'Consulta Abreviada no Médica', 'Consulta abreviada matronería')
        if tc == 'CONSEJERIA':
            return ('25', 'Consejeria en salud', 'Consejería SSR, fertilidad, VIH/ITS, alimentación')
        if any(w in ac for w in ('GINECOLOG', 'TRANSMISION SEXUAL', 'REGULACION DE FECUNDIDAD', 'SALUD SEXUAL', 'ITS', 'PISO PELVICO', 'PRECONCEPCIONAL', 'CLIMATERIO', 'COMERCIO SEXUAL', 'OTRAS CONSULTAS')) or tc in ('INGRESOS', 'EGRESOS'):
            return ('156', 'Consulta matrona ginecología y otros', 'Ginecología, ITS, oncología mama, regulación fertilidad/MAC')

    # --- TECNÓLOGO MÉDICO (Oftalmología / Otorrino en RUP APS) ---
    if prof == 'Tecnólogo(a) Médico(a)':
        if tc == 'CONTROL NIVEL ESPECIALIDAD' and ac == 'CONTROL':
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Control TM Oftalmología')
        if tc in ('CONSULTA', 'CONSULTA NIVEL ESPECIALIDAD') and any(w in ac for w in ('CONSULTA EXCLUYE UAPO', 'CONSULTA OTORRINO', 'CONSULTA')):
            return ('1', 'Consulta Nueva Presencial (ESPECIALIDADES)', 'Consulta TM Oftalmología / Otorrino (Hospital Digital)')

    # --- ENFERMERÍA ---
    if prof == 'Enfermero(a)':
        if tc == 'ATENCION POR PROGRAMA' and ac == 'TRATAMIENTO TACO':
            return ('137', 'Administración de medicamentos', 'Policlínico TACO (anticoagulante oral)')
        if tc == 'CONSULTA' and ac.startswith('CONSEJERIA'):
            return ('25', 'Consejeria en salud', 'Consejería lactancia materna')
        if tc == 'CONSULTA NIVEL ESPECIALIDAD' and ac.startswith('CONSULTA'):
            return ('1', 'Consulta Nueva Presencial (ESPECIALIDADES)', 'Consulta especialidad / Gestión Oncológica')
        if tc == 'CONSULTA' and (ac.startswith('CONSULTA DE ENFERMERIA') or ac == 'CONSULTA EXAMEN DE MEDICINA PREVENTIVA'):
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Consulta de Enfermería (confirmar si comparte con #1 o curaciones vía prestaciones)')
        if tc in ('CONTROL NIVEL ESPECIALIDAD', 'CONTROL', 'CONTROL - OTRO LUGAR'):
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Control nivel especialidad / seguimiento enfermería')

    # --- ASISTENTE SOCIAL ---
    if prof == 'Asistente Social':
        if tc == 'CONSULTA' and ('CONSULTA SOCIAL' in ac):
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Consulta social especializada / general')
        if tc == 'CONSULTA NIVEL ESPECIALIDAD' and ac == 'CONSULTA':
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Consulta nivel especialidad')
        if tc == 'CONTROL NIVEL ESPECIALIDAD' and ac == 'CONTROL':
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Control nivel especialidad')

    # --- NUTRICIONISTA ---
    if prof == 'Nutricionista':
        if tc in ('CONTROL NIVEL ESPECIALIDAD', 'CONTROL'):
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Control nutricional especialidad / otros problemas')
        if tc in ('CONSULTA NIVEL ESPECIALIDAD', 'CONSULTA'):
            return ('1', 'Consulta Nueva Presencial (ESPECIALIDADES)', 'Consulta nutricional nueva / oncológica')

    # --- FONOAUDIÓLOGO ---
    if prof == 'Fonoaudiólogo(a)':
        if tc in ('CONSULTA', 'CONSULTA NIVEL ESPECIALIDAD', 'CONTROL', 'CONTROL NIVEL ESPECIALIDAD'):
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Consulta / control fonoaudiología')

    # --- PSICÓLOGO ---
    if prof == 'Psicólogo(a) Clínica':
        if tc == 'CONSULTA' and ac == 'CONSULTA PSICOLOGICA':
            return ('2', 'Consulta Control Presencial (ESPECIALIDADES)', 'Consulta psicológica ambulatoria')
        if tc == 'ESCALA':
            return ('159', 'Psicodiagnóstico', 'Aplicación de escala de discapacidad / evaluación')
        if tc == 'CONSEJERIA':
            return ('25', 'Consejeria en salud', 'Consejería psicológica')

    # --- TERAPEUTA OCUPACIONAL ---
    if prof == 'Terapeuta Ocupacional':
        if tc == 'ESCALA':
            return ('29', 'Evaluación inicial PRESENCIAL / Evaluación Discapacidad', 'Aplicación de escala de discapacidad')
        if tc in ('GESTION Y REUNIONES (NO REM)', 'ATENCIONES DE ESPECIALIDADES') and 'ANALISIS DE CASO' in ac:
            return ('14', 'Gestión de Casos', 'Revisión o análisis de caso')
        if tc == 'CONTROL NIVEL ESPECIALIDAD':
            return ('211', 'Consulta Control Salud Mental', 'Control nivel especialidad')

    # Fallback general
    if tc == 'ATENCIONES DE ESPECIALIDADES' and ac == 'ANALISIS DE CASOS':
        return ('14', 'Gestión de Casos', 'Análisis de casos clínicos')
    if tc == 'CONSEJERIA':
        return ('25', 'Consejeria en salud', 'Consejería general')
    if tc == 'CONSULTA' and ac == 'CONSULTA ABREVIADA':
        return ('11', 'Consulta Abreviada no Médica', 'Consulta abreviada')
    if tc == 'GESTION Y REUNIONES (NO REM)':
        return ('23', 'Otras Actividades No Clínicas', 'Gestión / informe / reunión (NO REM)')
    return ('REVISAR', 'Sin homologación definida aún', 'Pendiente validar con referente')


# 1. Load RCE catalog (JSON)
with open(F_CAT, 'r', encoding='utf-8') as f:
    cat_json = json.load(f)
cat_ts = {}
for grp in cat_json:
    t_nom = grp.get('tipo_actividad_nombre', '')
    for act in grp.get('actividades', []):
        a_nom = act.get('actividad_nombre', '')
        for sub in act.get('sub_actividades', []):
            s_nom = sub.get('nombre', '')
            k = (norm(t_nom), norm(s_nom))
            if k not in cat_ts:
                cat_ts[k] = f'{t_nom} | {a_nom} | {s_nom}'

# 2. Load S1 + S2 Non-Medical Programming
s2_path = F_S2
try:
    open(F_S2, 'rb').close()
except PermissionError:
    s2_path = F_S2_FALLBACK

prog_acts = collections.defaultdict(lambda: collections.defaultdict(lambda: {
    'ruts': set(), 's1': 0.0, 's2': 0.0, 'rr': set(), 'proc': set()
}))
prof_ruts = collections.defaultdict(set)
prof_totals = collections.defaultdict(lambda: {'s1': 0.0, 's2': 0.0, 's1_r': 0.0, 's2_r': 0.0})

for path, sem_col, sem_key in [(F_S1, '1 Sem', 's1'), (s2_path, '2 Sem', 's2')]:
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb['Programación No Medica']
    rows = ws.iter_rows(values_only=True)
    hdr = list(next(rows))
    ix = {str(h).strip(): i for i, h in enumerate(hdr) if h is not None}
    for r in rows:
        if not r or not r[ix['Nombre Profesional']]:
            continue
        prof = str(r[ix['Profesión']] or 'Sin agrupación').strip()
        if prof == 'Sin agrupación':
            continue
        rut = str(r[ix['RUTSDV']] or '').strip().split('.')[0]
        aid = str(r[ix['Id_Actividad']] or '').strip().split('.')[0]
        act = str(r[ix['Actividad']] or '').strip()
        rr = str(r[ix['Requiere rendimiento']] or '').strip()
        proc = str(r[ix['Proceso']] or '').strip()
        val = float(r[ix[sem_col]] or 0) if isinstance(r[ix[sem_col]], (int, float)) else 0.0
        if rut:
            prof_ruts[prof].add(rut)
        st = prog_acts[prof][(aid, act)]
        if rut:
            st['ruts'].add(rut)
        st[sem_key] += val
        if rr:
            st['rr'].add(rr)
        if proc:
            st['proc'].add(proc)
        prof_totals[prof][sem_key] += val
        if rr == 'R':
            prof_totals[prof][sem_key + '_r'] += val

# 3. Load RUP APS 2026 SE PRESENTO
with gzip.open(F_RUP, 'rt', encoding='utf-8') as f:
    rup = json.load(f)
recs = rup if isinstance(rup, list) else rup.get('records', [])

rup_stats = collections.defaultdict(lambda: {'all': 0, 'inst': 0, 'compra': 0, 'prog_inst': 0, 'polis': collections.Counter(), 'grupo': ''})
prof_rup_summary = collections.defaultdict(lambda: {'ruts_prog': set(), 'all': 0, 'inst': 0, 'compra': 0, 'prog_inst': 0, 'mapped_inst': 0, 'med_comp': 0, 'revisar': 0})

for r in recs:
    if not str(r.get('fecha_atencion', '')).startswith('2026-') or r.get('estado_atencion') != 'SE PRESENTO':
        continue
    ag = r.get('agrupacion', '')
    if ag not in AG_TO_PROF:
        continue
    prof = AG_TO_PROF[ag]
    rut = str(r.get('profesional_rut', '')).split('-')[0].strip()
    tc = norm(r.get('tipo_consulta'))
    ga = norm(r.get('grupo_actividad'))
    ac = norm(r.get('actividad'))
    pol = norm(r.get('policlinico'))
    is_comp = is_compra_policlinico(pol)
    is_prog_rut = rut in prof_ruts[prof]

    key = (prof, tc, ac)
    st = rup_stats[key]
    st['all'] += 1
    st['grupo'] = ga or st['grupo']
    st['polis'][pol] += 1
    if is_comp:
        st['compra'] += 1
    else:
        st['inst'] += 1
        if is_prog_rut:
            st['prog_inst'] += 1

    ps = prof_rup_summary[prof]
    ps['all'] += 1
    if is_comp:
        ps['compra'] += 1
    else:
        ps['inst'] += 1
        if is_prog_rut:
            ps['prog_inst'] += 1
            ps['ruts_prog'].add(rut)
            mid, _, _ = map_rup_key_to_prog(prof, tc, ga, ac)
            if mid == 'SIN_PROG':
                ps['med_comp'] += 1
            elif mid == 'REVISAR':
                ps['revisar'] += 1
            else:
                ps['mapped_inst'] += 1

# Build Excel workbook
wb_out = openpyxl.Workbook()
hdr_fill = PatternFill('solid', fgColor='1E3A8A')
hdr_font = Font(bold=True, color='FFFFFF', size=10)
sub_fill = PatternFill('solid', fgColor='EFF6FF')
ok_fill = PatternFill('solid', fgColor='DCFCE7')
warn_fill = PatternFill('solid', fgColor='FEF3C7')
gray_fill = PatternFill('solid', fgColor='F1F5F9')
thin = Side(style='thin', color='CBD5E1')
border = Border(left=thin, right=thin, top=thin, bottom=thin)

def style_sheet(ws, widths):
    for cell in ws[1]:
        cell.fill = hdr_fill
        cell.font = hdr_font
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = border
    ws.row_dimensions[1].height = 28
    ws.freeze_panes = 'A2'
    ws.auto_filter.ref = ws.dimensions
    for idx, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(idx)].width = w

# Sheet 1: Resumen_Profesiones
ws1 = wb_out.active
ws1.title = 'Resumen_Profesiones'
ws1.append([
    'Profesión', 'RUTs Programados (S1+S2)', 'RUTs con RUP APS 2026', '% RUTs en RUP APS',
    'Meta S1 (RR=R)', 'Meta S2 (RR=R)', 'Meta Anual (RR=R)',
    'RUP APS 2026 Total', 'RUP APS Institucional (Prog.)', 'Compras de Servicio',
    'Homologadas Propuesta', 'Med. Complementaria (Sin Prog.)', 'Pendiente Revisión', '% Cobertura Homologación'
])

summary_json = []
for prof in sorted(prof_ruts):
    ps = prof_rup_summary[prof]
    pt = prof_totals[prof]
    n_ruts = len(prof_ruts[prof])
    n_rup = len(ps['ruts_prog'])
    cov = ((ps['mapped_inst'] + ps['med_comp']) / ps['prog_inst'] * 100) if ps['prog_inst'] else 0.0
    row = [
        prof, n_ruts, n_rup, round(n_rup / n_ruts * 100, 1) if n_ruts else 0,
        round(pt['s1_r']), round(pt['s2_r']), round(pt['s1_r'] + pt['s2_r']),
        ps['all'], ps['prog_inst'], ps['compra'],
        ps['mapped_inst'], ps['med_comp'], ps['revisar'], round(cov, 1)
    ]
    ws1.append(row)
    summary_json.append({
        'profesion': prof, 'ruts_prog': n_ruts, 'ruts_rup': n_rup,
        'meta_s1_r': round(pt['s1_r']), 'meta_s2_r': round(pt['s2_r']), 'meta_anual_r': round(pt['s1_r'] + pt['s2_r']),
        'rup_all': ps['all'], 'rup_prog_inst': ps['prog_inst'], 'compra': ps['compra'],
        'mapped': ps['mapped_inst'], 'med_comp': ps['med_comp'], 'revisar': ps['revisar'], 'cov_pct': round(cov, 1)
    })
style_sheet(ws1, [28, 16, 16, 14, 15, 15, 16, 16, 18, 15, 16, 18, 15, 16])

# Sheet 2: Matriz_Homologacion (agrupada por Profesión + Actividad Programada propuesta)
ws2 = wb_out.create_sheet('Matriz_Homologacion')
ws2.append([
    'Profesión', 'ID Act. Prog.', 'Actividad Programación', 'Estado Propuesto',
    'Claves RUP APS 2026 Asociadas (Tipo | Subactividad)', 'Ejecutadas 2026 (Prog. Inst.)',
    'En Catálogo RCE?', 'Criterio / Nota de Registro'
])

grouped_map = collections.defaultdict(lambda: {'keys': [], 'ejec': 0, 'in_cat': 0, 'notes': set()})
for (prof, tc, ac), st in rup_stats.items():
    if st['inst'] == 0:
        continue
    mid, mname, mnote = map_rup_key_to_prog(prof, tc, st['grupo'], ac)
    g = grouped_map[(prof, mid, mname)]
    g['keys'].append((st['prog_inst'], st['inst'], tc, ac))
    g['ejec'] += st['prog_inst']
    if (tc, ac) in cat_ts:
        g['in_cat'] += st['prog_inst']
    g['notes'].add(mnote)

matrix_json = []
for (prof, mid, mname), g in sorted(grouped_map.items(), key=lambda x: (x[0][0], -x[1]['ejec'])):
    top_keys = sorted(g['keys'], reverse=True)
    keys_str = '; '.join([f"{tc} | {ac} ({p_ej})" for p_ej, _, tc, ac in top_keys[:8]])
    if len(top_keys) > 8:
        keys_str += f" ... (+{len(top_keys)-8} claves)"
    estado = 'Sin actividad programable' if mid == 'SIN_PROG' else ('Pendiente revisar' if mid == 'REVISAR' else 'Homologada RUP APS')
    in_cat_str = 'Sí' if g['in_cat'] == g['ejec'] and g['ejec'] > 0 else ('Parcial' if g['in_cat'] > 0 else 'Solo en RUP APS')
    ws2.append([prof, f'#{mid}' if mid.isdigit() else mid, mname, estado, keys_str, g['ejec'], in_cat_str, ' / '.join(sorted(g['notes']))])
    matrix_json.append({
        'profesion': prof, 'id': mid, 'actividad': mname, 'estado': estado,
        'ejec': g['ejec'], 'n_claves': len(top_keys), 'top_claves': keys_str, 'nota': ' / '.join(sorted(g['notes']))
    })
style_sheet(ws2, [26, 12, 44, 22, 75, 16, 16, 44])

# Sheet 3: Claves_RUP_APS_2026 (detalle 100% de las claves)
ws3 = wb_out.create_sheet('Claves_RUP_APS_2026')
ws3.append([
    'Profesión', 'Tipo Consulta (RUP APS)', 'Grupo Actividad (RUP APS)', 'Subactividad (RUP APS)',
    'Policlínico Principal', 'Total 2026', 'Inst. Prog. 2026', 'Compras 2026',
    'En Catálogo RCE?', 'ID Prog. Propuesto', 'Actividad Prog. Propuesta', 'Observación'
])

revisar_list = []
for (prof, tc, ac), st in sorted(rup_stats.items(), key=lambda x: (-x[1]['prog_inst'], -x[1]['all'])):
    mid, mname, mnote = map_rup_key_to_prog(prof, tc, st['grupo'], ac)
    top_pol = st['polis'].most_common(1)[0][0] if st['polis'] else ''
    in_cat = 'Sí' if (tc, ac) in cat_ts else 'No (propia RUP APS)'
    ws3.append([prof, tc, st['grupo'], ac, top_pol, st['all'], st['prog_inst'], st['compra'], in_cat, mid, mname, mnote])
    if mid == 'REVISAR' and st['prog_inst'] > 0:
        revisar_list.append({'prof': prof, 'tc': tc, 'ac': ac, 'ejec': st['prog_inst'], 'pol': top_pol})
style_sheet(ws3, [24, 38, 28, 46, 30, 12, 14, 12, 18, 14, 42, 38])

# Sheet 4: Decisiones_Pendientes
ws4 = wb_out.create_sheet('Decisiones_Pendientes')
ws4.append(['#', 'Estamento / Tema', 'Situación Detectada en Datos 2026', 'Propuesta Recomendada', 'Decisión Referente'])
decisions = [
    (1, 'Enfermería — Consulta vs Curaciones/Educación',
     'En RUP APS 2026 hay 5.791 "CONSULTA DE ENFERMERIA" de RUTs programados, pero en el campo prestaciones vienen 787 curaciones, 649 educaciones individuales y 456 consejerías.',
     'Evaluar #2 Consulta Control Enfermería por tipo_consulta|actividad, y adicionalmente contar #219/#220 Curaciones y #15 Educación Individual desde el campo prestaciones (o mantenerlo solo en Consulta Enfermería).',
     'Pendiente validar'),
    (2, 'Químico Farmacéutico — Desglose de Atención Farmacéutica',
     'En Programación tienen 4 actividades con RR=R (#201 Conciliación, #202 Educación, #204 Revisión, #206 Seguimiento), pero en RUP APS todo se registra como "ATENCION FARMACEUTICA | ATENCION ABIERTA / CERRADA" (300 ejec.) sin prestaciones.',
     'Agrupar #201+#202+#204+#206 en una fila resumen desplegable "Atención Farmacéutica (Resumen)" (igual que Visitas en Sala en Médicos), sumando sus metas para comparar contra el total RUP APS.',
     'Pendiente validar'),
    (3, 'Rehabilitación (Kinesiólogo, TO, Fonoaudiólogo) — Educación #15 vs #31',
     'En RUP APS registran "EDUCACION A USUARIO/A, CUIDADOR/A Y/O FAMILIA" (3.174 en Kine, 666 en TO, 65 en Fono). Solo 1 kinesiólogo tiene programada #15 Educación Individual.',
     'Si el profesional tiene #15 programada, imputar allí; de lo contrario, ¿contarla dentro de #31 Sesiones de Rehabilitación PRESENCIAL o dejarla visible en "No programadas" como [#15] Educación Individual?',
     'Pendiente validar'),
    (4, 'Asistente Social / TO / Psicólogo — #211 vs #256 (Control Salud Mental)',
     'En S1 muchos tienen programada #256 "Consulta Control Presencial (SM)" y en S2 #211 "Consulta Control Salud Mental", pero ambas miden en "SALUD MENTAL ESPECIALIDAD | CONTROL SALUD MENTAL ESPECIALIDAD".',
     'Agrupar #211 y #256 en una sola fila resumen desplegable cuando coexisten para el mismo profesional, evitando duplicar ejecuciones.',
     'Pendiente validar'),
    (5, 'Filtro No Institucional / Compras de Servicio',
     'En RUP APS 2026 se detectó 1 policlínico de compra: "TECNOLOGO MEDICO OFTALMOLOGIA COMPRA DE SERVICIO" (55 ejec.).',
     'Aplicar el mismo toggle del panel ("Excluir / Incluir Compras de Servicio") filtrando por nombre de policlínico (COMPRA, LICITACION, RELE, CONVENIO, OPERATIVO).',
     'Confirmar'),
]
for d_row in decisions:
    ws4.append(list(d_row))
style_sheet(ws4, [5, 36, 55, 58, 22])

wb_out.save(OUT_XLSX)

tot_prog_inst = sum(x['rup_prog_inst'] for x in summary_json)
tot_mapped = sum(x['mapped'] for x in summary_json)
tot_med_comp = sum(x['med_comp'] for x in summary_json)
tot_revisar = sum(x['revisar'] for x in summary_json)

OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
with open(OUT_JSON, 'w', encoding='utf-8') as f:
    json.dump({
        'tot_prog_inst': tot_prog_inst,
        'tot_mapped': tot_mapped,
        'tot_med_comp': tot_med_comp,
        'tot_revisar': tot_revisar,
        'cov_total_pct': round((tot_mapped + tot_med_comp) / tot_prog_inst * 100, 2) if tot_prog_inst else 0,
        'summary': summary_json,
        'revisar_top': revisar_list[:25],
    }, f, ensure_ascii=False, indent=2)

print(f'Excel guardado en: {OUT_XLSX}')
print(f'Total RUP APS Inst. de RUTs programados: {tot_prog_inst}')
print(f'  Homologadas: {tot_mapped} ({tot_mapped/tot_prog_inst*100:.1f}%)')
print(f'  Med. Complementaria (Sin Prog): {tot_med_comp} ({tot_med_comp/tot_prog_inst*100:.1f}%)')
print(f'  Pendiente revisar: {tot_revisar} ({tot_revisar/tot_prog_inst*100:.1f}%)')
print(f'  Top pendientes: {revisar_list[:10]}')
