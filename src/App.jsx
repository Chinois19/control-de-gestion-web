import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Search, 
  Menu, 
  X, 
  Activity, 
  FileText, 
  Calendar,
  TrendingUp,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  User,
  LogOut,
  Shield,
  LayoutDashboard,
  ClipboardList,
  Stethoscope,
  Building2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SurgicalDashboard from './components/SurgicalDashboard';
import DocumentRepository from './components/DocumentRepository';
import HealthGoals from './components/HealthGoals';
import ProductionPortal from './components/ProductionPortal';
import MammographyDashboard from './components/MammographyDashboard';
import UltrasoundDashboard from './components/UltrasoundDashboard';
import RadiologyDashboard from './components/RadiologyDashboard';
import TacDashboard from './components/TacDashboard';
import EndoscopyDashboard from './components/EndoscopyDashboard';
import ClosedAttentionDashboard from './components/ClosedAttentionDashboard';
import PharmacyDashboard from './components/PharmacyDashboard';
import SigcomDashboard from './components/SigcomDashboard';
import SolicitudesDashboard from './components/SolicitudesDashboard';
import LaboratoryDashboard from './components/LaboratoryDashboard';
import AcuerdoMinsalDashboard from './components/AcuerdoMinsalDashboard';
import ComgesDashboard from './components/ComgesDashboard';
import HealthGoalsLey18834 from './components/HealthGoalsLey18834';
import HealthGoalsLey19664 from './components/HealthGoalsLey19664';
import HealthGoalsLey20707 from './components/HealthGoalsLey20707';
import LoginScreen, { getSession, createSession, destroySession, refreshSession } from './components/LoginScreen';
import UserManagementPanel from './components/UserManagementPanel';
import ProgramacionMedicaDashboard from './components/ProgramacionMedicaDashboard';
import ProgramacionProfesionalesDashboard from './components/ProgramacionProfesionalesDashboard';
import ProgramacionOdontologiaDashboard from './components/ProgramacionOdontologiaDashboard';
import ConsultasOdontologicasDashboard from './components/ConsultasOdontologicasDashboard';
import ListaEsperaDashboard from './components/ListaEsperaDashboard';
import ActividadesMedicinaDashboard from './components/ActividadesMedicinaDashboard';
import ProfesionalesApsDashboard from './components/ProfesionalesApsDashboard';
import EmergencyDashboard from './components/EmergencyDashboard';
import './App.css';

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("View Error caught by boundary:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', background: '#fee2e2', borderRadius: '16px', border: '1px solid #ef4444', margin: '40px auto', maxWidth: '800px', textAlign: 'center' }}>
          <h3 style={{ color: '#991b1b', marginBottom: '12px', fontSize: '1.25rem' }}>Ocurrió un error al cargar este panel</h3>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem', marginBottom: '20px' }}>
            {this.state.error?.message || 'Error inesperado'}
          </p>
          <button
            onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
            style={{ padding: '10px 24px', background: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 }}
          >
            Reintentar y recargar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// HD Images
const imgSurgical = "/surgical_hd.png";
const imgConsultation = "/consultation_hd.png";
const imgHero = "/hero_hd.png";
const imgStats = "/stats_abstract.png";
const imgOdontologia = "/odontologia_card_img.jpg";
const imgProduction = "/production_stats_hd.png";

const menuStructure = [
  { 
    id: 'produccion_general', 
    icon: <LayoutDashboard size={22} />, 
    label: 'Estadísticas generales de producción',
    subItems: [
      { 
        id: 'atencion_abierta', 
        label: 'Atención Abierta',
        nested: [
          { id: 'esp_medicas', label: 'Consultas Especialidades Médicas' },
          { id: 'prof_no_medicos', label: 'Consultas Profesionales No Médicos' },
          { id: 'esp_odontologicas', label: 'Consultas Odontológicas' }
        ]
      },
      { 
        id: 'atencion_cerrada', 
        label: 'Atención Cerrada',
        nested: [
          { id: 'censo', label: 'Estadística Cerrada y Censo' }
        ]
      },
      { id: 'quirurgica', label: 'Producción Quirúrgica' },
      { id: 'urgencia', label: 'Estadísticas de Urgencia' },
      { 
        id: 'procedimientos_especialidades', 
        label: 'Servicios de apoyo diagnóstico',
        subNested: [
          { 
            id: 'imagenologia', 
            label: 'Procedimientos de imagenología',
            items: [
              { id: 'mamografias', label: 'Producción mamografías (REDCap)' },
              { id: 'radiografias', label: 'Producción radiografías' },
              { id: 'tac', label: 'Producción de TAC' },
              { id: 'ecografias', label: 'Producción de ecografías' }
            ]
          },
          {
            id: 'endoscopia',
            label: 'Procedimientos Endoscópicos (REDCap)'
          },
          {
            id: 'farmacia',
            label: 'Producción de Farmacia'
          },
          {
            id: 'laboratorio',
            label: 'Producción de Laboratorio Clínico'
          }
        ]
      }
    ]
  },
  { 
    id: 'indicadores_gestion', 
    icon: <ClipboardList size={22} />, 
    label: 'Indicadores de Gestión',
    subItems: [
      { 
        id: 'metas_sanitarias', 
        label: 'Metas Sanitarias',
        nested: [
          { id: 'ley18834', label: 'Ley 18.834' },
          { id: 'ley19664', label: 'Ley 19.664' },
          { id: 'ley20707', label: 'Ley 20.707' }
        ]
      },
      { id: 'comgest', label: 'Compromisos de Gestión 2026' },
      { id: 'adp', label: 'Alta Dirección Pública' },
      { id: 'acuerdo_minsal', label: 'Acuerdo Programación MINSAL' }
    ]
  },
  { id: 'solicitudes_ciudadanas', icon: <User size={22} />, label: 'Solicitudes Ciudadanas' },
  {
    id: 'listas_espera',
    icon: <ClipboardList size={22} />,
    label: 'Listas de Espera',
    subItems: [
      { id: 'lista_espera_medica', label: 'L.E. Especialidades Médicas' },
      { id: 'lista_espera_odontologica', label: 'L.E. Especialidades Odontológicas' }
    ]
  },
  { id: 'repositorio', icon: <FileText size={22} />, label: 'Repositorio Anual' },
  { 
    id: 'costeo', 
    icon: <Activity size={22} />, 
    label: 'Costeo GRD & SIGCOM',
    subItems: [
      { id: 'sigcom', label: 'SIGCOM Costeo & Bandas' },
      { id: 'convergencia_2027', label: 'Convergencia MINSAL 2027 (Ficha 121121)' }
    ]
  },
  { id: 'agenda', icon: <Calendar size={22} />, label: 'Agenda Gestión' },
  {
    id: 'programacion_villarrica',
    icon: <Building2 size={22} />,
    label: 'Programación Hospital de Villarrica',
    subItems: [
      { id: 'programacion_medica', label: 'Programación Médica' },
      { id: 'programacion_profesionales', label: 'Programación Profesionales' },
      { id: 'programacion_odontologia', label: 'Programación Odontología' }
    ]
  }
];

const indicatorCards = [
  { 
    id: 'produccion_general', 
    title: 'Estadísticas generales de producción', 
    image: imgProduction, 
    type: 'Gestión Asistencial',
    desc: 'Análisis detallado de la actividad clínica y uso de recursos bajo estándares MINSAL.'
  },
  { 
    id: 'ley18834', 
    title: 'Metas Sanitarias Ley 18.834', 
    image: imgStats, 
    type: 'Estatuto Administrativo',
    desc: 'Monitoreo oficial de metas de gestión y atención para el personal regulado.'
  },
  { 
    id: 'ley19664', 
    title: 'Metas Sanitarias Ley 19.664', 
    image: imgProduction, 
    type: 'Profesionales de la Salud',
    desc: 'Monitoreo de metas de gestión 2026 Formativo (Altas odontológicas, Urgencia, Cesáreas, Outliers, Cáncer y GES).'
  },
  { 
    id: 'ley20707', 
    title: 'Metas Sanitarias Ley 20.707', 
    image: imgConsultation, 
    type: 'Médicos y Odontólogos',
    desc: 'Evaluación y seguimiento de metas clínicas por unidades asistenciales (UEH, Pabellón, UPC, Pauta Pediátrica, Gin-Obs).'
  },
  { 
    id: 'estadistica', 
    title: 'Panel Quirúrgico HD', 
    image: imgSurgical, 
    type: 'Alta Resolución',
    desc: 'Visualización en tiempo real de pabellones y listas de espera.'
  },
  { 
    id: 'convergencia_2027', 
    title: 'Convergencia MINSAL 2027', 
    image: imgStats, 
    type: 'Ficha 121121 · SIGCOM vs DIGERA',
    desc: 'Auditoría de discrepancias, simulador exacto del Índice de Convergencia 2027 y matriz de compromisos Hoja 7.'
  }
];

const searchIndex = [
  {
    keys: ['convergencia', 'ficha 121121', '121121', 'digera', 'divpre', 'indice convergencia', 'proyeccion 2027', 'sigcom', 'costeo', 'grd 2027', 'hoja 7', 'compromisos 2027'],
    title: 'Convergencia Presupuestaria MINSAL 2027 (Ficha 121121)',
    path: 'Costeo GRD & SIGCOM ➔ Convergencia 2027',
    desc: 'Auditoría Ficha 121121 vs SIGCOM real, simulador exacto Índice de Convergencia 2027 y compromisos Hoja 7.',
    action: { view: 'convergencia_2027' }
  },
  {
    keys: ['farmacia', 'recetas', 'prescripciones', 'medicamentos', 'blanca', 'verde', 'controlados', 'dispensacion', 'farmacos', 'produccion farmacia'],
    title: 'Producción de Farmacia y Medicamentos',
    path: 'Servicios de Apoyo ➔ Farmacia',
    desc: 'Monitoreo de dispensación de medicamentos en dos dimensiones: número de recetas y número de prescripciones por servicio clínico.',
    action: { view: 'farmacia' }
  },
  {
    keys: ['censo', 'camas', 'ocupacion', 'egresos', 'altas', 'pacientes', 'cerrado', 'hospitalizacion', 'atencion cerrada', 'ingresos hospitalarios', 'sala', 'camas ocupadas', 'alta medica', 'dias estada', 'atencion clinica', 'estadistica cerrada', 'hospitalizado'],
    title: 'Estadística Cerrada y Censo de Camas',
    path: 'Gestión Asistencial ➔ Atención Cerrada',
    desc: 'Monitoreo diario de ocupación de camas, censo hospitalario, egresos, traslados y altas médicas.',
    action: { view: 'atencion_cerrada' }
  },
  {
    keys: ['urgencia', 'emergencia', 'sapo', 'sar', 'atencion urgencia', 'box urgencias', 'categorizacion', 'triage', 'c3', 'c2', 'c1', 'tiempo de espera urgencia', 'urgencias'],
    title: 'Estadísticas de Urgencia',
    path: 'Gestión Asistencial ➔ Urgencia',
    desc: 'Volumen de consultas, tiempos de espera por categorización (Triage) y derivaciones de urgencia.',
    action: { view: 'urgencia' }
  },
  {
    keys: ['atencion abierta', 'consultas', 'medicas', 'profesionales no medicos', 'odontologia', 'consultas especialidades', 'abierta', 'policlinico', 'controles', 'medico', 'especialista', 'consulta medica', 'consultorio'],
    title: 'Consultas y Atención Abierta',
    path: 'Gestión Asistencial ➔ Atención Abierta',
    desc: 'Rendimiento de consultas médicas de especialidades, profesionales no médicos y odontología.',
    action: { view: 'atencion_abierta' }
  },
  {
    keys: ['consultas especialidades medicas', 'actividades medicina', 'actividades medicina de especialidad', 'hoja diaria', 'medicina de especialidad', 'actividades medicas', 'consultas especialidad', 'sobrecupos medicina', 'videoconsultas medicina'],
    title: 'Consultas Especialidades Médicas',
    path: 'Estadísticas Generales ➔ Atención Abierta ➔ Consultas Especialidades Médicas',
    desc: 'Gestión y análisis asistencial de consultas de especialidades médicas extraído desde HOJA_DIARIA de Oracle (sobrecupos, pertinencia, prestadores y diagnósticos).',
    action: { view: 'esp_medicas' }
  },
  {
    keys: ['nsp', 'inasistencias', 'ausentismo', 'no se presento', 'mamografias nsp', 'perdidas', 'horas mamografia', 'inasistencia mamografia'],
    title: 'Tendencia de Inasistencias (NSP) - Mamografías',
    path: 'Imagenología ➔ Mamografías',
    desc: 'Análisis dinámico de ausentismo, horas perdidas y establecimientos críticos.',
    action: { view: 'mamografias', tab: 'summary', filterNsp: true, scrollId: 'nsp-trend-section' }
  },
  {
    keys: ['produccion mamografias', 'mamografias', 'procedimientos mamografia', 'redcap', 'radiografia de mama', 'mama'],
    title: 'Producción de Mamografías (REDCap)',
    path: 'Imagenología ➔ Mamografías',
    desc: 'Volumen mensual de atenciones, exámenes unilaterales, bilaterales y marcaciones.',
    action: { view: 'mamografias', tab: 'summary' }
  },
  {
    keys: ['proyecciones mamografias', 'calidad mamografias', 'edad mamografias', 'grupo etario', 'cobertura', 'rango de edad'],
    title: 'Proyecciones y Calidad de Mamografías',
    path: 'Imagenología ➔ Mamografías ➔ Calidad',
    desc: 'Distribución por grupo de edad, efectividad de asistencia y metas ministeriales.',
    action: { view: 'mamografias', tab: 'details' }
  },
  {
    keys: ['alertas mamografias', 'birads', 'birads pendientes', 'alertas clinicas', 'urgente mama', 'sospecha cancer', 'derivacion birads', 'birads 4', 'birads 5'],
    title: 'Control de Alertas Clínicas (BIRADS)',
    path: 'Imagenología ➔ Mamografías ➔ Alertas',
    desc: 'Pacientes con sospecha diagnóstica (BIRADS 4 y 5) con necesidad de derivación urgente.',
    action: { view: 'mamografias', tab: 'results' }
  },
  {
    keys: ['quirurgico', 'pabellon', 'cirugias', 'lista de espera', 'operativa', 'eficiencia operativa', 'sma', 'cirugía', 'suspendidas', 'tiempo quirurgico', 'pabellón'],
    title: 'Panel Quirúrgico y Eficiencia Operativa',
    path: 'Gestión Asistencial ➔ Quirúrgica',
    desc: 'Eficiencia de pabellón, tasa SMA, cirugías fuera de orden y absentismo laboral.',
    action: { view: 'estadistica' }
  },
  {
    keys: ['metas', 'metas sanitarias', 'compromisos', 'comgest', 'ley 19664', 'ley 15707', 'leyes', 'cumplimiento', 'incentivo', 'desempeño', 'indicador metas'],
    title: 'Otras Metas Sanitarias (Leyes 19.664 y 15.707)',
    path: 'Indicadores de Gestión ➔ Otras Metas Sanitarias',
    desc: 'Seguimiento de cumplimiento de otras leyes de salud y metas de eficiencia institucional.',
    action: { view: 'indicadores' }
  },
  {
    keys: ['ley 18834', '18834', 'ley 18.834', 'ley 18', 'metas sanitarias ley 18834', 'estatuto administrativo'],
    title: 'Metas Sanitarias Ley 18.834',
    path: 'Indicadores de Gestión ➔ Metas Sanitarias ➔ Ley 18.834',
    desc: 'Monitoreo oficial de las metas de gestión y atención para el personal regulado bajo el Estatuto Administrativo.',
    action: { view: 'ley18834' }
  },
  {
    keys: ['documentos', 'repositorio', 'normas', 'resoluciones', 'archivos', 'pdf', 'descargar manual', 'circulares', 'reglamentos', 'biblioteca'],
    title: 'Repositorio Documental Anual',
    path: 'Repositorio',
    desc: 'Acceso centralizado a circulares, resoluciones, manuales y normativas del establecimiento.',
    action: { view: 'repositorio' }
  },
  {
    keys: ['ecografias', 'ecotomografias', 'produccion ecografias', 'procedimientos ecograficos', 'urgencia ecografia', 'ecografía', 'ultrasonido', 'eco abdominal', 'eco renal', 'eco partes blandas'],
    title: 'Producción de Ecografías (REDCap)',
    path: 'Imagenología ➔ Ecografías',
    desc: 'Volumen mensual de ecografías abdominales, gineco-obstétricas, renales y de partes blandas.',
    action: { view: 'ecografias', tab: 'summary' }
  },
  {
    keys: ['nsp ecografias', 'inasistencias ecografias', 'ausentismo ecografias', 'horas perdidas ecografia', 'eco nsp'],
    title: 'Tendencia de Inasistencias (NSP) - Ecografías',
    path: 'Imagenología ➔ Ecografías',
    desc: 'Análisis de ausentismo, horas clínicas perdidas y centros derivadores con mayor tasa NSP.',
    action: { view: 'ecografias', tab: 'summary', filterNsp: true }
  },
  {
    keys: ['clasificacion ecografias', 'ginecologia ecografia', 'obstetrica ecografia', 'abdominal ecografia', 'renal ecografia', 'eco renal', 'urologica eco'],
    title: 'Clasificación de Procedimientos Ecográficos',
    path: 'Imagenología ➔ Ecografías ➔ Clasificación',
    desc: 'Clasificación y volumen de exámenes urológicos, obstétricos, tiroideos y de partes blandas.',
    action: { view: 'ecografias', tab: 'classification' }
  },
  {
    keys: ['rem ecografias', 'resumen mensual ecografias', 'fonasa ecografias', 'operativos ecografias', 'registro eco'],
    title: 'Resumen Mensual (REM) - Ecografías',
    path: 'Imagenología ➔ Ecografías ➔ REM',
    desc: 'Estadísticas agrupadas REM: Beneficiarios (FONASA), procedencias y operativos.',
    action: { view: 'ecografias', tab: 'rem' }
  },
  {
    keys: ['radiografias', 'produccion radiografias', 'rayos', 'radiografia convencional', 'redcap radiografias', 'placas', 'rayos x'],
    title: 'Producción de Radiografías (REDCap)',
    path: 'Imagenología ➔ Radiografías',
    desc: 'Volumen mensual de atenciones y exámenes realizados en las 10 columnas descriptivas de rayos.',
    action: { view: 'radiografias', tab: 'summary' }
  },
  {
    keys: ['nsp radiografias', 'inasistencias radiografias', 'horas perdidas radiografias', 'rayos nsp'],
    title: 'Tendencia de Inasistencias (NSP) - Radiografías',
    path: 'Imagenología ➔ Radiografías',
    desc: 'Análisis dinámico de ausentismo y horas clínicas de rayos perdidas.',
    action: { view: 'radiografias', tab: 'summary', filterNsp: true }
  },
  {
    keys: ['clasificacion radiografias', 'tipos radiografias', 'torax', 'columna', 'pelvis', 'extremidades', 'placas torax'],
    title: 'Clasificación de Exámenes Radiográficos',
    path: 'Imagenología ➔ Radiografías ➔ Clasificación',
    desc: 'Distribución y volumen de exámenes de tórax, columna, pelvis, extremidades y estudios contrastados.',
    action: { view: 'radiografias', tab: 'classification' }
  },
  {
    keys: ['rem radiografias', 'resumen mensual radiografias', 'fonasa radiografias', 'operativos radiografias'],
    title: 'Resumen Mensual (REM) - Radiografías',
    path: 'Imagenología ➔ Radiografías ➔ REM',
    desc: 'Estadísticas agrupadas REM: Beneficiarios (FONASA), procedencias y operativos de radiografías.',
    action: { view: 'radiografias', tab: 'rem' }
  },
  {
    keys: ['tac', 'produccion tac', 'tomografia', 'escaner', 'redcap tac', 'tac de cerebro', 'tac de abdomen', 'axial computarizada'],
    title: 'Producción de TAC (REDCap)',
    path: 'Imagenología ➔ TAC',
    desc: 'Volumen mensual de atenciones, exámenes y rendimiento del tomógrafo axial computarizada.',
    action: { view: 'tac', tab: 'summary' }
  },
  {
    keys: ['nsp tac', 'inasistencias tac', 'horas perdidas tac', 'escaner nsp'],
    title: 'Tendencia de Inasistencias (NSP) - TAC',
    path: 'Imagenología ➔ TAC',
    desc: 'Análisis dinámico de ausentismo y horas perdidas de tomografía.',
    action: { view: 'tac', tab: 'summary', filterNsp: true }
  },
  {
    keys: ['clasificacion tac', 'tipos tac', 'cerebral', 'angio tac', 'abdominal tac'],
    title: 'Clasificación de Exámenes de TAC',
    path: 'Imagenología ➔ TAC ➔ Clasificación',
    desc: 'Distribución clínica de tomografías: cerebrales, abdominales, angiotomografías y óseas.',
    action: { view: 'tac', tab: 'classification' }
  },
  {
    keys: ['rem tac', 'resumen mensual tac', 'fonasa tac', 'operativos tac'],
    title: 'Resumen Mensual (REM) - TAC',
    path: 'Imagenología ➔ TAC ➔ REM',
    desc: 'Estadísticas agrupadas REM: Beneficiarios (FONASA), procedencias y operativos de TAC.',
    action: { view: 'tac', tab: 'rem' }
  },
  {
    keys: ['endoscopia', 'colonoscopia', 'cistoscopia', 'produccion endoscopias', 'redcap endoscopias', 'biopsias', 'digestiva', 'endoscopía', 'gastroenterologia'],
    title: 'Producción de Procedimientos Endoscópicos (REDCap)',
    path: 'Especialidades ➔ Procedimientos Endoscópicos',
    desc: 'Volumen mensual de endoscopías altas, colonoscopías, cistoscopías y biopsias asociadas.',
    action: { view: 'endoscopia', tab: 'summary' }
  },
  {
    keys: ['nsp endoscopia', 'inasistencias endoscopia', 'ausentismo endoscopias', 'horas perdidas endoscopias'],
    title: 'Tendencia de Inasistencias (NSP) - Endoscopías',
    path: 'Especialidades ➔ Procedimientos Endoscópicos',
    desc: 'Análisis dinámico de ausentismo de pacientes y centros derivadores con alta inasistencia en endoscopías.',
    action: { view: 'endoscopia', tab: 'summary', filterNsp: true }
  },
  {
    keys: ['biopsias endoscopia', 'ureasa', 'helicobacter', 'resultado biopsia', 'patologia endoscopias', 'cancer gastrico'],
    title: 'Estudio de Biopsias y Helicobacter pylori',
    path: 'Especialidades ➔ Procedimientos Endoscópicos ➔ Clasificación',
    desc: 'Mapeo oncológico de biopsias malignas/benignas y tasa de positividad del test de Ureasa.',
    action: { view: 'endoscopia', tab: 'classification' }
  },
  {
    keys: ['rem endoscopia', 'resumen mensual endoscopias', 'fonasa endoscopia', 'operativos endoscopia'],
    title: 'Resumen Mensual (REM) - Endoscopías',
    path: 'Especialidades ➔ Procedimientos Endoscópicos ➔ REM',
    desc: 'Estadísticas agrupadas REM: Beneficiarios (FONASA), desglose etario y de género para endoscopías.',
  },
  {
    keys: ['solicitudes', 'ciudadanas', 'oirs', 'reclamos', 'felicitaciones', 'sugerencias', 'transparencia', 'ley de transparencia', 'participacion', 'participación'],
    title: 'Solicitudes Ciudadanas (OIRS)',
    path: 'Panel Principal ➔ Solicitudes Ciudadanas',
    desc: 'Monitor dinámico de la Ley de Transparencia, reclamos, felicitaciones y tiempos de respuesta.',
    action: { view: 'solicitudes_ciudadanas' }
  },
  {
    keys: ['sigcom', 'costeo', 'grd', 'analisis proyectivo', 'finanzas', 'costos', 'banda minsal', 'produccion valorizada'],
    title: 'Análisis Proyectivo SIGCOM',
    path: 'Costeo GRD ➔ SIGCOM',
    desc: 'Costeo por área productiva y análisis financiero institucional comparativo con Banda MINSAL.',
    action: { view: 'sigcom' }
  },
  {
    keys: ['laboratorio', 'examenes', 'muestras', 'hematologia', 'bioquimica', 'rem 03', 'tat', 'rechazo', 'microbiologia', 'inmunologia', 'hormonas', 'analitica', 'clinico', 'produccion laboratorio'],
    title: 'Producción de Laboratorio Clínico y REM 03',
    path: 'Servicios de Apoyo ➔ Laboratorio',
    desc: 'Panel analítico ejecutivo de exámenes procesados, tiempos de respuesta (TAT), rechazo de muestras y cuadratura REM 03.',
    action: { view: 'laboratorio' }
  },
  {
    keys: ['acuerdo', 'programacion', 'acuerdo de programacion', 'minsal', 'minsal 2026', 'villarrica', 'indice funcional', 'grd', 'iema', 'impacto', 'estancias evitables', 'ges', 'cumplimiento ges', 'suspension quirurgica', 'mediana iq', 'mediana cne', 'registros ges', 'cma', 'cirugia mayor ambulatoria', 'metas minsal', 'compromisos de gestion'],
    title: 'Acuerdo de Programación MINSAL 2026',
    path: 'Indicadores de Gestión ➔ Acuerdo de Programación',
    desc: 'Metas, compromisos y evolución del Índice Funcional (GRD), IEMA, Impacto, Cumplimiento GES y Suspensión Quirúrgica para el Hospital de Villarrica.',
    action: { view: 'acuerdo_minsal' }
  },
  {
    keys: ['iaas', 'infecciones asociadas', 'gestion de camas', 'resumen iaas', 'infeccion hospitalaria', 'ingresos camas', 'dias cama ocupados', 'tipo de pacientes', 'adultos lactantes neonatos pediatricos', 'iaas minsal'],
    title: 'Resumen IAAS y Gestión de Camas (Atención Cerrada)',
    path: 'Atención Cerrada ➔ Censo ➔ IAAS',
    desc: 'Total Ingresos del Período y Días Cama Ocupados desglosados por tipo de paciente (Adultos, Lactantes, Neonatos, Pediátricos) y servicio clínico.',
    action: { view: 'atencion_cerrada', initialTab: 'census', initialSubTab: 'iaas_camas', scrollId: 'iaas-camas-section' }
  },
  {
    keys: ['principales estadisticos', 'estadisticos atencion cerrada', 'indicadores hospitalarios', 'rendimiento hospitalario', 'indicadores de camas', 'estadisticos cerrada'],
    title: 'Principales Estadísticos de la Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos',
    desc: 'Panel de los 14 indicadores oficiales MINSAL/DEIS de rendimiento hospitalario con comparativa interanual y evolución mensual por servicio.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats' }
  },
  {
    keys: ['dias cama disponibles', 'camas disponibles', 'dias-cama disponibles', 'dotacion disponible', 'capacidad camas disponibles'],
    title: 'Días Cama Disponibles — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Días Cama Disp.',
    desc: 'Sumatoria diaria de camas disponibles registradas en la Cuadratura de Camas por servicio clínico y período.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'disponibles', scrollId: 'indicator-card-disponibles' }
  },
  {
    keys: ['promedio de camas disponibles', 'prom camas disp', 'promedio camas', 'camas en trabajo', 'camas habilitadas promedio'],
    title: 'Promedio de Camas Disponibles — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Prom. Camas Disp.',
    desc: 'Número promedio de camas en funcionamiento diario en el período (Días Cama Disponibles / Días del Período).',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'prom_camas', scrollId: 'indicator-card-prom_camas' }
  },
  {
    keys: ['dias cama ocupados', 'dias cama ocupadas', 'camas ocupadas', 'dias-cama ocupados', 'censo camas ocupadas'],
    title: 'Días Cama Ocupados — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Días Cama Ocup.',
    desc: 'Total acumulado de días-cama ocupados registrados diariamente en la Cuadratura de Camas.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'ocupados', scrollId: 'indicator-card-ocupados' }
  },
  {
    keys: ['porcentaje de ocupacion', '% ocupacion', 'indice ocupacional', 'tasa de ocupacion', 'ocupacion de camas', 'ocupacion hospitalaria'],
    title: 'Porcentaje de Ocupación de Camas (% Ocupación)',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ % Ocupación',
    desc: 'Índice ocupacional hospitalario: (Días Cama Ocupados / Días Cama Disponibles) * 100.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'ocupacion', scrollId: 'indicator-card-ocupacion' }
  },
  {
    keys: ['egresos netos', 'total egresos netos', 'egresos hospitalarios', 'altas netas'],
    title: 'Total Egresos Netos — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Egresos Netos',
    desc: 'Total de altas definitivas y fallecidos registrados en el período, excluyendo traslados internos según norma MINSAL.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'egresos', scrollId: 'indicator-card-egresos' }
  },
  {
    keys: ['dias de estada', 'dias estada', 'total dias de estada', 'estadia hospitalaria', 'permanencia hospitalaria', 'dias de estadia'],
    title: 'Total Días de Estada — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Días Estada',
    desc: 'Suma acumulada de los días de permanencia (Fecha Egreso − Fecha Ingreso; mismo día = 1) de los pacientes egresados según norma REM 20 / DEIS.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'estada', scrollId: 'indicator-card-estada' }
  },
  {
    keys: ['promedio dias de estada', 'promedio de dias de estada', 'prom dias estada', 'estada media', 'estadia promedio', 'dias promedio de estada'],
    title: 'Promedio Días de Estada — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Prom. Días Estada',
    desc: 'Número promedio de días de hospitalización por paciente egresado (Total Días de Estada / Total Egresos).',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'prom_estada', scrollId: 'indicator-card-prom_estada' }
  },
  {
    keys: ['estadia < 24h', 'estadia menor a 24 horas', 'ingreso y egreso mismo dia', 'mismo dia', '% estadia < 24h', 'hospitalizacion abreviada'],
    title: '% Estadía < 24h (Ingreso y Egreso Mismo Día)',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ % Estadía < 24h',
    desc: 'Proporción de egresos resueltos en la misma fecha calendario de su ingreso (< 24 horas).',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'mismo_dia_pct', scrollId: 'indicator-card-mismo_dia_pct' }
  },
  {
    keys: ['estadia prolongada', 'estada > 14 dias', 'estadia mayor a 14 dias', '% estada > 14 dias', 'larga estadia', 'outliers estada'],
    title: '% Estadía Prolongada (> 14 días) — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ % Estada > 14 días',
    desc: 'Proporción de egresos hospitalarios que superaron los 14 días de hospitalización.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'prolongada_pct', scrollId: 'indicator-card-prolongada_pct' }
  },
  {
    keys: ['indice de rotacion', 'giro de cama', 'rotacion de camas', 'rotacion (giro)', 'giro cama'],
    title: 'Índice de Rotación (Giro de Cama) — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Rotación (Giro)',
    desc: 'Número de pacientes que egresan por cada cama disponible en el período (Total Egresos / Prom. Camas Disponibles).',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'rotacion', scrollId: 'indicator-card-rotacion' }
  },
  {
    keys: ['intervalo de sustitucion', 'intervalo sustitucion', 'sustitucion de camas', 'tiempo cama vacia'],
    title: 'Intervalo de Sustitución — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Intervalo Sust.',
    desc: 'Tiempo promedio en días que permanece una cama desocupada entre el egreso de un paciente y el ingreso del siguiente.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'sustitucion', scrollId: 'indicator-card-sustitucion' }
  },
  {
    keys: ['tasa de letalidad', 'letalidad hospitalaria', 'mortalidad hospitalaria', 'fallecidos hospitalizados', 'letalidad atencion cerrada'],
    title: 'Tasa de Letalidad — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Letalidad',
    desc: 'Proporción de egresos que terminaron en fallecimiento del paciente ((Decesos / Egresos Netos) * 100).',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'letalidad', scrollId: 'indicator-card-letalidad' }
  },
  {
    keys: ['total ingresos', 'ingresos atencion cerrada', 'admisiones hospitalarias', 'pacientes ingresados'],
    title: 'Total Ingresos — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Ingresos',
    desc: 'Total de admisiones hospitalarias registradas formalmente durante el período de monitoreo.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'ingresos', scrollId: 'indicator-card-ingresos' }
  },
  {
    keys: ['dias inhabilitados', 'camas inhabilitadas', 'camas bloqueadas', 'dias-cama inhabilitados'],
    title: 'Días Inhabilitados — Estadísticos Atención Cerrada',
    path: 'Atención Cerrada ➔ Principales Estadísticos ➔ Días Inhab.',
    desc: 'Sumatoria diaria de camas inhabilitadas en Cuadratura por mantenimiento, aislamiento o reparaciones.',
    action: { view: 'atencion_cerrada', initialTab: 'clinical_stats', initialIndicator: 'inhabilitados', scrollId: 'indicator-card-inhabilitados' }
  },
  {
    keys: ['rem 20', 'rem20', 'censo rem 20', 'movimiento de camas rem 20', 'existencia mes anterior', 'existencia mes siguiente'],
    title: 'Resumen Estadístico Mensual REM 20 (DEIS / MINSAL)',
    path: 'Atención Cerrada ➔ Censo y REM 20',
    desc: 'Tabla oficial del REM 20 por servicio clínico: existencia anterior, ingresos, egresos, días cama y días de estada de los egresados.',
    action: { view: 'atencion_cerrada', initialTab: 'census' }
  },
  {
    keys: ['comges', 'comges 2026', 'compromisos de gestion', 'orientaciones tecnicas', 'ot minsal', 'formulas comges', 'indicadores minsal', 'metas comges', 'ecicep', 'donantes', 'tiempos de espera', 'p75', 'gasto personas naturales', 'ambulatorizacion', 'hospital digital'],
    title: 'Compromisos de Gestión (COMGES) 2026',
    path: 'Indicadores de Gestión ➔ COMGES 2026',
    desc: 'Evaluación mensual de los 23 indicadores normados por el MINSAL, fichas técnicas, fórmulas de cálculo y orientaciones técnicas institucionales.',
    action: { view: 'comgest' }
  },
  {
    keys: ['programacion medica', 'programacion 2026', 'medicos', 'especialidades medicas', 'rendimiento medico', 'rr', 'horas medicas', 'cardiologia', 'traumatologia', 'pediatria', 'ginecologia', 'neurologia', 'cirugia general', 'medicina interna', 'oftalmologia', 'otorrino', 'dermatologia', 'anestesia', 'urologia', 'planificacion rrhh', 'rendimiento mss'],
    title: 'Programación Médica 2026 (Especialidades)',
    path: 'Programación Hospital ➔ Médica',
    desc: 'Planificación de horas contractuales, asignación de rendimiento (R.R.), actividades clínicas y volumen de producción programado.',
    action: { view: 'programacion_medica' }
  },
  {
    keys: ['programacion profesionales', 'profesionales no medicos', 'enfermeria', 'matroneria', 'kinesiologia', 'nutricion', 'tecnologia medica', 'trabajo social', 'psicologia', 'terapia ocupacional', 'fonoaudiologia', 'farmaceuticos', 'horas no medicas', 'atencion profesional'],
    title: 'Programación Profesionales No Médicos 2026',
    path: 'Programación Hospital ➔ Profesionales',
    desc: 'Asignación horaria y producción evaluable para Enfermería, Matronería, Kinesiología, Nutrición, Psicología y Tecnólogos.',
    action: { view: 'programacion_profesionales' }
  },
  {
    keys: ['consultas odontologicas', 'controles odontologicos', 'especialidades odontologicas', 'odontologia', 'dental', 'dentista', 'odontologos', 'salud oral', 'endodoncia', 'periodoncia', 'ortodoncia', 'odontopediatria', 'cirugia maxilofacial', 'rehabilitacion oral', 'consultas y controles', 'produccion odontologica', 'atencion odontologica', 'especialidad dental', 'bics odontologia', 'odo espec'],
    title: 'Consultas y Controles Odontológicos',
    path: 'Gestión Asistencial ➔ Atención Abierta ➔ Consultas Odontológicas',
    desc: 'Panel de producción de consultas y controles por especialidades odontológicas (Endodoncia, Ortodoncia, Periodoncia, Cirugía Maxilofacial, Odontopediatría y Rehabilitación Oral) del Hospital de Villarrica.',
    action: { view: 'esp_odontologicas' }
  },
  {
    keys: ['programacion odontologia', 'programacion dental', 'odontologos', 'salud oral', 'endodoncia', 'periodoncia', 'cirugia maxilofacial', 'ortodoncia', 'odontopediatria', 'rehabilitacion oral', 'horas odontologicas', 'rendimiento dental', 'dentista'],
    title: 'Programación Odontológica 2026',
    path: 'Programación Hospital ➔ Odontología',
    desc: 'Programación de horas y rendimiento R.R. por especialidad dental (Ortodoncia, Endodoncia, Periodoncia, Cirugía Maxilofacial).',
    action: { view: 'programacion_odontologia' }
  },
  {
    keys: ['lista de espera', 'lista de espera medica', 'le medica', 'espera medica', 'dias de espera', 'mediana espera', 'espera > 365 dias', 'criticos lista espera', 'fonasa a-b-c-d', 'piramide etaria', 'ruralidad', 'demora interconsulta', 'ic'],
    title: 'Lista de Espera — Especialidades Médicas (Resumen & Demografía)',
    path: 'Listas de Espera ➔ Médica',
    desc: 'Indicadores globales de demora, distribución por tramos FONASA, pirámide poblacional etaria y mapa territorial de La Araucanía.',
    action: { view: 'lista_espera_medica', tab: 'resumen' }
  },
  {
    keys: ['especialidades lista de espera', 'demanda por especialidad', 'traumatologia espera', 'oftalmologia espera', 'otorrino espera', 'cirugias en espera', 'top especialidades le', 'graficos le especialidad'],
    title: 'Lista de Espera Médica por Especialidad',
    path: 'Listas de Espera ➔ Médica ➔ Especialidades',
    desc: 'Ranking y volumen acumulado de pacientes en espera según la especialidad de destino requerida.',
    action: { view: 'lista_espera_medica', tab: 'especialidades' }
  },
  {
    keys: ['diagnosticos lista de espera', 'cie10', 'patologias en espera', 'enfermedades lista espera', 'cie-10 medicas', 'diagnosticos por especialidad'],
    title: 'Diagnósticos CIE-10 en Lista de Espera Médica',
    path: 'Listas de Espera ➔ Médica ➔ Diagnósticos',
    desc: 'Mapeo clínico de sospechas diagnósticas y clasificaciones CIE-10 asociadas a interconsultas en espera.',
    action: { view: 'lista_espera_medica', tab: 'diagnosticos' }
  },
  {
    keys: ['lista de espera odontologica', 'le odontologica', 'espera dental', 'interconsultas odontologicas', 'tramos espera odontologia', 'ortodoncia espera', 'endodoncia espera', 'maxilofacial espera', 'odontologia le'],
    title: 'Lista de Espera — Especialidades Odontológicas',
    path: 'Listas de Espera ➔ Odontología',
    desc: 'Monitoreo de solicitudes en espera para especialidades dentales, tiempos medios de demora y perfil sociodemográfico.',
    action: { view: 'lista_espera_odontologica', tab: 'resumen' }
  },
  {
    keys: ['ley 19664', 'ley 19.664', 'metas 19664', 'formativo', 'altas odontologicas', 'urgencia ley 19664', 'cesareas', 'outliers', 'cancer y ges', 'metas medicos'],
    title: 'Metas Sanitarias Ley 19.664 (Médicos y Odontólogos)',
    path: 'Indicadores ➔ Ley 19.664',
    desc: 'Monitoreo de metas formativas 2026: Altas Odontológicas, Atención en Urgencia, Tasas de Cesáreas, Estancias Outliers y Cáncer/GES.',
    action: { view: 'ley19664' }
  },
  {
    keys: ['ley 20707', 'ley 20.707', 'metas 20707', 'ueh', 'pabellon ley 20707', 'upc', 'pauta pediatrica', 'gin-obs', 'medicos y odontologos metas'],
    title: 'Metas Sanitarias Ley 20.707 (Unidades Asistenciales)',
    path: 'Indicadores ➔ Ley 20.707',
    desc: 'Evaluación y seguimiento de metas clínicas por unidades: UEH, Pabellón, UPC, Pauta Pediátrica y Gineco-Obstetricia.',
    action: { view: 'ley20707' }
  }
];

