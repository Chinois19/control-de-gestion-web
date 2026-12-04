# -*- coding: utf-8 -*-
"""
update_programacion_profesionales_2026.py
───────────────────────────────────────────────────────────────────────────────
Actualiza `export const programacionProfesionales = [...]` en
`src/data/programacionVillarrica2026.js` consolidando:
  - 1° Semestre: 'Reprogramación 19-03-2026 (2).xlsx' -> hoja 'Programación No Medica' (col '1 Sem')
  - 2° Semestre: 'Programacion.RRHH.230626.xlsx'      -> hoja 'Programación No Medica' (col '2 Sem')
  - Agrupación exacta por RUT (`RUTSDV`) dentro de cada Profesión.
  - Glosas depuradas desde 'Glosario.xlsx' (priorizando estamentos no médicos)
    enriquecidas con la guía de registro de 3 niveles RCE Profesionales 2026 aprobada
    (Tipo de Actividad, Actividad y Sub-Actividad).
"""
import json, unicodedata, warnings, collections
from pathlib import Path
import openpyxl

warnings.filterwarnings('ignore')
ROOT = Path(__file__).resolve().parent.parent
D = ROOT / 'src' / 'data' / 'Programación Hospital de Villarrica 2026'
F_S1 = D / 'Reprogramación 19-03-2026 (2).xlsx'
F_S2 = D / 'Programacion.RRHH.230626.xlsx'
F_GLO = D / 'Glosario.xlsx'
F_JS = ROOT / 'src' / 'data' / 'programacionVillarrica2026.js'


