// ============================================================================
// FICHA 121121 — HOSPITAL DE VILLARRICA · CONVERGENCIA CLÍNICO-FINANCIERA 2027
// Fuentes oficiales:
//   - Ficha_121121_Hospital_de_Villarrica.xlsx (DIGERA / DIVPRE, M$ 2026)
//   - Convergencia_Presupuestaria_Dashboard 23.11.26.html (Bloques H, 12, 13, XA)
//   - Registros locales verificados: SIGCOM Cubo 9 (Ene 2025 - Oct 2026),
//     Acuerdo GRD MINSAL 2026 (Ene-Oct), Censo, Libro Pabellón, RCE Especialistas,
//     RCE Profesionales y Urgencia DAU.
// Nota: Todas las cifras monetarias del modelo MINSAL están en M$ 2026 (miles de CLP).
//       1.000 M$ = 1 MM$ (millón de pesos).
// ============================================================================

export const FICHA_META = {
  codDeis: 121121,
  nombre: 'Hospital de Villarrica',
  servicioSalud: 'S.S. Araucanía Sur',
  grupoMesa: 'G3',
  grupoMesaNombre: 'G3 · Mediano con cuidados críticos',
  nEstablecimientosGrupo: 16,
  grupoGRD: 'Grupo 1',
  deflactor2027: 1.0288,
  fechaPanelDigera: '23-11-2026',
  ventanaSigcomDigera: 'Enero 2025 – Mayo 2026',
};

// Valores exactos del modelo DIGERA/DIVPRE (M$ 2026)
export const DIGERA_MODEL = {
  financiero: {
    planificacion2026: 56257505.18,
    planSt21: 35074879.16,
    planSt22: 21182626.02,
    st21Total2026: 35984936.89,
    st21NoConsiderado2026: 910057.73,
    st22Variable2026: 11040012.74,
    st22Gestionable2026: 2742640.65,
    st22Estructural2026: 7399972.63,
    ley2026: 54306535.0,
    gasto2025Depurado: 51416399.82,
    ppto2027: 60435164.27,        // deflactado ÷ 1,0288 (M$ 2026)
    ppto2027M2027: 62175697.0,    // M$ 2027 nominal
    ppto2027St21: 39074146.58,
    ppto2027St22: 21337789.66,
    ppto2027St29: 23228.03,
    produccionValorizada2025: 43897841.08,
    indice2025: 0.78030195,
    medianaG3Indice2025: 0.808124,
    produccion2027Digera: 50304033.35,
    gastoEsperado2027Digera: 58620891.58,
    gastoVar2027Digera: 2363386.40,
    indice2027Digera: 0.85812467,
    medianaG3Indice2027: 0.86847154,
    medianaG3ProdVsPpto27: 1.01019148,
    comprasExtrahospFueraModelo: 1870874.52,
    cambio2027Egresos: 1876838.85,
    cambio2027CMA: 2397674.44,
    cambio2027Consultas: 577686.43,
    h2027Consultas: 1500769.69,
    at2027: 53222.86,
  },
  componentes: {
    A_grdValidado: 24681484.36,       // grdGasto 24,423,341.26 + grdAT 258,143.10
    A_grdGasto: 24423341.26,
    A_grdAT: 258143.10,
    B_grdNoValidado: -2182635.69,
    C_ambulatorioMLE: 9898341.20,
    D_urgenciaMLE: 4536394.49,
    E_hospDomiciliaria: 687687.00,
    F_trasplantes: 0,
    G_saludOral: 642911.07,
    H_farmaciaTotal: 5633658.64,      // 4,497,822.50 Abierta + 1,135,836.14 Urgencia
    H_abierta: 4497822.50,
    H_urgencia: 1135836.14,
  },
  lineasBase: [
    { key: 'cerrada', nombre: 'Atención cerrada y CMA', val: 22498848.67, cost: 26922968.08, cost25: 24430620.74, medianaG3: 0.88259 },
    { key: 'abierta', nombre: 'Atención abierta',       val: 15039074.78, cost: 19252443.37, cost25: 17890203.96, medianaG3: 0.76690 },
    { key: 'urgencia', nombre: 'Urgencia',              val: 5672230.63,  cost: 9692597.19,  cost25: 8735866.84,  medianaG3: 0.59792 },
    { key: 'hd',       nombre: 'Hosp. domiciliaria',    val: 687687.00,   cost: 389496.54,   cost25: 359708.28,   medianaG3: 1.27202 },
  ],
  sim: {
    ce: {
      egrBase: 5874,
      cmaBase: 2863,
      pmEBase: 0.905418675519237,
      pmCBase: 0.57477086971708,
      pmE26: 0.9304943049601956,
      valBase: 22498848.6712156,
      costBase: 26922968.083789065,
      cvE: 3216225.7530419063,
      cvC: 995128.6550349401,
      pba: 3193.66901212708,       // Precio base con zona (M$/UPH)
      pbSinZona: 3096.349,
      ajusteZona: 97.32001212708,
      e27Ratio: 1.08869594824651,  // 6395 / 5874
      egr27Digera: 6395,
      pe27Digera: 0.9235502918620846,
      c27Ratio: 1.4432413552217953, // 4132 / 2863
      cma27Digera: 4132,
      pc27Digera: 0.5799437533802055,
      atq: 133.961131292164,       // AT por egreso quirúrgico adicional (M$)
      shq: 0.3280558392917943,     // % egresos quirúrgicos 2025
      dqxDigera: 397.30078125,     // cambio programado egresos quirúrgicos DIGERA
    },
    ab: {
      consBase: 57291,
      cons27Digera: 83063,
      vcon: 22.4152737120895,      // Valor MLE por consulta adicional (M$ = $22.415)
      valBase: 15039074.7750456,
      costBase: 19252443.371756915,
      cv: 3336201.92653688,
      hcon: 3336201.92653688,      // H pass-through por consulta ($58.233/cons)
    },
    urg: {
      atBase: 42107,
      atClusterDigera: 46953,
      valBase: 5672230.63183853,
      costBase: 9692597.186450586,
      vUrgMLE: 19.2200,            // $809.297 M / 42.107 consultas urgencia MLE grupo 01
    },
  },
  // St.21 ítems del panel DIVPRE (Planificación 2026 vs Gasto 2025)
  st21Items: [
    { key: 'remuneraciones', nombre: 'Remuneraciones', plan2026: 31393965.11, pctPlan: 0.8951, medianaG3Pct: 0.7214, sigcomKey: 'REMUNERACIÓN', nota: 'En Plan 2026 absorbe Suplencias y Otros ($0), creando exceso artificial vs mediana G3.' },
    { key: 'zona',           nombre: 'Asignación de zona', plan2026: 2230501.27, pctPlan: 0.0636, medianaG3Pct: 0.0393, sigcomKey: 'Asignación de Zona', nota: 'Costo estructural territorial (compensado parcialmente por ajuste zona GRD).' },
    { key: 'horasExtra',     nombre: 'Horas extraordinarias', plan2026: 1280568.04, pctPlan: 0.0365, medianaG3Pct: 0.0336, g25Panel: 814401.45, sigcomKey: 'Horas Extras', nota: 'Gasto 2025 panel DIVPRE: $814 MM vs SIGCOM 2025: $1.084 MM y SIGCOM 2026 anual: $1.027 MM.' },
    { key: 'honorarios',     nombre: 'Honorarios', plan2026: 135670.65, pctPlan: 0.0039, medianaG3Pct: 0.0262, g25Panel: 180138.34, sigcomKey: 'Honorarios', nota: 'Muy por debajo de la mediana G3 (0,4% vs 2,6%).' },
    { key: 'bonos',          nombre: 'Bonos', plan2026: 34174.09, pctPlan: 0.0010, medianaG3Pct: 0.0532, sigcomKey: 'Bonos', nota: 'Subclasificados dentro de Remuneraciones base.' },
    { key: 'suplencias',     nombre: 'Suplencias y reemplazos', plan2026: 0, pctPlan: 0.0, medianaG3Pct: 0.0408, g25Panel: 1535240.52, sigcomKey: null, nota: 'CRÍTICO: $0 en Plan 2026 pese a $1.535 MM devengados en 2025. Distorsiona tabla St.21.' },
    { key: 'otros',          nombre: 'Otros St.21', plan2026: 0, pctPlan: 0.0, medianaG3Pct: 0.0514, sigcomKey: null, nota: 'Incluido en Remuneraciones base en Planificación 2026.' },
  ],
  // St.22 cuentas del panel DIVPRE (Planificación 2026 vs Gasto 2025 y Mediana G3 por UPH)
  st22Cuentas: [
    { key: 'farmacos',       nombre: 'Fármacos', clase: 'Variable', plan2026: 4306385.92, g25Panel: 4619171.07, perUph: 618.38, medianaG3Uph: 515.87, sigcomItems: ['MEDICAMENTOS', 'GASES MEDICINALES'] },
    { key: 'materiales',     nombre: 'Materiales clínicos, químicos y prótesis', clase: 'Variable', plan2026: 6092173.79, g25Panel: 5184689.52, perUph: 874.81, medianaG3Uph: 699.93, sigcomItems: ['MATERIAL MEDICO QUIRURGICO', 'PRODUCTOS QUÍMICOS', 'MATERIAL DE OSTEOSÍNTESIS Y PRÓTESIS', 'MATERIAL DE ODONTOLOGÍA', 'MATERIALES DE CURACIÓN', 'EQUIPOS MENORES', 'OTROS INSUMOS Y MATERIALES'], spikeAlert: true },
    { key: 'alimPac',        nombre: 'Alimentación de pacientes', clase: 'Variable', plan2026: 383474.77, g25Panel: 409963.21, perUph: 55.07, medianaG3Uph: 42.81, sigcomItems: ['VÍVERES'] },
    { key: 'lavanderia',     nombre: 'Lavandería', clase: 'Variable', plan2026: 257978.26, g25Panel: 295590.19, perUph: 37.04, medianaG3Uph: 36.12, sigcomItems: ['SERVICIO DE LAVANDERÍA'] },
    { key: 'comprasPrest',   nombre: 'Compra de prestaciones', clase: 'Gestionable', plan2026: 1898968.01, g25Panel: 2132438.49, perUph: 272.68, medianaG3Uph: 443.12, sigcomItems: ['COMPRA DE OTROS SERVICIOS', 'SERVICIO DE LABORATORIO', 'PASAJES Y TRASLADOS DE PACIENTES'] },
    { key: 'alimFunc',       nombre: 'Alimentación de funcionarios', clase: 'Gestionable', plan2026: 843672.64, g25Panel: 692555.74, perUph: 121.15, medianaG3Uph: 123.05, sigcomItems: [] },
    { key: 'mantenimiento',  nombre: 'Mantenimiento y reparaciones', clase: 'Estructural', plan2026: 1554516.60, g25Panel: 1241769.45, perUph: 223.22, medianaG3Uph: 179.80, sigcomItems: ['MANTENIMIENTO Y REPARACIÓN MÁQUINA Y EQUIPO CORRECTIVO', 'MANTENIMIENTO PLANTA FÍSICA', 'OTROS MANTENIMIENTOS', 'MANTENIMIENTO Y REPARACIÓN MÁQUINA Y EQUIPO PREVENTIVO'] },
    { key: 'aseoVig',        nombre: 'Aseo, vigilancia y servicios generales', clase: 'Estructural', plan2026: 2879629.68, g25Panel: 2455574.14, perUph: 413.50, medianaG3Uph: 370.04, sigcomItems: ['SERVICIO DE ASEO', 'SERVICIO DE VIGILANCIA Y SEGURIDAD', 'SERVICIOS GENERALES', 'MATERIALES Y ELEMENTOS DE ASEO'] },
    { key: 'servBasicos',    nombre: 'Servicios básicos', clase: 'Estructural', plan2026: 1134839.48, g25Panel: 1206632.66, perUph: 162.96, medianaG3Uph: 114.85, sigcomItems: ['SERVICIO DE ENERGÍA', 'GAS PROPANO', 'SERVICIO DE AGUA', 'COMBUSTIBLES Y LUBRICANTES'] },
    { key: 'arriendos',      nombre: 'Arriendos (sin SFO)', clase: 'Estructural', plan2026: 563925.83, g25Panel: 624939.14, perUph: 80.98, medianaG3Uph: 76.53, sigcomItems: ['ARRENDAMIENTOS'] },
    { key: 'otrosGG',        nombre: 'Otros gastos generales', clase: 'Estructural', plan2026: 1267061.05, g25Panel: 1652377.28, perUph: 181.94, medianaG3Uph: 125.69, sigcomItems: ['OTROS GASTOS GENERALES', 'PASAJES, FLETES Y BODEGAJE', 'MATERIALES DE OFICINA, PRODUCTOS DE PAPEL E IMPRESOS', 'PRODUCTOS TEXTILES, VESTUARIO Y CALZADO', 'MATERIALES INFORMATICOS'] },
  ],
  dotacion: {
    dic2025TotalJCE: 1012.2,
    sep2026TotalJCE: 1133.5,
    deltaJCE: 121.3,
    dic2025Personas: 1014,
    dic2025MedicosJCE: 172.0,
    sep2026MedicosJCE: 179.7,
    porLinea: [
      { linea: 'Atención cerrada (sin pabellón)', dic25: 211.6, sep26: 221.9 },
      { linea: 'Pabellón', dic25: 84.6, sep26: 96.8 },
      { linea: 'Atención abierta', dic25: 227.6, sep26: 255.7 },
      { linea: 'Urgencia', dic25: 103.6, sep26: 111.7 },
      { linea: 'Hospitalización domiciliaria', dic25: 9.0, sep26: 11.0 },
      { linea: 'Apoyo diagnóstico, terapéutico y gestión', dic25: 376.0, sep26: 436.2 },
    ],
  },
};