function App() {
  // ─── AUTH STATE ────────────────────────────────────────────────────────────
  const [session, setSession] = useState(() => getSession());
  const [showUserMgmt, setShowUserMgmt] = useState(false);
  const inactivityTimer = useRef(null);

  const handleLogin = useCallback((newSession) => {
    setSession(newSession);
  }, []);

  const handleLogout = useCallback(() => {
    destroySession();
    setSession(null);
    setShowUserMgmt(false);
  }, []);

  // Reset inactivity timer on any user action
  const resetTimer = useCallback(() => {
    refreshSession();
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(handleLogout, SESSION_TIMEOUT_MS);
  }, [handleLogout]);

  useEffect(() => {
    if (!session) return;
    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer(); // Start timer immediately
    return () => {
      events.forEach(ev => window.removeEventListener(ev, resetTimer));
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [session, resetTimer]);


  // ─── APP STATE ─────────────────────────────────────────────────────────────
  const getInitialView = () => {
    const hash = window.location.hash.replace('#', '');
    if (hash) return hash;
    const saved = localStorage.getItem('cg_villarrica_active_view');
    if (saved) return saved;
    return 'home';
  };

  const [activeView, setActiveView] = useState(getInitialView);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [expandedMenu, setExpandedMenu] = useState(null);
  const [expandedSubMenu, setExpandedSubMenu] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mammographyInitialTab, setMammographyInitialTab] = useState('summary');
  const [mammographyFilterNsp, setMammographyFilterNsp] = useState(false);
  const [closedAttentionInitialTab, setClosedAttentionInitialTab] = useState(null);
  const [closedAttentionInitialSubTab, setClosedAttentionInitialSubTab] = useState(null);
  const [closedAttentionInitialIndicator, setClosedAttentionInitialIndicator] = useState(null);
  const [listaEsperaInitialTab, setListaEsperaInitialTab] = useState(null);
  const [programacionInitialSearch, setProgramacionInitialSearch] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [sidebarFocusedIdx, setSidebarFocusedIdx] = useState(0);
  const sidebarRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    localStorage.setItem('cg_villarrica_active_view', activeView);
    if (window.location.hash.replace('#', '') !== activeView) {
      window.history.replaceState(null, '', `#${activeView}`);
    }
  }, [activeView]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash) {
        setActiveView(prev => {
          if (prev !== hash) {
            localStorage.setItem('cg_villarrica_active_view', hash);
            return hash;
          }
          return prev;
        });
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  const navigateToView = (view) => {
    setMammographyInitialTab('summary');
    setMammographyFilterNsp(false);
    setClosedAttentionInitialTab(null);
    setClosedAttentionInitialSubTab(null);
    setClosedAttentionInitialIndicator(null);
    setActiveView(view);
    localStorage.setItem('cg_villarrica_active_view', view);
    window.location.hash = view;
  };

  const handleMenuClick = (id) => {
    if (menuStructure.find(m => m.id === id)?.subItems) {
      setExpandedMenu(expandedMenu === id ? null : id);
    } else {
      navigateToView(id);
      setIsSidebarOpen(false);
    }
  };

  const searchResults = searchQuery.trim() === '' ? [] : (() => {
    const queryNormalized = searchQuery.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const queryTokens = queryNormalized.split(/\s+/).filter(t => t.length > 1);
    
    if (queryTokens.length === 0 && queryNormalized.length > 0) {
      queryTokens.push(queryNormalized);
    }

    return searchIndex
      .map(item => {
        let score = 0;
        const titleNorm = item.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const descNorm = item.desc.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        
        // Match full query
        if (titleNorm.includes(queryNormalized)) score += 100;
        if (descNorm.includes(queryNormalized)) score += 30;
        
        item.keys.forEach(key => {
          const keyNorm = key.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (keyNorm === queryNormalized) {
            score += 80;
          } else if (keyNorm.includes(queryNormalized)) {
            score += 40;
          }
        });

        // Match tokens
        queryTokens.forEach(token => {
          if (titleNorm.includes(token)) score += 15;
          if (descNorm.includes(token)) score += 5;
          item.keys.forEach(key => {
            const keyNorm = key.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (keyNorm.includes(token)) score += 10;
          });
        });

        return { ...item, score };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5); // Limit to top 5 extremely relevant results
  })();

  const handleSearchResultClick = (action) => {
    setSearchQuery('');
    
    if (action.tab) {
      setMammographyInitialTab(action.tab);
      setListaEsperaInitialTab(action.tab);
    } else {
      setMammographyInitialTab('summary');
      setListaEsperaInitialTab(null);
    }

    if (action.search) {
      setProgramacionInitialSearch(action.search);
    } else {
      setProgramacionInitialSearch('');
    }
    
    if (action.filterNsp) {
      setMammographyFilterNsp(true);
    } else {
      setMammographyFilterNsp(false);
    }

    // Handle ClosedAttentionDashboard tab navigation
    if (action.initialTab) {
      setClosedAttentionInitialTab(action.initialTab);
    } else {
      setClosedAttentionInitialTab(null);
    }
    if (action.initialSubTab) {
      setClosedAttentionInitialSubTab(action.initialSubTab);
    } else {
      setClosedAttentionInitialSubTab(null);
    }
    if (action.initialIndicator) {
      setClosedAttentionInitialIndicator(action.initialIndicator);
    } else {
      setClosedAttentionInitialIndicator(null);
    }

    setActiveView(action.view);
    
    if (action.scrollId) {
      setTimeout(() => {
        const el = document.getElementById(action.scrollId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('search-highlight-pulse');
          setTimeout(() => {
            el.classList.remove('search-highlight-pulse');
          }, 3000);
        }
      }, 600);
    }
  };

  const handleSubMenuClick = (e, id) => {
    e.stopPropagation();
    setExpandedSubMenu(expandedSubMenu === id ? null : id);
  };

  const handleSearchKeyDown = (e) => {
    if (searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHoveredIdx(prev => (prev === null || prev >= searchResults.length - 1 ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHoveredIdx(prev => (prev === null || prev <= 0 ? searchResults.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const targetIdx = hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < searchResults.length ? hoveredIdx : 0;
      handleSearchResultClick(searchResults[targetIdx].action);
      setHoveredIdx(null);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSearchQuery('');
      setHoveredIdx(null);
    }
  };

  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleSidebarKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsSidebarOpen(false);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        const container = sidebarRef.current;
        if (!container) return;
        const items = Array.from(container.querySelectorAll('.menu-item-main, .submenu-item'));
        if (items.length === 0) return;
        e.preventDefault();
        if (e.key === 'ArrowDown') {
          setSidebarFocusedIdx(prev => {
            const next = prev < items.length - 1 ? prev + 1 : 0;
            items[next]?.scrollIntoView({ block: 'nearest' });
            return next;
          });
        } else if (e.key === 'ArrowUp') {
          setSidebarFocusedIdx(prev => {
            const next = prev > 0 ? prev - 1 : items.length - 1;
            items[next]?.scrollIntoView({ block: 'nearest' });
            return next;
          });
        } else if (e.key === 'Enter') {
          const idx = Math.min(Math.max(0, sidebarFocusedIdx), items.length - 1);
          items[idx]?.click();
        }
      }
    };
    window.addEventListener('keydown', handleSidebarKeyDown);
    return () => window.removeEventListener('keydown', handleSidebarKeyDown);
  }, [isSidebarOpen, sidebarFocusedIdx, expandedMenu, expandedSubMenu]);

  useEffect(() => {
    const container = sidebarRef.current;
    if (!container || !isSidebarOpen) return;
    const items = Array.from(container.querySelectorAll('.menu-item-main, .submenu-item'));
    items.forEach((el, idx) => {
      if (idx === sidebarFocusedIdx) {
        el.style.outline = '2px solid rgba(99, 102, 241, 0.85)';
        el.style.background = 'rgba(99, 102, 241, 0.18)';
        el.style.borderRadius = '10px';
      } else {
        el.style.outline = '';
        el.style.background = '';
      }
    });
  }, [isSidebarOpen, sidebarFocusedIdx, expandedMenu, expandedSubMenu]);

  // ─── RENDER LOGIN IF NOT AUTHENTICATED ────────────────────────────────────
  if (!session) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="App">
      {/* User Management Modal */}
      <AnimatePresence>
        {showUserMgmt && (
          <UserManagementPanel
            currentUser={session}
            onClose={() => setShowUserMgmt(false)}
          />
        )}
      </AnimatePresence>

      {/* Premium Glass Nav */}
      <nav className="premium-nav">
        <button 
          className="quick-icon-btn" 
          style={{ width: '48px', height: '48px', background: 'var(--text-dark)', margin: 0 }} 
          onClick={() => setIsSidebarOpen(true)}
        >
          <Menu size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', cursor: 'pointer' }} onClick={() => navigateToView('home')}>
          <div style={{ background: 'var(--primary-accent)', width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
            <TrendingUp size={20} />
          </div>
          <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-dark)', letterSpacing: '-0.5px' }}>CG <span style={{ color: 'var(--primary-accent)' }}>VILLARRICA</span></span>
        </div>

        {/* Global Compact Search for Submenus */}
        {activeView !== 'home' && (
          <div className="smart-search-container" style={{ position: 'relative', width: '350px', marginLeft: '24px' }}>
            <div className="smart-search-bar" style={{ height: '42px', borderRadius: '21px', background: '#f1f5f9', boxShadow: 'none', border: '1px solid #e2e8f0' }}>
              <Search size={18} color="#64748b" />
              <input 
                placeholder="Busca ej. 'NSP', 'pabellón'..." 
                value={searchQuery} 
                onChange={(e) => { setSearchQuery(e.target.value); setHoveredIdx(0); }} 
                onKeyDown={handleSearchKeyDown}
                style={{ fontSize: '0.9rem', background: 'transparent' }}
              />
            </div>

            <AnimatePresence>
              {searchResults.length > 0 && (
                <motion.div 
                  className="search-results-dropdown"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: 0,
                    width: '500px',
                    background: 'rgba(255, 255, 255, 0.98)',
                    backdropFilter: 'blur(16px)',
                    borderRadius: '16px',
                    border: '1px solid rgba(0, 0, 0, 0.08)',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
                    zIndex: 2000,
                    maxHeight: '400px',
                    overflowY: 'auto',
                    padding: '8px'
                  }}
                >
                  <div style={{ padding: '6px 12px', fontSize: '0.72rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Resultados de Búsqueda Temática
                  </div>
                  {searchResults.map((result, idx) => (
                    <div
                      key={idx}
                      className="search-result-item"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => handleSearchResultClick(result.action)}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        transition: 'background 0.2s',
                        background: hoveredIdx === idx ? 'rgba(0, 0, 0, 0.04)' : 'transparent',
                        borderBottom: idx < searchResults.length - 1 ? '1px solid rgba(0,0,0,0.03)' : 'none',
                        textAlign: 'left'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.92rem', fontWeight: '700', color: '#1a365d' }}>{result.title}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748b', background: 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '20px' }}>{result.path}</span>
                      </div>
                      <span style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: '1.3' }}>{result.desc}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="nav-links" style={{ marginLeft: 'auto' }}>
          <span className="nav-link" onClick={() => navigateToView('home')}>BIENVENIDA</span>
          <span className="nav-link" onClick={() => navigateToView('produccion_general')}>ESTADÍSTICAS</span>
          <span className="nav-link" onClick={() => navigateToView('repositorio')}>REPOSITORIO</span>

          {/* User badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', borderRadius: '40px', padding: '5px 14px 5px 8px', border: '1px solid #e2e8f0' }}>
            <div style={{ width: '28px', height: '28px', background: session.role === 'admin' ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'linear-gradient(135deg,#0ea5e9,#38bdf8)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {session.role === 'admin' ? <Shield size={14} color="white" /> : <User size={14} color="white" />}
            </div>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.name}</span>
          </div>

          {/* Admin: user management button */}
          {session.role === 'admin' && (
            <button
              onClick={() => setShowUserMgmt(true)}
              title="Gestión de usuarios"
              style={{ background: '#ede9fe', border: 'none', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#6366f1', fontWeight: 700, fontSize: '0.78rem', fontFamily: 'inherit' }}
            >
              <Shield size={15} />
              <span style={{ display: 'none' }} className="nav-label">Usuarios</span>
            </button>
          )}

          {/* Logout button */}
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            style={{ background: '#fee2e2', border: 'none', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: '#dc2626', fontWeight: 700, fontSize: '0.78rem', fontFamily: 'inherit' }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </nav>

      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div className="search-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsSidebarOpen(false)} style={{ zIndex: 1900 }} />
            <motion.div ref={sidebarRef} className="collapsible-sidebar open" initial={{ x: -450 }} animate={{ x: 24 }} exit={{ x: -450 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexShrink: 0 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>Menú</h3>
                  <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.45)', fontWeight: 600 }}>Usa ↑↓ y Enter para navegar</span>
                </div>
                <X size={22} cursor="pointer" onClick={() => setIsSidebarOpen(false)} style={{ opacity: 0.5 }} />
              </div>

              <div className="menu-scroll-area">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {menuStructure.map(item => (
                  <div key={item.id} className="menu-item-container">
                    <div className={`menu-item-main ${activeView === item.id ? 'active' : ''}`} onClick={() => handleMenuClick(item.id)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>{item.icon} <span>{item.label}</span></div>
                      {item.subItems && <ChevronDown size={18} style={{ transform: expandedMenu === item.id ? 'rotate(180deg)' : 'none', transition: '0.3s' }} />}
                    </div>
                    
                    <AnimatePresence>
                      {expandedMenu === item.id && item.subItems && (
                        <motion.div className="submenu-container" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}>
                          {item.id === 'produccion_general' && (
                            <div
                              className="submenu-item"
                              style={{ fontWeight: 700, color: '#93c5fd' }}
                              onClick={() => { navigateToView('produccion_general'); setIsSidebarOpen(false); }}
                            >
                              Ver Portal General de Producción
                            </div>
                          )}
                          {item.subItems.map(sub => {
                            const children = sub.nested || sub.subNested;
                            return (
                              <div key={sub.id} className="menu-item-container">
                                <div className="submenu-item" onClick={(e) => children ? handleSubMenuClick(e, sub.id) : (navigateToView(sub.id), setIsSidebarOpen(false))}>
                                  {sub.label}
                                  {children && <ChevronRight size={14} style={{ transform: expandedSubMenu === sub.id ? 'rotate(90deg)' : 'none', transition: '0.3s' }} />}
                                </div>
                                {expandedSubMenu === sub.id && children && (
                                  <div style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                                    {children.map(nest => {
                                      const grandChildren = nest.subNested || nest.items;
                                      return (
                                        <div key={nest.id} className="menu-item-container">
                                          <div 
                                            className="submenu-item" 
                                            style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.65)' }} 
                                            onClick={(e) => {
                                              if (grandChildren) {
                                                e.stopPropagation();
                                                setExpandedSubMenu(expandedSubMenu === nest.id ? null : nest.id);
                                              } else {
                                                navigateToView(nest.id);
                                                setIsSidebarOpen(false);
                                              }
                                            }}
                                          >
                                            {nest.label}
                                            {grandChildren && <ChevronRight size={12} style={{ transform: expandedSubMenu === nest.id ? 'rotate(90deg)' : 'none', transition: '0.3s' }} />}
                                          </div>
                                          
                                          {expandedSubMenu === nest.id && grandChildren && (
                                            <div style={{ paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                                              {grandChildren.map(sn => (
                                                <div key={sn.id} className="menu-item-container">
                                                  <div 
                                                    className="submenu-item" 
                                                    style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.55)' }}
                                                    onClick={(e) => {
                                                      if (sn.items) {
                                                        e.stopPropagation();
                                                        setExpandedSubMenu(expandedSubMenu === sn.id ? null : sn.id);
                                                      } else {
                                                        navigateToView(sn.id);
                                                        setIsSidebarOpen(false);
                                                      }
                                                    }}
                                                  >
                                                    {sn.label}
                                                    {sn.items && <ChevronRight size={10} style={{ transform: expandedSubMenu === sn.id ? 'rotate(90deg)' : 'none', transition: '0.3s' }} />}
                                                  </div>
                                                  
                                                  {expandedSubMenu === sn.id && sn.items && (
                                                    <div style={{ paddingLeft: '12px', display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                                                      {sn.items.map(leaf => (
                                                        <div 
                                                          key={leaf.id} 
                                                          className="submenu-item" 
                                                          style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.45)' }}
                                                          onClick={() => { navigateToView(leaf.id); setIsSidebarOpen(false); }}
                                                        >
                                                          {leaf.label}
                                                        </div>
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main className="page-transition-wrapper">
        <AnimatePresence mode="wait">
          {activeView === 'home' ? (
            <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              
              <div className="hero-illiers" style={{ backgroundImage: `url(${imgHero})` }}>
                <h1>Control de <span style={{ color: 'var(--primary-accent)' }}>Gestión</span></h1>
                <p style={{ position: 'relative', fontSize: '1.8rem', fontWeight: 800, marginTop: '-12px', marginBottom: '28px', color: 'rgba(255, 255, 255, 0.95)', textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>Hospital de Villarrica</p>
                
                {/* Immersive Smart Search Bar */}
                <div className="smart-search-container" style={{ position: 'relative', width: '100%', maxWidth: '600px', margin: '0 auto' }}>
                  <div className="smart-search-bar">
                    <Search size={24} color="#999" />
                    <input 
                      placeholder="Busca de forma inteligente: ej. 'NSP mamografías', 'pabellón', 'metas'..." 
                      value={searchQuery} 
                      onChange={(e) => { setSearchQuery(e.target.value); setHoveredIdx(0); }} 
                      onKeyDown={handleSearchKeyDown}
                    />
                  </div>

                  <AnimatePresence>
                    {searchResults.length > 0 && (
                      <motion.div 
                        className="search-results-dropdown"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 8px)',
                          left: 0,
                          width: '100%',
                          background: 'rgba(255, 255, 255, 0.95)',
                          backdropFilter: 'blur(16px)',
                          borderRadius: '16px',
                          border: '1px solid rgba(0, 0, 0, 0.08)',
                          boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
                          zIndex: 2000,
                          maxHeight: '380px',
                          overflowY: 'auto',
                          padding: '8px'
                        }}
                      >
                        <div style={{ padding: '6px 12px', fontSize: '0.72rem', fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          Resultados de Búsqueda Temática
                        </div>
                        {searchResults.map((result, idx) => (
                          <div
                            key={idx}
                            className="search-result-item"
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            onClick={() => handleSearchResultClick(result.action)}
                            style={{
                              padding: '12px 16px',
                              borderRadius: '12px',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                              transition: 'background 0.2s',
                              background: hoveredIdx === idx ? 'rgba(0, 0, 0, 0.04)' : 'transparent',
                              borderBottom: idx < searchResults.length - 1 ? '1px solid rgba(0,0,0,0.03)' : 'none',
                              textAlign: 'left'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.92rem', fontWeight: '700', color: '#1a365d' }}>{result.title}</span>
                              <span style={{ fontSize: '0.7rem', fontWeight: '800', color: '#64748b', background: 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '20px' }}>{result.path}</span>
                            </div>
                            <span style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: '1.3' }}>{result.desc}</span>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="main-content">
                <div className="feature-large">
                  <motion.div className="feature-image-box" initial={{ x: -30, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }}>
                    <img src={imgProduction} alt="Producción General" />
                  </motion.div>
                  <motion.div className="feature-glass-card" initial={{ x: 30, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }}>
                    <span style={{ color: 'var(--primary-accent)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px' }}>Portal de Gestión</span>
                    <h2 style={{ margin: '16px 0' }}>Estadísticas generales de producción</h2>
                    <p style={{ marginBottom: '32px', lineHeight: '1.8' }}>
                      Las <strong>Estadísticas Hospitalarias</strong> según el MINSAL constituyen el conjunto de registros que resumen la actividad asistencial y el uso de recursos. La producción se define como el conjunto de prestaciones (consultas, cirugías, egresos) otorgadas para recuperar la salud de la población, permitiendo una planificación estratégica fundamentada.
                    </p>
                    <button className="read-more-btn" onClick={() => navigateToView('produccion_general')} style={{ background: 'var(--primary-accent)' }}>
                      Ingresar al Portal <ArrowUpRight size={20} />
                    </button>
                  </motion.div>
                </div>

                <div className="indicator-grid">
                  {indicatorCards.map(card => (
                    <motion.div key={card.id} className="indicator-card" whileHover={{ scale: 1.03 }} onClick={() => navigateToView(card.id)}>
                      <img src={card.image} alt={card.title} />
                      <div className="indicator-overlay">
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.8 }}>{card.type}</span>
                        <h4 style={{ fontSize: '1.4rem', marginTop: '8px' }}>{card.title}</h4>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <div
              key="detail"
              style={{
                maxWidth: (activeView === 'urgencia' || activeView === 'sigcom' || activeView === 'convergencia_2027') ? '100%' : '1400px',
                width: '100%',
                margin: '0 auto',
                padding: (activeView === 'urgencia' || activeView === 'sigcom' || activeView === 'convergencia_2027') ? '84px 16px 40px 16px' : '100px 40px'
              }}
            >
              <ViewErrorBoundary>
              {activeView === 'produccion_general' && (
                <ProductionPortal 
                  onBack={() => navigateToView('home')} 
                  onNavigate={(caseId) => navigateToView(caseId)} 
                />
              )}
              {activeView === 'atencion_abierta' && (
                <ProductionPortal 
                  title="Atención Abierta"
                  onBack={() => navigateToView('produccion_general')}
                  onNavigate={(id) => navigateToView(id)}
                  cases={[
                    { id: 'esp_medicas', title: 'Consultas Especialidades Médicas', icon: <Stethoscope size={24} />, image: imgConsultation, desc: 'Gestión y control de la actividad de especialidades médicas directo desde HOJA_DIARIA Oracle.', color: '#2ecc71' },
                    { id: 'prof_no_medicos', title: 'Consultas Profesionales No Médicos', icon: <User size={24} />, image: imgConsultation, desc: 'Atención de profesionales no médicos (Enfermería, Matonería, etc).', color: '#3498db' },
                    { id: 'esp_odontologicas', title: 'Consultas Odontológicas', icon: <Stethoscope size={24} />, image: imgOdontologia, desc: 'Producción de la especialidad odontológica y urgencias dentales.', color: '#f1c40f' }
                  ]}
                />
              )}
              {activeView === 'procedimientos_especialidades' && (
                <ProductionPortal 
                  title="Servicios de apoyo diagnóstico"
                  onBack={() => navigateToView('produccion_general')}
                  onNavigate={(id) => navigateToView(id)}
                  cases={[
                    { id: 'imagenologia', title: 'Imagenología', icon: <Search size={24} />, image: imgStats, desc: 'Control de producción de exámenes diagnósticos por imagen.', color: '#9b59b6' },
                    { id: 'endoscopia', title: 'Procedimientos Endoscópicos (REDCap)', icon: <Stethoscope size={24} />, image: imgConsultation, desc: 'Base de datos integrada de endoscopías y colonoscopías realizadas.', color: '#10b981' },
                    { id: 'farmacia', title: 'Producción de Farmacia', icon: <ClipboardList size={24} />, image: imgStats, desc: 'Análisis dinámico de dispensación de medicamentos por servicios clínicos y áreas.', color: '#0ea5e9' },
                    { id: 'laboratorio', title: 'Producción de Laboratorio Clínico', icon: <Activity size={24} />, image: imgProduction, desc: 'Panel ejecutivo analítico del Laboratorio Clínico y validación REM 03.', color: '#8b5cf6' }
                  ]}
                />
              )}
              {activeView === 'imagenologia' && (
                <ProductionPortal 
                  title="Procedimientos de imagenología"
                  onBack={() => navigateToView('procedimientos_especialidades')}
                  onNavigate={(id) => navigateToView(id)}
                  cases={[
                    { id: 'mamografias', title: 'Producción mamografías (REDCap)', icon: <Activity size={24} />, image: imgProduction, desc: 'Base de datos de mamografías integrada desde REDCap.', color: '#e74c3c' },
                    { id: 'radiografias', title: 'Producción radiografías', icon: <Search size={24} />, image: imgStats, desc: 'Control de actividad y tiempos de espera en radiografía convencional.', color: '#3498db' },
                    { id: 'tac', title: 'Producción de TAC', icon: <Activity size={24} />, image: imgStats, desc: 'Rendimiento y agenda de tomografía axial computarizada.', color: '#2ecc71' },
                    { id: 'ecografias', title: 'Producción de ecografías', icon: <Activity size={24} />, image: imgStats, desc: 'Seguimiento de ecografías generales y gineco-obstétricas.', color: '#f1c40f' }
                  ]}
                />
              )}
              {(activeView === 'atencion_cerrada' || activeView === 'censo') && (
                <ClosedAttentionDashboard 
                  key={`closed-${closedAttentionInitialTab || 'default'}-${closedAttentionInitialSubTab || 'default'}-${closedAttentionInitialIndicator || 'default'}`}
                  onBack={() => navigateToView('produccion_general')}
                  initialTab={closedAttentionInitialTab}
                  initialSubTab={closedAttentionInitialSubTab}
                  initialIndicator={closedAttentionInitialIndicator}
                />
              )}
              {activeView === 'urgencia' && (
                <EmergencyDashboard onBack={() => navigateToView('produccion_general')} />
              )}
              {(activeView === 'estadistica' || activeView === 'quirurgica') && <SurgicalDashboard onBack={() => navigateToView(activeView === 'estadistica' ? 'home' : 'produccion_general')} />}
              {(activeView === 'indicadores' || activeView === 'ley15707') && <HealthGoals onBack={() => navigateToView('home')} />}
              {activeView === 'ley18834' && <HealthGoalsLey18834 onBack={() => navigateToView('home')} />}
              {activeView === 'ley19664' && <HealthGoalsLey19664 onBack={() => navigateToView('home')} />}
              {activeView === 'ley20707' && <HealthGoalsLey20707 onBack={() => navigateToView('home')} />}
              {activeView === 'repositorio' && <DocumentRepository onBack={() => navigateToView('home')} />}
              {activeView === 'mamografias' && (
                <MammographyDashboard 
                  onBack={() => navigateToView('imagenologia')} 
                  initialTab={mammographyInitialTab}
                  initialFilterNsp={mammographyFilterNsp}
                />
              )}
              {activeView === 'radiografias' && (
                <RadiologyDashboard 
                  onBack={() => navigateToView('imagenologia')} 
                  initialTab={mammographyInitialTab}
                  initialFilterNsp={mammographyFilterNsp}
                />
              )}
              {activeView === 'tac' && (
                <TacDashboard 
                  onBack={() => navigateToView('imagenologia')} 
                  initialTab={mammographyInitialTab}
                  initialFilterNsp={mammographyFilterNsp}
                />
              )}
              {activeView === 'ecografias' && (
                <UltrasoundDashboard 
                  onBack={() => navigateToView('imagenologia')} 
                  initialTab={mammographyInitialTab}
                  initialFilterNsp={mammographyFilterNsp}
                />
              )}
              {activeView === 'endoscopia' && (
                <EndoscopyDashboard 
                  onBack={() => navigateToView('procedimientos_especialidades')} 
                  initialTab={mammographyInitialTab}
                  initialFilterNsp={mammographyFilterNsp}
                />
              )}
              {activeView === 'farmacia' && (
                <PharmacyDashboard 
                  onBack={() => navigateToView('procedimientos_especialidades')} 
                />
              )}
              {activeView === 'laboratorio' && (
                <LaboratoryDashboard 
                  onBack={() => navigateToView('procedimientos_especialidades')} 
                />
              )}
              {(activeView === 'actividades_medicina' || activeView === 'esp_medicas') && (
                <ActividadesMedicinaDashboard 
                  onBack={() => navigateToView('atencion_abierta')} 
                />
              )}
              {activeView === 'esp_odontologicas' && (
                <ConsultasOdontologicasDashboard
                  onBack={() => navigateToView('atencion_abierta')}
                />
              )}
              {activeView === 'prof_no_medicos' && (
                <ProfesionalesApsDashboard 
                  onBack={() => navigateToView('atencion_abierta')} 
                />
              )}
              {activeView === 'costeo' && (
                <ProductionPortal 
                  title="Costeo GRD y Eficiencia"
                  onBack={() => navigateToView('home')}
                  onNavigate={(id) => navigateToView(id)}
                  cases={[
                    { id: 'sigcom', title: 'Análisis Proyectivo SIGCOM', icon: <Activity size={24} />, image: imgStats, desc: 'Costeo por área productiva y análisis financiero institucional vs Banda MINSAL.', color: '#e74c3c' },
                    { id: 'convergencia_2027', title: 'Convergencia MINSAL 2027 (Ficha 121121)', icon: <TrendingUp size={24} />, image: imgProduction, desc: 'Auditoría Ficha 121121 vs SIGCOM, simulador Índice de Convergencia 2027 y matriz Hoja 7.', color: '#10b981' },
                    { id: 'visor_grd', title: 'Visor Analítico GRD (Próximamente)', icon: <TrendingUp size={24} />, image: imgProduction, desc: 'Análisis de Casuística Hospitalaria, Peso GRD, IMAE e impacto por servicio clínico.', color: '#3498db' }
                  ]}
                />
              )}
              {activeView === 'sigcom' && (
                <SigcomDashboard key="sigcom-costeo" initialTab="costeo" onBack={() => navigateToView('costeo')} />
              )}
              {activeView === 'convergencia_2027' && (
                <SigcomDashboard key="sigcom-convergencia" initialTab="simulador" onBack={() => navigateToView('costeo')} />
              )}
              {activeView === 'solicitudes_ciudadanas' && (
                <SolicitudesDashboard onBack={() => navigateToView('home')} />
              )}
              {activeView === 'acuerdo_minsal' && (
                <AcuerdoMinsalDashboard onBack={() => navigateToView('home')} />
              )}
              {activeView === 'comgest' && (
                <ComgesDashboard onBack={() => navigateToView('home')} />
              )}
              {activeView === 'programacion_medica' && (
                <ProgramacionMedicaDashboard key={`prog-med-${programacionInitialSearch}`} initialSearch={programacionInitialSearch} onBack={() => navigateToView('home')} />
              )}
              {activeView === 'programacion_profesionales' && (
                <ProgramacionProfesionalesDashboard key={`prog-prof-${programacionInitialSearch}`} initialSearch={programacionInitialSearch} onBack={() => navigateToView('home')} />
              )}
              {activeView === 'programacion_odontologia' && (
                <ProgramacionOdontologiaDashboard key={`prog-odont-${programacionInitialSearch}`} initialSearch={programacionInitialSearch} onBack={() => navigateToView('home')} />
              )}
              {activeView === 'lista_espera_medica' && (
                <ListaEsperaDashboard key={`medica-${listaEsperaInitialTab}`} tipo="Médica" initialTab={listaEsperaInitialTab} onBack={() => navigateToView('home')} />
              )}
              {activeView === 'lista_espera_odontologica' && (
                <ListaEsperaDashboard key={`odontologica-${listaEsperaInitialTab}`} tipo="Odontológica" initialTab={listaEsperaInitialTab} onBack={() => navigateToView('home')} />
              )}
              </ViewErrorBoundary>
            </div>
          )}
        </AnimatePresence>
      </main>

      <footer style={{ padding: '60px 40px', background: 'transparent', color: 'var(--text-dark)', marginTop: '80px', textAlign: 'center', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
        <p style={{ fontWeight: 700, fontSize: '0.92rem', opacity: 0.9 }}>© 2026 Departamento de Control de Gestión • Hospital Villarrica</p>
        <p style={{ fontSize: '0.75rem', marginTop: '6px', opacity: 0.45, fontWeight: 800, letterSpacing: '1px' }}>BY GPS</p>
      </footer>
    </div>
  );
}

export default App;