def norm(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return ' '.join(s.upper().replace('?', '').split())


def num(v):
    try:
        return float(v or 0)
    except Exception:
        return 0.0


def is_valid_rce_val(v):
    nv = norm(v)
    return bool(nv) and nv not in ('SIN RCE', 'N/A', 'NONE', 'SEGUN DESGLOSE', 'SIN ACTIVIDAD (CASO ESPECIALISTAS)')


# Palabras clave para matchear el estamento del Glosario con cada profesión no médica
PROF_GLO_KW = {
    'Asistente Social': ('ASISTENTE SOCIAL', 'TRABAJADOR SOCIAL'),
    'Enfermero(a)': ('ENFERMER',),
    'Fonoaudiólogo(a)': ('FONOAUD',),
    'Kinesiólogo(a)': ('KINESI',),
    'Matrón(a)': ('MATRON',),
    'Nutricionista': ('NUTRICION',),
    'Psicólogo(a) Clínica': ('PSICOLOG',),
    'Químico(a)-Farmacéutico(a)': ('QUIMICO', 'FARMAC'),
    'Tecnólogo(a) Médico(a)': ('TECNOLOGO',),
    'Terapeuta Ocupacional': ('TERAPEUTA OCUPACIONAL',),
}

MED_ONLY_KW = ('MEDICO', 'PSIQUIATRA', 'FISIATRA', 'ONCOLOGO', 'GINECO-OBSTETRA', 'RADIOLOGO')


def is_exclusively_medical(p_str):
    np = norm(p_str)
    if not np:
        return False
    if 'NO MEDICO' in np or 'TECNOLOGO' in np or 'TODO EL EQUIPO' in np or 'RESTO DEL EQUIPO' in np:
        return False
    non_med_kw = ('ENFERMER', 'MATRON', 'NUTRICION', 'KINESI', 'TERAPEUTA', 'ASISTENTE',
                  'TRABAJADOR SOCIAL', 'PSICOLOG', 'QUIMICO', 'FONOAUD', 'PSICOPEDAG')
    if any(k in np for k in non_med_kw):
        return False
    return any(k in np for k in MED_ONLY_KW)


# Guía RCE Profesionales (3 niveles) por (profesión o '*', id_actividad) -> (tipoActRCE, grupoRCE [Actividad], subActRCE)
# Evita que una actividad como #1 AngioTC en Tecnólogo Médico se marque como Consulta Nueva.
RCE_GUIDE_BY_PROF_ID = {
    # Comunes Salud Mental / Visitas / Remoto / Enlace / Gestión
    ('*', '5'):   ('SALUD MENTAL ESPECIALIDAD/ENLACE / CUIDADOS PALIATIVOS', 'INTERCONSULTA EN SALA / UEH / ATENCION CERRADA', 'INTERCONSULTA EN SALA / CONSULTA EN UEH / ATENCION EN SALA'),
    ('*', '9'):   ('CUIDADOS PALIATIVOS / VISITAS OTRAS INTEGRALES / CONTROL - EN DOMICILIO', 'VISITA DOMICILIARIA NIVEL SECUNDARIO / CONTROL POR OTROS PROBLEMAS', 'VISITA DOMICILIARIA / VISITA INTEGRAL / CONTROL EN DOMICILIO'),
    ('*', '11'):  ('CONSULTA / CUIDADOS PALIATIVOS', 'CONSULTA DE PROFESIONALES NO MEDICOS / ATENCION REMOTA', 'CONSULTA ABREVIADA / CONSULTA ABREVIADA NO MEDICA'),
    ('*', '13'):  ('CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO', 'ATENCION AMBULATORIA', 'TALLERES PRESENCIALES'),
    ('*', '25'):  ('CONSEJERIA / CUIDADOS PALIATIVOS', 'CONSEJERIA INDIVIDUAL / VIH-SIDA / FAMILIAR / ATENCION AMBULATORIA', 'CONSEJERIA EN SALUD / ATENCION A FAMILIARES'),
    ('*', '65'):  ('SALUD MENTAL ESPECIALIDAD/ENLACE', 'INTERVENCION FAMILIAR', 'INTERVENCION FAMILIAR'),
    ('*', '66'):  ('SALUD MENTAL ESPECIALIDAD', 'CONSULTA DE SALUD MENTAL POR EL NIVEL DE ESPECIALIDAD', 'CONSULTA NUEVA SALUD MENTAL (INGRESO)'),
    ('*', '75'):  ('SALUD MENTAL ESPECIALIDAD / APS', 'PSICOTERAPIA INDIVIDUAL', 'PSICOTERAPIA INDIVIDUAL ESPECIALIDAD'),
    ('*', '76'):  ('SALUD MENTAL ESPECIALIDAD', 'PSICOTERAPIA GRUPAL', 'PSICOTERAPIA GRUPAL ESPECIALIDAD'),
    ('*', '77'):  ('SALUD MENTAL ESPECIALIDAD', 'PSICOTERAPIA FAMILIAR', 'PSICOTERAPIA FAMILIAR ESPECIALIDAD'),
    ('*', '78'):  ('SALUD MENTAL ESPECIALIDAD', 'INTERVENCION PSICOSOCIAL GRUPAL', 'INTERVENCION PSICOSOCIAL GRUPAL ESPECIALIDAD'),
    ('*', '79'):  ('SALUD MENTAL ESPECIALIDAD/ENLACE / SALUD REMOTA', 'RESCATE DE PACIENTES INASISTENTES / ACCIONES REMOTAS SM', 'RESCATE TELEFONICO / LLAMADA TELEFONICA'),
    ('*', '80'):  ('VISITAS OTRAS INTEGRALES', 'VISITA INTEGRAL DE SALUD MENTAL (DOMICILIO / EST. EDUCACIONAL / OTRAS)', 'VISITA POR DOS O MAS PROFESIONALES / VISITA INTEGRAL'),
    ('*', '86'):  ('SALUD MENTAL ESPECIALIDAD/ENLACE', 'ACTIVIDADES DE COORDINACION SECTORIAL, INTERSECTORIAL Y COMUNITARIA', 'TRABAJO INTERSECTORIAL / EST. EDUCACIONALES / OLLN / PENALES'),
    ('*', '105'): ('SALUD MENTAL ESPECIALIDAD', 'CONSULTORIA DE SALUD MENTAL', 'TELECONSULTORIA / CONSULTORIA DE SALUD MENTAL'),
    ('*', '106'): ('SALUD MENTAL ESPECIALIDAD', 'CONSULTORIA DE SALUD MENTAL', 'CONSULTORIA DE SALUD MENTAL / CONSULTORIA REVISADAS ESPECIALIDAD'),
    ('*', '115'): ('CONTROL - A DISTANCIA', 'CONTROL POR OTROS PROBLEMAS DE SALUD / CONTROL SEGUIMIENTO', 'CONTROL A DISTANCIA'),
    ('*', '117'): ('CUIDADOS PALIATIVOS / SALUD REMOTA', 'ATENCION REMOTA / GESTION REMOTA TELESALUD', 'TELECONSULTA / ATENCION REMOTA TELEFONICA'),
    ('*', '121'): ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'SESION REHABILITACION', 'SESIONES DE REHABILITACION A DISTANCIA'),
    ('*', '159'): ('SALUD MENTAL ESPECIALIDAD / ESCALA', 'PSICODIAGNOSTICO / APLICACION IVADEC-CIF', 'PSICODIAGNOSTICO ESPECIALIDAD / ESCALA'),
    ('*', '211'): ('SALUD MENTAL ESPECIALIDAD', 'CONTROL', 'CONTROL SALUD MENTAL ESPECIALIDAD'),
    ('*', '221'): ('SALUD MENTAL ESPECIALIDAD/ENLACE', 'ACTIVIDADES DE COORDINACION SECTORIAL, INTERSECTORIAL Y COMUNITARIA', 'DERIVACION ASISTIDA'),
    ('*', '231'): ('SALUD MENTAL ESPECIALIDAD / SALUD MENTAL ESPECIALIDAD/ENLACE', 'ACTIVIDADES DE COORDINACION SECTORIAL, INTERSECTORIAL Y COMUNITARIA', 'GESTION DE CASOS / REVISION O ANALISIS DE CASO'),
    ('*', '236'): ('SALUD MENTAL ESPECIALIDAD/ENLACE', 'INTERVENCION EN CRISIS', 'INTERVENCION EN CRISIS'),
    ('*', '256'): ('SALUD MENTAL ESPECIALIDAD', 'CONTROL', 'CONTROL SALUD MENTAL ESPECIALIDAD'),

    # Rehabilitación (Kine, TO, Fono)
    ('*', '29'):  ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO) / ESCALA', 'EVALUACION / INGRESO CON O SIN PTI / IVADEC-CIF', 'EVALUACION INICIAL / INGRESO POR PATOLOGIA'),
    ('*', '30'):  ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'EVALUACION / EGRESOS', 'EVALUACION INTERMEDIA / EGRESO POR ALTA O ABANDONO'),
    ('*', '31'):  ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'SESION REHABILITACION / PROCEDIMIENTO Y ACTIVIDADES', 'SESIONES DE REHABILITACION INDIVIDUAL / EJERCICIOS / TERAPIAS'),
    ('*', '286'): ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'PERSONAS QUE RECIBEN AYUDAS TECNICAS', 'ENTREGA DE AYUDA TECNICA / CONFECCION DE ORTESIS'),
    ('*', '287'): ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'PERSONAS QUE RECIBEN AYUDAS TECNICAS / PROCEDIMIENTO Y ACTIVIDADES', 'CONFECCION / REPARACION DE ORTESIS Y ENTRENAMIENTO'),

    # Específicos por profesión
    ('Asistente Social', '2'): ('CONSULTA / CONTROL NIVEL ESPECIALIDAD', 'CONSULTA DE PROFESIONALES NO MEDICOS / CONTROL POR OTROS PROFESIONALES', 'CONSULTA SOCIAL ESPECIALIZADA / CONTROL'),
    ('Enfermero(a)', '1'):     ('CONSULTA NIVEL ESPECIALIDAD / CUIDADOS PALIATIVOS', 'CONSULTA POR OTROS PROFESIONALES / INGRESO ONCOLOGICO', 'CONSULTA ESPECIALIDAD / GESTION ONCOLOGICA'),
    ('Enfermero(a)', '2'):     ('CONSULTA / CONTROL NIVEL ESPECIALIDAD / CONTROL', 'CONSULTA DE PROFESIONALES NO MEDICOS / CONTROL POR OTROS PROFESIONALES', 'CONSULTA DE ENFERMERIA / CONTROL'),
    ('Enfermero(a)', '15'):    ('CONSULTA (PRESTACIONES)', 'CONSULTA DE PROFESIONALES NO MEDICOS', 'EDUCACION INDIVIDUAL (PRESTACION)'),
    ('Enfermero(a)', '137'):   ('ATENCION POR PROGRAMA', 'ATENCIONES POR TRATAMIENTO ANTICOAGULANTE ORAL', 'TRATAMIENTO TACO'),
    ('Enfermero(a)', '219'):   ('CONSULTA (PRESTACIONES)', 'CONSULTA DE PROFESIONALES NO MEDICOS', 'CURACION SIMPLE / COMPLICADA / AVANZADA (PRESTACION)'),
    ('Enfermero(a)', '220'):   ('CONSULTA (PRESTACIONES)', 'CONSULTA DE PROFESIONALES NO MEDICOS', 'CURACION SIMPLE / COMPLICADA / AVANZADA (PRESTACION)'),
    ('Fonoaudiólogo(a)', '2'): ('CONSULTA / CONTROL NIVEL ESPECIALIDAD', 'CONSULTA DE PROFESIONALES NO MEDICOS / CONTROL POR OTROS PROFESIONALES', 'CONSULTA FONOAUDIOLOGO / CONTROL'),
    ('Kinesiólogo(a)', '15'):  ('PROGRAMA DE REHABILITACION INTEGRAL (NIVEL HOSPITALARIO)', 'PROCEDIMIENTO Y ACTIVIDADES', 'EDUCACION A USUARIO/A, CUIDADOR/A Y/O FAMILIA'),
    ('Matrón(a)', '154'):      ('CONSULTA NIVEL ESPECIALIDAD / CONTROL', 'CONSULTA POR OTROS PROFESIONALES / CONTROLES SSR', 'ARO / MORBILIDAD OBSTETRICA / CONTROL PUERPERA'),
    ('Matrón(a)', '156'):      ('CONSULTA NIVEL ESPECIALIDAD / CONTROL / INGRESOS', 'CONSULTA POR OTROS PROFESIONALES / ITS / CONTROLES SSR', 'GINECOLOGIA Y OTROS / ITS / REGULACION FECUNDIDAD / CLIMATERIO'),
    ('Nutricionista', '1'):    ('CONSULTA / CONSULTA NIVEL ESPECIALIDAD', 'CONSULTA DE PROFESIONALES NO MEDICOS / CONSULTA POR OTROS PROFESIONALES', 'CONSULTA NUTRICIONAL / ONCOLOGICA'),
    ('Nutricionista', '2'):    ('CONTROL / CONTROL NIVEL ESPECIALIDAD', 'CONTROL POR OTROS PROBLEMAS DE SALUD / CONTROL POR OTROS PROFESIONALES', 'CONTROL NUTRICIONAL ESPECIALIDAD'),
    ('Psicólogo(a) Clínica', '2'): ('CONSULTA', 'CONSULTA DE PROFESIONALES NO MEDICOS', 'CONSULTA PSICOLOGICA'),
    ('Químico(a)-Farmacéutico(a)', '201'): ('ATENCION FARMACEUTICA (NIVEL HOSPITALARIO)', 'CONCILIACION FARMACEUTICA', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Químico(a)-Farmacéutico(a)', '202'): ('ATENCION FARMACEUTICA (NIVEL HOSPITALARIO)', 'EDUCACION FARMACEUTICA', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Químico(a)-Farmacéutico(a)', '204'): ('ATENCION FARMACEUTICA (NIVEL HOSPITALARIO)', 'REVISION DE LA MEDICACION (CON / SIN ENTREVISTA)', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Químico(a)-Farmacéutico(a)', '206'): ('ATENCION FARMACEUTICA (NIVEL HOSPITALARIO)', 'SEGUIMIENTO FARMACOTERAPEUTICO', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Químico(a)-Farmacéutico(a)', '229'): ('FARMACOVIGILANCIA (NIVEL HOSPITALARIO)', 'REPORTE DE EVENTOS ADVERSOS ASOCIADOS A MEDICAMENTOS', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Químico(a)-Farmacéutico(a)', '230'): ('FARMACOVIGILANCIA (NIVEL HOSPITALARIO)', 'REPORTE REACCION ADVERSA A MEDICAMENTOS', 'ATENCION ABIERTA / ATENCION CERRADA'),
    ('Tecnólogo(a) Médico(a)', '1'): ('CONSULTA / CONSULTA NIVEL ESPECIALIDAD', 'CONSULTA DE PROFESIONALES NO MEDICOS / CONSULTA POR OTROS PROFESIONALES', 'CONSULTA EXCLUYE UAPO / CONSULTA OTORRINO / CONSULTA'),
    ('Tecnólogo(a) Médico(a)', '2'): ('CONTROL NIVEL ESPECIALIDAD', 'CONTROL POR OTROS PROFESIONALES', 'CONTROL'),
    # REDCap Imagenología — Tecnólogos Médicos (discriminado por procedencia_de_derivaci_n)
    ('Tecnólogo(a) Médico(a)', '306'): ('REDCap Radiografías', 'Atención Abierta', 'Radiología Simple (RX)'),
    ('Tecnólogo(a) Médico(a)', '360'): ('REDCap Radiografías', 'Urgencia', 'Radiología Simple (RX)'),
    ('Tecnólogo(a) Médico(a)', '354'): ('REDCap Radiografías', 'Atención Cerrada', 'Radiología Simple (RX)'),
    ('Tecnólogo(a) Médico(a)', '312'): ('REDCap Radiografías', 'Pabellón / Intraoperatorio (Todas las procedencias)', '0401064 Apoyo fluoroscópico a procedimientos intraoperatorios y/o biopsia'),
    ('Tecnólogo(a) Médico(a)', '311'): ('REDCap TAC', 'Atención Abierta', 'Tomografía Computada (TC)'),
    ('Tecnólogo(a) Médico(a)', '362'): ('REDCap TAC', 'Urgencia', 'Tomografía Computada (TC)'),
    ('Tecnólogo(a) Médico(a)', '356'): ('REDCap TAC', 'Atención Cerrada', 'Tomografía Computada (TC)'),
    ('Tecnólogo(a) Médico(a)', '307'): ('REDCap TAC', 'Atención Abierta', 'Tomografía Computada AngioTC'),
    ('Tecnólogo(a) Médico(a)', '363'): ('REDCap TAC', 'Urgencia', 'Tomografía Computada AngioTC'),
    ('Tecnólogo(a) Médico(a)', '357'): ('REDCap TAC', 'Atención Cerrada', 'Tomografía Computada AngioTC'),
    ('Tecnólogo(a) Médico(a)', '309'): ('REDCap Mamografías', 'Atención Abierta', 'Mamografía (Bilateral, Unilateral, Complementaria, 3D, Marcación)'),
    ('Tecnólogo(a) Médico(a)', '313'): ('REDCap Mamografías', 'Procedimiento Estereotaxia (Todas las procedencias)', 'Biopsia Core / Estereotáxica (MG)'),
}


