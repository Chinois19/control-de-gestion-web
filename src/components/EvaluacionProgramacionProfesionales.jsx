import React, { useState, useMemo, useEffect } from 'react';
import MultiSelectSearch from './MultiSelectSearch';
import {
  ChevronDown, ChevronRight, Users, Filter, Search, Eye
} from 'lucide-react';
import GlosaTooltip from './GlosaTooltip';
import { matchesAllTokens } from '../utils/programacionFilters';

const fmt = (n) => Math.round(n || 0).toLocaleString('es-CL');
const fmtH = (n) => `${(n || 0).toLocaleString('es-CL', { maximumFractionDigits: 1 })}h`;
const fmtPct = (n) => `${(n || 0).toFixed(1)}%`;

// Normalización canónica en mayúsculas sin tildes ni signos '?'
const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\?/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const stripRut = (r) => String(r || '').trim().toUpperCase().replace(/\./g, '').split('-')[0];

// Mapeo agrupación RUP APS -> Profesión en Planilla Programación No Médica
const AG_TO_PROF = {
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
};

// Filtro Compras de Servicio / No Institucional por nombre de policlínico
function isCompraPoliclinico(pol) {
  const p = norm(pol);
  if (!p) return false;
  if (p.includes('RESOLUTIV') || p.includes('PRIVAD')) return false;
  return /\b(COMPRA|LICITACION|LICITAC|RELE|CONVENIO|OPERATIVO)\b/.test(p) || p.includes('COMPRA DE SERVICIO');
}

// Detecta procedencia esperada en actividades de Imagenología programadas (Ur./Urg. -> URG, C. -> CERRADA, resto -> ABIERTA)
function detectProgProcedencia(na) {
  if (/\b(UR|URG)\.?$/.test(na)) return 'URG';
  if (/\bC\.?$/.test(na)) return 'CERRADA';
  return 'ABIERTA';
}

// Identifica actividades de Tecnólogo(a) Médico(a) evaluables mediante REDCap Imagenología (Radiografías, TAC, Mamografías)
function getTmRedcapInfo(prof, act) {
  if (prof !== 'Tecnólogo(a) Médico(a)' || !act) return null;
  const id = String(act.id ?? '').trim();
  const na = norm(act.actividad);
  if (!na) return null;

  // 1. Radiografías (REDCap Radiografías)
  if (na.includes('APOYO IMAGENOLOGICO') || id === '312') {
    return { canonKey: 'REDCAP_RX_PABELLON', sourceType: 'REDCAP_RX' };
  }
  if (na.includes('RADIOLOGIA SIMPLE') || ['306', '360', '354'].includes(id)) {
    const proc = id === '360' ? 'URG' : id === '354' ? 'CERRADA' : id === '306' ? 'ABIERTA' : detectProgProcedencia(na);
    return { canonKey: `REDCAP_RX_${proc}`, sourceType: 'REDCAP_RX' };
  }

  // 2. TAC y AngioTC (REDCap TAC)
  if ((na.includes('TOMOGRAFIA') && na.includes('ANGIO')) || ['307', '363', '357'].includes(id)) {
    const proc = id === '363' ? 'URG' : id === '357' ? 'CERRADA' : id === '307' ? 'ABIERTA' : detectProgProcedencia(na);
    return { canonKey: `REDCAP_ANGIOTC_${proc}`, sourceType: 'REDCAP_TAC' };
  }
  if (na.includes('TOMOGRAFIA') || ['311', '362', '356'].includes(id)) {
    const proc = id === '362' ? 'URG' : id === '356' ? 'CERRADA' : id === '311' ? 'ABIERTA' : detectProgProcedencia(na);
    return { canonKey: `REDCAP_TAC_${proc}`, sourceType: 'REDCAP_TAC' };
  }

  // 3. Mamografías y Biopsia Estereotáxica (REDCap Mamografías)
  if (na.includes('ESTEREOTAXIA') || id === '313') {
    return { canonKey: 'REDCAP_MG_BIOPSIA', sourceType: 'REDCAP_MG' };
  }
  if (na.includes('MAMOGRAFIA') || id === '309') {
    return { canonKey: 'REDCAP_MG_ABIERTA', sourceType: 'REDCAP_MG' };
  }

  return null;
}

// Excluye actividades de otras fuentes aún no conectadas (Laboratorio, Urgencia, Hospitalizado, Oftalmología instrumental)
function isOtrasFuentesAct(prof, act) {
  if (getTmRedcapInfo(prof, act)) return false;
  const na = norm(act?.actividad);
  return (
    na.includes('TOMOGRAFIA') ||
    na.includes('RADIOLOGIA') ||
    na.includes('MAMOGRAFIA') ||
    na.includes('LABORATORIO') ||
    na.includes('BIOLOGIA MOLECULAR') ||
    na.includes('PERFIL ') ||
    na.includes('HEMATOLOGIA') ||
    na.includes('COAGULACION') ||
    na.includes('CUDYR') ||
    na.includes('TRIAGE') ||
    na.includes('SERVICIO DE URGENCIA') ||
    na.includes('ATENCION EN SALA CAMA') ||
    na.includes('GESTION DE CAMAS') ||
    na.includes('TERAPIA TRANSFUSIONAL') ||
    na.includes('CAMPIMETRIA') ||
    na.includes('TONOMETRIA') ||
    na.includes('DIPLOSCOPIA') ||
    na.includes('CURVA DE TENSION') ||
    na.includes('TRATAMIENTO ORTOPTICO') ||
    na.includes('ANGIOGRAFIA') ||
    na.includes('ECOBIOMETRIA') ||
    na.includes('ESTEREOTAXIA') ||
    na.includes('APOYO IMAGENOLOGICO') ||
    na.includes('ATENCION NUTRICIONAL INTENSIVA')
  );
}

// Clave de homologación canónica para una actividad programada no médica
function getProgCanonKey(prof, act) {
  if (!act) return '';
  const tmRedcap = getTmRedcapInfo(prof, act);
  if (tmRedcap) return tmRedcap.canonKey;
  if (isOtrasFuentesAct(prof, act)) return '';
  const id = String(act.id ?? '').trim();
  if (!id) return '';

  // Grupos consolidables (evitan doble conteo cuando coexisten en S1/S2 o en Farmacia/Curaciones)
  if (id === '211' || id === '256') return 'GRP_CTRL_SM';
  if (prof === 'Químico(a)-Farmacéutico(a)' && ['201', '202', '204', '206'].includes(id)) return 'GRP_AT_FARM';
  if (prof === 'Químico(a)-Farmacéutico(a)' && ['229', '230'].includes(id)) return 'GRP_FARMVIG';
  if (prof === 'Enfermero(a)' && (id === '219' || id === '220')) return 'GRP_CURACIONES';
  if (id === '105' || id === '106') return 'GRP_CONS_SM';

  // Actividades evaluables directamente por RCE Profesionales (según matriz aprobada)
  // Nota: #14 Gestión de Casos (otros profesionales, no SM) no tiene clave textual en RCE Profesionales; Salud Mental usa #231 Gestión de Casos SM.
  const EVALUABLE_IDS = new Set([
    '1', '2', '5', '9', '11', '13', '15', '25',
    '29', '30', '31', '65', '66', '75', '76', '77', '78', '79', '80', '86',
    '115', '117', '121', '137', '154', '156', '159', '221', '231', '236', '286', '287',
  ]);
  if (EVALUABLE_IDS.has(id)) return `ACT_${id}`;
  return '';
}

function getProgSourceType(prof, act) {
  const tmRedcap = getTmRedcapInfo(prof, act);
  if (tmRedcap) return tmRedcap.sourceType;
  if (
    prof === 'Kinesiólogo(a)' &&
    act &&
    ['29', '31', '15'].includes(String(act.id ?? '').trim()) &&
    (act.proceso === 'Hospitalizado' || act.proceso === 'Urgencia')
  ) {
    return 'RCE_REDCAP_REHAB';
  }
  return 'RCE';
}

// Actividades checkbox del proyecto REDCap Rehabilitación / Kinesiólogos (Proyecto 81 - redcap.araucaniasur.cl)
const REHAB_REDCAP_ACTIVIDADES = [
  { field: 'actividades_que_requieren___1',  label: 'Evaluación Kinesiológica Integral', target: 'EVAL' },
  { field: 'actividades_que_requieren___2',  label: 'Educación',                         target: 'EDUC' },
  { field: 'actividades_que_requieren___3',  label: 'Apoyo Extra',                       target: 'SESION' },
  { field: 'actividades_que_requieren___4',  label: 'Kinesioterapia Respiratoria',       target: 'SESION' },
  { field: 'actividades_que_requieren___5',  label: 'Kinesioterapia Otra Motora',        target: 'SESION' },
  { field: 'actividades_que_requieren___6',  label: 'Toma de Exámenes',                  target: 'SESION' },
  { field: 'actividades_que_requieren___7',  label: 'Broncodilatación Continua',         target: 'SESION' },
  { field: 'actividades_que_requieren___8',  label: 'Reanimación Cardiopulmonar',        target: 'SESION' },
  { field: 'actividades_que_requieren___9',  label: 'Broncodilatación Abreviada',        target: 'SESION' },
  { field: 'actividades_que_requieren___10', label: 'Manejo de Traqueostomía',           target: 'SESION' },
];

// Normalización de procedencia REDCap -> { code: 'URG'|'CERRADA'|'ABIERTA', label }
function mapRedcapProcedencia(rawProc) {
  const p = norm(rawProc);
  if (p.includes('URGENCIA')) return { code: 'URG', label: 'Urgencia' };
  if (p.includes('CERRADA') || p.includes('HOSPITALIZ')) return { code: 'CERRADA', label: 'Atención Cerrada' };
  return { code: 'ABIERTA', label: 'Atención Abierta' };
}

function isRedcapInstitucional(rawMod) {
  const m = norm(rawMod);
  if (!m) return true;
  return m === 'INSTITUCIONAL' || m === 'OPERATIVO RADIOLOGICO';
}

// Emparejador por similitud de nombre para Tecnólogos Médicos en REDCap
const TM_STOPWORDS = new Set(['TM', 'DE', 'DEL', 'LA', 'LAS', 'LOS', 'VON', 'VOM', 'DEM', 'DEN', 'Y', 'E', 'TECNOLOGO', 'TECNOLOGA', 'MEDICO', 'MEDICA']);

function normalizeTmNameForMatch(raw) {
  let s = norm(raw)
    .replace(/[.,()/-]/g, ' ')
    .replace(/\bMARIAJESUS\b/g, 'MARIA JESUS')
    .replace(/\bCORTES\b/g, 'CORTEZ')
    .replace(/\bKNESEBEK\b|\bKNESEBE\b/g, 'KNESEBECK')
    .replace(/\s+/g, ' ')
    .trim();
  // Error conocido en desplegable REDCap Radiografías: "TM MARIA JOSE AVENDAÑO" -> AVENDAÑO VIDAL MARIA JESUS
  if (s.includes('AVENDANO') && s.includes('MARIA JOSE')) {
    s = 'MARIA JESUS AVENDANO VIDAL';
  }
  return s;
}

function tokenizeTmName(raw) {
  return normalizeTmNameForMatch(raw)
    .split(' ')
    .filter(t => t.length >= 3 && !TM_STOPWORDS.has(t));
}

function tmTokensSimilar(a, b) {
  if (a === b) return true;
  const fa = a.replace(/Z/g, 'S').replace(/V/g, 'B');
  const fb = b.replace(/Z/g, 'S').replace(/V/g, 'B');
  if (fa === fb) return true;
  if (fa.length >= 5 && fb.length >= 5 && (fa.startsWith(fb) || fb.startsWith(fa))) return true;
  return false;
}

function buildTmNameMatcher(tmProfesionales) {
  const candidates = (tmProfesionales || []).map(p => ({
    pKey: stripRut(p.rut) || norm(p.nombre),
    nombre: p.nombre,
    tokens: tokenizeTmName(p.nombre),
  }));
  const cache = new Map();

  return (rawFunc) => {
    const key = String(rawFunc || '').trim();
    if (!key) return null;
    if (cache.has(key)) return cache.get(key);

    const n = norm(key);
    if (!n || n.includes('OTROS FUNCIONARIOS')) {
      cache.set(key, null);
      return null;
    }

    const rTokens = tokenizeTmName(key);
    if (rTokens.length < 2) {
      cache.set(key, null);
      return null;
    }

    let best = null;
    let bestScore = 0;
    let secondScore = 0;

    for (const c of candidates) {
      let score = 0;
      for (const rt of rTokens) {
        if (c.tokens.some(ct => tmTokensSimilar(rt, ct))) score += 1;
      }
      if (score > bestScore) {
        secondScore = bestScore;
        bestScore = score;
        best = c;
      } else if (score > secondScore) {
        secondScore = score;
      }
    }

    const res = best && bestScore >= 2 && bestScore > secondScore ? best.pKey : null;
    cache.set(key, res);
    return res;
  };
}