// Benchmarks locales verificados desde los registros clínicos del hospital (2025 y 2026)
export const LOCAL_CLINICAL_REALITY = {
  acuerdoGRD2026_10m: {
    meses: 10,
    corte: 'Oct 2026',
    egresosYtd: 5282,
    egresosAnual: 6338,
    pmEgresos: 0.9387,
    cmaYtd: 3193,
    cmaAnual: 3832,
    pmCMA: 0.5783,
    uphYtd: 6804.5,
    uphAnual: 8165.3,
    acuerdoEgresosMeta2026: 3973,
    acuerdoCmaMeta2026: 3161,
  },
  censo: {
    egresos2025: 6546,
    mismoDia2025: 322,
    estadaMedia2025: 5.28,
    camasActivas2025: 124,
    egresos2026Ytd: 6583,
    corte2026: '03-12-2026',
    estadaMedia2026: 6.24,
    camasActivas2026: 125,
  },
  pabellon: {
    cmaTotal2025: 3751,
    cmaPrincipal2025: 3361,
    cmaElectiva2025: 2831,
    cmaUrgencia2025: 530,
    cmTotal2025: 2462,
    cmPrincipal2025: 2219,
    cmaTotal2026Ytd: 4541,
    cmaPrincipal2026Ytd: 4198,
    cmaElectiva2026Ytd: 3464,
    cmaUrgencia2026Ytd: 734,
    cmPrincipal2026Ytd: 2210,
    corte2026: '01-12-2026',
  },
  rceEspecialistas: {
    atenciones2025: 74438,
    consultasTotales2025: 70746,
    consultasNCA2025: 67571, // Nueva 18.300 + Control 43.392 + Abreviada 5.879
    atenciones2026Ytd: 79021,
    consultasTotales2026Ytd: 76083,
    consultasNCA2026Ytd: 71587, // Nueva 17.041 + Control 47.409 + Abreviada 7.137
    consultasNCA2026Anual: 78100,
    corte2026: '01-12-2026',
  },
  rceProfesionales: {
    atenciones2025: 92510,
    consultasExplicitas2025: 31832,
    atenciones2026Ytd: 102185,
    consultasExplicitas2026Ytd: 36602,
    corte2026: '01-12-2026',
  },
  urgenciaDAU: {
    admisiones2025: 58327,
    cerradas2025: 46944,
    abandonos2025: 9294,
    admisiones2026Ytd: 52845,
    cerradas2026Ytd: 40757,
    abandonos2026Ytd: 10392,
    corte2026: '02-12-2026',
  },
  imagenologiaRedcap: {
    rx2025: 20247, rx2026Ytd: 19047,
    tac2025: 12416, tac2026Ytd: 13756,
    eco2025: 9366, eco2026Ytd: 10042,
    mamo2025: 5642, mamo2026Ytd: 5850,
  },
};