# Definiciones depuradas cuando Glosario.xlsx solo tiene glosas específicas de Oncología o "Sin descripción"
DESC_OVERRIDE_BY_PROF_ID = {
    ('Tecnólogo(a) Médico(a)', '1'): 'Primera atención ambulatoria de especialidad otorgada por Tecnólogo(a) Médico(a) (Oftalmología / Otorrinolaringología) para evaluación diagnóstica inicial y definición de conducta de apoyo clínico.',
    ('Enfermero(a)', '1'): 'Primera atención ambulatoria de especialidad otorgada por Enfermero(a) para valoración integral de ingreso al policlínico o programa de especialidad (incluye educación e ingreso oncológico cuando corresponda).',
    ('Enfermero(a)', '2'): 'Consulta de control y seguimiento ambulatorio otorgada por Enfermero(a) en policlínico o programa de especialidad para evaluación de evolución clínica, adherencia y plan de cuidados.',
    ('Nutricionista', '1'): 'Primera atención nutricional ambulatoria de especialidad para evaluación diagnóstica nutricional integral y formulación del plan alimentario-terapéutico.',
    ('Nutricionista', '2'): 'Control y seguimiento nutricional ambulatorio de especialidad para evaluar adherencia, evolución antropométrica y ajuste del plan alimentario.',
    ('*', '14'): 'Acompañamiento, seguimiento y articulación asistencial entre niveles de atención para personas con necesidades complejas de salud (ECICEP, Oncología, Cuidados Paliativos u otros programas de especialidad).',
}