// Regla oficial de homologación RUP APS (prof, tipo_consulta, actividad) -> { targetKeys, primaryId, equivLabel, isMedComp, isAdminEgreso }
function mapRupKeyToProg(prof, tc, ac, profProgKeys) {
  const has = (k) => Boolean(profProgKeys && profProgKeys.has(k));

  // Medicina complementaria
  if (tc.startsWith('MEDICINA COMPLEMENTARIA')) {
    return { targetKey: null, equivLabel: 'No dispone de actividades de programación', isMedComp: true };
  }
  // Fallecimiento Cuidados Paliativos -> egreso administrativo sin meta programable
  if (tc.includes('CUIDADOS PALIATIVOS') && ac.includes('FALLECIM')) {
    return { targetKey: null, equivLabel: 'Egreso administrativo (Fallecimiento Paliativos — sin meta)', isAdminEgreso: true };
  }

  // Consultorías / Teleconsultorías SM
  if (tc === 'SALUD MENTAL ESPECIALIDAD' && ac.includes('CONSULTORIA')) {
    return { targetKey: 'GRP_CONS_SM', equivLabel: '[#105/#106] Consultoría / Teleconsultoría Salud Mental' };
  }

  // --- SALUD MENTAL COMÚN ---
  if ((tc === 'SALUD MENTAL ESPECIALIDAD' && ac === 'PSICOTERAPIA INDIVIDUAL ESPECIALIDAD') || (tc === 'SALUD MENTAL APS' && ac === 'PSICOTERAPIA INDIVIDUAL')) {
    return { targetKey: 'ACT_75', equivLabel: '[#75] Psicoterapia Individual (SM) (incluye presencial y remoto)' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD' && ac === 'PSICODIAGNOSTICO ESPECIALIDAD') || (tc === 'SALUD MENTAL APS' && ac === 'PSICODIAGNOSTICO')) {
    return { targetKey: 'ACT_159', equivLabel: '[#159] Psicodiagnóstico' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD' && ac.includes('INTERVENCION PSICOSOCIAL GRUPAL')) {
    return { targetKey: 'ACT_78', equivLabel: '[#78] Intervención Psicosocial Grupal (SM)(incluye presencial y remoto)' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD' && ac.startsWith('PSICOTERAPIA GRUPAL')) {
    return { targetKey: 'ACT_76', equivLabel: '[#76] Psicoterapia Grupal (SM) (incluye presencial y remoto)' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD' && ac.startsWith('PSICOTERAPIA FAMILIAR')) {
    return { targetKey: 'ACT_77', equivLabel: '[#77] Psicoterapia Familiar (SM) (incluye presencial y remoto)' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD' || tc === 'SALUD MENTAL APS') && ac.includes('CONTROL SALUD MENTAL')) {
    return { targetKey: 'GRP_CTRL_SM', equivLabel: '[#211/#256] Consulta Control Salud Mental' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD' && ac.includes('CONSULTA NUEVA SALUD MENTAL (INGRESO)')) {
    return { targetKey: 'ACT_66', equivLabel: '[#66] Consulta Ingreso Equipo de Salud Mental' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE' && (ac === 'INTERCONSULTA EN SALA' || ac === 'CONSULTA O INTERCONSULTAS EN UEH')) {
    return { targetKey: 'ACT_5', equivLabel: '[#5] Atención de Enlace o Interconsulta a sala' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD' || tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE') && (ac === 'GESTION DE CASOS' || ac === 'REVISION O ANALISIS DE CASO')) {
    return { targetKey: 'ACT_231', equivLabel: '[#231] Gestión de Casos SM' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD' || tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE') && (
    ac === 'TRABAJO INTERSECTORIAL' ||
    ac === 'ESTABLECIMIENTOS EDUCACIONALES' ||
    ac === 'PENALES' ||
    ac.includes('OFICINA LOCAL DE LA NI') ||
    ac.includes('REUNIONES CON INSTITUCIONES DEL INTERSECTOR')
  )) {
    return { targetKey: 'ACT_86', equivLabel: '[#86] Trabajo intersectorial (SM)' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE' && ac === 'INTERVENCION FAMILIAR') || ((tc === 'SALUD MENTAL ESPECIALIDAD' || tc === 'SALUD MENTAL APS') && ac === 'DE FAMILIA')) {
    return { targetKey: 'ACT_65', equivLabel: '[#65] Intervención Familiar Hospital de Día y UHCIP (SM)' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE' && ac === 'INTERVENCION EN CRISIS') {
    return { targetKey: 'ACT_236', equivLabel: '[#236] Intervención en Crisis' };
  }
  if (tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE' && ac === 'DERIVACION ASISTIDA') {
    return { targetKey: 'ACT_221', equivLabel: '[#221] Derivación Asistida SM' };
  }
  if ((tc === 'SALUD MENTAL ESPECIALIDAD/ENLACE' && ac === 'RESCATE TELEFONICO') || ac.includes('RESCATE TELEFONICO')) {
    return { targetKey: 'ACT_79', equivLabel: '[#79] Rescate no presencial (SM)' };
  }

  // --- VISITAS INTEGRALES Y DOMICILIARIAS ---
  if (tc === 'VISITAS OTRAS INTEGRALES' && ac.includes('VISITA')) {
    if (has('ACT_80')) return { targetKey: 'ACT_80', equivLabel: '[#80] Visita Integral de Salud Mental (SM)' };
    if (has('ACT_9')) return { targetKey: 'ACT_9', equivLabel: '[#9] Visita Domiciliaria' };
    return {
      targetKey: ['Asistente Social', 'Psicólogo(a) Clínica', 'Terapeuta Ocupacional'].includes(prof) ? 'ACT_80' : 'ACT_9',
      equivLabel: '[#80/#9] Visita Integral de Salud Mental / Visita Domiciliaria',
    };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('VISITA DOMICILIARIA')) {
    return { targetKey: 'ACT_9', equivLabel: '[#9] Visita Domiciliaria' };
  }
  if (tc === 'CONTROL - EN DOMICILIO') {
    return { targetKey: 'ACT_9', equivLabel: '[#9] Visita Domiciliaria' };
  }

  // --- ACCIONES REMOTAS / TELESALUD ---
  if (tc === 'ACTIVIDADES DE ATENCION DE SALUD REMOTA' && (ac.includes('CONTROL SALUD MENTAL - LLAMADA TELEFONICA') || ac.includes('LLAMADA TELEFONICA'))) {
    if (has('ACT_79')) return { targetKey: 'ACT_79', equivLabel: '[#79] Rescate no presencial (SM)' };
    if (has('ACT_115')) return { targetKey: 'ACT_115', equivLabel: '[#115] Contacto telefónico: Consulta Control' };
    if (has('ACT_117')) return { targetKey: 'ACT_117', equivLabel: '[#117] Contacto telefónico: Consulta Abreviada' };
    if (['Asistente Social', 'Psicólogo(a) Clínica', 'Terapeuta Ocupacional'].includes(prof)) {
      return { targetKey: 'ACT_79', equivLabel: '[#79/#115] Rescate no presencial (SM) / Contacto telefónico' };
    }
    return { targetKey: 'ACT_115', equivLabel: '[#115/#117] Contacto telefónico: Consulta Control / Abreviada' };
  }
  if (tc === 'CONTROL - A DISTANCIA') {
    return { targetKey: 'ACT_115', equivLabel: '[#115] Contacto telefónico: Consulta Control' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('TELECONSULTA')) {
    if (has('ACT_117')) return { targetKey: 'ACT_117', equivLabel: '[#117] Contacto telefónico: Consulta Abreviada' };
    if (has('ACT_115')) return { targetKey: 'ACT_115', equivLabel: '[#115] Contacto telefónico: Consulta Control' };
    return { targetKey: 'ACT_117', equivLabel: '[#117/#115] Teleconsulta Cuidados Paliativos' };
  }

  // --- CUIDADOS PALIATIVOS ---
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('CONSULTA ABREVIADA')) {
    return { targetKey: 'ACT_11', equivLabel: '[#11] Consulta Abreviada no Médica' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('CONTROL DE SEGUIMIENTO')) {
    return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('CONSULTAS NUEVAS')) {
    return { targetKey: 'ACT_1', equivLabel: '[#1] Consulta Nueva Presencial (ESPECIALIDADES)' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('ATENCION EN SALA')) {
    return { targetKey: 'ACT_5', equivLabel: '[#5] Atención de Enlace o Interconsulta a sala' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('ATENCION A FAMILIARES')) {
    return { targetKey: 'ACT_25', equivLabel: '[#25] Consejería en salud / Atención a Familiares' };
  }
  if (tc === 'CUIDADOS PALIATIVOS NIVEL APS Y HOSPITALARIO' && ac.includes('TALLERES')) {
    return { targetKey: 'ACT_13', equivLabel: '[#13] Taller Grupal' };
  }

  // --- REHABILITACIÓN (Kinesiología, TO, Fonoaudiología) ---
  if (tc.startsWith('PROGRAMA DE REHABILITACION')) {
    if (ac.includes('EVALUACION INICIAL')) return { targetKey: 'ACT_29', equivLabel: '[#29] Evaluación inicial PRESENCIAL' };
    if (ac.includes('EVALUACION INTERMEDIA')) return { targetKey: 'ACT_30', equivLabel: '[#30] Evaluación intermedia PRESENCIAL' };
    if (ac.includes('A DISTANCIA') && ac.includes('SESIONES DE REHABILITACION')) {
      return { targetKey: 'ACT_121', equivLabel: '[#121] Sesión de rehabilitación vía remota (Telerehabilitación)' };
    }
    if (['ANDADORES', 'BASTONES', 'SILLAS DE RUEDAS', 'COJIN ANTI ESCARAS', 'COLCHON ANTI ESCARAS', 'PROTESIS'].some(w => ac.includes(w))) {
      return { targetKey: 'ACT_286', equivLabel: '[#286] Entrega de Ayuda Técnica (NUEVA )' };
    }
    if (ac.includes('CONFECCION DE ORTESIS') || ac.includes('REPARACION DE ORTESIS')) {
      if (has('ACT_286')) return { targetKey: 'ACT_286', equivLabel: '[#286] Entrega de Ayuda Técnica / Órtesis' };
      if (has('ACT_287')) return { targetKey: 'ACT_287', equivLabel: '[#287] Entrenamiento de Ayuda Técnica' };
      return { targetKey: 'ACT_286', equivLabel: '[#286/#287] Confección / reparación de órtesis' };
    }
    if (ac === 'EDUCACION A USUARIO/A, CUIDADOR/A Y/O FAMILIA') {
      // Decisión 3 Opción A: si programó #15 imputar a #15; si no, sumar a #31 Sesiones de Rehabilitación
      if (has('ACT_15')) return { targetKey: 'ACT_15', equivLabel: '[#15] Educación Individual' };
      if (has('ACT_31')) return { targetKey: 'ACT_31', equivLabel: '[#31] Sesiones de Rehabilitación PRESENCIAL (Educación usuario/cuidador)' };
      return { targetKey: 'ACT_15', equivLabel: '[#15] Educación Individual' };
    }
    if ([
      'SESIONES DE REHABILITACION INDIVIDUAL', 'EJERCICIOS TERAPEUTICOS', 'ACTIVIDADES TERAPEUTICAS',
      'ACTIVIDAD FISICA', 'FISIOTERAPIA', 'TRATAMIENTO COMPRESIVO',
      'INTERVENCION EN ACTIVIDADES DE LA VIDA DIARIA', 'ESTIMULACION SENSORIAL',
      'ESTIMULACION COGNITIVA', 'INTEGRACION SENSORIAL', 'REHABILITACION DE LA VOZ',
      'REHABILITACION DEGLUCION',
    ].some(w => ac.includes(w))) {
      return { targetKey: 'ACT_31', equivLabel: '[#31] Sesiones de Rehabilitación PRESENCIAL' };
    }
    if (ac.startsWith('EGRESO POR')) {
      return { targetKey: 'ACT_30', equivLabel: '[#30] Evaluación intermedia PRESENCIAL / Egreso Rehabilitación' };
    }
    if ([
      'TRAUMATOLOGICOS', 'ONCOLOGICOS', 'RECIEN NACIDO', 'ATAQUE CEREBRO',
      'NEURODESARROLLO', 'NEUROLOGICAS', 'QUIRURGICOS', 'NEUROMUSCULARES', 'POST-UCI', 'CARDIACAS',
    ].some(w => ac.includes(w))) {
      return { targetKey: 'ACT_29', equivLabel: '[#29] Evaluación inicial PRESENCIAL (Ingreso por patología)' };
    }
  }

  // --- ENLACE ECICEP ---
  if (tc.startsWith('ACTIVIDADES DE PROFESIONAL DE ENLACE')) {
    return { targetKey: null, equivLabel: 'Enlace ECICEP (sin clave textual Gestión de Casos en RCE)' };
  }

  // --- FARMACIA (Químico Farmacéutico) ---
  if (tc.startsWith('ATENCION FARMACEUTICA')) {
    return { targetKey: 'GRP_AT_FARM', equivLabel: '[#201–#206] Atención Farmacéutica (Resumen)' };
  }
  if (tc.startsWith('FARMACOVIGILANCIA')) {
    return { targetKey: 'GRP_FARMVIG', equivLabel: '[#229/#230] Farmacovigilancia - Notificación RAM' };
  }

  // --- MATRONERÍA ---
  if (prof === 'Matrón(a)') {
    if (ac.includes('ARO') || ac.includes('MORBILIDAD OBSTETRICA') || ac.includes('CONTROL PUERPERA')) {
      return { targetKey: 'ACT_154', equivLabel: '[#154] Consulta Matrona ARO' };
    }
    if ((tc === 'CONSULTA' && ac === 'CONSULTA ABREVIADA') || (tc === 'PROGRAMACION' && ac === 'CONSULTA ABREVIADA NO MEDICA')) {
      return { targetKey: 'ACT_11', equivLabel: '[#11] Consulta Abreviada no Médica' };
    }
    if (tc === 'CONSEJERIA') {
      return { targetKey: 'ACT_25', equivLabel: '[#25] Consejería en salud' };
    }
    if (
      ['GINECOLOG', 'TRANSMISION SEXUAL', 'REGULACION DE FECUNDIDAD', 'SALUD SEXUAL', 'ITS', 'PISO PELVICO', 'PRECONCEPCIONAL', 'CLIMATERIO', 'COMERCIO SEXUAL', 'OTRAS CONSULTAS'].some(w => ac.includes(w)) ||
      tc === 'INGRESOS' || tc === 'EGRESOS'
    ) {
      return { targetKey: 'ACT_156', equivLabel: '[#156] Consulta matrona ginecología y otros' };
    }
  }

  // --- TECNÓLOGO MÉDICO ---
  if (prof === 'Tecnólogo(a) Médico(a)') {
    if (tc === 'CONTROL NIVEL ESPECIALIDAD' && ac === 'CONTROL') {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
    if ((tc === 'CONSULTA' || tc === 'CONSULTA NIVEL ESPECIALIDAD') && ac.includes('CONSULTA')) {
      return { targetKey: 'ACT_1', equivLabel: '[#1] Consulta Nueva Presencial (ESPECIALIDADES)' };
    }
  }

  // --- ENFERMERÍA ---
  if (prof === 'Enfermero(a)') {
    if (tc === 'ATENCION POR PROGRAMA' && ac === 'TRATAMIENTO TACO') {
      return { targetKey: 'ACT_137', equivLabel: '[#137] Administración de medicamentos (TACO)' };
    }
    if (tc === 'CONSULTA' && ac.startsWith('CONSEJERIA')) {
      return { targetKey: 'ACT_25', equivLabel: '[#25] Consejería en salud' };
    }
    if (tc === 'CONSULTA NIVEL ESPECIALIDAD' && ac.startsWith('CONSULTA')) {
      return { targetKey: 'ACT_1', equivLabel: '[#1] Consulta Nueva Presencial (ESPECIALIDADES)' };
    }
    if (tc === 'CONSULTA' && (ac.startsWith('CONSULTA DE ENFERMERIA') || ac === 'CONSULTA EXAMEN DE MEDICINA PREVENTIVA')) {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
    if (tc === 'CONTROL NIVEL ESPECIALIDAD' || tc === 'CONTROL' || tc === 'CONTROL - OTRO LUGAR') {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
  }

  // --- ASISTENTE SOCIAL ---
  if (prof === 'Asistente Social') {
    if ((tc === 'CONSULTA' && ac.includes('CONSULTA SOCIAL')) || (tc === 'CONSULTA NIVEL ESPECIALIDAD' && ac === 'CONSULTA') || (tc === 'CONTROL NIVEL ESPECIALIDAD' && ac === 'CONTROL')) {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
  }

  // --- NUTRICIONISTA ---
  if (prof === 'Nutricionista') {
    if (tc === 'CONTROL NIVEL ESPECIALIDAD' || tc === 'CONTROL') {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
    if (tc === 'CONSULTA NIVEL ESPECIALIDAD' || tc === 'CONSULTA') {
      return { targetKey: 'ACT_1', equivLabel: '[#1] Consulta Nueva Presencial (ESPECIALIDADES)' };
    }
  }

  // --- FONOAUDIÓLOGO ---
  if (prof === 'Fonoaudiólogo(a)') {
    if (['CONSULTA', 'CONSULTA NIVEL ESPECIALIDAD', 'CONTROL', 'CONTROL NIVEL ESPECIALIDAD'].includes(tc)) {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
  }

  // --- PSICÓLOGO ---
  if (prof === 'Psicólogo(a) Clínica') {
    if (tc === 'CONSULTA' && ac === 'CONSULTA PSICOLOGICA') {
      return { targetKey: 'ACT_2', equivLabel: '[#2] Consulta Control Presencial (ESPECIALIDADES)' };
    }
    if (tc === 'ESCALA') {
      return { targetKey: 'ACT_159', equivLabel: '[#159] Psicodiagnóstico' };
    }
    if (tc === 'CONSEJERIA') {
      return { targetKey: 'ACT_25', equivLabel: '[#25] Consejería en salud' };
    }
  }

  // --- TERAPEUTA OCUPACIONAL ---
  if (prof === 'Terapeuta Ocupacional') {
    if (tc === 'ESCALA') {
      return { targetKey: 'ACT_29', equivLabel: '[#29] Evaluación inicial PRESENCIAL / Escala Discapacidad' };
    }
    if ((tc === 'GESTION Y REUNIONES (NO REM)' || tc === 'ATENCIONES DE ESPECIALIDADES') && ac.includes('ANALISIS DE CASO')) {
      return { targetKey: 'ACT_231', equivLabel: '[#231] Gestión de Casos SM' };
    }
    if (tc === 'CONTROL NIVEL ESPECIALIDAD') {
      return { targetKey: 'GRP_CTRL_SM', equivLabel: '[#211/#256] Consulta Control Salud Mental' };
    }
  }

  // --- FALLBACK GENERAL ---
  if (tc === 'ATENCIONES DE ESPECIALIDADES' && ac === 'ANALISIS DE CASOS') {
    return { targetKey: null, equivLabel: 'Análisis de Casos CPIA (sin equivalente directo)' };
  }
  if (tc === 'CONSEJERIA') {
    return { targetKey: 'ACT_25', equivLabel: '[#25] Consejería en salud' };
  }
  if (tc === 'CONSULTA' && ac === 'CONSULTA ABREVIADA') {
    return { targetKey: 'ACT_11', equivLabel: '[#11] Consulta Abreviada no Médica' };
  }
  if (tc === 'GESTION Y REUNIONES (NO REM)') {
    return { targetKey: 'ACT_23', equivLabel: '[#23] Otras Actividades No Clínicas (NO REM)' };
  }

  return { targetKey: null, equivLabel: 'Sin equivalente homologado aún' };
}

function classifyAct(prof, act) {
  if (act.rr !== 'R') return 'NR';
  const ck = getProgCanonKey(prof, act);
  if (!ck) return 'SIN_RUP_APS';
  return 'HOMOLOGADA';
}

const ESTADO_META = {
  HOMOLOGADA:  { label: 'Evaluable en RCE Profesionales', color: '#059669', bg: '#d1fae5', border: '#6ee7b7' },
  SIN_RUP_APS: { label: 'No mide por RCE / REDCap', color: '#b45309', bg: '#fef3c7', border: '#fcd34d' },
  NR:          { label: 'No Requiere Rendimiento (NR)', color: '#4f46e5', bg: '#e0e7ff', border: '#a5b4fc' },
};

const SOURCE_BADGE_META = {
  REDCAP_RX:        { label: 'Evaluable en REDCap Radiografías', color: '#0369a1', bg: '#e0f2fe', border: '#7dd3fc' },
  REDCAP_TAC:       { label: 'Evaluable en REDCap TAC', color: '#0f766e', bg: '#ccfbf1', border: '#5eead4' },
  REDCAP_MG:        { label: 'Evaluable en REDCap Mamografías', color: '#be185d', bg: '#fce7f3', border: '#f9a8d4' },
  RCE_REDCAP_REHAB: { label: 'Evaluable en RCE + REDCap Rehab.', color: '#047857', bg: '#d1fae5', border: '#6ee7b7' },
};

function getActBadgeMeta(a) {
  if (a.estado === 'HOMOLOGADA' && a.sourceType && SOURCE_BADGE_META[a.sourceType]) {
    return SOURCE_BADGE_META[a.sourceType];
  }
  return ESTADO_META[a.estado] || ESTADO_META.SIN_RUP_APS;
}

function semaforoColor(pct) {
  if (pct === null || pct === undefined) return { color: '#64748b', bg: '#f1f5f9', label: 'Sin meta' };
  if (pct >= 100) return { color: '#059669', bg: '#d1fae5', label: 'Cumple (≥100%)' };
  if (pct >= 80)  return { color: '#0284c7', bg: '#e0f2fe', label: 'En rango (80-99%)' };
  if (pct >= 50)  return { color: '#d97706', bg: '#fef3c7', label: 'Bajo (50-79%)' };
  return { color: '#dc2626', bg: '#fee2e2', label: 'Crítico (<50%)' };
}

const GROUP_DISPLAY = {
  GRP_CTRL_SM: {
    actividad: 'Consulta Control Salud Mental (Resumen #211 / #256)',
    tipoActRCE: 'SALUD MENTAL ESPECIALIDAD',
    grupoRCE: 'CONTROL',
    subActRCE: 'CONTROL SALUD MENTAL ESPECIALIDAD',
  },
  GRP_AT_FARM: {
    actividad: 'Atención Farmacéutica (Resumen #201–#206)',
    tipoActRCE: 'ATENCION FARMACEUTICA (NIVEL HOSPITALARIO)',
    grupoRCE: 'CONCILIACION / REVISION / EDUCACION / SEGUIMIENTO',
    subActRCE: 'ATENCION ABIERTA / ATENCION CERRADA',
  },
  GRP_FARMVIG: {
    actividad: 'Farmacovigilancia — Notificación RAM / Eventos (Resumen #229/#230)',
    tipoActRCE: 'FARMACOVIGILANCIA (NIVEL HOSPITALARIO)',
    grupoRCE: 'REPORTE RAM / EVENTOS ADVERSOS',
    subActRCE: 'ATENCION ABIERTA / ATENCION CERRADA',
  },
  GRP_CURACIONES: {
    actividad: 'Curaciones Enfermería — Ingreso y Control (Resumen #219 / #220)',
    tipoActRCE: 'CONSULTA (PRESTACIONES)',
    grupoRCE: 'CONSULTA DE PROFESIONALES NO MEDICOS',
    subActRCE: 'CURACION SIMPLE / COMPLICADA / AVANZADA',
  },
  GRP_CONS_SM: {
    actividad: 'Consultoría / Teleconsultoría Salud Mental (Resumen #105 / #106)',
    tipoActRCE: 'SALUD MENTAL ESPECIALIDAD',
    grupoRCE: 'CONSULTORIA DE SALUD MENTAL',
    subActRCE: 'CONSULTORIA / TELECONSULTORIA SM OTORGADA',
  },
  REDCAP_ANGIOTC_ABIERTA: {
    actividad: 'Realización de exámenes por Tomografía Computada (AngioTC)',
    tipoActRCE: 'REDCap TAC',
    grupoRCE: 'Atención Abierta',
    subActRCE: 'Tomografía Computada AngioTC',
  },
};

async function fetchGzOrJson(gzPath, jsonPath) {
  try {
    const resGz = await fetch(`${gzPath}?${Date.now()}`);
    if (resGz.ok && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      return await new Response(resGz.body.pipeThrough(ds)).json();
    }
  } catch (_) {}
  const res = await fetch(`${jsonPath}?${Date.now()}`);
  if (!res.ok) throw new Error(`No se pudo cargar ${jsonPath}`);
  return await res.json();
}

export default function EvaluacionProgramacionProfesionales({
  programacionProfesionales,
  profesionColors = {},
  searchGrp = '',
  setSearchGrp,
  searchProf = '',
  setSearchProf,
  filterProceso = 'todos',
  setFilterProceso,
  availableProcesos = [],
  filterRR = 'todos',
  setFilterRR,
}) {
  const [rupData, setRupData] = useState(null);
  const [rxData, setRxData] = useState(null);
  const [tacData, setTacData] = useState(null);
  const [mgData, setMgData] = useState(null);
  const [rehabData, setRehabData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Controles de evaluación (idénticos al panel de Médicos Especialistas)
  const [periodo, setPeriodo] = useState('anual'); // 'anual' | 's1' | 's2'
  const [modoMeta, setModoMeta] = useState('completa'); // 'completa' | 'devengada'
  const [filterEstados, setFilterEstados] = useState([]); // [] = Todas
  const [filterActKeys, setFilterActKeys] = useState([]); // [] = Todas
  const [includeComprasServicio, setIncludeComprasServicio] = useState(false);
  const [selectedProfDetail, setSelectedProfDetail] = useState(null);
  const [focusedGrp, setFocusedGrp] = useState(null);
  const [focusedProf, setFocusedProf] = useState(null);

  // Carga en paralelo del caché RCE Profesionales, REDCap Imagenología (RX, TAC, MG) y REDCap Rehabilitación (Kinesiólogos)
  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [rce, rx, tac, mg, rehab] = await Promise.all([
          fetchGzOrJson('data/profesionales_aps_cached.json.gz', 'data/profesionales_aps_cached.json'),
          fetchGzOrJson('data/radiology_cached.json.gz', 'data/radiology_cached.json').catch(() => null),
          fetchGzOrJson('data/tac_cached.json.gz', 'data/tac_cached.json').catch(() => null),
          fetchGzOrJson('data/mammography_cached.json.gz', 'data/mammography_cached.json').catch(() => null),
          fetchGzOrJson('data/rehabilitacion_kinesiologos_cached.json.gz', 'data/rehabilitacion_kinesiologos_cached.json').catch(() => null),
        ]);
        if (mounted) {
          setRupData(rce);
          setRxData(rx);
          setTacData(tac);
          setMgData(mg);
          setRehabData(rehab);
        }
      } catch (e) {
        if (mounted) setError(e.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => { mounted = false; };
  }, []);

  // Registros RUP APS 2026 filtrados por período y modalidad institucional/compras
  const rup2026 = useMemo(() => {
    const recs = Array.isArray(rupData) ? rupData : (rupData?.records || []);
    let maxDate = '2026-01-01';
    const out = [];
    let comprasExcluidas = 0;
    for (const r of recs) {
      const f = String(r.fecha_atencion || '');
      if (!f.startsWith('2026-')) continue;
      if (f > maxDate) maxDate = f;
      const mes = parseInt(f.substring(5, 7), 10);
      if (periodo === 's1' && mes > 6) continue;
      if (periodo === 's2' && mes < 7) continue;
      if (!AG_TO_PROF[r.agrupacion]) continue;
      if (!includeComprasServicio && isCompraPoliclinico(r.policlinico)) {
        if (r.estado_atencion === 'SE PRESENTO' || r.estado_hora === 'EJECUTADA') comprasExcluidas++;
        continue;
      }
      out.push(r);
    }
    return { records: out, maxDate, comprasExcluidas, lastUpdated: rupData?.lastUpdated };
  }, [rupData, periodo, includeComprasServicio]);

  // Procesamiento REDCap Imagenología 2026 (Radiografías, TAC, Mamografías) discriminado por procedencia y emparejado por nombre para Tecnólogos Médicos
  const redcapImg2026 = useMemo(() => {
    const tmGrp = programacionProfesionales.find(g => g.nombre === 'Tecnólogo(a) Médico(a)');
    const matchTm = buildTmNameMatcher(tmGrp?.profesionales || []);
    const items = []; // { pKey, targetKey, tipo, grupo, sub, equivLabel, isEjec, isNsp, count }
    let maxDate = '';
    let totalEjecExams = 0;
    let comprasExcluidas = 0;
    let otrosFuncionariosRx = 0;
    let unprogrammedTmExams = 0;

    const inPeriod = (f) => {
      if (!f || !f.startsWith('2026-')) return false;
      const mes = parseInt(f.substring(5, 7), 10);
      if (periodo === 's1' && mes > 6) return false;
      if (periodo === 's2' && mes < 7) return false;
      if (f > maxDate) maxDate = f;
      return true;
    };

    // 1. Radiografías (REDCap Radiografías)
    const rxRecs = Array.isArray(rxData) ? rxData : (rxData?.records || []);
    const RX_COLS = [
      'descripci_n_del_ex_men', 'descripci_n_del_ex_men_2', 'descripci_n_del_ex_men_3',
      'descripci_n_del_ex_men_4', 'descripci_n_del_ex_men_5', 'descripci_n_del_ex_men_6',
      'descripci_n_del_ex_men_7', 'descripci_n_del_ex_men_8', 'descripci_n_del_ex_men_9',
      'descripci_n_del_ex_men_10',
    ];
    for (const r of rxRecs) {
      const f = String(r.fecha_de_atenci_n || '');
      if (!inPeriod(f)) continue;
      const est = norm(r.estado_de_atenci_n);
      const isNsp = est.includes('NO SE PRESENT') || est.includes('NSP');
      const isEjec = !isNsp && est.includes('SE PRESENTO');
      if (!isEjec && !isNsp) continue;

      const exams = RX_COLS.map(c => String(r[c] || '').trim()).filter(Boolean);
      const exList = exams.length > 0 ? exams : ['RADIOGRAFIA'];

      if (isEjec && !includeComprasServicio && !isRedcapInstitucional(r.modalidad_de_atenci_n)) {
        comprasExcluidas += exList.length;
        continue;
      }

      const rawFunc = String(r.funcionario_que_atiende || '').trim();
      if (norm(rawFunc).includes('OTROS FUNCIONARIOS')) {
        if (isEjec) otrosFuncionariosRx += exList.length;
        continue;
      }
      const pKey = matchTm(rawFunc);
      if (!pKey) {
        if (isEjec) unprogrammedTmExams += exList.length;
        continue;
      }

      const proc = mapRedcapProcedencia(r.procedencia_de_derivaci_n);
      for (const ex of exList) {
        const nex = norm(ex);
        const isPab = /0401064|FLUOROSCOP|INTRAOPERATORI|PABELLON/.test(nex);
        const targetKey = isPab ? 'REDCAP_RX_PABELLON' : `REDCAP_RX_${proc.code}`;
        const sub = isPab ? '0401064 Apoyo fluoroscópico en Pabellón (RX)' : 'Radiología Simple (RX)';
        const equivLabel = isPab
          ? '[#312] Apoyo imagenológico en Pabellón (RX)'
          : proc.code === 'URG'
            ? '[#360] Realización de exámenes de Radiología Simple (RX) Ur.'
            : proc.code === 'CERRADA'
              ? '[#354] Realización de exámenes de Radiología Simple (RX) C.'
              : '[#306] Realización de exámenes de Radiología Simple (RX)';
        items.push({ pKey, targetKey, tipo: 'REDCap Radiografías', grupo: proc.label, sub, equivLabel, isEjec, isNsp, count: 1 });
        if (isEjec) totalEjecExams += 1;
      }
    }

    // 2. TAC y AngioTC (REDCap TAC)
    const tacRecs = Array.isArray(tacData) ? tacData : (tacData?.records || []);
    const TAC_COLS = [
      'descripci_n_del_ex_men', 'descripci_n_del_ex_men_2',
      'descripci_n_del_ex_men_3', 'descripci_n_del_ex_men_4',
    ];
    for (const r of tacRecs) {
      const f = String(r.fecha_de_atenci_n || '');
      if (!inPeriod(f)) continue;
      const est = norm(r.estado_de_atenci_n);
      const isNsp = est.includes('NO SE PRESENT') || est.includes('NSP');
      const isEjec = !isNsp && est.includes('SE PRESENTO');
      if (!isEjec && !isNsp) continue;

      const exams = TAC_COLS.map(c => String(r[c] || '').trim()).filter(Boolean);
      const exList = exams.length > 0 ? exams : ['TOMOGRAFIA COMPUTADA'];

      if (isEjec && !includeComprasServicio && !isRedcapInstitucional(r.modalidad_de_atenci_n)) {
        comprasExcluidas += exList.length;
        continue;
      }

      const pKey = matchTm(r.funcionario_que_atiende);
      if (!pKey) {
        if (isEjec) unprogrammedTmExams += exList.length;
        continue;
      }

      const proc = mapRedcapProcedencia(r.procedencia_de_derivaci_n);
      for (const ex of exList) {
        const isAngio = norm(ex).includes('ANGIO');
        const targetKey = isAngio ? `REDCAP_ANGIOTC_${proc.code}` : `REDCAP_TAC_${proc.code}`;
        const sub = isAngio ? 'Tomografía Computada (AngioTC)' : 'Tomografía Computada (TC)';
        const equivLabel = isAngio
          ? (proc.code === 'URG'
              ? '[#363] Realización de exámenes por Tomografía Computada (AngioTC) Ur.'
              : proc.code === 'CERRADA'
                ? '[#357] Realización de exámenes por Tomografía Computada (AngioTC) C.'
                : '[#307] Realización de exámenes por Tomografía Computada (AngioTC)')
          : (proc.code === 'URG'
              ? '[#362] Realización de exámenes por Tomografía Computada (TC) Ur.'
              : proc.code === 'CERRADA'
                ? '[#356] Realización de exámenes por Tomografía Computada (TC) C.'
                : '[#311] Realización de exámenes por Tomografía Computada (TC)');
        items.push({ pKey, targetKey, tipo: 'REDCap TAC', grupo: proc.label, sub, equivLabel, isEjec, isNsp, count: 1 });
        if (isEjec) totalEjecExams += 1;
      }
    }

    // 3. Mamografías y Estereotaxia (REDCap Mamografías)
    const mgRecs = Array.isArray(mgData) ? mgData : (mgData?.records || []);
    for (const r of mgRecs) {
      const f = String(r.fecha_de_atenci_n || '');
      if (!inPeriod(f)) continue;
      const est = norm(r.estado_de_atenci_n);
      const isNsp = est.includes('NO SE PRESENT') || est.includes('NSP');
      const isEjec = !isNsp && est.includes('SE PRESENTO');
      if (!isEjec && !isNsp) continue;

      const selectedSlots = [];
      for (let i = 1; i <= 9; i++) {
        const v = String(r[`descripci_n_del_ex_men___${i}`] || '').trim();
        if (v === 'Seleccionados' || v === '1') selectedSlots.push(i);
      }
      const slots = selectedSlots.length > 0 ? selectedSlots : [1];

      if (isEjec && !includeComprasServicio && !isRedcapInstitucional(r.modalidad_de_atenci_n)) {
        comprasExcluidas += slots.length;
        continue;
      }

      const pKey = matchTm(r.funcionario_que_atiende);
      if (!pKey) {
        if (isEjec) unprogrammedTmExams += slots.length;
        continue;
      }

      const proc = mapRedcapProcedencia(r.procedencia_de_derivaci_n);
      for (const slot of slots) {
        const isBiopsia = slot === 8;
        const targetKey = isBiopsia ? 'REDCAP_MG_BIOPSIA' : 'REDCAP_MG_ABIERTA';
        const sub = isBiopsia ? 'Biopsia Core / Estereotáxica (MG)' : 'Mamografía (MG)';
        const equivLabel = isBiopsia
          ? '[#313] Imagenología Biopsia por Estereotaxia (MG)'
          : '[#309] Realización de exámenes de Mamografía (MG)';
        items.push({ pKey, targetKey, tipo: 'REDCap Mamografías', grupo: proc.label, sub, equivLabel, isEjec, isNsp, count: 1 });
        if (isEjec) totalEjecExams += 1;
      }
    }

    return { items, maxDate, totalEjecExams, comprasExcluidas, otrosFuncionariosRx, unprogrammedTmExams };
  }, [programacionProfesionales, rxData, tacData, mgData, periodo, includeComprasServicio]);

  // Procesamiento REDCap Rehabilitación 2026 (Proyecto 81 - Kinesiólogos Urgencia y Atención Cerrada)
  const redcapRehab2026 = useMemo(() => {
    const kineGrp = programacionProfesionales.find(g => g.nombre === 'Kinesiólogo(a)');
    const matchKine = buildTmNameMatcher(kineGrp?.profesionales || []);
    const items = []; // { pKey, target, tipo, grupo, sub, count }
    let maxDate = '';
    let matchedAtenciones = 0;
    let totalActividades = 0;
    let unmatchedAtenciones = 0;

    const recs = Array.isArray(rehabData) ? rehabData : (rehabData?.records || []);
    for (const r of recs) {
      const rawF = String(r.fecha_de_atenci_n || '').trim();
      const f = rawF.substring(0, 10);
      if (!f.startsWith('2026-')) continue;
      const mes = parseInt(f.substring(5, 7), 10);
      if (periodo === 's1' && mes > 6) continue;
      if (periodo === 's2' && mes < 7) continue;
      if (f > maxDate) maxDate = f;

      const pKey = matchKine(r.profesional_que_atiende);
      if (!pKey) {
        unmatchedAtenciones += 1;
        continue;
      }

      matchedAtenciones += 1;
      const catLabel = String(r.categorizacion || '').trim() || 'Sin categorización';
      let checkedAny = false;
      for (const actDef of REHAB_REDCAP_ACTIVIDADES) {
        const val = String(r[actDef.field] || '').trim();
        if (val === 'Seleccionados' || val === 'Checked' || val === '1') {
          checkedAny = true;
          totalActividades += 1;
          items.push({
            pKey,
            target: actDef.target,
            tipo: 'REDCap Rehabilitación (Urgencia / Cerrada)',
            grupo: catLabel,
            sub: actDef.label,
            count: 1,
          });
        }
      }
      // Respaldo si algún registro vino sin casilla marcada
      if (!checkedAny) {
        totalActividades += 1;
        items.push({
          pKey,
          target: 'SESION',
          tipo: 'REDCap Rehabilitación (Urgencia / Cerrada)',
          grupo: catLabel,
          sub: 'Atención Kinesiológica (REDCap)',
          count: 1,
        });
      }
    }

    return { items, maxDate, matchedAtenciones, totalActividades, unmatchedAtenciones };
  }, [programacionProfesionales, rehabData, periodo]);

  // Factor de meta devengada según fecha máxima de atención RUP APS 2026
  const factorDevengado = useMemo(() => {
    if (modoMeta === 'completa') return 1;
    const maxD = new Date(rup2026.maxDate + 'T00:00:00');
    if (isNaN(maxD)) return 1;
    const start = periodo === 's2' ? new Date('2026-07-01T00:00:00') : new Date('2026-01-01T00:00:00');
    const end = periodo === 's1' ? new Date('2026-06-30T00:00:00') : new Date('2026-12-31T00:00:00');
    if (maxD >= end) return 1;
    if (maxD <= start) return 0;
    const totalDays = (end - start) / 86400000 + 1;
    const elapsedDays = (maxD - start) / 86400000 + 1;
    return Math.min(1, Math.max(0.05, elapsedDays / totalDays));
  }, [modoMeta, rup2026.maxDate, periodo]);

  // Catálogo de actividades para MultiSelectSearch
  const catalogoActividades = useMemo(() => {
    const map = new Map();
    programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación').forEach(g =>
      g.profesionales.forEach(p => p.actividades.forEach(a => {
        const k = `${a.id}|${norm(a.actividad)}`;
        if (!map.has(k)) {
          const estado = classifyAct(g.nombre, a);
          map.set(k, {
            key: k,
            id: a.id,
            actividad: a.actividad,
            estado,
            tipoRCE: a.glosa?.tipoActRCE || '',
            grupoRCE: a.glosa?.grupoRCE || '',
            subRCE: a.glosa?.subActRCE || '',
          });
        }
      }))
    );
    return [...map.values()].sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
  }, [programacionProfesionales]);

  // Motor de cruce Planilla No Médicos (S1+S2 por RUT) <-> RUP APS 2026
  const evalModel = useMemo(() => {
    // 1. Mapa de claves programadas por (Profesión + RUT/Nombre) para desambiguar reglas #15/#31, #80/#9, #79/#115/#117, Enfermería prestaciones
    const profProgKeySets = new Map(); // `${grp}||${pKey}` -> Set(canonKey)
    const tokenToPKeyByGrp = new Map(); // `${grp}||${sortedTokens}` -> pKey
    const rutsByGrp = new Map();        // `${grp}` -> Set(rut)

    const validGroups = programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación');

    for (const g of validGroups) {
      if (!rutsByGrp.has(g.nombre)) rutsByGrp.set(g.nombre, new Set());
      for (const p of g.profesionales) {
        const rut = stripRut(p.rut);
        const pKey = rut || norm(p.nombre);
        if (rut) rutsByGrp.get(g.nombre).add(rut);
        const tKey = `${g.nombre}||${norm(p.nombre).split(' ').sort().join('|')}`;
        tokenToPKeyByGrp.set(tKey, pKey);

        const kSet = new Set();
        for (const a of p.actividades) {
          if (classifyAct(g.nombre, a) !== 'HOMOLOGADA') continue;
          const ck = getProgCanonKey(g.nombre, a);
          if (ck) kSet.add(ck);
        }
        profProgKeySets.set(`${g.nombre}||${pKey}`, kSet);
      }
    }

    const resolveProfKey = (grpName, r) => {
      const rut = stripRut(r.profesional_rut);
      if (rut && rutsByGrp.get(grpName)?.has(rut)) return rut;
      const nr = norm(r.profesional_nombre);
      if (!nr) return null;
      const tKey = `${grpName}||${nr.split(' ').sort().join('|')}`;
      return tokenToPKeyByGrp.get(tKey) || null;
    };

    // 2. Indexar producción RUP APS 2026 por `${grp}||${pKey}||${targetKey}` y desglose real por profesional
    const profKeyStats = new Map(); // `${grp}||${pKey}||${targetKey}` -> { ejec, nsp, asig }
    const profRealMap = new Map();  // `${grp}||${pKey}` -> Map(exactLabel -> { tipo, sub, policlinicos, ejec, nsp, asig, targetKey, equivLabel, isMedComp })
    const profNspTotal = new Map(); // `${grp}||${pKey}` -> nspTotal
    const profPrestExtras = new Map(); // `${grp}||${pKey}` -> { curaciones, educacion }

    const addKeyStat = (grpName, pKey, tKey, isEjec, isNsp, isAsig) => {
      const fullK = `${grpName}||${pKey}||${tKey}`;
      if (!profKeyStats.has(fullK)) profKeyStats.set(fullK, { ejec: 0, nsp: 0, asig: 0 });
      const st = profKeyStats.get(fullK);
      if (isEjec) st.ejec += 1;
      else if (isNsp) st.nsp += 1;
      else if (isAsig) st.asig += 1;
    };

    for (const r of rup2026.records) {
      const grpName = AG_TO_PROF[r.agrupacion];
      if (!grpName) continue;
      const pKey = resolveProfKey(grpName, r);
      if (!pKey) continue;

      const estH = norm(r.estado_hora);
      const estA = norm(r.estado_atencion);
      const isEjec = estA === 'SE PRESENTO' || estH === 'EJECUTADA';
      const isNsp = estH === 'NO SE PRESENTO' || estA === 'NO SE PRESENTO';
      const isAsig = estH === 'ASIGNADA' && !isEjec && !isNsp;

      const pk = `${grpName}||${pKey}`;
      if (isNsp) {
        profNspTotal.set(pk, (profNspTotal.get(pk) || 0) + 1);
      }

      const tc = norm(r.tipo_consulta);
      const ac = norm(r.actividad);
      const pProgSet = profProgKeySets.get(pk);
      const mapped = mapRupKeyToProg(grpName, tc, ac, pProgSet);

      if (!profRealMap.has(pk)) profRealMap.set(pk, new Map());
      const rMap = profRealMap.get(pk);
      const exactLabel = `${r.tipo_consulta || '(Sin Tipo)'} | ${r.grupo_actividad || '(Sin Actividad)'} | ${r.actividad || '(Sin Sub-Actividad)'}`;
      if (!rMap.has(exactLabel)) {
        rMap.set(exactLabel, {
          tipo: r.tipo_consulta || '—',
          grupo: r.grupo_actividad || '—',
          sub: r.actividad || '—',
          policlinicos: new Set(),
          ejec: 0,
          nsp: 0,
          asig: 0,
          targetKey: mapped.targetKey,
          equivLabel: mapped.equivLabel,
          isMedComp: !!mapped.isMedComp,
          isAdminEgreso: !!mapped.isAdminEgreso,
        });
      }
      const entry = rMap.get(exactLabel);
      if (r.policlinico) entry.policlinicos.add(r.policlinico);
      if (isEjec) entry.ejec += 1;
      else if (isNsp) entry.nsp += 1;
      else if (isAsig) entry.asig += 1;

      if (mapped.targetKey) {
        addKeyStat(grpName, pKey, mapped.targetKey, isEjec, isNsp, isAsig);
      }

      // Regla 1 (Enfermería): además de #2 Consulta de Enfermería, contar Curaciones (#219/#220) y Educación Individual (#15) desde prestaciones si el profesional las tiene programadas (RR=R)
      if (grpName === 'Enfermero(a)' && isEjec && pProgSet) {
        const prests = Array.isArray(r.prestaciones)
          ? r.prestaciones
          : (r.prestacion_1 ? [r.prestacion_1] : []);
        for (const rawP of prests) {
          const np = norm(rawP);
          if (mapped.targetKey !== 'GRP_CURACIONES' && pProgSet.has('GRP_CURACIONES') && np.includes('CURACION')) {
            addKeyStat(grpName, pKey, 'GRP_CURACIONES', true, false, false);
            if (!profPrestExtras.has(pk)) profPrestExtras.set(pk, { curaciones: 0, educacion: 0 });
            profPrestExtras.get(pk).curaciones += 1;
          }
          if (mapped.targetKey !== 'ACT_15' && pProgSet.has('ACT_15') && np === 'EDUCACION INDIVIDUAL') {
            addKeyStat(grpName, pKey, 'ACT_15', true, false, false);
            if (!profPrestExtras.has(pk)) profPrestExtras.set(pk, { curaciones: 0, educacion: 0 });
            profPrestExtras.get(pk).educacion += 1;
          }
        }
      }
    }

    // 2b. Indexar producción REDCap Imagenología 2026 (RX, TAC, Mamografías) para Tecnólogo(a) Médico(a)
    const TM_GRP = 'Tecnólogo(a) Médico(a)';
    for (const item of redcapImg2026.items) {
      const pk = `${TM_GRP}||${item.pKey}`;
      if (item.isNsp) {
        profNspTotal.set(pk, (profNspTotal.get(pk) || 0) + item.count);
      }
      addKeyStat(TM_GRP, item.pKey, item.targetKey, item.isEjec, item.isNsp, false);

      if (!profRealMap.has(pk)) profRealMap.set(pk, new Map());
      const rMap = profRealMap.get(pk);
      const exactLabel = `${item.tipo} | ${item.grupo} | ${item.sub}`;
      if (!rMap.has(exactLabel)) {
        rMap.set(exactLabel, {
          tipo: item.tipo,
          grupo: item.grupo,
          sub: item.sub,
          policlinicos: new Set(['Imagenología REDCap']),
          ejec: 0,
          nsp: 0,
          asig: 0,
          targetKey: item.targetKey,
          equivLabel: item.equivLabel,
          isMedComp: false,
          isAdminEgreso: false,
        });
      }
      const entry = rMap.get(exactLabel);
      if (item.isEjec) entry.ejec += item.count;
      else if (item.isNsp) entry.nsp += item.count;
    }

    // 2c. Indexar producción REDCap Rehabilitación 2026 (Proyecto 81) sumada a Kinesiólogo(a)
    const KINE_GRP = 'Kinesiólogo(a)';
    for (const item of redcapRehab2026.items) {
      const pk = `${KINE_GRP}||${item.pKey}`;
      const pProgSet = profProgKeySets.get(pk);
      let targetKey = 'ACT_31';
      let equivLabel = '[#31] Sesiones de Rehabilitación PRESENCIAL (REDCap Rehab.)';
      if (item.target === 'EVAL') {
        targetKey = 'ACT_29';
        equivLabel = '[#29] Evaluación inicial PRESENCIAL (REDCap Rehab.)';
      } else if (item.target === 'EDUC') {
        if (pProgSet && pProgSet.has('ACT_15')) {
          targetKey = 'ACT_15';
          equivLabel = '[#15] Educación Individual (REDCap Rehab.)';
        } else {
          targetKey = 'ACT_31';
          equivLabel = '[#31] Sesiones de Rehabilitación PRESENCIAL (Educación REDCap Rehab.)';
        }
      }

      addKeyStat(KINE_GRP, item.pKey, targetKey, true, false, false);

      if (!profRealMap.has(pk)) profRealMap.set(pk, new Map());
      const rMap = profRealMap.get(pk);
      const exactLabel = `${item.tipo} | ${item.grupo} | ${item.sub}`;
      if (!rMap.has(exactLabel)) {
        rMap.set(exactLabel, {
          tipo: item.tipo,
          grupo: item.grupo,
          sub: item.sub,
          policlinicos: new Set(['REDCap Rehabilitación (Proy. 81)']),
          ejec: 0,
          nsp: 0,
          asig: 0,
          targetKey,
          equivLabel,
          isMedComp: false,
          isAdminEgreso: false,
        });
      }
      rMap.get(exactLabel).ejec += item.count;
    }

    // 3. Evaluar cada Profesión -> Profesional -> Actividades
    const getMetaBase = (a) => {
      if (periodo === 's1') return a.prod1Sem || 0;
      if (periodo === 's2') return a.prod2Sem || 0;
      return (a.prod1Sem || 0) + (a.prod2Sem || 0);
    };

    const grupos = [];
    for (const grp of validGroups) {
      if (searchGrp.trim() && !grp.nombre.toLowerCase().includes(searchGrp.trim().toLowerCase())) {
        continue;
      }

      const profsEval = [];
      for (const prof of grp.profesionales) {
        if (searchProf.trim() && !matchesAllTokens(prof.nombre, searchProf)) {
          continue;
        }
        const rut = stripRut(prof.rut);
        const pKey = rut || norm(prof.nombre);
        const pk = `${grp.nombre}||${pKey}`;

        const rawActs = [];
        const matchedKeysForProf = new Set();

        for (const a of prof.actividades) {
          if (filterProceso !== 'todos' && a.proceso !== filterProceso) continue;
          if (filterRR !== 'todos' && a.rr !== filterRR) continue;
          const actCatKey = `${a.id}|${norm(a.actividad)}`;
          if (filterActKeys.length > 0 && !filterActKeys.includes(actCatKey)) continue;

          const estado = classifyAct(grp.nombre, a);
          if (filterEstados.length > 0 && !filterEstados.includes(estado)) continue;

          const canonKey = getProgCanonKey(grp.nombre, a);
          const sourceType = getProgSourceType(grp.nombre, a);
          const meta1Sem = a.prod1Sem || 0;
          const meta2Sem = a.prod2Sem || 0;
          const metaAnual = meta1Sem + meta2Sem;
          const metaPeriodo = getMetaBase(a);
          const metaEval = Math.round(metaPeriodo * factorDevengado);

          rawActs.push({
            ...a,
            estado,
            canonKey,
            sourceType,
            meta1Sem,
            meta2Sem,
            metaAnual,
            metaPeriodo,
            metaEval,
          });
        }

        if (rawActs.length === 0) continue;

        // Agrupar actividades que comparten canonKey (ej. #211+#256 Control SM, #201-#206 Atención Farmacéutica, #219+#220 Curaciones, o misma actividad en 2 procesos)
        const byCanon = new Map();
        const standaloneActs = [];

        for (const a of rawActs) {
          if (a.estado === 'HOMOLOGADA' && a.canonKey) {
            if (!byCanon.has(a.canonKey)) byCanon.set(a.canonKey, []);
            byCanon.get(a.canonKey).push(a);
          } else {
            standaloneActs.push({
              ...a,
              ejec: 0,
              nsp: 0,
              asig: 0,
              pct: null,
              brecha: null,
              subItems: null,
            });
          }
        }

        const actsEval = [];
        for (const [ck, items] of byCanon.entries()) {
          matchedKeysForProf.add(ck);
          const st = profKeyStats.get(`${pk}||${ck}`) || { ejec: 0, nsp: 0, asig: 0 };
          if (items.length === 1) {
            const a = items[0];
            actsEval.push({
              ...a,
              ejec: st.ejec,
              nsp: st.nsp,
              asig: st.asig,
              pct: a.metaEval > 0 ? (st.ejec / a.metaEval) * 100 : null,
              brecha: st.ejec - a.metaEval,
              subItems: null,
            });
          } else {
            const meta1Sem = items.reduce((s, x) => s + x.meta1Sem, 0);
            const meta2Sem = items.reduce((s, x) => s + x.meta2Sem, 0);
            const metaAnual = meta1Sem + meta2Sem;
            const metaPeriodo = items.reduce((s, x) => s + x.metaPeriodo, 0);
            const metaEval = Math.round(metaPeriodo * factorDevengado);
            const horas1Sem = items.reduce((s, x) => s + (x.horas1Sem || 0), 0);
            const horas2Sem = items.reduce((s, x) => s + (x.horas2Sem || 0), 0);
            const horas = items.reduce((s, x) => s + (x.horas || 0), 0);
            const grpDisp = GROUP_DISPLAY[ck];
            const first = items[0];
            const mergedSourceType = items.some(x => x.sourceType === 'RCE_REDCAP_REHAB')
              ? 'RCE_REDCAP_REHAB'
              : first.sourceType;
            actsEval.push({
              ...first,
              sourceType: mergedSourceType,
              id: items.map(x => x.id).filter((v, i, arr) => arr.indexOf(v) === i).join('/'),
              actividad: grpDisp ? grpDisp.actividad : `${first.actividad} (Resumen)`,
              glosa: grpDisp
                ? { ...(first.glosa || {}), tipoActRCE: grpDisp.tipoActRCE, grupoRCE: grpDisp.grupoRCE, subActRCE: grpDisp.subActRCE }
                : first.glosa,
              horas,
              horas1Sem,
              horas2Sem,
              meta1Sem,
              meta2Sem,
              metaAnual,
              metaPeriodo,
              metaEval,
              ejec: st.ejec,
              nsp: st.nsp,
              asig: st.asig,
              pct: metaEval > 0 ? (st.ejec / metaEval) * 100 : null,
              brecha: st.ejec - metaEval,
              subItems: items,
            });
          }
        }
        actsEval.push(...standaloneActs);
        actsEval.sort((a, b) => {
          const ord = { HOMOLOGADA: 0, SIN_RUP_APS: 1, NR: 2 };
          if (ord[a.estado] !== ord[b.estado]) return ord[a.estado] - ord[b.estado];
          return (b.metaEval || 0) - (a.metaEval || 0);
        });

        // Desglose real RUP APS 2026 de este profesional
        const realMap = profRealMap.get(pk);
        const realBreakdown = realMap
          ? [...realMap.values()].map(x => ({
              ...x,
              policlinicos: [...x.policlinicos].join(', '),
              isProgrammed: Boolean(x.targetKey && matchedKeysForProf.has(x.targetKey)),
            })).sort((a, b) => b.ejec - a.ejec)
          : [];

        const fueraProgEjec = realBreakdown.filter(x => !x.isProgrammed && x.ejec > 0).reduce((s, x) => s + x.ejec, 0);

        const homActs = actsEval.filter(a => a.estado === 'HOMOLOGADA');
        const meta1SemHom = homActs.reduce((s, a) => s + a.meta1Sem, 0);
        const meta2SemHom = homActs.reduce((s, a) => s + a.meta2Sem, 0);
        const metaEvalHom = homActs.reduce((s, a) => s + a.metaEval, 0);
        const ejecHom = homActs.reduce((s, a) => s + a.ejec, 0);
        const nspHom = homActs.reduce((s, a) => s + a.nsp, 0);
        const nspTotalProf = profNspTotal.get(pk) || nspHom;
        const pctHom = metaEvalHom > 0 ? (ejecHom / metaEvalHom) * 100 : null;
        const horasVisible = actsEval.reduce((s, a) => s + (a.horas || 0), 0);

        profsEval.push({
          nombre: prof.nombre,
          rut: prof.rut,
          profesion: grp.nombre,
          horas: horasVisible,
          meta1SemHom,
          meta2SemHom,
          metaEvalHom,
          ejecHom,
          nspHom,
          nspTotalProf,
          fueraProgEjec,
          pctHom,
          brechaHom: ejecHom - metaEvalHom,
          actividades: actsEval,
          realBreakdown,
          prestExtras: profPrestExtras.get(pk) || null,
        });
      }

      if (profsEval.length === 0) continue;

      const meta1SemHom = profsEval.reduce((s, p) => s + p.meta1SemHom, 0);
      const meta2SemHom = profsEval.reduce((s, p) => s + p.meta2SemHom, 0);
      const metaEvalHom = profsEval.reduce((s, p) => s + p.metaEvalHom, 0);
      const ejecHom = profsEval.reduce((s, p) => s + p.ejecHom, 0);
      const nspTotalGrp = profsEval.reduce((s, p) => s + p.nspTotalProf, 0);
      const fueraProgEjec = profsEval.reduce((s, p) => s + p.fueraProgEjec, 0);
      const horas = profsEval.reduce((s, p) => s + p.horas, 0);
      const pctHom = metaEvalHom > 0 ? (ejecHom / metaEvalHom) * 100 : null;

      grupos.push({
        nombre: grp.nombre,
        numProfesionales: profsEval.length,
        horas,
        meta1SemHom,
        meta2SemHom,
        metaEvalHom,
        ejecHom,
        nspTotalGrp,
        fueraProgEjec,
        pctHom,
        brechaHom: ejecHom - metaEvalHom,
        profesionales: profsEval,
      });
    }

    const totMeta1Hom = grupos.reduce((s, g) => s + g.meta1SemHom, 0);
    const totMeta2Hom = grupos.reduce((s, g) => s + g.meta2SemHom, 0);
    const totMetaEvalHom = grupos.reduce((s, g) => s + g.metaEvalHom, 0);
    const totEjecHom = grupos.reduce((s, g) => s + g.ejecHom, 0);
    const totNsp = grupos.reduce((s, g) => s + g.nspTotalGrp, 0);
    const totFueraProg = grupos.reduce((s, g) => s + g.fueraProgEjec, 0);
    const totPct = totMetaEvalHom > 0 ? (totEjecHom / totMetaEvalHom) * 100 : null;

    return {
      grupos,
      totMeta1Hom,
      totMeta2Hom,
      totMetaEvalHom,
      totEjecHom,
      totNsp,
      totFueraProg,
      totPct,
    };
  }, [
    programacionProfesionales,
    rup2026.records,
    redcapImg2026.items,
    redcapRehab2026.items,
    searchGrp,
    searchProf,
    filterProceso,
    filterRR,
    filterEstados,
    filterActKeys,
    periodo,
    factorDevengado,
  ]);

  if (loading) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
        Cargando producción RCE Profesionales 2026 para evaluación...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ margin: '24px 40px', padding: '20px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#991b1b' }}>
        Error al cargar producción RCE Profesionales: {error}
      </div>
    );
  }

  const gSem = semaforoColor(evalModel.totPct);
  const totalGruposBase = programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación').length;

  return (
    <div style={{ margin: '20px 40px 0', paddingBottom: '60px' }}>
      {/* Barra superior de criterios de evaluación */}
      <div style={{
        background: 'white', border: '1px solid #e2e8f0', borderRadius: '16px',
        padding: '18px 22px', marginBottom: '18px', boxShadow: '0 4px 14px rgba(15,23,42,0.04)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                Evaluación Programación vs. Producción RCE Profesionales 2026
              </span>
              <span style={{
                fontSize: '0.74rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px',
                background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0'
              }}>
                RCE Profesionales al {rup2026.maxDate} · {fmt(rup2026.records.length)} subactividades
              </span>
              {redcapImg2026.maxDate && (
                <span style={{
                  fontSize: '0.74rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px',
                  background: '#e0f2fe', color: '#0369a1', border: '1px solid #7dd3fc'
                }} title="Tecnólogos Médicos: Radiografías, TAC y Mamografías cruzadas por similitud de nombre y procedencia (Urgencia, Atención Cerrada, Atención Abierta).">
                  REDCap Imagenología (RX/TAC/MG) al {redcapImg2026.maxDate} · {fmt(redcapImg2026.totalEjecExams)} exámenes TM
                </span>
              )}
              {redcapRehab2026.maxDate && (
                <span style={{
                  fontSize: '0.74rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px',
                  background: '#d1fae5', color: '#047857', border: '1px solid #6ee7b7'
                }} title={`Kinesiólogos Urgencia y Atención Cerrada (REDCap Proyecto 81): ${fmt(redcapRehab2026.matchedAtenciones)} atenciones emparejadas (${fmt(redcapRehab2026.totalActividades)} actividades) + ${fmt(redcapRehab2026.unmatchedAtenciones)} atenciones de profesionales fuera de la planilla 2026.`}>
                  REDCap Rehabilitación (Kinesiólogos) al {redcapRehab2026.maxDate} · {fmt(redcapRehab2026.totalActividades)} actividades ({fmt(redcapRehab2026.matchedAtenciones)} at.)
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
              <strong>1° Sem:</strong> Reprogramación marzo 2026 · <strong>2° Sem:</strong> Reprogramación junio 2026 · <strong>Cruce:</strong> por RUN en RCE Profesionales y por similitud de nombre en REDCap Imagenología TM y REDCap Rehabilitación Kinesiólogos
            </div>
          </div>

          {/* Controles de Período y Meta */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              {[
                { id: 'anual', label: 'Año 2026 (1°+2° Sem)' },
                { id: 's1', label: '1° Sem (Ene-Jun)' },
                { id: 's2', label: '2° Sem (Jul-Dic)' },
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setPeriodo(p.id)}
                  style={{
                    padding: '6px 12px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                    fontSize: '0.76rem', fontWeight: 700,
                    background: periodo === p.id ? '#0369a1' : 'transparent',
                    color: periodo === p.id ? 'white' : '#475569'
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              {[
                { id: 'completa', label: 'Meta Completa (100%)' },
                { id: 'devengada', label: `Meta Devengada al ${rup2026.maxDate} (${Math.round(factorDevengado * 100)}%)` },
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => setModoMeta(m.id)}
                  style={{
                    padding: '6px 12px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                    fontSize: '0.76rem', fontWeight: 700,
                    background: modoMeta === m.id ? '#0284c7' : 'transparent',
                    color: modoMeta === m.id ? 'white' : '#475569'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Caja unificada de Filtros de Evaluación */}
        <div style={{
          marginTop: '14px', padding: '14px 16px',
          background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px',
          display: 'flex', flexDirection: 'column', gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <Filter size={13} color="#0284c7" /> Filtros de Evaluación
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
              Mostrando {evalModel.grupos.length} de {totalGruposBase} profesiones · {evalModel.grupos.reduce((s, g) => s + g.profesionales.length, 0)} profesionales
            </div>
          </div>

          {/* Fila A: Profesión, Profesional, R/NR y Proceso */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            {setSearchGrp && (
              <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '280px' }}>
                <input
                  placeholder="Buscar profesión..."
                  value={searchGrp}
                  onChange={e => setSearchGrp(e.target.value)}
                  style={{
                    width: '100%', padding: '7px 28px 7px 32px', borderRadius: '8px',
                    border: searchGrp.trim() ? '1px solid #0284c7' : '1px solid #cbd5e1',
                    fontSize: '0.78rem', outline: 'none', background: 'white', boxSizing: 'border-box'
                  }}
                />
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                {searchGrp && (
                  <button onClick={() => setSearchGrp('')} title="Limpiar" style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.95rem', lineHeight: 1 }}>×</button>
                )}
              </div>
            )}

            {setSearchProf && (
              <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '300px' }}>
                <input
                  placeholder="Buscar profesional (nombre o apellido)..."
                  value={searchProf}
                  onChange={e => setSearchProf(e.target.value)}
                  style={{
                    width: '100%', padding: '7px 28px 7px 32px', borderRadius: '8px',
                    border: searchProf.trim() ? '1px solid #0284c7' : '1px solid #cbd5e1',
                    fontSize: '0.78rem', outline: 'none', background: 'white', boxSizing: 'border-box'
                  }}
                />
                <Users size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: searchProf.trim() ? '#0284c7' : '#94a3b8' }} />
                {searchProf && (
                  <button onClick={() => setSearchProf('')} title="Limpiar" style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.95rem', lineHeight: 1 }}>×</button>
                )}
              </div>
            )}

            {setFilterRR && (
              <div
                style={{ display: 'flex', gap: '4px', background: 'white', padding: '3px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                title="Requiere Rendimiento (RR): Solo las actividades marcadas como ✓ R generan compromiso formal de producción evaluable."
              >
                {['todos', 'R', 'NR'].map(v => (
                  <button key={v} onClick={() => setFilterRR(v)} style={{
                    padding: '4px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                    fontSize: '0.74rem', fontWeight: 700,
                    background: filterRR === v ? '#0369a1' : 'transparent',
                    color: filterRR === v ? 'white' : '#64748b'
                  }}>
                    {v === 'todos' ? 'Todos' : v === 'R' ? '✓ Solo R ⓘ' : '— Solo NR'}
                  </button>
                ))}
              </div>
            )}

            {setFilterProceso && (
              <div style={{ display: 'flex', gap: '4px', background: 'white', padding: '3px', borderRadius: '8px', border: '1px solid #cbd5e1', flexWrap: 'wrap' }}>
                {['todos', ...availableProcesos].map(v => (
                  <button key={v} onClick={() => setFilterProceso(v)} style={{
                    padding: '4px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer',
                    fontSize: '0.74rem', fontWeight: 700,
                    background: filterProceso === v ? '#0284c7' : 'transparent',
                    color: filterProceso === v ? 'white' : '#64748b'
                  }}>
                    {v === 'todos' ? 'Todo proceso' : v}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Fila B: Estado actividad, Actividad (multi-select) y Compras de Servicio */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', paddingTop: '8px', borderTop: '1px dashed #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '280px', flex: '0 1 340px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>Estado actividad:</span>
              <div style={{ flex: 1 }}>
                <MultiSelectSearch
                  selectedValues={filterEstados}
                  onChange={setFilterEstados}
                  options={[
                    { value: 'HOMOLOGADA', label: '✓ Solo Evaluables (RCE Profesionales + REDCap Imagenología)' },
                    { value: 'SIN_RUP_APS', label: 'No mide por RCE / REDCap (Lab / Urg / Hosp)' },
                    { value: 'NR', label: 'No Requiere Rendimiento (NR)' },
                  ]}
                  placeholder="Todas las actividades"
                  searchPlaceholder="Buscar estado..."
                  minWidth="220px"
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '320px', flex: '1 1 400px', maxWidth: '560px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>Actividad:</span>
              <div style={{ flex: 1 }}>
                <MultiSelectSearch
                  selectedValues={filterActKeys}
                  onChange={setFilterActKeys}
                  options={catalogoActividades.map(c => ({
                    value: c.key,
                    label: `[${c.id}] ${c.actividad} ${c.tipoRCE ? `→ ${[c.tipoRCE, c.grupoRCE, c.subRCE].filter(Boolean).join(' › ')}` : `(${ESTADO_META[c.estado]?.label})`}`,
                  }))}
                  placeholder={`Todas las actividades (${catalogoActividades.length})`}
                  searchPlaceholder="Buscar actividad por nombre, código o RCE Profesionales..."
                  minWidth="280px"
                />
              </div>
            </div>

            <label style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem',
              color: '#334155', fontWeight: 600, cursor: 'pointer', marginLeft: 'auto'
            }} title="Por defecto se excluyen policlínicos con COMPRA, LICITACION, RELE, CONVENIO u OPERATIVO en RCE y modalidad Convenio/Privado en REDCap Imagenología.">
              <input
                type="checkbox"
                checked={includeComprasServicio}
                onChange={e => setIncludeComprasServicio(e.target.checked)}
              />
              Incluir Compras de Servicio / Convenios {!includeComprasServicio && (rup2026.comprasExcluidas + redcapImg2026.comprasExcluidas) > 0 ? `(${fmt(rup2026.comprasExcluidas + redcapImg2026.comprasExcluidas)} excl.)` : ''}
            </label>
          </div>
        </div>
      </div>

      {/* Tarjetas de resumen de la vista filtrada */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
        gap: '14px', marginBottom: '18px'
      }}>
        <div style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid #e2e8f0', borderLeft: '4px solid #3b82f6' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Meta 1° Sem (Homologada)</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>{fmt(evalModel.totMeta1Hom)}</div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Reprogramación 19-03-2026</div>
        </div>

        <div style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid #e2e8f0', borderLeft: '4px solid #0284c7' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Meta 2° Sem (Homologada)</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>{fmt(evalModel.totMeta2Hom)}</div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Programacion.RRHH.230626</div>
        </div>

        <div style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid #e2e8f0', borderLeft: '4px solid #0f172a' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Meta Evaluada ({periodo === 'anual' ? 'Año 2026' : periodo === 's1' ? '1° Sem' : '2° Sem'})
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>{fmt(evalModel.totMetaEvalHom)}</div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {modoMeta === 'completa' ? '100% del período' : `Devengada (${Math.round(factorDevengado * 100)}%)`}
          </div>
        </div>

        <div style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid #e2e8f0', borderLeft: '4px solid #059669' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Ejecutadas (RCE + REDCap)</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#059669', marginTop: '4px' }}>{fmt(evalModel.totEjecHom)}</div>
          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>En claves programadas homologadas</div>
        </div>

        <div style={{ background: gSem.bg, borderRadius: '14px', padding: '14px 16px', border: `1px solid ${gSem.color}44`, borderLeft: `4px solid ${gSem.color}` }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: gSem.color, textTransform: 'uppercase' }}>% Cumplimiento Global</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: gSem.color, marginTop: '4px' }}>
            {evalModel.totPct !== null ? fmtPct(evalModel.totPct) : '—'}
          </div>
          <div style={{ fontSize: '0.72rem', color: gSem.color, fontWeight: 600 }}>
            Brecha: {evalModel.totEjecHom - evalModel.totMetaEvalHom >= 0 ? '+' : ''}{fmt(evalModel.totEjecHom - evalModel.totMetaEvalHom)}
          </div>
        </div>

        <div style={{ background: 'white', borderRadius: '14px', padding: '14px 16px', border: '1px solid #e2e8f0', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>NSP + Fuera de Prog.</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
            NSP: {fmt(evalModel.totNsp)}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#7c3aed', fontWeight: 700 }}>
            +{fmt(evalModel.totFueraProg)} ejec. no programadas
          </div>
        </div>
      </div>

      {/* Encabezado de tabla jerárquica */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 75px 88px 88px 98px 98px 88px 135px 75px',
        gap: '10px', padding: '10px 16px', background: '#0c4a6e', color: 'white',
        borderRadius: '10px 10px 0 0', fontSize: '0.71rem', fontWeight: 700, textTransform: 'uppercase'
      }}>
        <span>Profesión / Profesional / Actividad</span>
        <span style={{ textAlign: 'right' }}>Horas</span>
        <span style={{ textAlign: 'right' }}>Meta 1°S</span>
        <span style={{ textAlign: 'right' }}>Meta 2°S</span>
        <span style={{ textAlign: 'right' }}>Meta {modoMeta === 'devengada' ? 'Dev.' : '2026'}</span>
        <span style={{ textAlign: 'right' }}>Ejecutadas</span>
        <span style={{ textAlign: 'right' }}>Brecha</span>
        <span style={{ textAlign: 'right' }}>% Cumplimiento</span>
        <span style={{ textAlign: 'right' }}>NSP (Comp.)</span>
      </div>

      {/* Filas por Profesión */}
      {evalModel.grupos.map(grp => (
        <EvalProfesionRow
          key={grp.nombre}
          grp={grp}
          profColor={profesionColors[grp.nombre] || '#0284c7'}
          autoOpen={searchProf.trim().length > 0 || filterActKeys.length > 0}
          onSelectProf={setSelectedProfDetail}
          focusedGrp={focusedGrp}
          setFocusedGrp={setFocusedGrp}
          focusedProf={focusedProf}
          setFocusedProf={setFocusedProf}
        />
      ))}

      {evalModel.grupos.length === 0 && (
        <div style={{ background: 'white', padding: '48px', textAlign: 'center', color: '#94a3b8', borderRadius: '0 0 12px 12px', border: '1px solid #e2e8f0' }}>
          No hay registros para los filtros seleccionados.
        </div>
      )}

      {/* Modal de auditoría detallada por profesional */}
      {selectedProfDetail && (
        <ProfApsAuditModal
          prof={selectedProfDetail}
          rupMaxDate={rup2026.maxDate}
          onClose={() => setSelectedProfDetail(null)}
        />
      )}
    </div>
  );
}

// ─── FILA DE PROFESIÓN ──────────────────────────────────────────────────────
function EvalProfesionRow({ grp, profColor, autoOpen, onSelectProf, focusedGrp, setFocusedGrp, focusedProf, setFocusedProf }) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  const sem = semaforoColor(grp.pctHom);

  const isFocused = focusedGrp === grp.nombre;
  const isDimmed = Boolean(focusedGrp && !isFocused && !hovered);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (setFocusedGrp) {
      if (next) {
        setFocusedGrp(grp.nombre);
      } else if (focusedGrp === grp.nombre) {
        setFocusedGrp(null);
        if (setFocusedProf) setFocusedProf(null);
      }
    }
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        border: isFocused ? `1.5px solid ${profColor}` : '1px solid #e2e8f0',
        borderTop: isFocused ? `1.5px solid ${profColor}` : 'none',
        borderLeft: `4px solid ${profColor}`,
        background: 'white',
        boxShadow: isFocused ? '0 10px 26px rgba(2,132,199,0.12)' : 'none',
        opacity: isDimmed ? 0.42 : 1,
        filter: isDimmed ? 'saturate(0.7)' : 'none',
        transition: 'opacity 0.22s ease, filter 0.22s ease, box-shadow 0.22s ease',
      }}
    >
      <div
        onClick={handleToggle}
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 75px 88px 88px 98px 98px 88px 135px 75px',
          gap: '10px', padding: '13px 16px', alignItems: 'center', cursor: 'pointer',
          background: isFocused ? `${profColor}12` : (open ? `${profColor}08` : 'white'),
          borderBottom: open ? '1px solid #e2e8f0' : 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'rotate(-90deg)', transition: '0.2s', color: profColor, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>{grp.nombre}</div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {grp.numProfesionales} profesional{grp.numProfesionales !== 1 ? 'es' : ''}
              {grp.fueraProgEjec > 0 && (
                <span style={{ color: '#7c3aed', marginLeft: '8px', fontWeight: 600 }}>
                  • +{fmt(grp.fueraProgEjec)} ejec. fuera de clave programada
                </span>
              )}
            </div>
          </div>
        </div>
        <span style={{ fontSize: '0.83rem', fontWeight: 700, color: profColor, textAlign: 'right' }}>{fmtH(grp.horas)}</span>
        <span style={{ fontSize: '0.83rem', color: '#475569', textAlign: 'right' }}>{fmt(grp.meta1SemHom)}</span>
        <span style={{ fontSize: '0.83rem', color: '#475569', textAlign: 'right' }}>{fmt(grp.meta2SemHom)}</span>
        <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', textAlign: 'right' }}>{fmt(grp.metaEvalHom)}</span>
        <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#059669', textAlign: 'right' }}>{fmt(grp.ejecHom)}</span>
        <span style={{
          fontSize: '0.82rem', fontWeight: 700, textAlign: 'right',
          color: grp.brechaHom >= 0 ? '#059669' : '#dc2626'
        }}>
          {grp.metaEvalHom > 0 ? `${grp.brechaHom >= 0 ? '+' : ''}${fmt(grp.brechaHom)}` : '—'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
          <div style={{ width: '54px', height: '7px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${Math.min(100, grp.pctHom || 0)}%`,
              background: sem.color,
              borderRadius: '4px'
            }} />
          </div>
          <span style={{
            minWidth: '52px', textAlign: 'right', fontSize: '0.78rem', fontWeight: 800,
            padding: '2px 7px', borderRadius: '999px', background: sem.bg, color: sem.color
          }}>
            {grp.pctHom !== null ? fmtPct(grp.pctHom) : '—'}
          </span>
        </div>
        <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: 700, textAlign: 'right' }}>
          {fmt(grp.nspTotalGrp)}
        </span>
      </div>

      {open && (
        <div style={{ background: '#f8fafc' }}>
          {grp.profesionales.map(prof => (
            <EvalProfesionalApsRow
              key={`${prof.rut || prof.nombre}`}
              prof={prof}
              grpNombre={grp.nombre}
              autoOpen={autoOpen}
              onSelectProf={onSelectProf}
              focusedProf={focusedProf}
              setFocusedProf={setFocusedProf}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── FILA DE PROFESIONAL ────────────────────────────────────────────────────
function EvalProfesionalApsRow({ prof, grpNombre, autoOpen, onSelectProf, focusedProf, setFocusedProf }) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [openNoProg, setOpenNoProg] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({});
  const toggleGroup = (idx) => setExpandedGroups(prev => ({ ...prev, [idx]: !prev[idx] }));
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  const sem = semaforoColor(prof.pctHom);
  const totalRupProfEjec = prof.realBreakdown.reduce((s, x) => s + x.ejec, 0);

  const profKey = `${grpNombre || ''}||${prof.rut || prof.nombre}`;
  const isProfFocused = focusedProf === profKey;
  const isProfDimmed = Boolean(focusedProf && !isProfFocused && !hovered);

  const handleToggleProf = () => {
    const next = !open;
    setOpen(next);
    if (setFocusedProf) {
      if (next) setFocusedProf(profKey);
      else if (focusedProf === profKey) setFocusedProf(null);
    }
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        borderBottom: '1px solid #e2e8f0',
        borderLeft: isProfFocused ? '4px solid #0284c7' : '4px solid transparent',
        background: isProfFocused ? 'rgba(2,132,199,0.03)' : 'transparent',
        opacity: isProfDimmed ? 0.44 : 1,
        transition: 'opacity 0.2s ease, border-left-color 0.2s ease, background 0.2s ease',
      }}
    >
      <div
        onClick={handleToggleProf}
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 75px 88px 88px 98px 98px 88px 135px 75px',
          gap: '10px', padding: '10px 16px 10px 28px', alignItems: 'center', cursor: 'pointer',
          background: isProfFocused ? 'rgba(2,132,199,0.08)' : (open ? 'rgba(2,132,199,0.05)' : 'transparent')
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <ChevronRight size={14} style={{ transform: open ? 'rotate(90deg)' : 'none', transition: '0.2s', color: '#0284c7', flexShrink: 0 }} />
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1e293b' }}>{prof.nombre}</span>
          {prof.rut && (
            <span style={{ fontSize: '0.68rem', color: '#64748b', background: '#e2e8f0', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
              RUN {prof.rut}
            </span>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onSelectProf(prof); }}
            style={{
              border: '1px solid #bae6fd', background: '#f0f9ff', color: '#0369a1',
              borderRadius: '6px', padding: '2px 8px', fontSize: '0.68rem', fontWeight: 700,
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
            }}
            title="Ver ficha completa de auditoría RCE Profesionales vs Programación del profesional"
          >
            <Eye size={12} /> Auditar RCE
          </button>
          {prof.fueraProgEjec > 0 && (
            <span style={{
              fontSize: '0.68rem', background: '#f3e8ff', color: '#6d28d9',
              padding: '1px 7px', borderRadius: '999px', fontWeight: 700
            }}>
              +{fmt(prof.fueraProgEjec)} ejec. sin prog.{totalRupProfEjec > 0 ? ` (${fmtPct((prof.fueraProgEjec / totalRupProfEjec) * 100)} RCE)` : ''}
            </span>
          )}
        </div>
        <span style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'right' }}>{fmtH(prof.horas)}</span>
        <span style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'right' }}>{fmt(prof.meta1SemHom)}</span>
        <span style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'right' }}>{fmt(prof.meta2SemHom)}</span>
        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', textAlign: 'right' }}>{fmt(prof.metaEvalHom)}</span>
        <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#059669', textAlign: 'right' }}>{fmt(prof.ejecHom)}</span>
        <span style={{
          fontSize: '0.8rem', fontWeight: 700, textAlign: 'right',
          color: prof.brechaHom >= 0 ? '#059669' : '#dc2626'
        }}>
          {prof.metaEvalHom > 0 ? `${prof.brechaHom >= 0 ? '+' : ''}${fmt(prof.brechaHom)}` : '—'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
          <div style={{ width: '48px', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${Math.min(100, prof.pctHom || 0)}%`,
              background: sem.color,
              borderRadius: '3px'
            }} />
          </div>
          <span style={{
            minWidth: '50px', textAlign: 'right', fontSize: '0.75rem', fontWeight: 800,
            padding: '2px 6px', borderRadius: '999px', background: sem.bg, color: sem.color
          }}>
            {prof.pctHom !== null ? fmtPct(prof.pctHom) : '—'}
          </span>
        </div>
        <span style={{ fontSize: '0.78rem', color: '#b45309', fontWeight: 600, textAlign: 'right' }}>
          {fmt(prof.nspTotalProf)}
        </span>
      </div>

      {/* Tabla de actividades del profesional */}
      {open && (
        <div style={{ background: 'white', padding: '8px 16px 14px 42px', borderTop: '1px dashed #e2e8f0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', color: '#475569', textTransform: 'uppercase', fontSize: '0.67rem' }}>
                <th style={{ padding: '7px 10px', textAlign: 'left' }}>Actividad Programada</th>
                <th style={{ padding: '7px 10px', textAlign: 'left' }}>Guía RCE Profesionales (Tipo › Actividad › Sub-Actividad)</th>
                <th style={{ padding: '7px 10px', textAlign: 'center' }}>Estado</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Hrs (S1/S2)</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta 1°S</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta 2°S</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta Eval.</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Ejecutadas</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>Brecha</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>% Cumpl.</th>
                <th style={{ padding: '7px 10px', textAlign: 'right' }}>NSP</th>
              </tr>
            </thead>
            <tbody>
              {prof.actividades.map((a, idx) => {
                const stMeta = getActBadgeMeta(a);
                const aSem = semaforoColor(a.pct);
                const hasSub = Array.isArray(a.subItems) && a.subItems.length > 1;
                const isGroupOpen = !!expandedGroups[idx];
                return (
                  <React.Fragment key={idx}>
                    <tr
                      onClick={hasSub ? () => toggleGroup(idx) : undefined}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        cursor: hasSub ? 'pointer' : 'default',
                        background: hasSub ? 'rgba(2,132,199,0.03)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '7px 10px', maxWidth: '270px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {hasSub ? (
                            <span style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center' }}>
                              {isGroupOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>#{a.id}</span>
                          )}
                          <span style={{ fontWeight: hasSub ? 700 : 400 }}>
                            <GlosaTooltip glosa={a.glosa} actividad={a.actividad} rendimiento={a.rendimiento} rceLabel="Registro en RCE Profesionales" />
                          </span>
                          {hasSub && (
                            <span style={{
                              fontSize: '0.65rem', fontWeight: 700, color: '#0369a1',
                              background: '#e0f2fe', padding: '1px 6px', borderRadius: '999px', whiteSpace: 'nowrap'
                            }}>
                              {a.subItems.length} prog.
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '7px 10px', color: '#334155', fontSize: '0.72rem', lineHeight: 1.4 }}>
                        {a.estado === 'HOMOLOGADA' && a.glosa?.tipoActRCE ? (
                          <span>
                            <strong style={{ color: '#0369a1' }}>{a.glosa.tipoActRCE}</strong>
                            {a.glosa.grupoRCE ? (
                              <>
                                {' › '}
                                <span style={{ color: '#6d28d9', fontWeight: 600 }}>{a.glosa.grupoRCE}</span>
                              </>
                            ) : null}
                            {a.glosa.subActRCE ? (
                              <>
                                {' › '}
                                <span style={{ color: '#0f172a', fontWeight: 600 }}>{a.glosa.subActRCE}</span>
                              </>
                            ) : null}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No mide por RCE / REDCap</span>
                        )}
                      </td>
                      <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                        <span style={{
                          fontSize: '0.67rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
                          background: stMeta.bg, color: stMeta.color, border: `1px solid ${stMeta.border}`,
                          whiteSpace: 'nowrap'
                        }}>
                          {stMeta.label}
                        </span>
                      </td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {fmtH(a.horas1Sem)} / {fmtH(a.horas2Sem)}
                      </td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', color: '#475569' }}>{fmt(a.meta1Sem)}</td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', color: '#475569' }}>{fmt(a.meta2Sem)}</td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>{fmt(a.metaEval)}</td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: a.estado === 'HOMOLOGADA' ? '#059669' : '#94a3b8' }}>
                        {a.estado === 'HOMOLOGADA' ? fmt(a.ejec) : '—'}
                      </td>
                      <td style={{
                        padding: '7px 10px', textAlign: 'right', fontWeight: 700,
                        color: a.brecha === null ? '#94a3b8' : a.brecha >= 0 ? '#059669' : '#dc2626'
                      }}>
                        {a.brecha !== null ? `${a.brecha >= 0 ? '+' : ''}${fmt(a.brecha)}` : '—'}
                      </td>
                      <td style={{ padding: '7px 10px', textAlign: 'right' }}>
                        {a.pct !== null ? (
                          <span style={{
                            fontSize: '0.73rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px',
                            background: aSem.bg, color: aSem.color
                          }}>
                            {fmtPct(a.pct)}
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ padding: '7px 10px', textAlign: 'right', color: '#b45309', fontWeight: 600 }}>
                        {a.estado === 'HOMOLOGADA' ? fmt(a.nsp) : '—'}
                      </td>
                    </tr>
                    {hasSub && isGroupOpen && a.subItems.map((sub, sIdx) => (
                      <tr key={`${idx}-sub-${sIdx}`} style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9', fontSize: '0.73rem', color: '#475569' }}>
                        <td style={{ padding: '5px 10px 5px 30px', maxWidth: '270px' }}>
                          <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, marginRight: 6 }}>#{sub.id}</span>
                          {sub.actividad}
                        </td>
                        <td style={{ padding: '5px 10px', color: '#94a3b8', fontSize: '0.69rem' }}>↳ Desglose programado</td>
                        <td style={{ padding: '5px 10px', textAlign: 'center', color: '#94a3b8' }}>—</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right' }}>{fmtH(sub.horas1Sem)} / {fmtH(sub.horas2Sem)}</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right' }}>{fmt(sub.meta1Sem)}</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right' }}>{fmt(sub.meta2Sem)}</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right', fontWeight: 600 }}>{fmt(sub.metaEval)}</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                        <td style={{ padding: '5px 10px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>

          {/* Tabla colapsable de producción RCE Profesionales en claves NO programadas */}
          {(() => {
            const noProgItems = prof.realBreakdown.filter(x => !x.isProgrammed && x.ejec > 0);
            if (!noProgItems.length) return null;
            const totalNoProgEjec = noProgItems.reduce((s, x) => s + x.ejec, 0);
            const totalNoProgNsp = noProgItems.reduce((s, x) => s + (x.nsp || 0), 0);
            const pctSobreTotal = totalRupProfEjec > 0 ? (totalNoProgEjec / totalRupProfEjec) * 100 : 0;
            return (
              <div style={{
                marginTop: '12px', borderRadius: '10px', overflow: 'hidden',
                border: '1px solid #ddd6fe', background: '#faf5ff'
              }}>
                <div
                  onClick={() => setOpenNoProg(!openNoProg)}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px',
                    padding: '9px 12px', background: 'linear-gradient(90deg, #ede9fe, #f5f3ff)',
                    borderBottom: openNoProg ? '1px solid #ddd6fe' : 'none',
                    cursor: 'pointer', userSelect: 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ChevronRight size={15} style={{ transform: openNoProg ? 'rotate(90deg)' : 'none', transition: '0.2s', color: '#6d28d9', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#5b21b6' }}>
                      Producción RCE Profesionales 2026 en claves NO programadas ({noProgItems.length} {noProgItems.length === 1 ? 'clave' : 'claves'})
                    </span>
                    <span style={{ fontSize: '0.68rem', color: '#7c3aed', fontWeight: 600 }}>
                      ({openNoProg ? 'clic para colapsar' : 'clic para ver detalle'})
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', fontSize: '0.72rem', fontWeight: 700, color: '#6d28d9' }}>
                    <span style={{ background: 'white', padding: '2px 8px', borderRadius: '999px', border: '1px solid #ddd6fe' }}>
                      Total no programado: <strong>{fmt(totalNoProgEjec)}</strong> ejec.
                    </span>
                    {totalRupProfEjec > 0 && (
                      <span style={{ background: '#6d28d9', color: 'white', padding: '2px 9px', borderRadius: '999px' }}>
                        {fmtPct(pctSobreTotal)} de su prod. total ({fmt(totalRupProfEjec)})
                      </span>
                    )}
                  </div>
                </div>
                {openNoProg && (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', background: 'white' }}>
                      <thead>
                        <tr style={{ background: '#f5f3ff', color: '#5b21b6', textTransform: 'uppercase', fontSize: '0.65rem', borderBottom: '1px solid #ede9fe' }}>
                          <th style={{ padding: '6px 10px', textAlign: 'left' }}>Actividad Programación (Equivalente)</th>
                          <th style={{ padding: '6px 10px', textAlign: 'left' }}>Tipo de Actividad (RCE)</th>
                          <th style={{ padding: '6px 10px', textAlign: 'left' }}>Actividad (RCE)</th>
                          <th style={{ padding: '6px 10px', textAlign: 'left' }}>Sub-Actividad (RCE)</th>
                          <th style={{ padding: '6px 10px', textAlign: 'left' }}>Policlínico(s)</th>
                          <th style={{ padding: '6px 10px', textAlign: 'right' }}>Ejecutadas</th>
                          <th style={{ padding: '6px 10px', textAlign: 'right', minWidth: '130px' }}>% del No Prog.</th>
                          <th style={{ padding: '6px 10px', textAlign: 'right' }}>% del Total Prod.</th>
                          <th style={{ padding: '6px 10px', textAlign: 'right' }}>NSP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {noProgItems.map((x, i) => {
                          const pctNoProg = totalNoProgEjec > 0 ? (x.ejec / totalNoProgEjec) * 100 : 0;
                          const pctTotalRup = totalRupProfEjec > 0 ? (x.ejec / totalRupProfEjec) * 100 : 0;
                          return (
                            <tr key={i} style={{ borderBottom: '1px solid #f3e8ff', background: i % 2 === 0 ? 'white' : '#fcfaff' }}>
                              <td style={{ padding: '6px 10px', fontWeight: 700, color: x.isMedComp || x.isAdminEgreso ? '#64748b' : '#312e81', fontSize: '0.71rem', maxWidth: '230px' }}>
                                {x.equivLabel}
                              </td>
                              <td style={{ padding: '6px 10px', fontWeight: 700, color: '#0369a1' }}>{x.tipo}</td>
                              <td style={{ padding: '6px 10px', fontWeight: 600, color: '#5b21b6' }}>{x.grupo}</td>
                              <td style={{ padding: '6px 10px', fontWeight: 600, color: '#1e293b' }}>{x.sub}</td>
                              <td style={{ padding: '6px 10px', color: '#64748b', fontSize: '0.7rem' }}>{x.policlinicos || '—'}</td>
                              <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 800, color: '#6d28d9' }}>{fmt(x.ejec)}</td>
                              <td style={{ padding: '6px 10px', textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', justifyContent: 'flex-end' }}>
                                  <div style={{ width: '56px', height: '6px', background: '#ede9fe', borderRadius: '3px', overflow: 'hidden' }}>
                                    <div style={{ width: `${Math.min(100, pctNoProg)}%`, height: '100%', background: '#7c3aed', borderRadius: '3px' }} />
                                  </div>
                                  <span style={{ minWidth: '44px', fontWeight: 800, color: '#5b21b6' }}>{fmtPct(pctNoProg)}</span>
                                </div>
                              </td>
                              <td style={{ padding: '6px 10px', textAlign: 'right', color: '#475569', fontWeight: 600 }}>
                                {fmtPct(pctTotalRup)}
                              </td>
                              <td style={{ padding: '6px 10px', textAlign: 'right', color: '#b45309', fontWeight: 600 }}>
                                {fmt(x.nsp || 0)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {noProgItems.length > 1 && (
                        <tfoot>
                          <tr style={{ background: '#f5f3ff', fontWeight: 800, color: '#4c1d95', borderTop: '1px solid #ddd6fe' }}>
                            <td colSpan={5} style={{ padding: '6px 10px' }}>Total acciones no programadas</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right' }}>{fmt(totalNoProgEjec)}</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right' }}>100.0%</td>
                            <td style={{ padding: '6px 10px', textAlign: 'right' }}>
                              {totalRupProfEjec > 0 ? fmtPct(pctSobreTotal) : '—'}
                            </td>
                            <td style={{ padding: '6px 10px', textAlign: 'right', color: '#b45309' }}>{fmt(totalNoProgNsp)}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

// ─── MODAL DE AUDITORÍA DE CASO POR PROFESIONAL ─────────────────────────────
function ProfApsAuditModal({ prof, rupMaxDate, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
        backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: '24px'
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'white', borderRadius: '18px', maxWidth: '1180px', width: '100%',
          maxHeight: '88vh', display: 'flex', flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(15,23,42,0.35)', overflow: 'hidden'
        }}
      >
        <div style={{
          padding: '18px 24px', background: 'linear-gradient(135deg, #0c4a6e, #0284c7)',
          color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
        }}>
          <div>
            <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.78 }}>
              Auditoría de Caso · {prof.profesion} {prof.rut ? `· RUN ${prof.rut}` : ''}
            </div>
            <h3 style={{ margin: '4px 0 0', fontSize: '1.25rem', fontWeight: 800 }}>{prof.nombre}</h3>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white',
              width: '34px', height: '34px', borderRadius: '10px', cursor: 'pointer',
              fontSize: '1.1rem', fontWeight: 700
            }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>META 1° SEM (HOMOL.)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>{fmt(prof.meta1SemHom)}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>META 2° SEM (HOMOL.)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>{fmt(prof.meta2SemHom)}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>META EVALUADA</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0369a1' }}>{fmt(prof.metaEvalHom)}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '0.7rem', color: '#065f46', fontWeight: 700 }}>EJECUTADAS RCE PROF.</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#059669' }}>{fmt(prof.ejecHom)}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a' }}>
              <div style={{ fontSize: '0.7rem', color: '#92400e', fontWeight: 700 }}>NSP 2026 (COMPLEM.)</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#b45309' }}>{fmt(prof.nspTotalProf)}</div>
            </div>
          </div>

          <div>
            <h4 style={{ margin: '0 0 8px', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
              1. Actividades comprometidas en Planillas (1° Sem Reprogramación + 2° Sem RRHH)
            </h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem', border: '1px solid #e2e8f0' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', color: '#334155' }}>
                  <th style={{ padding: '7px 10px', textAlign: 'left' }}>Cód / Actividad Planilla</th>
                  <th style={{ padding: '7px 10px', textAlign: 'left' }}>Estado / Fuente</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta 1°S</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta 2°S</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Meta Año</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Ejecutadas</th>
                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>% Cumpl.</th>
                </tr>
              </thead>
              <tbody>
                {prof.actividades.map((a, i) => (
                  <tr key={i} style={{ borderTop: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '7px 10px', fontWeight: 600 }}>[{a.id}] {a.actividad}</td>
                    <td style={{ padding: '7px 10px', color: a.estado === 'HOMOLOGADA' ? getActBadgeMeta(a).color : '#94a3b8', fontWeight: a.estado === 'HOMOLOGADA' ? 600 : 400 }}>
                      {getActBadgeMeta(a).label}
                    </td>
                    <td style={{ padding: '7px 10px', textAlign: 'right' }}>{fmt(a.meta1Sem)}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right' }}>{fmt(a.meta2Sem)}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>{fmt(a.metaAnual)}</td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>
                      {a.estado === 'HOMOLOGADA' ? fmt(a.ejec) : '—'}
                    </td>
                    <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 700 }}>
                      {a.pct !== null ? fmtPct(a.pct) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h4 style={{ margin: '0 0 8px', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
              2. Producción real registrada en RCE Profesionales y REDCap Imagenología 2026 (corte {rupMaxDate})
            </h4>
            {prof.prestExtras && (prof.prestExtras.curaciones > 0 || prof.prestExtras.educacion > 0) && (
              <div style={{
                marginBottom: '10px', padding: '8px 12px', borderRadius: '8px',
                background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.74rem'
              }}>
                <strong>Regla Enfermería (prestaciones):</strong> Adicionalmente a la consulta principal, se contabilizaron{' '}
                {prof.prestExtras.curaciones > 0 && <><strong>{fmt(prof.prestExtras.curaciones)}</strong> curaciones (#219/#220)</>}
                {prof.prestExtras.curaciones > 0 && prof.prestExtras.educacion > 0 && ' y '}
                {prof.prestExtras.educacion > 0 && <><strong>{fmt(prof.prestExtras.educacion)}</strong> educaciones individuales (#15)</>}
                {' '}desde el campo <code>prestaciones</code> de sus atenciones ejecutadas.
              </div>
            )}
            {prof.realBreakdown.length === 0 ? (
              <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', color: '#64748b', fontSize: '0.8rem' }}>
                Este profesional no registra atenciones en RCE Profesionales en el período seleccionado.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', border: '1px solid #e2e8f0' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', color: '#334155' }}>
                      <th style={{ padding: '7px 10px', textAlign: 'left' }}>Actividad Equivalente</th>
                      <th style={{ padding: '7px 10px', textAlign: 'left' }}>Tipo de Actividad (RCE)</th>
                      <th style={{ padding: '7px 10px', textAlign: 'left' }}>Actividad (RCE)</th>
                      <th style={{ padding: '7px 10px', textAlign: 'left' }}>Sub-Actividad (RCE)</th>
                      <th style={{ padding: '7px 10px', textAlign: 'left' }}>Policlínico(s)</th>
                      <th style={{ padding: '7px 10px', textAlign: 'center' }}>¿Cruza con Prog.?</th>
                      <th style={{ padding: '7px 10px', textAlign: 'right' }}>Ejecutadas</th>
                      <th style={{ padding: '7px 10px', textAlign: 'right' }}>NSP</th>
                      <th style={{ padding: '7px 10px', textAlign: 'right' }}>Asignadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prof.realBreakdown.map((r, i) => (
                      <tr key={i} style={{ borderTop: '1px solid #e2e8f0', background: r.isProgrammed ? 'white' : '#faf5ff' }}>
                        <td style={{ padding: '7px 10px', fontWeight: 700, color: '#312e81', fontSize: '0.7rem' }}>{r.equivLabel}</td>
                        <td style={{ padding: '7px 10px', fontWeight: 700, color: '#0369a1' }}>{r.tipo}</td>
                        <td style={{ padding: '7px 10px', fontWeight: 600, color: '#5b21b6' }}>{r.grupo}</td>
                        <td style={{ padding: '7px 10px', fontWeight: 600, color: '#0f172a' }}>{r.sub}</td>
                        <td style={{ padding: '7px 10px', color: '#64748b', fontSize: '0.7rem' }}>{r.policlinicos}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                          {r.isProgrammed ? (
                            <span style={{ background: '#d1fae5', color: '#065f46', padding: '2px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '0.68rem' }}>
                              ✓ Sí (Programada)
                            </span>
                          ) : (
                            <span style={{ background: '#f3e8ff', color: '#6d28d9', padding: '2px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '0.68rem' }}>
                              Sin programación
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 800, color: '#059669' }}>{fmt(r.ejec)}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', color: '#b45309', fontWeight: 600 }}>{fmt(r.nsp)}</td>
                        <td style={{ padding: '7px 10px', textAlign: 'right', color: '#64748b' }}>{fmt(r.asig)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