// ============================================================================
// PRESETS DE ESCENARIOS PARA EL SIMULADOR 2027
// ============================================================================
export const CONVERGENCIA_PRESETS = [
  {
    id: 'base_2025',
    label: 'Base Ficha 2025',
    badge: 'Panel DIGERA',
    color: '#64748b',
    desc: 'Producción 2025 observada en el panel DIGERA sin cambios (Índice 78,03%).',
    params: {
      egresos: 5874,
      pmEgresos: 0.9054,
      cma: 2863,
      pmCMA: 0.5748,
      consultasMed: 57291,
      urgenciaAt: 42107,
      recupCompBPct: 0,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'plan2026',
    },
  },
  {
    id: 'ritmo_2026',
    label: 'Ritmo Real 2026',
    badge: 'Ene–Oct ×1,2',
    color: '#0ea5e9',
    desc: 'Run-rate real 2026 según Acuerdo GRD (5.282 egr / 3.193 CMA en 10m) y SIGCOM Consultas (66.371).',
    params: {
      egresos: 6338,
      pmEgresos: 0.9387,
      cma: 3832,
      pmCMA: 0.5783,
      consultasMed: 66371,
      urgenciaAt: 44912,
      recupCompBPct: 0,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'plan2026',
    },
  },
  {
    id: 'meta_digera_2027',
    label: 'Meta DIGERA 2027',
    badge: 'Oficial Panel',
    color: '#f59e0b',
    desc: 'Escenario programado por DIGERA en Ficha 121121 (Índice 85,81%).',
    params: {
      egresos: 6395,
      pmEgresos: 0.9236,
      cma: 4132,
      pmCMA: 0.5799,
      consultasMed: 83063,
      urgenciaAt: 42107,
      recupCompBPct: 0,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'plan2026',
    },
  },
  {
    id: 'propuesta_villarrica_2027',
    label: 'Proyección Oficial Villarrica 2027',
    badge: 'Oficial Hosp.',
    color: '#10b981',
    desc: 'Proyección oficial del establecimiento: 6.376 egresos (PM 0,940), 5.145 CMA (+79,7% vs 2025, PM 0,575), 125 camas y 5 pab. electivos + 1 urg. 24/7. Genera +$722 MM de superávit en Cerrada y CMA (102,6%) incluso antes de recuperar Comp. B.',
    params: {
      egresos: 6376,
      pmEgresos: 0.940,
      cma: 5145,
      pmCMA: 0.575,
      consultasMed: 75000,
      urgenciaAt: 46953,
      recupCompBPct: 0,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'plan2026',
    },
  },
  {
    id: 'propuesta_villarrica_compB',
    label: 'Oficial Villarrica + Comp. B',
    badge: '+$2.183 MM',
    color: '#8b5cf6',
    desc: 'Proyección oficial 2027 (6.376 egr · 5.145 CMA) sumando 100% de recuperación de validación FONASA (Comp. B): Cerrada+CMA sube a +$2.905 MM (110,3%) e Índice Global a 92,1%.',
    params: {
      egresos: 6376,
      pmEgresos: 0.940,
      cma: 5145,
      pmCMA: 0.575,
      consultasMed: 75000,
      urgenciaAt: 46953,
      recupCompBPct: 100,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'plan2026',
    },
  },
  {
    id: 'propuesta_base_sigcom',
    label: 'Oficial + Base SIGCOM Real',
    badge: 'Sin Spike Abr',
    color: '#6366f1',
    desc: 'Proyección oficial 2027 + Comp. B contrastada contra el costo operacional real SIGCOM 2026 anualizado sin el spike de Equipos Menores de Abril.',
    params: {
      egresos: 6376,
      pmEgresos: 0.940,
      cma: 5145,
      pmCMA: 0.575,
      consultasMed: 75000,
      urgenciaAt: 46953,
      recupCompBPct: 100,
      ahorroSt21MM: 0,
      ahorroSt22MM: 0,
      costBasis: 'sigcom2026_clean',
    },
  },
];