def load_glosario(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb['Glosa']
    for m in list(ws.merged_cells.ranges):
        val = ws.cell(m.min_row, m.min_col).value
        ws.unmerge_cells(str(m))
        for r in range(m.min_row, m.max_row + 1):
            for c in range(m.min_col, m.max_col + 1):
                ws.cell(r, c).value = val

    rows = []
    for r in list(ws.iter_rows(values_only=True))[1:]:
        if not any(r):
            continue
        cod_raw = r[3]
        cod = str(int(cod_raw)) if str(cod_raw or '').strip().isdigit() else str(cod_raw or '').strip()
        rows.append(dict(
            actMinsal=str(r[0] or '').strip(),
            prof=str(r[1] or '').strip(),
            rendimiento=str(r[2] or '').strip(),
            cod=cod,
            actPlanilla=str(r[4] or '').strip(),
            tipoActRCE=str(r[5] or '').strip(),
            grupoRCE=str(r[6] or '').strip(),
            subActRCE=str(r[7] or '').strip(),
            rem=str(r[8] or '').strip(),
            descripcion=str(r[9] or '').strip(),
            rpe=str(r[10] or '').strip(),
        ))
    return rows


GLO_ROWS = load_glosario(F_GLO)


def lookup_glosa_no_med(prof, aid, act_name):
    na = norm(act_name)
    sa = str(aid).strip()

    # Excepción: en Tecnólogo Médico existe #1 "Realización de exámenes por Tomografía Computada (AngioTC)"
    is_tm_redcap_img = (
        prof == 'Tecnólogo(a) Médico(a)' and
        (sa in ('306', '360', '354', '312', '311', '362', '356', '307', '363', '357', '309', '313') or (sa == '1' and 'ANGIOTC' in na))
    )
    is_non_rce_other = (not is_tm_redcap_img) and any(
        w in na for w in ('TOMOGRAFIA', 'RADIOLOGIA', 'MAMOGRAFIA', 'LABORATORIO', 'HEMO', 'PERFIL ', 'BIOLOGIA MOLECULAR', 'CUDYR', 'TRIAGE', 'URGENCIA C')
    )

    # 1. Buscar en Glosario.xlsx priorizando estamento no médico correspondiente
    cands = [g for g in GLO_ROWS if norm(g['actPlanilla']) == na]
    if not cands and sa.isdigit() and not is_non_rce_other and not (sa == '1' and 'ANGIOTC' in na):
        cands = [g for g in GLO_ROWS if g['cod'] == sa and not is_exclusively_medical(g['prof']) and g['actPlanilla']]

    prof_kws = PROF_GLO_KW.get(prof, ())

    def is_oncology_specific_prof(p_str):
        np_g = norm(p_str)
        return 'ONCOLOG' in np_g

    def score(g):
        np_g = norm(g['prof'])
        exact_prof = 1 if any(k in np_g for k in prof_kws) else 0
        non_med = 0 if is_exclusively_medical(g['prof']) else 1
        non_onco = 0 if is_oncology_specific_prof(g['prof']) else 1
        has_rce = 1 if (is_valid_rce_val(g['tipoActRCE']) or is_valid_rce_val(g['subActRCE'])) else 0
        has_desc = 1 if (g['descripcion'] and norm(g['descripcion']) != 'SIN DESCRIPCION') else 0
        return (exact_prof, non_med, non_onco, has_rce, has_desc)

    best = None
    if cands:
        cands_sorted = sorted(cands, key=score, reverse=True)
        # Si el mejor match es exclusivamente médico y no coincide el nombre exacto, descartarlo
        if not (is_exclusively_medical(cands_sorted[0]['prof']) and norm(cands_sorted[0]['actPlanilla']) != na):
            best = dict(cands_sorted[0])
            # Evitar heredar descripciones específicas de Oncología hacia estamentos generales
            if is_oncology_specific_prof(best['prof']) and 'ONCOLOG' not in na:
                best['descripcion'] = ''
            for g in cands_sorted[1:]:
                if is_exclusively_medical(g['prof']):
                    continue
                if is_oncology_specific_prof(g['prof']) and 'ONCOLOG' not in na:
                    continue
                if (not best['descripcion'] or norm(best['descripcion']) == 'SIN DESCRIPCION') and g['descripcion'] and norm(g['descripcion']) != 'SIN DESCRIPCION':
                    best['descripcion'] = g['descripcion']
                if (not best['rem'] or best['rem'] in ('None', 'N/A')) and g['rem'] not in ('', 'None', 'N/A'):
                    best['rem'] = g['rem']
                if not best['rpe'] and g['rpe']:
                    best['rpe'] = g['rpe']

    # 2. Enriquecer / asignar guía RCE Profesionales / REDCap Imagenología (3 niveles) acordada
    # Nota: #14 Gestión de Casos (otros profesionales, no SM) no tiene clave textual en RCE Profesionales
    rce_guide = None
    if sa == '1' and prof == 'Tecnólogo(a) Médico(a)' and 'ANGIOTC' in na:
        rce_guide = ('REDCap TAC', 'Atención Abierta', 'Tomografía Computada AngioTC')
    elif sa != '14' and not is_non_rce_other:
        rce_guide = RCE_GUIDE_BY_PROF_ID.get((prof, sa)) or RCE_GUIDE_BY_PROF_ID.get(('*', sa))

    if not best and not rce_guide:
        return None

    if sa == '14':
        tipo, grupo, sub = '', '', ''
    else:
        tipo = rce_guide[0] if rce_guide else (best['tipoActRCE'] if (best and is_valid_rce_val(best['tipoActRCE'])) else '')
        grupo = rce_guide[1] if rce_guide else (best['grupoRCE'] if (best and is_valid_rce_val(best['grupoRCE'])) else '')
        sub = rce_guide[2] if rce_guide else (best['subActRCE'] if (best and is_valid_rce_val(best['subActRCE'])) else '')

    desc_override = None
    if not (sa == '1' and 'ANGIOTC' in na):
        desc_override = DESC_OVERRIDE_BY_PROF_ID.get((prof, sa)) or DESC_OVERRIDE_BY_PROF_ID.get(('*', sa))
    final_desc = desc_override or ('' if (not best or best['descripcion'] == 'None' or norm(best['descripcion']) == 'SIN DESCRIPCION') else best['descripcion'])

    return {
        'actMinsal': (best['actMinsal'] if best and best['actMinsal'] else act_name),
        'rendimiento': (best['rendimiento'] if best else ''),
        'tipoActRCE': tipo,
        'grupoRCE': grupo,
        'subActRCE': sub,
        'actRCE': sub or grupo,
        'rem': '' if (not best or best['rem'] in ('None', 'N/A')) else best['rem'],
        'descripcion': final_desc,
        'rpe': '' if (not best or best['rpe'] in ('None', 'N/A')) else best['rpe'],
    }


def read_prog_no_med(path, col_prod):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb['Programación No Medica']
    rows = ws.iter_rows(values_only=True)
    hdr = list(next(rows))
    ix = {str(h).strip(): i for i, h in enumerate(hdr) if h is not None}
    out = []
    for r in rows:
        if not r or not r[ix['Nombre Profesional']]:
            continue
        prof_grp = str(r[ix['Profesión']] or '').strip()
        if not prof_grp or prof_grp == 'Sin agrupación':
            continue
        nombre = str(r[ix['Nombre Profesional']]).strip()
        if not nombre or nombre == 'RUN No encontrado en RRHH':
            continue
        raw_id = str(r[ix['Id_Actividad']] or '').strip().split('.')[0]
        if not raw_id:
            continue
        aid = int(raw_id) if raw_id.isdigit() else raw_id
        rut = str(r[ix['RUTSDV']] or '').strip().split('.')[0]
        out.append(dict(
            prof_grp=prof_grp,
            nombre=nombre,
            rut=rut,
            horasContrato=num(r[ix['Total Horas semanales al contrato']]),
            proceso=str(r[ix['Proceso']] or '').strip(),
            id=aid,
            actividad=str(r[ix['Actividad']] or '').strip(),
            horas=num(r[ix['Horas asignadas']]),
            rendimiento=num(r[ix['Rendimiento por Hora']]),
            prod=round(num(r[ix[col_prod]])),
            rr=str(r[ix['Requiere rendimiento']] or '').strip(),
            tipo=str(r[ix['Tipo']] or '').strip(),
        ))
    return out


S1 = read_prog_no_med(F_S1, '1 Sem')
S2 = read_prog_no_med(F_S2, '2 Sem')

# Construir jerarquía Profesión -> Profesional (unificado por RUT) -> Actividades
grp_dict = {}
for sem, data in (('s1', S1), ('s2', S2)):
    for x in data:
        g_obj = grp_dict.setdefault(x['prof_grp'], {'nombre': x['prof_grp'], 'profs': {}})
        p_key = x['rut'] if x['rut'] else norm(x['nombre'])
        p_obj = g_obj['profs'].setdefault(p_key, {
            'nombre': x['nombre'],
            'rut': x['rut'],
            'horasContratoS1': 0.0,
            'horasContratoS2': 0.0,
            'acts': collections.OrderedDict()
        })
        if x['rut'] and not p_obj['rut']:
            p_obj['rut'] = x['rut']
        if sem == 's1' and x['horasContrato'] > p_obj['horasContratoS1']:
            p_obj['horasContratoS1'] = x['horasContrato']
        if sem == 's2':
            if x['horasContrato'] > p_obj['horasContratoS2']:
                p_obj['horasContratoS2'] = x['horasContrato']
            p_obj['nombre'] = x['nombre']

        a_key = (str(x['id']), norm(x['actividad']), x['proceso'])
        a_obj = p_obj['acts'].setdefault(a_key, {
            'id': x['id'],
            'actividad': x['actividad'],
            'horas1Sem': 0.0,
            'horas2Sem': 0.0,
            'rendimiento': x['rendimiento'],
            'prod1Sem': 0,
            'prod2Sem': 0,
            'rr': x['rr'],
            'tipo': x['tipo'],
            'proceso': x['proceso'],
        })
        if sem == 's1':
            a_obj['horas1Sem'] = round(a_obj['horas1Sem'] + x['horas'], 2)
            a_obj['prod1Sem'] += x['prod']
        else:
            a_obj['horas2Sem'] = round(a_obj['horas2Sem'] + x['horas'], 2)
            a_obj['prod2Sem'] += x['prod']
            a_obj['actividad'] = x['actividad']
            if x['rendimiento']:
                a_obj['rendimiento'] = x['rendimiento']
        if x['rr'] == 'R':
            a_obj['rr'] = 'R'

result = []
for grp_name in sorted(grp_dict.keys()):
    g_obj = grp_dict[grp_name]
    profs_out = []
    for p_key, p_obj in sorted(g_obj['profs'].items(), key=lambda kv: kv[1]['nombre']):
        acts_out = []
        for a_obj in p_obj['acts'].values():
            horas_vig = a_obj['horas2Sem'] if a_obj['horas2Sem'] > 0 else a_obj['horas1Sem']
            glosa = lookup_glosa_no_med(grp_name, a_obj['id'], a_obj['actividad'])
            acts_out.append({
                'id': a_obj['id'],
                'actividad': a_obj['actividad'],
                'horas': round(horas_vig, 2),
                'horas1Sem': round(a_obj['horas1Sem'], 2),
                'horas2Sem': round(a_obj['horas2Sem'], 2),
                'rendimiento': a_obj['rendimiento'],
                'prod1Sem': a_obj['prod1Sem'],
                'prod2Sem': a_obj['prod2Sem'],
                'rr': a_obj['rr'],
                'tipo': a_obj['tipo'],
                'proceso': a_obj['proceso'],
                'glosa': glosa,
            })
        h_asig = round(sum(a['horas'] for a in acts_out), 2)
        p1 = sum(a['prod1Sem'] for a in acts_out)
        p2 = sum(a['prod2Sem'] for a in acts_out)
        h_cont = p_obj['horasContratoS2'] if p_obj['horasContratoS2'] > 0 else p_obj['horasContratoS1']
        profs_out.append({
            'nombre': p_obj['nombre'],
            'rut': p_obj['rut'],
            'totalHorasContrato': h_cont,
            'totalHorasAsignadas': h_asig,
            'prod1Sem': p1,
            'prod2Sem': p2,
            'totalProd': p1 + p2,
            'actividades': acts_out,
        })
    g_h = round(sum(p['totalHorasAsignadas'] for p in profs_out), 2)
    g_p1 = sum(p['prod1Sem'] for p in profs_out)
    g_p2 = sum(p['prod2Sem'] for p in profs_out)
    result.append({
        'nombre': grp_name,
        'numProfesionales': len(profs_out),
        'totalHorasAsignadas': g_h,
        'prod1Sem': g_p1,
        'prod2Sem': g_p2,
        'totalProd': g_p1 + g_p2,
        'profesionales': profs_out,
    })

js_text = F_JS.read_text(encoding='utf-8')
marker_start = 'export const programacionProfesionales = '
marker_end = '\nexport const programacionOdontologia = '
i1 = js_text.index(marker_start)
i2 = js_text.index(marker_end)
new_block = marker_start + json.dumps(result, ensure_ascii=False, indent=2) + ';'
F_JS.write_text(js_text[:i1] + new_block + js_text[i2:], encoding='utf-8')

tot_r_s1 = sum(a['prod1Sem'] for g in result for p in g['profesionales'] for a in p['actividades'] if a['rr'] == 'R')
tot_r_s2 = sum(a['prod2Sem'] for g in result for p in g['profesionales'] for a in p['actividades'] if a['rr'] == 'R')
print(f'Actualizado programacionProfesionales: {len(result)} profesiones | '
      f'{sum(g["numProfesionales"] for g in result)} profesionales | '
      f'S1={sum(g["prod1Sem"] for g in result):,} | S2={sum(g["prod2Sem"] for g in result):,} | '
      f'Total={sum(g["totalProd"] for g in result):,} | RR=R: S1={tot_r_s1:,} + S2={tot_r_s2:,} = {tot_r_s1+tot_r_s2:,}')