// ============================================================================
// MOTOR DE CÁLCULO EXACTO DIGERA / DIVPRE (100% verificado contra HTML 23.11.26)
// ============================================================================
export function simulateConvergencia2027(params, sigcomSummary = null) {
  const { ce, ab, urg } = DIGERA_MODEL.sim;
  const fin = DIGERA_MODEL.financiero;
  const comp = DIGERA_MODEL.componentes;

  const {
    egresos = 6500,
    pmEgresos = 0.94,
    cma = 4400,
    pmCMA = 0.58,
    consultasMed = 75000,
    urgenciaAt = 42107,
    recupCompBPct = 100,       // 0 a 100% recuperación de los -$2.182,6 MM (Comp. B)
    valorizarBrechaUrgencia = false, // Opcional: valorar las +4.846 atenciones UEH faltantes a arancel MLE grupo 01
    ahorroSt21MM = 0,          // MM$ ahorro gestionable St.21 (ej. horas extra)
    ahorroSt22MM = 0,          // MM$ ahorro gestionable St.22 (ej. insumos/mantenimiento)
    costBasis = 'plan2026',    // 'plan2026' | 'ppto2027' | 'sigcom2026_clean' | 'sigcom2026_raw'
  } = params;

  // 1. Base Cerrada + CMA (exactamente como svCeBase / svCeCalc en script 15)
  const uE0 = ce.egrBase * ce.pmEBase;
  const uC0 = ce.cmaBase * ce.pmCBase;
  const u0 = uE0 + uC0;
  const cvE = ce.cvE / uE0;
  const cvC = ce.cvC / uC0;
  const fixCe = ce.costBase - ce.cvE - ce.cvC;
  const valFixCe = ce.valBase - ce.pba * u0; // incluye AT base + B (-2.182.635,7) + diff residual A

  const uE = egresos * pmEgresos;
  const uC = cma * pmCMA;
  const uTot = uE + uC;

  // Ajuste de tecnología (AT) por egresos quirúrgicos adicionales (mismo valor en val y gasto)
  const isExactDigeraEgr = Math.abs(egresos - ce.egr27Digera) < 0.5;
  const dQ = isExactDigeraEgr ? ce.dqxDigera : (egresos - ce.egrBase) * ce.shq;
  const atAdd = ce.atq * dQ;

  // Recuperación Componente B (GRD no validado FONASA)
  const recupB = Math.abs(comp.B_grdNoValidado) * (Math.max(0, Math.min(100, recupCompBPct)) / 100);

  // Ahorros St.21 + St.22 repartidos según peso de líneas (47.86% Cerrada, 34.22% Abierta, 17.23% Urgencia, 0.69% HD)
  const totalAhorroM = (ahorroSt21MM + ahorroSt22MM) * 1000; // convertir MM$ -> M$
  const shCe = 26922968.08 / 56257505.18;
  const shAb = 19252443.37 / 56257505.18;
  const shUrg = 9692597.19 / 56257505.18;
  const shHd = 389496.54 / 56257505.18;

  const valCe = valFixCe + ce.pba * uTot + atAdd + recupB;
  const costCeBaseModel = fixCe + cvE * uE + cvC * uC + atAdd;

  // 2. Base Atención Abierta (exactamente como svAbBase / svAbCalc)
  const cvnAb = Math.max(0, ab.cv - ab.hcon); // 0 en Villarrica
  const cvuAb = cvnAb / ab.consBase;
  const hPerCons = ab.hcon / ab.consBase;     // $58.233 M$ por consulta (pass-through H)
  const valFixAb = ab.valBase - ab.vcon * ab.consBase;
  const fixAb = ab.costBase - cvuAb * ab.consBase;

  const dCons = consultasMed - ab.consBase;
  const hAdd = hPerCons * dCons; // en modelo DIGERA pasa igual a valorización y gasto
  const valAb = valFixAb + ab.vcon * consultasMed + hAdd;
  const costAbBaseModel = fixAb + cvuAb * consultasMed + hAdd;

  // 3. Urgencia (base fija + opción de reconocer delta de atenciones UEH a valor MLE grupo 01)
  const deltaUrgVal = valorizarBrechaUrgencia && urgenciaAt > urg.atBase
    ? (urgenciaAt - urg.atBase) * urg.vUrgMLE
    : 0;
  const valUrg = urg.valBase + deltaUrgVal;
  const costUrgBaseModel = urg.costBase;

  // 4. Hospitalización domiciliaria
  const valHd = DIGERA_MODEL.lineasBase[3].val;
  const costHdBaseModel = DIGERA_MODEL.lineasBase[3].cost;

  // 5. Ajuste por Base de Costos seleccionada (en M$)
  const sigcomCleanM = sigcomSummary?.anual2026SinSpikeM || 50212700;
  const sigcomRawM = sigcomSummary?.anual2026ConSpikeM || 52413200;

  let baseCostTarget = fin.planificacion2026;
  let baseCostLabel = 'Planificación DIVPRE 2026 ($56.258 MM)';
  if (costBasis === 'ppto2027') {
    baseCostTarget = fin.ppto2027St21 + fin.ppto2027St22; // St.21 + St.22 Ppto 2027 deflactado
    baseCostLabel = 'Presupuesto Ley 2027 St.21+22 ($60.412 MM)';
  } else if (costBasis === 'sigcom2026_clean') {
    baseCostTarget = sigcomCleanM;
    baseCostLabel = `SIGCOM 2026 Anualizado sin Spike Abr ($${(sigcomCleanM / 1000).toFixed(0)} MM)`;
  } else if (costBasis === 'sigcom2026_raw') {
    baseCostTarget = sigcomRawM;
    baseCostLabel = `SIGCOM 2026 Anualizado c/ Spike Abr ($${(sigcomRawM / 1000).toFixed(0)} MM)`;
  }

  const baseCostDiff = baseCostTarget - fin.planificacion2026;

  // Aplicar ajuste de base y ahorros proporcionalmente por línea
  const costCe = Math.max(1, costCeBaseModel + baseCostDiff * shCe - totalAhorroM * shCe);
  const costAb = Math.max(1, costAbBaseModel + baseCostDiff * shAb - totalAhorroM * shAb);
  const costUrg = Math.max(1, costUrgBaseModel + baseCostDiff * shUrg - totalAhorroM * shUrg);
  const costHd = Math.max(1, costHdBaseModel + baseCostDiff * shHd - totalAhorroM * shHd);

  const totalVal = valCe + valAb + valUrg + valHd;
  const totalCost = costCe + costAb + costUrg + costHd;
  const brecha = totalVal - totalCost;
  const indice = totalVal / totalCost;
  const indiceVsPpto27 = totalVal / (fin.ppto2027St21 + fin.ppto2027St22);
  const indiceExplicado = (totalVal + fin.comprasExtrahospFueraModelo) / totalCost;

  // Deltas vs Base 2025 para Waterfall (en MM$)
  const deltaValEgr = ce.pba * (uE - uE0);
  const deltaValCMA = ce.pba * (uC - uC0);
  const deltaValCons = ab.vcon * dCons;
  const deltaCostVar = (costCeBaseModel - ce.costBase) + (costAbBaseModel - ab.costBase) - atAdd - hAdd;

  // Punto de equilibrio en UPH adicionales (manteniendo consultas y resto constantes)
  // Margen por UPH adicional = pba - cvE = $3.193,67 - $604,73 = $2.588,94 M$/UPH
  const margenPorUph = ce.pba - cvE;
  const uphParaEquilibrioCe = (costCe - valCe) > 0 ? (costCe - valCe) / margenPorUph : 0;
  const uphParaEquilibrioTotal = (totalCost - totalVal) > 0 ? (totalCost - totalVal) / margenPorUph : 0;

  // Curva de punto de equilibrio de Atención Cerrada + CMA (eje X: UPH totales de 5.500 a 11.000)
  const breakEvenCurve = [];
  const fixedValCeLine = valFixCe + atAdd + recupB;
  const fixedCostCeLine = (fixCe + atAdd + baseCostDiff * shCe - totalAhorroM * shCe);
  for (let u = 5500; u <= 10500; u += 500) {
    breakEvenCurve.push({
      uph: u,
      valorizacionMM: Number(((fixedValCeLine + ce.pba * u) / 1000).toFixed(1)),
      costoMM: Number(((fixedCostCeLine + cvE * u) / 1000).toFixed(1)),
    });
  }

  return {
    uphEgresos: uE,
    uphCMA: uC,
    uphTotal: uTot,
    uphDeltaPct: ((uTot / u0) - 1) * 100,
    totalVal,
    totalCost,
    brecha,
    indice,
    indiceVsPpto27,
    indiceExplicado,
    baseCostLabel,
    baseCostTarget,
    gastoVarNeto: (costCeBaseModel - ce.costBase) + (costAbBaseModel - ab.costBase),
    recupB,
    atAdd,
    hAdd,
    deltaUrgVal,
    margenPorUph,
    uphParaEquilibrioCe,
    uphParaEquilibrioTotal,
    breakEvenCurve,
    lineas: [
      { key: 'cerrada', nombre: 'Atención Cerrada + CMA', val: valCe, cost: costCe, brecha: valCe - costCe, indice: valCe / costCe, medianaG3: 0.88259, baseVal: ce.valBase, baseCost: ce.costBase },
      { key: 'abierta', nombre: 'Atención Abierta',       val: valAb, cost: costAb, brecha: valAb - costAb, indice: valAb / costAb, medianaG3: 0.76690, baseVal: ab.valBase, baseCost: ab.costBase },
      { key: 'urgencia', nombre: 'Urgencia',              val: valUrg, cost: costUrg, brecha: valUrg - costUrg, indice: valUrg / costUrg, medianaG3: 0.59792, baseVal: urg.valBase, baseCost: urg.costBase },
      { key: 'hd',       nombre: 'Hosp. Domiciliaria',    val: valHd, cost: costHd, brecha: valHd - costHd, indice: valHd / costHd, medianaG3: 1.27202, baseVal: valHd, baseCost: costHdBaseModel },
    ],
    waterfall: [
      { name: 'Base 2025', deltaMM: Number((fin.produccionValorizada2025 / 1000).toFixed(1)), type: 'base', color: '#64748b' },
      { name: 'Δ Egresos/PM', deltaMM: Number((deltaValEgr / 1000).toFixed(1)), type: 'delta', color: deltaValEgr >= 0 ? '#0ea5e9' : '#ef4444' },
      { name: 'Δ CMA/PM', deltaMM: Number((deltaValCMA / 1000).toFixed(1)), type: 'delta', color: deltaValCMA >= 0 ? '#10b981' : '#ef4444' },
      { name: 'Recup. Comp. B', deltaMM: Number((recupB / 1000).toFixed(1)), type: 'delta', color: '#8b5cf6' },
      { name: 'Δ Consultas MLE', deltaMM: Number((deltaValCons / 1000).toFixed(1)), type: 'delta', color: deltaValCons >= 0 ? '#06b6d4' : '#ef4444' },
      { name: 'AT + H + Urg.', deltaMM: Number(((atAdd + hAdd + deltaUrgVal) / 1000).toFixed(1)), type: 'delta', color: '#f59e0b' },
      { name: 'Valoriz. 2027', deltaMM: Number((totalVal / 1000).toFixed(1)), type: 'total', color: '#0f172a' },
    ],
    deltasMM: {
      egresos: deltaValEgr / 1000,
      cma: deltaValCMA / 1000,
      compB: recupB / 1000,
      consultas: deltaValCons / 1000,
      costoVar: deltaCostVar / 1000,
    },
  };
}

// ============================================================================
// AUDITORÍA FICHA 121121 — FILAS POR HOJA (COLUMNAS B–F vs REAL + EDITABLES G–H)
// ============================================================================
export function buildFichaAuditRows(sigcomStats) {
  const s25DirMM = sigcomStats ? (sigcomStats.dir2025 / 1e6) : 43477.8;
  const s26AnualCleanMM = sigcomStats ? (sigcomStats.anual2026SinSpikeM / 1000) : 50212.7;
  const s26AnualRawMM = sigcomStats ? (sigcomStats.anual2026ConSpikeM / 1000) : 52413.2;
  const s26EgrAnual = sigcomStats ? sigcomStats.egresos2026Anual : 6503;
  const s26CmaAnual = sigcomStats ? sigcomStats.cma2026Anual : 4518;
  const s26ConsAnual = sigcomStats ? sigcomStats.consultasEsp2026Anual : 66371;
  const s26OtrosAnual = sigcomStats ? sigcomStats.consultasOtros2026Anual : 47917;
  const s26UrgAnual = sigcomStats ? sigcomStats.urgencia2026Anual : 44912;

  return [
    // HOJA 1: GRUPO COMPARADO Y CAPACIDAD BASE
    {
      id: 'h1_camas',
      hoja: '1. Grupo comparado',
      indicador: 'Camas en dotación / efectivas',
      valorPanel: '103 camas (dotación)',
      medianaG3: '111,2 disp. (panel) / 125 (bloque XA)',
      unidad: 'camas',
      real2025: '108,3 prom. SIGCOM (114 Oct-Dic) · 124 Censo',
      real2026: '124,2 prom. SIGCOM (125 estables Jun-Oct) · 125 Censo',
      severity: 'critical',
      motivo: 'Contradicción interna en el propio HTML DIGERA: bloque XA registra 125 camas, pero la Ficha divide ocupación y JCE/cama por 103 camas antiguas.',
      defaultCorregido: '125',
      defaultRespaldo: 'Censo hospitalario 2026 y SIGCOM Jun–Oct 2026 confirman 125 camas operativas (coincidente con bloque XA del mismo panel DIGERA). Corregir denominador reduce ocupación aparente de 91,8% a ~85% y JCE/cama de 11,0 a 9,07.',
    },
    {
      id: 'h1_quirofanos',
      hoja: '1. Grupo comparado',
      indicador: 'Quirófanos habilitados',
      valorPanel: '5',
      medianaG3: '6 (bloque XA mismo panel)',
      unidad: 'quirófanos',
      real2025: '6 pabellones en infraestructura',
      real2026: '6 (5 Pab. Electivos + 1 Urg. 24/7)',
      severity: 'warning',
      motivo: 'El bloque de dimensionamiento XA del mismo panel DIGERA informa 6 quirófanos mientras la Ficha usa 5.',
      defaultCorregido: '6 (5 electivos + 1 urgencia 24/7)',
      defaultRespaldo: 'Dotación operativa real del establecimiento: 5 pabellones electivos + 1 pabellón de urgencia 24/7 (6 quirófanos totales, coincidente con bloque XA del panel DIGERA).',
    },
    {
      id: 'h1_dotacion_jce',
      hoja: '1. Grupo comparado',
      indicador: 'Dotación efectiva (JCE) vs. Producción',
      valorPanel: '1.133,5 JCE (Sep 2026) vs 1.012,2 (Dic 2025)',
      medianaG3: '130,9 JCE / 1.000 UPH (Villarrica: 162,8)',
      unidad: 'JCE',
      real2025: '1.012,2 JCE con 6.964 UPH (145,3 JCE/1.000 UPH)',
      real2026: '1.133,5 JCE con ~8.165 UPH reales (138,8 JCE/1.000 UPH)',
      severity: 'warning',
      motivo: 'Asimetría temporal: la Ficha divide dotación ampliada de Sep 2026 (+121,3 JCE) por producción 2025.',
      defaultCorregido: '138,8 JCE / 1.000 UPH (base 2026)',
      defaultRespaldo: 'Al parear dotación Sep 2026 (1.133,5 JCE) con producción GRD anualizada 2026 (8.165 UPH), la brecha vs mediana G3 se reduce de +31,9 a solo +7,9 JCE/1.000 UPH.',
    },

    // HOJA 2: VALORIZACIÓN MODELO Y FINANCIERO
    {
      id: 'h2_plan2026',
      hoja: '2. Valorización Modelo',
      indicador: 'Planificación de gasto 2026 (St.21 + St.22)',
      valorPanel: '$56.258 MM',
      medianaG3: 'Ley 2026: $54.307 MM · Ppto 2027: $60.435 MM',
      unidad: 'MM$ 2026',
      real2025: `$${s25DirMM.toFixed(0)} MM SIGCOM · $51.416 MM dep. Ficha`,
      real2026: `$${s26AnualCleanMM.toFixed(0)} MM SIGCOM sin spike ($${s26AnualRawMM.toFixed(0)} MM c/ spike)`,
      severity: 'critical',
      motivo: 'Plan DIVPRE 2026 supera en +$6.045 MM el gasto operacional real anualizado SIGCOM 2026 (sin el spike puntual de Abril) y deja $1.871 MM de compras extrahospitalarias fuera del modelo.',
      defaultCorregido: `$${s26AnualCleanMM.toFixed(0)} MM (SIGCOM op.) / $56.258 MM (SIGFE)`,
      defaultRespaldo: 'Conciliar brecha SIGFE vs SIGCOM ($3.845–$6.045 MM): incluir nota por compras extrahospitalarias ($1.871 MM no valorizadas) y carga única de Equipos Menores Abr 2026 ($1.834 MM).',
    },
    {
      id: 'h2_compB',
      hoja: '2. Valorización Modelo',
      indicador: 'Componente B · GRD no validado FONASA',
      valorPanel: '-$2.183 MM (-8,8% del GRD)',
      medianaG3: 'Impacto neto: -3,88 pts en Índice 2025',
      unidad: 'MM$ 2026',
      real2025: 'Castigo por rechazos / falta de validación CMBD',
      real2026: 'Requiere auditoría de validación FONASA con equipo GRD',
      severity: 'critical',
      motivo: 'Es la mayor pérdida inmediata sin costo adicional: recuperarlo sube el Índice 2025 de 78,0% a 81,9% (sobre mediana G3) y el Índice 2027 de 85,8% a 89,5%.',
      defaultCorregido: '$0 MM (meta validación ≥99%)',
      defaultRespaldo: 'Plan de cierre y validación nominal CMBD-FONASA 2026–2027. Solicitar a DIVPRE/FONASA detalle de episodios rechazados 2025 que originaron el descuento de -$2.183 MM.',
    },
    {
      id: 'h2_suplencias',
      hoja: '2. Valorización Modelo',
      indicador: 'St.21 · Suplencias y reemplazos (Plan 2026)',
      valorPanel: '$0 (0,0% del St.21)',
      medianaG3: '4,08% del St.21 (2025 devengado: $1.535 MM)',
      unidad: '% / MM$',
      real2025: '$1.535 MM devengado 2025 (Ficha Hoja 2)',
      real2026: 'Subsumido en Remuneraciones (89,5% vs 72,1% G3)',
      severity: 'critical',
      motivo: 'Planificación 2026 cargó $0 en Suplencias y Otros, inflando artificialmente "Remuneraciones y bonos" en +17,4 pts sobre la mediana G3.',
      defaultCorregido: '$1.535 MM reclasificados desde Remuneraciones',
      defaultRespaldo: 'No existe sobregasto de remuneraciones base por $5.778 MM como aparenta la Ficha; corresponde a reclasificación contable de Suplencias, Bonos y Otros dentro de Remuneraciones.',
    },
    {
      id: 'h2_materiales_spike',
      hoja: '2. Valorización Modelo',
      indicador: 'St.22 · Materiales clínicos, químicos y prótesis',
      valorPanel: '$6.092 MM ($875 M$/UPH)',
      medianaG3: '$700 M$/UPH (+$175 M$/UPH)',
      unidad: 'MM$ / UPH',
      real2025: '$5.185 MM (Ficha) · $2.845 MM insumos clín. SIGCOM',
      real2026: 'Spike Abr 2026: +$1.834 MM solo en EQUIPOS MENORES',
      severity: 'critical',
      motivo: 'Ventana SIGCOM de DIGERA (Ene 2025–May 2026) absorbió una imputación extraordinaria única de $1.834 MM en Equipos Menores en Abril 2026 (Esterilización $966M, Diálisis $374M, Quirúrgica $277M).',
      defaultCorregido: 'Aislar $1.834 MM no recurrentes (Abr 2026)',
      defaultRespaldo: 'Respaldado por Cubo 9 SIGCOM Abril 2026 (ítem EQUIPOS MENORES = $1.833,8 MM vs promedio mensual normal $44 MM). Depurando el evento puntual, el indicador converge a la mediana G3.',
    },

    // HOJA 3: EGRESOS Y CMA
    {
      id: 'h3_egresos',
      hoja: '3. Egresos y CMA',
      indicador: 'Egresos hospitalarios (Base 2025 → Meta 2027)',
      valorPanel: '5.874 (2025) → 6.395 (2027) · PM 0,9054 → 0,9236',
      medianaG3: 'PM G3: 0,8990',
      unidad: 'egresos',
      real2025: '5.954 SIGCOM · 6.546 Censo (322 mismo día)',
      real2026: `Acuerdo GRD: 5.282 (10m) → 6.338 anual (PM 0,9387) · SIGCOM anual: ${s26EgrAnual}`,
      severity: 'ok',
      motivo: 'Base 2025 consistente, pero en 2026 el hospital ya alcanzó el ritmo de la meta 2027 (~6.338–6.503) y con peso medio superior (0,9387 vs 0,9236 proyectado).',
      defaultCorregido: '6.376 egresos · PM 0,940 (Proy. oficial 2027)',
      defaultRespaldo: 'Proyección oficial del establecimiento sustentada en ejecución real Ene–Oct 2026 Acuerdo GRD (5.282 egresos, ritmo 6.338, PM 0,9387) y operación estable de 125 camas.',
    },
    {
      id: 'h3_cma',
      hoja: '3. Egresos y CMA',
      indicador: 'Cirugía Mayor Ambulatoria (CMA)',
      valorPanel: '2.863 obs. (2.807 val.) → 4.132 (2027) · PM 0,5748',
      medianaG3: 'PM G3: 0,5506',
      unidad: 'CMA',
      real2025: '3.614 SIGCOM · 3.751 Pabellón (3.361 princ.: 2.831 elect. + 530 urg.)',
      real2026: `Acuerdo GRD: 3.193 (10m) → 3.832 anual (PM 0,5783) · Pabellón al 1-dic: 4.541 (4.198 princ.) · SIGCOM anual: ${s26CmaAnual}`,
      severity: 'critical',
      motivo: 'Brecha estructural de registro CMBD-GRD de ~500–750 CMA/año entre actividad real de Pabellón/SIGCOM y lo capturado en GRD (CMA de urgencia y cierres). El hospital YA supera en 2026 la meta DIGERA 2027.',
      defaultCorregido: '5.145 CMA · PM 0,575 (+79,7% vs 2025)',
      defaultRespaldo: 'Proyección oficial 2027 del establecimiento (5.145 CMA, +79,7% vs base 2025) sustentada en 5 pabellones electivos + 1 urgencia 24/7 y ritmo real Libro Pabellón 2026 (4.541 CMA al 01-dic). Genera +$722 MM de superávit en Cerrada+CMA (102,6%).',
    },

    // HOJA 4: AMBULATORIO
    {
      id: 'h4_consultas_med',
      hoja: '4. Ambulatorio',
      indicador: 'Consultas médicas de especialidad',
      valorPanel: '57.291 (DIGERA) / 55.533 (REM) / 70.318 (costos) → 83.063 (2027)',
      medianaG3: 'Costo/cons G3: $219k vs Villarrica $324k',
      unidad: 'consultas',
      real2025: '64.570 SIGCOM · 67.571 RCE Esp. (N+C+A) / 74.438 tot.',
      real2026: `SIGCOM 10m: 55.309 → ${s26ConsAnual} anual · RCE al 1-dic: 71.587 N+C+A (~78.100 anual)`,
      severity: 'critical',
      motivo: 'El panel DIGERA usa 3 cifras incompatibles en el mismo reporte y exige +45% (83.063) que aporta solo $578 MM netos. Además, CC Externo ($2.740 MM en 2025; $3.035 MM en 10m 2026) carga el costo de Abierta sin sumar consultas al denominador.',
      defaultCorregido: '75.000 consultas (Proy. 2027) · Conciliar REM A07 vs RCE',
      defaultRespaldo: 'RCE Especialistas 2026 ya proyecta ~78.100 consultas presenciales (Nueva+Control+Abreviada). Solicitar homologación REM A07/CMBD ambulatorio y revisar imputación de CC Externo ($3.035 MM).',
    },
    {
      id: 'h4_consultas_otros',
      hoja: '4. Ambulatorio',
      indicador: 'Consultas de otros profesionales',
      valorPanel: '24.841 (sin meta 2027)',
      medianaG3: 'Valorizado MLE grupo 26: solo $124 MM ($4.240/at.)',
      unidad: 'consultas',
      real2025: '43.392 SIGCOM · 92.510 atenciones RCE Prof. (31.832 cons.)',
      real2026: `SIGCOM 10m: 39.931 → ${s26OtrosAnual} anual · RCE Prof. al 1-dic: 102.185 (36.602 cons.)`,
      severity: 'warning',
      motivo: 'Subregistro de ~43% respecto a SIGCOM y severa subvaloración MLE ($4.240 promedio vs costo SIGCOM $53.056–$81.879).',
      defaultCorregido: '47.900 (SIGCOM) / 39.900 cons. RCE Prof.',
      defaultRespaldo: 'SIGCOM 2025 (43.392) y 2026 anualizado (47.917) acreditan casi el doble de producción que la Ficha (24.841). Reflejar subvaloración estructural del arancel MLE grupo 26.',
    },

    // HOJA 5: URGENCIA
    {
      id: 'h5_urgencia',
      hoja: '5. Urgencia',
      indicador: 'Atenciones de urgencia (UEH + Gineco-Obst)',
      valorPanel: '42.107 (Valorización) vs 46.953 (Bloque XA mismo panel)',
      medianaG3: 'Índice Urgencia G3: 59,8% (Villarrica: 58,5%)',
      unidad: 'atenciones',
      real2025: '46.953 SIGCOM (39.417 UEH + 7.536 G-O) · 46.944 DAU Cerrados (58.327 adm.)',
      real2026: `SIGCOM 10m: 37.427 → ${s26UrgAnual} anual · DAU al 2-dic: 40.757 cerrados (52.845 adm.)`,
      severity: 'critical',
      motivo: 'Contradicción interna en DIGERA: bloque XA reconoce 46.953 atenciones (calza 100% con SIGCOM y DAU cerrados), pero la valoración MLE solo paga 42.107 (-4.846 atenciones). Brecha de -$4.020 MM es estructural de toda la red G3.',
      defaultCorregido: '46.953 (base 2025) / 45.000 (Proy. 2027)',
      defaultRespaldo: 'SIGCOM 2025 (46.953) y DAU 2025 cerrados (46.944) confirman la omisión de 4.846 atenciones en el componente D. Además, el déficit de Urgencia (58,5%) es sistémico de la red G3 (mediana 59,8%).',
    },

    // HOJA 6: OTROS COMPONENTES
    {
      id: 'h6_hosp_dom',
      hoja: '6. Otros componentes',
      indicador: 'Hospitalización domiciliaria (Comp. E)',
      valorPanel: '$688 MM val. vs $389 MM plan (Índice 176,6%)',
      medianaG3: 'Mediana G3: 127,2% (Panel: "Costo en revisión")',
      unidad: 'MM$ / %',
      real2025: '$352,5 MM SIGCOM (10.110 visitas · $34.870/visita)',
      real2026: '$292,2 MM SIGCOM 10m (8.467 visitas · $34.507/visita)',
      severity: 'info',
      motivo: 'El panel advierte "Dato del sistema de costos en revisión", pero nuestro SIGCOM 2025 ($352,5 MM) y 2026 anualizado ($350,6 MM) son estables y coherentes con el costo asignado ($389 MM).',
      defaultCorregido: 'Confirmado: $353 MM SIGCOM (10.110 visitas/año)',
      defaultRespaldo: 'SIGCOM Hospitalización en Casa estable en 2025 y 2026 (~$351 MM/año, 11 JCE). Superávit de +$298 MM genuino y validado.',
    },
    {
      id: 'h6_compras_extra',
      hoja: '6. Otros componentes',
      indicador: 'Compras extrahospitalarias (fuera del modelo)',
      valorPanel: '$1.871 MM (3,3% de la planificación)',
      medianaG3: 'Suma +3,3 pts al "% explicado" (81,4%)',
      unidad: 'MM$ 2026',
      real2025: 'No valorizado en componentes A–H',
      real2026: 'Incluye convenios/derivaciones extrasistema',
      severity: 'warning',
      motivo: 'Gasto gestionable descontado de la planificación pero no reconocido dentro del Índice de Convergencia oficial (solo en "% explicado").',
      defaultCorregido: 'Detallar compras permanentes en Hoja 3',
      defaultRespaldo: 'Separar qué parte corresponde a resolución de lista de espera/derivación de red (no atribuible a ineficiencia interna) para defender en mesa DIVPRE.',
    },
  ];
}

// ============================================================================
// DATOS QUE DEBE APORTAR EL HOSPITAL ("POR CONFIRMAR" — HOJAS 3, 4 Y 5)
// ============================================================================
export const DEFAULT_HOSPITAL_INPUTS = [
  { id: 'camas_res',     hoja: 'Hoja 3 · Egresos y CMA', dato: 'Camas por resolución sanitaria', valor: '125', unidad: 'camas', fuente: 'Resolución SSAS / Estadística', obs: 'Actualizar con número exacto de resolución vigente.' },
  { id: 'camas_ef',      hoja: 'Hoja 3 · Egresos y CMA', dato: 'Camas efectivas (disponibles)', valor: '125', unidad: 'camas', fuente: 'SIGCOM Jun–Oct 2026 / Censo', obs: '125 camas operativas estables (vs 103 de la Ficha DIGERA).' },
  { id: 'camas_inh',     hoja: 'Hoja 3 · Egresos y CMA', dato: 'Camas con problemas de habilitación permanente', valor: '0', unidad: 'camas', fuente: 'Subdirección Médica / Operaciones', obs: 'Indicar si existen camas bloqueadas que requieran inversión.' },
  { id: 'pab_elec',      hoja: 'Hoja 3 · Egresos y CMA', dato: 'Pabellones por resolución · electivos', valor: '5', unidad: 'pabellones', fuente: 'Unidad de Pabellón', obs: '5 Pabellones Electivos confirmados por el establecimiento (sobre 6 quirófanos totales).' },
  { id: 'pab_urg',       hoja: 'Hoja 3 · Egresos y CMA', dato: 'Pabellones por resolución · urgencia', valor: '1', unidad: 'pabellones', fuente: 'Unidad de Pabellón', obs: '1 Pabellón de Urgencia 24/7 confirmado (5 Pab. Electivos + 1 Urg. 24/7).' },
  { id: 'pab_crr',       hoja: 'Hoja 3 · Egresos y CMA', dato: 'Pabellones electivos con estrategia CRR', valor: '2', unidad: 'pabellones', fuente: 'Gestión Quirúrgica / CRR', obs: 'Confirmar n.° exacto de pabellones CRR y camas de recuperación.' },
  { id: 'dot_val',       hoja: 'Hoja 3 · Egresos y CMA', dato: 'Validación de dotación informada (1.133,5 JCE Sep 26)', valor: 'Con observaciones', unidad: 'estado', fuente: 'RRHH / SIRH', obs: 'Aumento de +121,3 JCE responde a ampliación 2026; debe evaluarse contra producción 2026 (8.165 UPH), no 2025.' },
  { id: 'box_res',       hoja: 'Hoja 4 · Ambulatorio',   dato: 'Box de consulta por resolución / disponibles', valor: '22', unidad: 'box', fuente: 'CAE / Subdirección Médica', obs: 'Confirmar si hay box compartidos o adicionales respecto a los 22 del panel.' },
  { id: 'cmbd_amb',      hoja: 'Hoja 4 · Ambulatorio',   dato: 'CMBD ambulatorio: entrega y completitud', valor: 'Brecha REM vs RCE (~12.000 cons.)', unidad: 'observación', fuente: 'Estadística / TI', obs: 'RCE registra 67.571 consultas N+C+A en 2025 vs 55.533 REM / 57.291 DIGERA.' },
  { id: 'box_urg',       hoja: 'Hoja 5 · Urgencia',      dato: 'Box de atención de urgencia (resolución / disp.)', valor: 'Por confirmar', unidad: 'box', fuente: 'UEH', obs: 'Completar número de box adultos, infantil y gineco-obstétricos.' },
  { id: 'samu_dep',      hoja: 'Hoja 5 · Urgencia',      dato: 'SAMU: dependencia y recursos asociados', valor: 'Verificar imputación CC Ambulancia ($1.092 MM)', unidad: 'texto', fuente: 'Finanzas / SIGCOM', obs: 'En SIGCOM 2025 CC AMBULANCIA suma $1.092 MM ($894 MM en 10m 2026).' },
  { id: 'camas_ueh',     hoja: 'Hoja 5 · Urgencia',      dato: 'Camas de hospitalización en unidad de emergencia', valor: 'Por confirmar', unidad: 'camas', fuente: 'UEH / Gestión Camas', obs: 'Registrar camas de observación / espera de cama hospitalaria en UEH.' },
];

// ============================================================================
// CÁLCULO DINÁMICO DE ESTADÍSTICAS REALES DESDE sigcom_data.json
// ============================================================================
export function computeSigcomConvergenceStats(sigcomJson) {
  const raw = (sigcomJson?.data || []).filter(r => r.costCenter && r.costCenter.toUpperCase() !== 'TOTAL');
  const ccToGrp = {};
  for (const [grp, list] of Object.entries(sigcomJson?.groupings || {})) {
    for (const item of list) {
      ccToGrp[item.cleanName] = grp;
      ccToGrp[item.name] = grp;
    }
  }

  const getLineKey = (cc) => {
    const g = ccToGrp[cc];
    if (['Hospitalización', 'UCI', 'UTI', 'Quirófanos No Ambulatorios', 'Cirugía Mayor Ambulatoria'].includes(g)) return 'cerrada';
    if (['Consulta de Especialidad', 'Consulta Otros Profesionales'].includes(g)) return 'abierta';
    if (g === 'Emergencia') return 'urgencia';
    if (cc.toUpperCase().includes('CASA') || cc.toUpperCase().includes('DOMIC')) return 'hd';
    if (g === 'Asistencial' || g === 'Administrativo') return 'apoyo';
    return 'abierta'; // Centro de Costos Externo, Diálisis, etc.
  };

  const months2026Set = new Set();
  const monthlyTrend = {};
  let dir2025 = 0, rh2025 = 0, ins2025 = 0, gg2025 = 0;
  let dir2026 = 0, rh2026 = 0, ins2026 = 0, gg2026 = 0;
  let apr2026EqMenores = 0;
  const apr2026ByCC = [];

  const lineTotals2025 = { cerrada: 0, abierta: 0, urgencia: 0, hd: 0 };
  const lineTotals2026 = { cerrada: 0, abierta: 0, urgencia: 0, hd: 0 };
  const lineTotalsWin = { cerrada: 0, abierta: 0, urgencia: 0, hd: 0 }; // Ene 2025 - May 2026

  const rrhh2025 = {}, rrhh2026 = {};
  const ins2025Map = {}, ins2026Map = {}, ins2026SinAbrEqMap = {};
  const gg2025Map = {}, gg2026Map = {};

  // Producción SIGCOM (usando productionDetails para evitar el bug de UCI Jul 2026)
  let egr2025 = 0, egr2026 = 0;
  let cma2025 = 0, cma2026 = 0;
  let consEsp2025 = 0, consEsp2026 = 0;
  let consOtros2025 = 0, consOtros2026 = 0;
  let urg2025 = 0, urg2026 = 0;
  let hdVis2025 = 0, hdVis2026 = 0;
  const camasByYM = {};
  let ccExterno2025 = 0, ccExterno2026 = 0;

  for (const r of raw) {
    const yr = Number(r.year);
    const mo = Number(r.month);
    if (yr !== 2025 && yr !== 2026) continue;
    const ym = `${yr}-${String(mo).padStart(2, '0')}`;
    if (!monthlyTrend[ym]) monthlyTrend[ym] = { ym, rrhh: 0, insumos: 0, gg: 0, directos: 0, eqMenores: 0 };
    monthlyTrend[ym].rrhh += r.rrhh || 0;
    monthlyTrend[ym].insumos += r.insumos || 0;
    monthlyTrend[ym].gg += r.gastosGenerales || 0;
    monthlyTrend[ym].directos += r.directos || 0;
    const eqMen = Number(r.insumosBreakdown?.['EQUIPOS MENORES'] || 0);
    monthlyTrend[ym].eqMenores += eqMen;

    const grp = ccToGrp[r.costCenter] || '';
    const lineK = getLineKey(r.costCenter);
    const pd = r.productionDetails || {};

    if (pd['N. Camas']) {
      camasByYM[ym] = (camasByYM[ym] || 0) + Number(pd['N. Camas']);
    }

    if (yr === 2025) {
      dir2025 += r.directos || 0; rh2025 += r.rrhh || 0; ins2025 += r.insumos || 0; gg2025 += r.gastosGenerales || 0;
      if (lineK !== 'apoyo') {
        lineTotals2025[lineK] += r.total || 0;
        lineTotalsWin[lineK] += r.total || 0;
      }
      if (r.costCenter.includes('EXTERNO')) ccExterno2025 += r.total || 0;
      if (['Hospitalización', 'UCI', 'UTI'].includes(grp)) egr2025 += Number(pd['Egreso'] || 0);
      if (grp === 'Cirugía Mayor Ambulatoria') cma2025 += Number(pd['Intervencion quirurgica'] || r.productionTotal || 0);
      if (grp === 'Consulta de Especialidad') consEsp2025 += Number(pd['Consulta'] || r.productionTotal || 0);
      if (grp === 'Consulta Otros Profesionales') consOtros2025 += Number(pd['Consulta'] || r.productionTotal || 0);
      if (grp === 'Emergencia') urg2025 += Number(pd['Atención'] || r.productionTotal || 0);
      if (lineK === 'hd') hdVis2025 += Number(pd['Visita'] || r.productionTotal || 0);

      for (const [k, v] of Object.entries(r.rrhhBreakdown || {})) rrhh2025[k] = (rrhh2025[k] || 0) + Number(v || 0);
      for (const [k, v] of Object.entries(r.insumosBreakdown || {})) ins2025Map[k] = (ins2025Map[k] || 0) + Number(v || 0);
      for (const [k, v] of Object.entries(r.ggBreakdown || {})) gg2025Map[k] = (gg2025Map[k] || 0) + Number(v || 0);
    } else if (yr === 2026) {
      months2026Set.add(mo);
      dir2026 += r.directos || 0; rh2026 += r.rrhh || 0; ins2026 += r.insumos || 0; gg2026 += r.gastosGenerales || 0;
      if (lineK !== 'apoyo') {
        lineTotals2026[lineK] += r.total || 0;
        if (mo <= 5) lineTotalsWin[lineK] += r.total || 0;
      }
      if (r.costCenter.includes('EXTERNO')) ccExterno2026 += r.total || 0;
      if (['Hospitalización', 'UCI', 'UTI'].includes(grp)) egr2026 += Number(pd['Egreso'] || 0);
      if (grp === 'Cirugía Mayor Ambulatoria') cma2026 += Number(pd['Intervencion quirurgica'] || r.productionTotal || 0);
      if (grp === 'Consulta de Especialidad') consEsp2026 += Number(pd['Consulta'] || r.productionTotal || 0);
      if (grp === 'Consulta Otros Profesionales') consOtros2026 += Number(pd['Consulta'] || r.productionTotal || 0);
      if (grp === 'Emergencia') urg2026 += Number(pd['Atención'] || r.productionTotal || 0);
      if (lineK === 'hd') hdVis2026 += Number(pd['Visita'] || r.productionTotal || 0);

      if (mo === 4 && eqMen > 0) {
        apr2026EqMenores += eqMen;
        apr2026ByCC.push({ cc: r.costCenter, eqMenoresMM: eqMen / 1e6, insumosMM: (r.insumos || 0) / 1e6 });
      }

      for (const [k, v] of Object.entries(r.rrhhBreakdown || {})) rrhh2026[k] = (rrhh2026[k] || 0) + Number(v || 0);
      for (const [k, v] of Object.entries(r.insumosBreakdown || {})) {
        ins2026Map[k] = (ins2026Map[k] || 0) + Number(v || 0);
        const adj = (mo === 4 && k === 'EQUIPOS MENORES') ? 0 : Number(v || 0);
        ins2026SinAbrEqMap[k] = (ins2026SinAbrEqMap[k] || 0) + adj;
      }
      for (const [k, v] of Object.entries(r.ggBreakdown || {})) gg2026Map[k] = (gg2026Map[k] || 0) + Number(v || 0);
    }
  }

  const m26 = Math.max(1, months2026Set.size);
  const f26 = 12 / m26;

  // Mapeo de ítems SIGCOM a cuentas St.22 de la Ficha DIVPRE
  const st22Comparison = DIGERA_MODEL.st22Cuentas.map(c => {
    let s25 = 0, s26Raw = 0, s26Clean = 0;
    for (const itemKey of c.sigcomItems) {
      s25 += (ins2025Map[itemKey] || 0) + (gg2025Map[itemKey] || 0);
      s26Raw += (ins2026Map[itemKey] || 0) + (gg2026Map[itemKey] || 0);
      s26Clean += (ins2026SinAbrEqMap[itemKey] || 0) + (gg2026Map[itemKey] || 0);
    }
    return {
      ...c,
      planMM: c.plan2026 / 1000,
      g25PanelMM: c.g25Panel / 1000,
      sigcom25MM: s25 / 1e6,
      sigcom26AnualRawMM: (s26Raw * f26) / 1e6,
      sigcom26AnualCleanMM: (s26Clean * f26) / 1e6,
    };
  });

  const st21Comparison = DIGERA_MODEL.st21Items.map(it => {
    const s25 = it.sigcomKey ? (rrhh2025[it.sigcomKey] || 0) / 1e6 : 0;
    const s26 = it.sigcomKey ? ((rrhh2026[it.sigcomKey] || 0) * f26) / 1e6 : 0;
    return {
      ...it,
      planMM: it.plan2026 / 1000,
      g25PanelMM: it.g25Panel ? it.g25Panel / 1000 : null,
      sigcom25MM: s25,
      sigcom26AnualMM: s26,
    };
  });

  const camas25Vals = Object.entries(camasByYM).filter(([k]) => k.startsWith('2025')).map(([, v]) => v);
  const camas26Vals = Object.entries(camasByYM).filter(([k]) => k.startsWith('2026')).map(([, v]) => v);

  return {
    months2026: m26,
    factor2026: f26,
    dir2025, rh2025, ins2025, gg2025,
    dir2026, rh2026, ins2026, gg2026,
    apr2026EqMenores,
    apr2026ByCC: apr2026ByCC.sort((a, b) => b.eqMenoresMM - a.eqMenoresMM).slice(0, 10),
    anual2026ConSpikeM: (dir2026 * f26) / 1000,           // en M$ (miles CLP)
    anual2026SinSpikeM: ((dir2026 - apr2026EqMenores) * f26) / 1000, // en M$ (miles CLP)
    lineTotals2025,
    lineTotals2026,
    lineTotalsWin,
    ccExterno2025MM: ccExterno2025 / 1e6,
    ccExterno2026AnualMM: (ccExterno2026 * f26) / 1e6,
    egresos2025: egr2025,
    egresos2026Ytd: egr2026,
    egresos2026Anual: Math.round(egr2026 * f26),
    cma2025,
    cma2026Ytd: cma2026,
    cma2026Anual: Math.round(cma2026 * f26),
    consultasEsp2025: consEsp2025,
    consultasEsp2026Ytd: consEsp2026,
    consultasEsp2026Anual: Math.round(consEsp2026 * f26),
    consultasOtros2025: consOtros2025,
    consultasOtros2026Ytd: consOtros2026,
    consultasOtros2026Anual: Math.round(consOtros2026 * f26),
    urgencia2025: urg2025,
    urgencia2026Ytd: urg2026,
    urgencia2026Anual: Math.round(urg2026 * f26),
    hdVisitas2025: hdVis2025,
    hdVisitas2026Anual: Math.round(hdVis2026 * f26),
    camasAvg2025: camas25Vals.length ? camas25Vals.reduce((a, b) => a + b, 0) / camas25Vals.length : 108.3,
    camasAvg2026: camas26Vals.length ? camas26Vals.reduce((a, b) => a + b, 0) / camas26Vals.length : 124.2,
    monthlyTrend: Object.values(monthlyTrend).sort((a, b) => a.ym.localeCompare(b.ym)).map(m => ({
      ym: m.ym,
      rrhhMM: Number((m.rrhh / 1e6).toFixed(1)),
      insumosNormMM: Number(((m.insumos - (m.ym === '2026-04' ? m.eqMenores : 0)) / 1e6).toFixed(1)),
      spikeEqMenMM: Number(((m.ym === '2026-04' ? m.eqMenores : 0) / 1e6).toFixed(1)),
      ggMM: Number((m.gg / 1e6).toFixed(1)),
      totalMM: Number((m.directos / 1e6).toFixed(1)),
    })),
    st21Comparison,
    st22Comparison,
  };
}
