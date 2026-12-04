import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle, CheckCircle2, Info, Download, RotateCcw, Sliders, TrendingUp,
  FileSpreadsheet, ShieldAlert, Building2, Activity, DollarSign, Layers,
  Sparkles, Scale, Target, ClipboardCheck
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ComposedChart, Line, Cell, ReferenceLine
} from 'recharts';
import * as XLSX from 'xlsx';
import {
  FICHA_META,
  DIGERA_MODEL,
  LOCAL_CLINICAL_REALITY,
  CONVERGENCIA_PRESETS,
  DEFAULT_HOSPITAL_INPUTS,
  simulateConvergencia2027,
  buildFichaAuditRows,
  computeSigcomConvergenceStats,
} from '../data/ficha121121Convergencia';

const STORAGE_KEY_AUDIT = 'cg_villarrica_ficha121121_audit_v2';
const STORAGE_KEY_HOSP = 'cg_villarrica_ficha121121_hosp_v2';
const STORAGE_KEY_SIM = 'cg_villarrica_ficha121121_sim_v2';

const fmtInt = (v) => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(Math.round(v || 0));
const fmtDec = (v, d = 1) => new Intl.NumberFormat('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v || 0);
const fmtMM = (mVal) => {
  const mm = (mVal || 0) / 1000;
  return `$${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(Math.round(mm))} MM`;
};
const fmtMMSigned = (mVal) => {
  const mm = (mVal || 0) / 1000;
  const sign = mm > 0 ? '+' : mm < 0 ? '−' : '';
  return `${sign}$${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(mm)))} MM`;
};
const fmtPct = (v, d = 1) => `${fmtDec((v || 0) * 100, d)}%`;

const cardStyle = {
  background: 'white',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
};

const SEV_CONFIG = {
  critical: { label: 'Crítica', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  warning:  { label: 'Atención', bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  ok:       { label: 'Superado', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  info:     { label: 'Validado', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
};

export default function SigcomConvergencia2027({ activeSubTab, sigcomJson, onSwitchTab }) {
  // 1. Live SIGCOM stats computed directly from sigcom_data.json
  const sigcomStats = useMemo(() => computeSigcomConvergenceStats(sigcomJson), [sigcomJson]);

  // 2. Audit rows & user-editable Columns G & H (persisted in localStorage)
  const baseAuditRows = useMemo(() => buildFichaAuditRows(sigcomStats), [sigcomStats]);
  const [auditEdits, setAuditEdits] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_AUDIT);
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });
  const [hospInputs, setHospInputs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HOSP);
      return saved ? JSON.parse(saved) : DEFAULT_HOSPITAL_INPUTS;
    } catch { return DEFAULT_HOSPITAL_INPUTS; }
  });
  const [selectedHojaFilter, setSelectedHojaFilter] = useState('ALL');
  const [onlyCritical, setOnlyCritical] = useState(false);

  // 3. Simulator state (defaults to "Propuesta Villarrica 2027", persisted in localStorage)
  const defaultSimParams = CONVERGENCIA_PRESETS.find(p => p.id === 'propuesta_villarrica_2027').params;
  const [simParams, setSimParams] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SIM);
      return saved ? { ...defaultSimParams, ...JSON.parse(saved) } : { ...defaultSimParams, valorizarBrechaUrgencia: false };
    } catch { return { ...defaultSimParams, valorizarBrechaUrgencia: false }; }
  });
  const [activePresetId, setActivePresetId] = useState('propuesta_villarrica_2027');
  const [excludeAprSpike, setExcludeAprSpike] = useState(true);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY_AUDIT, JSON.stringify(auditEdits)); } catch {}
  }, [auditEdits]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY_HOSP, JSON.stringify(hospInputs)); } catch {}
  }, [hospInputs]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY_SIM, JSON.stringify(simParams)); } catch {}
  }, [simParams]);

  // Live simulation output
  const simResult = useMemo(() => simulateConvergencia2027(simParams, sigcomStats), [simParams, sigcomStats]);
  const baseDigera2025Result = useMemo(() => simulateConvergencia2027(CONVERGENCIA_PRESETS[0].params, sigcomStats), [sigcomStats]);
  const metaDigera2027Result = useMemo(() => simulateConvergencia2027(CONVERGENCIA_PRESETS[2].params, sigcomStats), [sigcomStats]);

  const updateSimParam = (key, value) => {
    setActivePresetId('custom');
    setSimParams(prev => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset) => {
    setActivePresetId(preset.id);
    setSimParams(prev => ({ ...prev, ...preset.params }));
  };

  const updateAuditCell = (rowId, field, value) => {
    setAuditEdits(prev => ({
      ...prev,
      [rowId]: { ...(prev[rowId] || {}), [field]: value }
    }));
  };

  const updateHospInput = (id, field, value) => {
    setHospInputs(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const resetAuditToDefaults = () => {
    setAuditEdits({});
    setHospInputs(DEFAULT_HOSPITAL_INPUTS);
    try {
      localStorage.removeItem(STORAGE_KEY_AUDIT);
      localStorage.removeItem(STORAGE_KEY_HOSP);
    } catch {}
  };

  // Multi-sheet Excel export for tomorrow's meeting!
  const exportToExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Auditoría Columnas G y H
    const sheet1Data = baseAuditRows.map(r => {
      const ed = auditEdits[r.id] || {};
      return {
        'Hoja Ficha': r.hoja,
        'Indicador': r.indicador,
        'Severidad': SEV_CONFIG[r.severity]?.label || r.severity,
        'Valor Panel DIGERA': r.valorPanel,
        'Referencia / Mediana G3': r.medianaG3,
        'Real Local 2025': r.real2025,
        'Real Local 2026': r.real2026,
        'Col G · Valor Corregido': ed.corregido ?? r.defaultCorregido,
        'Col H · Respaldo / Observación': ed.respaldo ?? r.defaultRespaldo,
      };
    });
    const ws1 = XLSX.utils.json_to_sheet(sheet1Data);
    ws1['!cols'] = [{ wch: 22 }, { wch: 36 }, { wch: 11 }, { wch: 28 }, { wch: 28 }, { wch: 30 }, { wch: 34 }, { wch: 30 }, { wch: 55 }];
    XLSX.utils.book_append_sheet(wb, ws1, '1_Auditoria_Col_G_H');

    // Sheet 2: Datos que aporta el hospital (Hojas 3, 4 y 5)
    const sheet2Data = hospInputs.map(h => ({
      'Hoja': h.hoja,
      'Dato requerido': h.dato,
      'Valor aportado': h.valor,
      'Unidad': h.unidad,
      'Fuente': h.fuente,
      'Respaldo / Observación': h.obs,
    }));
    const ws2 = XLSX.utils.json_to_sheet(sheet2Data);
    ws2['!cols'] = [{ wch: 24 }, { wch: 42 }, { wch: 26 }, { wch: 14 }, { wch: 28 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, ws2, '2_Datos_Hospital_H3_H5');

    // Sheet 3: Simulación Convergencia 2027
    const sheet3Data = [
      { 'Concepto': 'Egresos proyectados 2027', 'Base 2025 DIGERA': 5874, 'Meta DIGERA 2027': 6395, 'Propuesta Simulada 2027': simParams.egresos },
      { 'Concepto': 'Peso Medio GRD Egresos', 'Base 2025 DIGERA': 0.9054, 'Meta DIGERA 2027': 0.9236, 'Propuesta Simulada 2027': simParams.pmEgresos },
      { 'Concepto': 'CMA proyectadas 2027', 'Base 2025 DIGERA': 2863, 'Meta DIGERA 2027': 4132, 'Propuesta Simulada 2027': simParams.cma },
      { 'Concepto': 'Peso Medio GRD CMA', 'Base 2025 DIGERA': 0.5748, 'Meta DIGERA 2027': 0.5799, 'Propuesta Simulada 2027': simParams.pmCMA },
      { 'Concepto': 'UPH Totales', 'Base 2025 DIGERA': 6964.0, 'Meta DIGERA 2027': 8302.4, 'Propuesta Simulada 2027': Number(simResult.uphTotal.toFixed(1)) },
      { 'Concepto': 'Consultas Médicas', 'Base 2025 DIGERA': 57291, 'Meta DIGERA 2027': 83063, 'Propuesta Simulada 2027': simParams.consultasMed },
      { 'Concepto': 'Recuperación Comp. B (%)', 'Base 2025 DIGERA': '0%', 'Meta DIGERA 2027': '0%', 'Propuesta Simulada 2027': `${simParams.recupCompBPct}%` },
      { 'Concepto': 'Base de costos aplicada', 'Base 2025 DIGERA': 'Plan 2026 ($56.258 MM)', 'Meta DIGERA 2027': 'Plan 2026 ($56.258 MM)', 'Propuesta Simulada 2027': simResult.baseCostLabel },
      { 'Concepto': 'Actividad Valorizada (MM$)', 'Base 2025 DIGERA': Number((baseDigera2025Result.totalVal / 1000).toFixed(1)), 'Meta DIGERA 2027': Number((metaDigera2027Result.totalVal / 1000).toFixed(1)), 'Propuesta Simulada 2027': Number((simResult.totalVal / 1000).toFixed(1)) },
      { 'Concepto': 'Gasto Esperado (MM$)', 'Base 2025 DIGERA': Number((baseDigera2025Result.totalCost / 1000).toFixed(1)), 'Meta DIGERA 2027': Number((metaDigera2027Result.totalCost / 1000).toFixed(1)), 'Propuesta Simulada 2027': Number((simResult.totalCost / 1000).toFixed(1)) },
      { 'Concepto': 'Brecha / Superávit (MM$)', 'Base 2025 DIGERA': Number((baseDigera2025Result.brecha / 1000).toFixed(1)), 'Meta DIGERA 2027': Number((metaDigera2027Result.brecha / 1000).toFixed(1)), 'Propuesta Simulada 2027': Number((simResult.brecha / 1000).toFixed(1)) },
      { 'Concepto': 'Índice de Convergencia (%)', 'Base 2025 DIGERA': `${(baseDigera2025Result.indice * 100).toFixed(2)}%`, 'Meta DIGERA 2027': `${(metaDigera2027Result.indice * 100).toFixed(2)}%`, 'Propuesta Simulada 2027': `${(simResult.indice * 100).toFixed(2)}%` },
      { 'Concepto': 'Valorización / Presupuesto Ley 2027 (%)', 'Base 2025 DIGERA': `${(baseDigera2025Result.indiceVsPpto27 * 100).toFixed(2)}%`, 'Meta DIGERA 2027': `${(metaDigera2027Result.indiceVsPpto27 * 100).toFixed(2)}%`, 'Propuesta Simulada 2027': `${(simResult.indiceVsPpto27 * 100).toFixed(2)}%` },
    ];
    const ws3 = XLSX.utils.json_to_sheet(sheet3Data);
    ws3['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 24 }, { wch: 34 }];
    XLSX.utils.book_append_sheet(wb, ws3, '3_Simulacion_2027');

    // Sheet 4: Costos St.22 SIGCOM vs DIVPRE
    const sheet4Data = sigcomStats.st22Comparison.map(c => ({
      'Cuenta St.22': c.nombre,
      'Clase': c.clase,
      'Plan DIVPRE 2026 (MM$)': Number(c.planMM.toFixed(1)),
      'Gasto 2025 Ficha (MM$)': Number(c.g25PanelMM.toFixed(1)),
      'SIGCOM 2025 Real (MM$)': Number(c.sigcom25MM.toFixed(1)),
      'SIGCOM 2026 Anual sin Spike Abr (MM$)': Number(c.sigcom26AnualCleanMM.toFixed(1)),
      'SIGCOM 2026 Anual c/ Spike Abr (MM$)': Number(c.sigcom26AnualRawMM.toFixed(1)),
      'Plan/UPH Villarrica (M$)': Number(c.perUph.toFixed(1)),
      'Mediana G3/UPH (M$)': Number(c.medianaG3Uph.toFixed(1)),
    }));
    const ws4 = XLSX.utils.json_to_sheet(sheet4Data);
    ws4['!cols'] = [{ wch: 38 }, { wch: 13 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 26 }, { wch: 26 }, { wch: 20 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws4, '4_Costos_St22_SIGCOM');

    XLSX.writeFile(wb, `Ficha_121121_Villarrica_Convergencia_2027_Corregida.xlsx`);
  };

  // Filtered audit rows
  const hojasDisponibles = useMemo(() => ['ALL', ...Array.from(new Set(baseAuditRows.map(r => r.hoja)))], [baseAuditRows]);
  const filteredAuditRows = useMemo(() => {
    return baseAuditRows.filter(r => {
      if (selectedHojaFilter !== 'ALL' && r.hoja !== selectedHojaFilter) return false;
      if (onlyCritical && r.severity !== 'critical') return false;
      return true;
    });
  }, [baseAuditRows, selectedHojaFilter, onlyCritical]);

  // Reparto % 4 líneas data for Tab 3
  const lineShareComparison = useMemo(() => {
    const sumObj = (o) => (o.cerrada + o.abierta + o.urgencia + o.hd) || 1;
    const t25 = sumObj(sigcomStats.lineTotals2025);
    const tWin = sumObj(sigcomStats.lineTotalsWin);
    const t26 = sumObj(sigcomStats.lineTotals2026);
    const planTot = DIGERA_MODEL.financiero.planificacion2026;
    const defs = [
      { key: 'cerrada', label: 'Atención Cerrada + CMA', planM: DIGERA_MODEL.lineasBase[0].cost },
      { key: 'abierta', label: 'Atención Abierta (+CC Ext.)', planM: DIGERA_MODEL.lineasBase[1].cost },
      { key: 'urgencia', label: 'Urgencia', planM: DIGERA_MODEL.lineasBase[2].cost },
      { key: 'hd', label: 'Hosp. Domiciliaria', planM: DIGERA_MODEL.lineasBase[3].cost },
    ];
    return defs.map(d => ({
      linea: d.label,
      digeraPct: Number(((d.planM / planTot) * 100).toFixed(1)),
      sigcom25Pct: Number(((sigcomStats.lineTotals2025[d.key] / t25) * 100).toFixed(1)),
      sigcomWinPct: Number(((sigcomStats.lineTotalsWin[d.key] / tWin) * 100).toFixed(1)),
      sigcom26Pct: Number(((sigcomStats.lineTotals2026[d.key] / t26) * 100).toFixed(1)),
      digeraMM: Number((d.planM / 1000).toFixed(0)),
      sigcom25MM: Number((sigcomStats.lineTotals2025[d.key] / 1e6).toFixed(0)),
      sigcom26AnualMM: Number(((sigcomStats.lineTotals2026[d.key] * sigcomStats.factor2026) / 1e6).toFixed(0)),
    }));
  }, [sigcomStats]);

  // ==========================================================================
  // RENDER TAB A: AUDITORÍA FICHA 121121 VS. REAL
  // ==========================================================================
  const renderAuditoriaTab = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Context banner & Export toolbar */}
      <div style={{ ...cardStyle, padding: '18px 22px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: 'white', border: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '3px 10px', borderRadius: '999px', background: 'rgba(14,165,233,0.22)', color: '#7dd3fc', border: '1px solid rgba(125,211,252,0.35)' }}>
                DEIS {FICHA_META.codDeis} · {FICHA_META.grupoMesaNombre}
              </span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: 'rgba(16,185,129,0.2)', color: '#6ee7b7' }}>
                Panel DIGERA {FICHA_META.fechaPanelDigera} vs. SIGCOM Oct 2026
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.3px' }}>
              Auditoría Ficha 121121 vs. Datos Reales Locales (Columnas G y H)
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: '#cbd5e1', maxWidth: '760px' }}>
              Cruce fila por fila de las observaciones y discrepancias detectadas entre la Ficha MINSAL, las contradicciones internas del HTML DIGERA, SIGCOM Cubo 9 y nuestros registros clínicos. Edita las columnas G y H en línea y exporta el respaldo completo a Excel.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={resetAuditToDefaults}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.08)', color: 'white', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
            >
              <RotateCcw size={15} /> Restablecer sugeridos
            </button>
            <button
              onClick={exportToExcel}
              style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 16px', borderRadius: '9px', border: 'none', background: '#10b981', color: 'white', fontSize: '0.82rem', fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 12px rgba(16,185,129,0.35)' }}
            >
              <FileSpreadsheet size={16} /> Exportar Excel Ficha Corregida
            </button>
          </div>
        </div>
      </div>

      {/* 4 Critical Alert Callouts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
        <div style={{ ...cardStyle, padding: '14px 16px', borderLeft: '4px solid #dc2626', background: '#fffbfb' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#b91c1c', fontWeight: 800, fontSize: '0.82rem', marginBottom: '4px' }}>
            <ShieldAlert size={16} /> Contradicción Interna DIGERA
          </div>
          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
            El bloque de clustering del mismo HTML DIGERA dice <strong>125 camas, 6 quirófanos y 46.953 urgencias</strong> (igual a nuestro SIGCOM/Censo), pero la Ficha calcula sobre <strong>103 camas, 5 quirófanos y 42.107 urgencias</strong>.
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 16px', borderLeft: '4px solid #7c3aed', background: '#faf5ff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#6d28d9', fontWeight: 800, fontSize: '0.82rem', marginBottom: '4px' }}>
            <AlertTriangle size={16} /> Castigo Componente B: −$2.183 MM
          </div>
          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
            Descuento de <strong>8,8%</strong> del GRD por episodios no validados FONASA. Solo recuperar esta validación eleva el Índice 2025 de <strong>78,0% → 81,9%</strong> y el 2027 de <strong>85,8% → 89,5%</strong> sin gastar $1 extra.
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 16px', borderLeft: '4px solid #ea580c', background: '#fff7ed' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#c2410c', fontWeight: 800, fontSize: '0.82rem', marginBottom: '4px' }}>
            <AlertTriangle size={16} /> Spike SIGCOM Abril 2026: +$1.834 MM
          </div>
          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
            Carga única de <strong>EQUIPOS MENORES ($1.834 MM)</strong> cayó dentro de la ventana DIGERA (Ene 25–May 26), distorsionando el St.22 Materiales Clínicos ($875 M$/UPH vs mediana G3 $700 M$/UPH).
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 16px', borderLeft: '4px solid #059669', background: '#f0fdf4' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#047857', fontWeight: 800, fontSize: '0.82rem', marginBottom: '4px' }}>
            <CheckCircle2 size={16} /> Brecha Registro CMA (Ya superamos 2027)
          </div>
          <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
            Pabellón 2026 ya registra <strong>4.541 CMA</strong> (4.198 principales al 01-dic) y SIGCOM <strong>3.765 en 10m</strong> (ritmo 4.518), pero GRD captura solo 3.193 en 10m (faltan ~734 CMA urgencia/cierres).
          </div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ ...cardStyle, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          {hojasDisponibles.map(h => (
            <button
              key={h}
              onClick={() => setSelectedHojaFilter(h)}
              style={{
                padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                border: selectedHojaFilter === h ? '1px solid #0284c7' : '1px solid #e2e8f0',
                background: selectedHojaFilter === h ? '#e0f2fe' : '#f8fafc',
                color: selectedHojaFilter === h ? '#0369a1' : '#475569',
              }}
            >
              {h === 'ALL' ? `Todas las Hojas (${baseAuditRows.length})` : h}
            </button>
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', fontWeight: 700, color: '#b91c1c', cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyCritical} onChange={e => setOnlyCritical(e.target.checked)} />
          Mostrar solo discrepancias críticas ({baseAuditRows.filter(r => r.severity === 'critical').length})
        </label>
      </div>

      {/* Audit Reconciliation Table (Columns B-F vs Real + Editable G-H) */}
      <div style={{ ...cardStyle, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
          <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
            Matriz de Conciliación Ficha 121121 · Columnas G (Valor corregido) y H (Respaldo) editables
          </div>
          <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Guardado automático en navegador</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', color: '#334155', textAlign: 'left', borderBottom: '2px solid #cbd5e1' }}>
                <th style={{ padding: '10px 12px', minWidth: '185px' }}>Hoja · Indicador</th>
                <th style={{ padding: '10px 12px', minWidth: '175px' }}>Panel DIGERA & Mediana G3</th>
                <th style={{ padding: '10px 12px', minWidth: '215px' }}>Real Local (SIGCOM & Clínico)</th>
                <th style={{ padding: '10px 12px', minWidth: '185px', background: '#ecfdf5', color: '#065f46' }}>Col G · Valor Corregido</th>
                <th style={{ padding: '10px 12px', minWidth: '280px', background: '#ecfdf5', color: '#065f46' }}>Col H · Respaldo / Observación</th>
              </tr>
            </thead>
            <tbody>
              {filteredAuditRows.map((row) => {
                const sev = SEV_CONFIG[row.severity] || SEV_CONFIG.info;
                const ed = auditEdits[row.id] || {};
                const valG = ed.corregido !== undefined ? ed.corregido : row.defaultCorregido;
                const valH = ed.respaldo !== undefined ? ed.respaldo : row.defaultRespaldo;
                return (
                  <tr key={row.id} style={{ borderBottom: '1px solid #e2e8f0', verticalAlign: 'top' }}>
                    <td style={{ padding: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: sev.bg, color: sev.color, border: `1px solid ${sev.border}` }}>
                          {sev.label}
                        </span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b' }}>{row.hoja}</span>
                      </div>
                      <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>{row.indicador}</div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b', lineHeight: 1.35 }}>{row.motivo}</div>
                    </td>
                    <td style={{ padding: '12px' }}>
                      <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>{row.valorPanel}</div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b', background: '#f8fafc', padding: '4px 7px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        Ref: {row.medianaG3}
                      </div>
                    </td>
                    <td style={{ padding: '12px' }}>
                      <div style={{ marginBottom: '5px' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>2025: </span>
                        <span style={{ color: '#334155', fontWeight: 600 }}>{row.real2025}</span>
                      </div>
                      <div style={{ background: '#f0f9ff', padding: '5px 8px', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#0369a1', textTransform: 'uppercase' }}>2026: </span>
                        <span style={{ color: '#0c4a6e', fontWeight: 700 }}>{row.real2026}</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', background: '#f7fee7' }}>
                      <input
                        type="text"
                        value={valG}
                        onChange={(e) => updateAuditCell(row.id, 'corregido', e.target.value)}
                        style={{
                          width: '100%', padding: '7px 9px', borderRadius: '7px', border: '1px solid #86efac',
                          background: 'white', fontSize: '0.79rem', fontWeight: 700, color: '#065f46', boxSizing: 'border-box'
                        }}
                      />
                    </td>
                    <td style={{ padding: '10px 12px', background: '#f7fee7' }}>
                      <textarea
                        rows={3}
                        value={valH}
                        onChange={(e) => updateAuditCell(row.id, 'respaldo', e.target.value)}
                        style={{
                          width: '100%', padding: '7px 9px', borderRadius: '7px', border: '1px solid #bbf7d0',
                          background: 'white', fontSize: '0.76rem', color: '#1e293b', lineHeight: 1.38, resize: 'vertical', boxSizing: 'border-box'
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Datos que debe aportar el hospital (Hojas 3, 4 y 5) */}
      <div style={{ ...cardStyle, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', background: '#fffbeb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ClipboardCheck size={18} color="#b45309" />
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#78350f' }}>
                Datos que debe aportar el hospital («Por confirmar» · Hojas 3, 4 y 5 de Ficha 121121)
              </div>
              <div style={{ fontSize: '0.76rem', color: '#92400e' }}>
                Precargados con nuestra base operativa real (125 camas, 6 pabellones). Ajusta los valores por resolución antes de exportar a Excel.
              </div>
            </div>
          </div>
          <button
            onClick={() => onSwitchTab && onSwitchTab('simulador')}
            style={{ padding: '7px 13px', borderRadius: '8px', border: '1px solid #f59e0b', background: 'white', color: '#b45309', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
          >
            Ir al Simulador 2027 →
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '9px 12px', width: '175px' }}>Hoja</th>
                <th style={{ padding: '9px 12px', width: '280px' }}>Dato solicitado</th>
                <th style={{ padding: '9px 12px', width: '190px' }}>Valor aportado</th>
                <th style={{ padding: '9px 12px', width: '175px' }}>Fuente</th>
                <th style={{ padding: '9px 12px' }}>Observación / Respaldo</th>
              </tr>
            </thead>
            <tbody>
              {hospInputs.map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 700, color: '#64748b', fontSize: '0.75rem' }}>{item.hoja}</td>
                  <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a' }}>{item.dato}</td>
                  <td style={{ padding: '6px 10px' }}>
                    <input
                      type="text"
                      value={item.valor}
                      onChange={e => updateHospInput(item.id, 'valor', e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.79rem', fontWeight: 700, color: '#0f172a', boxSizing: 'border-box' }}
                    />
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <input
                      type="text"
                      value={item.fuente}
                      onChange={e => updateHospInput(item.id, 'fuente', e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.76rem', color: '#475569', boxSizing: 'border-box' }}
                    />
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <input
                      type="text"
                      value={item.obs}
                      onChange={e => updateHospInput(item.id, 'obs', e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.76rem', color: '#334155', boxSizing: 'border-box' }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // ==========================================================================
  // RENDER TAB B: SIMULADOR CONVERGENCIA MINSAL 2027
  // ==========================================================================
  const renderSimuladorTab = () => {
    const idxPct = simResult.indice * 100;
    const isSurplus = simResult.brecha >= 0;
    const vsG3 = (simResult.indice - DIGERA_MODEL.financiero.medianaG3Indice2027) * 100;
    const vsBase25 = (simResult.indice - DIGERA_MODEL.financiero.indice2025) * 100;

    const lineChartData = simResult.lineas.map(l => ({
      nombre: l.nombre.replace('Atención ', ''),
      Valorización: Number((l.val / 1000).toFixed(1)),
      'Gasto Esperado': Number((l.cost / 1000).toFixed(1)),
      indicePct: Number((l.indice * 100).toFixed(1)),
      medianaG3Pct: Number((l.medianaG3 * 100).toFixed(1)),
    }));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Presets Bar */}
        <div style={{ ...cardStyle, padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sliders size={18} color="#0284c7" />
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                  Simulador de Convergencia Presupuestaria 2027 (Motor Exacto DIGERA / DIVPRE)
                </h2>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Ecuaciones verificadas al 100% contra el panel MINSAL (Precio Base c/zona: $3.193.669/UPH · Costo Variable GRD: $604.732/UPH · Consulta MLE: $22.415). Selecciona un escenario base o ajusta las palancas en vivo.
              </p>
            </div>
            <button
              onClick={exportToExcel}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#0f172a', color: 'white', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
            >
              <Download size={14} /> Exportar Simulación Excel
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '10px' }}>
            {CONVERGENCIA_PRESETS.map(p => {
              const active = activePresetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p)}
                  title={p.desc}
                  style={{
                    textAlign: 'left', padding: '10px 12px', borderRadius: '10px', cursor: 'pointer', transition: 'all 0.15s',
                    border: active ? `2px solid ${p.color}` : '1px solid #e2e8f0',
                    background: active ? `${p.color}12` : '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.8rem', color: '#0f172a' }}>{p.label}</span>
                    <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 6px', borderRadius: '999px', background: active ? p.color : '#e2e8f0', color: active ? 'white' : '#475569' }}>
                      {p.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.71rem', color: '#64748b', lineHeight: 1.3 }}>
                    {fmtInt(p.params.egresos)} egr · {fmtInt(p.params.cma)} CMA · {fmtInt(p.params.consultasMed)} cons
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5 Hero KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
          {/* KPI 0: Atención Cerrada + CMA (Caja GRD) */}
          {(() => {
            const ceL = simResult.lineas[0];
            const cePos = ceL.brecha >= 0;
            return (
              <div style={{ ...cardStyle, padding: '16px 18px', borderTop: `4px solid ${cePos ? '#10b981' : '#ef4444'}`, background: cePos ? '#f0fdf4' : 'white' }}>
                <div style={{ fontSize: '0.73rem', fontWeight: 800, color: cePos ? '#065f46' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {cePos ? 'Superávit Cerrada y CMA' : 'Brecha Cerrada y CMA'}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '6px 0' }}>
                  <span style={{ fontSize: '1.75rem', fontWeight: 900, color: cePos ? '#059669' : '#dc2626', letterSpacing: '-0.8px' }}>
                    {fmtMMSigned(ceL.brecha)}
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: '#334155' }}>
                  Índice línea: <strong>{fmtPct(ceL.indice, 1)}</strong> · 125 camas · 5 Pab. Elect. + 1 Urg. 24/7
                </div>
              </div>
            );
          })()}
          {/* KPI 1: Índice de Convergencia */}
          <div style={{ ...cardStyle, padding: '16px 18px', borderTop: `4px solid ${idxPct >= 90 ? '#10b981' : idxPct >= 85 ? '#0ea5e9' : '#f59e0b'}` }}>
            <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Índice Convergencia 2027
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', margin: '6px 0' }}>
              <span style={{ fontSize: '2rem', fontWeight: 900, color: idxPct >= 90 ? '#059669' : idxPct >= 85 ? '#0369a1' : '#d97706', letterSpacing: '-1px' }}>
                {fmtDec(idxPct, 2)}%
              </span>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: vsBase25 >= 0 ? '#059669' : '#dc2626' }}>
                {vsBase25 >= 0 ? '+' : ''}{fmtDec(vsBase25, 1)} pts vs 2025
              </span>
            </div>
            <div style={{ fontSize: '0.74rem', color: '#475569' }}>
              Mediana G3 2027: <strong>86,85%</strong> ({vsG3 >= 0 ? `+${fmtDec(vsG3, 1)}` : fmtDec(vsG3, 1)} pts) · Explicado c/ extrahosp: <strong>{fmtPct(simResult.indiceExplicado, 1)}</strong>
            </div>
          </div>

          {/* KPI 2: Valorización Total */}
          <div style={{ ...cardStyle, padding: '16px 18px', borderTop: '4px solid #0ea5e9' }}>
            <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Actividad Valorizada 2027
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#0f172a', margin: '6px 0', letterSpacing: '-0.5px' }}>
              {fmtMM(simResult.totalVal)}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#475569' }}>
              <strong>{fmtDec(simResult.uphTotal, 0)} UPH</strong> ({simResult.uphDeltaPct >= 0 ? '+' : ''}{fmtDec(simResult.uphDeltaPct, 1)}% vs 2025) · Δ {fmtMMSigned(simResult.totalVal - DIGERA_MODEL.financiero.produccionValorizada2025)}
            </div>
          </div>

          {/* KPI 3: Gasto Esperado */}
          <div style={{ ...cardStyle, padding: '16px 18px', borderTop: '4px solid #6366f1' }}>
            <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Gasto Esperado 2027
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#0f172a', margin: '6px 0', letterSpacing: '-0.5px' }}>
              {fmtMM(simResult.totalCost)}
            </div>
            <div style={{ fontSize: '0.73rem', color: '#475569' }}>
              Base: <strong>{simResult.baseCostLabel.split('(')[0]}</strong> · Gasto var. prod: {fmtMMSigned(simResult.gastoVarNeto)}
            </div>
          </div>

          {/* KPI 4: Brecha / Superávit */}
          <div style={{ ...cardStyle, padding: '16px 18px', borderTop: `4px solid ${isSurplus ? '#10b981' : '#ef4444'}` }}>
            <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              {isSurplus ? 'Superávit Proyectado' : 'Brecha Remanente'}
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: isSurplus ? '#059669' : '#dc2626', margin: '6px 0', letterSpacing: '-0.5px' }}>
              {fmtMMSigned(simResult.brecha)}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#475569' }}>
              Base 2025: −$12.360 MM · {isSurplus ? 'Convergencia ≥100% alcanzada' : `Faltan ${fmtInt(simResult.uphParaEquilibrioTotal)} UPH p/ 100%`}
            </div>
          </div>

          {/* KPI 5: vs Presupuesto Ley 2027 */}
          <div style={{ ...cardStyle, padding: '16px 18px', borderTop: '4px solid #f59e0b' }}>
            <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Valorización ÷ Ppto Ley 2027
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#0f172a', margin: '6px 0', letterSpacing: '-0.5px' }}>
              {fmtPct(simResult.indiceVsPpto27, 2)}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#475569' }}>
              Ppto 2027 deflactado St.21+22: <strong>$60.412 MM</strong> (Mediana G3: 101,0%)
            </div>
          </div>
        </div>

        {/* Controls Deck (Production + Financial/Cost Levers) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '18px' }}>
          {/* Left: Production Sliders */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <Activity size={17} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                Palancas de Producción Proyectada 2027
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Egresos */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>Egresos Hospitalarios 2027</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number" min={4500} max={8500} step={25} value={simParams.egresos}
                      onChange={e => updateSimParam('egresos', Number(e.target.value) || 0)}
                      style={{ width: '82px', padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'right', fontSize: '0.84rem' }}
                    />
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#0284c7', minWidth: '72px', textAlign: 'right' }}>
                      {fmtDec(simResult.uphEgresos, 0)} UPH
                    </span>
                  </div>
                </div>
                <input type="range" min={5000} max={8000} step={25} value={simParams.egresos} onChange={e => updateSimParam('egresos', Number(e.target.value))} style={{ width: '100%', accentColor: '#0284c7' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>Base 2025: 5.874</span>
                  <span>Ritmo 2026 GRD: 6.338 (SIGCOM 6.503)</span>
                  <span>Meta DIGERA: 6.395</span>
                </div>
              </div>

              {/* Peso Medio Egresos */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>Peso Medio GRD Egresos</label>
                  <input
                    type="number" min={0.75} max={1.15} step={0.005} value={simParams.pmEgresos}
                    onChange={e => updateSimParam('pmEgresos', Number(e.target.value) || 0.9)}
                    style={{ width: '82px', padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'right', fontSize: '0.84rem' }}
                  />
                </div>
                <input type="range" min={0.80} max={1.08} step={0.005} value={simParams.pmEgresos} onChange={e => updateSimParam('pmEgresos', Number(e.target.value))} style={{ width: '100%', accentColor: '#0284c7' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>2025: 0,905</span>
                  <span>Acuerdo GRD 2026 (10m): <strong>0,939</strong></span>
                  <span>DIGERA 2027: 0,924</span>
                </div>
              </div>

              {/* CMA */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>Cirugía Mayor Ambulatoria (CMA) 2027</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number" min={2500} max={6000} step={25} value={simParams.cma}
                      onChange={e => updateSimParam('cma', Number(e.target.value) || 0)}
                      style={{ width: '82px', padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'right', fontSize: '0.84rem' }}
                    />
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#059669', minWidth: '72px', textAlign: 'right' }}>
                      {fmtDec(simResult.uphCMA, 0)} UPH
                    </span>
                  </div>
                </div>
                <input type="range" min={2800} max={6000} step={25} value={simParams.cma} onChange={e => updateSimParam('cma', Number(e.target.value))} style={{ width: '100%', accentColor: '#10b981' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>2025 GRD: 2.863</span>
                  <span>Oficial Hosp. 2027: <strong>5.145 (+79,7%)</strong></span>
                  <span>Meta DIGERA: 4.132</span>
                </div>
              </div>

              {/* Peso Medio CMA */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>Peso Medio GRD CMA</label>
                  <input
                    type="number" min={0.45} max={0.75} step={0.005} value={simParams.pmCMA}
                    onChange={e => updateSimParam('pmCMA', Number(e.target.value) || 0.58)}
                    style={{ width: '82px', padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'right', fontSize: '0.84rem' }}
                  />
                </div>
                <input type="range" min={0.50} max={0.68} step={0.005} value={simParams.pmCMA} onChange={e => updateSimParam('pmCMA', Number(e.target.value))} style={{ width: '100%', accentColor: '#10b981' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>2025: 0,575</span>
                  <span>Acuerdo GRD 2026: <strong>0,578</strong></span>
                  <span>DIGERA 2027: 0,580</span>
                </div>
              </div>

              {/* Consultas Médicas */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1e293b' }}>Consultas Médicas de Especialidad 2027</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number" min={50000} max={100000} step={500} value={simParams.consultasMed}
                      onChange={e => updateSimParam('consultasMed', Number(e.target.value) || 0)}
                      style={{ width: '82px', padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'right', fontSize: '0.84rem' }}
                    />
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#0891b2', minWidth: '72px', textAlign: 'right' }}>
                      {fmtMMSigned(simResult.deltasMM.consultas * 1000)}
                    </span>
                  </div>
                </div>
                <input type="range" min={55000} max={92000} step={500} value={simParams.consultasMed} onChange={e => updateSimParam('consultasMed', Number(e.target.value))} style={{ width: '100%', accentColor: '#06b6d4' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>2025 DIGERA: 57.291</span>
                  <span>2026 RCE N+C+A: ~78.100 (SIGCOM 66.371)</span>
                  <span>Meta DIGERA: 83.063</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Validation, Cost Basis & Efficiency Levers */}
          <div style={{ ...cardStyle, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign size={17} color="#7c3aed" />
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                Validación FONASA, Base de Costos y Eficiencia St.21 / St.22
              </h3>
            </div>

            {/* Recuperación Componente B */}
            <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#faf5ff', border: '1px solid #e9d5ff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontWeight: 800, fontSize: '0.82rem', color: '#581c87' }}>
                  Recuperación Componente B (GRD no validados)
                </label>
                <span style={{ fontWeight: 900, fontSize: '0.86rem', color: '#6d28d9' }}>
                  {simParams.recupCompBPct}% ({fmtMMSigned(simResult.recupB)})
                </span>
              </div>
              <input type="range" min={0} max={100} step={5} value={simParams.recupCompBPct} onChange={e => updateSimParam('recupCompBPct', Number(e.target.value))} style={{ width: '100%', accentColor: '#7c3aed' }} />
              <div style={{ fontSize: '0.72rem', color: '#6b21a8' }}>
                Corregir rechazos/reparos CMBD-FONASA recupera hasta <strong>+$2.183 MM</strong> con costo marginal $0.
              </div>
            </div>

            {/* Base de costos selector */}
            <div>
              <label style={{ fontWeight: 800, fontSize: '0.8rem', color: '#1e293b', display: 'block', marginBottom: '6px' }}>
                Base de Costos de Referencia (Denominador)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {[
                  { id: 'plan2026', title: 'Plan DIVPRE 2026', sub: '$56.258 MM (Oficial panel)' },
                  { id: 'ppto2027', title: 'Ppto Ley 2027', sub: '$60.412 MM (St.21+22 defl.)' },
                  { id: 'sigcom2026_clean', title: 'SIGCOM 2026 sin Spike', sub: `$${fmtInt(sigcomStats.anual2026SinSpikeM / 1000)} MM (Real depurado)` },
                  { id: 'sigcom2026_raw', title: 'SIGCOM 2026 c/ Spike', sub: `$${fmtInt(sigcomStats.anual2026ConSpikeM / 1000)} MM (Incl. Abr Eq.Men)` },
                ].map(opt => {
                  const active = simParams.costBasis === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => updateSimParam('costBasis', opt.id)}
                      style={{
                        textAlign: 'left', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer',
                        border: active ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                        background: active ? '#eef2ff' : 'white',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '0.77rem', color: active ? '#3730a3' : '#1e293b' }}>{opt.title}</div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ahorro gestionable St.21 & St.22 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, marginBottom: '3px' }}>
                  <span>Eficiencia St.21 (H. Extra/Supl.)</span>
                  <span style={{ color: '#059669' }}>−${fmtInt(simParams.ahorroSt21MM)} MM</span>
                </div>
                <input type="range" min={0} max={2000} step={50} value={simParams.ahorroSt21MM} onChange={e => updateSimParam('ahorroSt21MM', Number(e.target.value))} style={{ width: '100%', accentColor: '#059669' }} />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, marginBottom: '3px' }}>
                  <span>Eficiencia St.22 (Insumos/GG)</span>
                  <span style={{ color: '#059669' }}>−${fmtInt(simParams.ahorroSt22MM)} MM</span>
                </div>
                <input type="range" min={0} max={2500} step={50} value={simParams.ahorroSt22MM} onChange={e => updateSimParam('ahorroSt22MM', Number(e.target.value))} style={{ width: '100%', accentColor: '#059669' }} />
              </div>
            </div>

            {/* Optional Urgencia reconciliation toggle */}
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', cursor: 'pointer', fontSize: '0.76rem', color: '#334155' }}>
              <input
                type="checkbox"
                checked={!!simParams.valorizarBrechaUrgencia}
                onChange={e => updateSimParam('valorizarBrechaUrgencia', e.target.checked)}
                style={{ marginTop: '2px' }}
              />
              <span>
                <strong>Reconocer brecha de Urgencia UEH (+4.846 atenciones)</strong> omitidas entre bloque XA/SIGCOM (46.953) y componente D (42.107) a arancel MLE grupo 01 (+$93 MM).
              </span>
            </label>
          </div>
        </div>

        {/* 3 Charts Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '18px' }}>
          {/* Chart 1: Waterfall de Valorización */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
              Descomposición del Salto de Valorización (MM$ 2026)
            </h3>
            <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: '#64748b' }}>
              Aporte de cada palanca desde la Base 2025 ($43.898 MM) hasta tu escenario 2027 ({fmtMM(simResult.totalVal)}).
            </p>
            <div style={{ height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={simResult.waterfall} margin={{ top: 14, right: 12, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} interval={0} angle={-15} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `$${v}`} />
                  <Tooltip formatter={(v) => [`$${fmtDec(v, 1)} MM`, 'Monto']} />
                  <ReferenceLine y={0} stroke="#94a3b8" />
                  <Bar dataKey="deltaMM" radius={[6, 6, 0, 0]}>
                    {simResult.waterfall.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Valorización vs Costo por las 4 Líneas */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
              Convergencia 2027 por Línea de Producción (MM$)
            </h3>
            <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: '#64748b' }}>
              Cerrada+CMA alcanza superávit ({fmtPct(simResult.lineas[0].indice, 1)}); la brecha estructural reside en Urgencia y Abierta.
            </p>
            <div style={{ height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lineChartData} margin={{ top: 14, right: 12, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="nombre" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `$${v}`} />
                  <Tooltip formatter={(v, n) => [`$${fmtDec(v, 1)} MM`, n]} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Valorización" fill="#10b981" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Gasto Esperado" fill="#64748b" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Chart 3 + 4-Line Summary Table */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '18px' }}>
          {/* Break-even curve */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
              Curva de Punto de Equilibrio · Atención Cerrada + CMA (UPH)
            </h3>
            <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: '#64748b' }}>
              Margen de contribución por UPH adicional: <strong>$2,59 MM/UPH</strong> ($3,19 MM precio base − $0,60 MM costo variable).
            </p>
            <div style={{ height: '250px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={simResult.breakEvenCurve} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="uph" tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `${(v / 1000).toFixed(1)}k`} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `$${v}`} />
                  <Tooltip formatter={(v, n) => [`$${fmtDec(v, 1)} MM`, n]} labelFormatter={l => `${fmtInt(l)} UPH`} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine x={7000} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: '2025', position: 'top', fontSize: 10, fill: '#64748b' }} />
                  <ReferenceLine x={Math.round(simResult.uphTotal / 500) * 500} stroke="#10b981" strokeWidth={2} label={{ value: 'Escenario', position: 'top', fontSize: 10, fill: '#059669' }} />
                  <Line type="monotone" dataKey="valorizacionMM" name="Valorización GRD (MM$)" stroke="#10b981" strokeWidth={3} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="costoMM" name="Costo Esperado Cerrada+CMA (MM$)" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4-Line Comparative Table */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
              Detalle por Línea · Tu Escenario 2027 vs. Base 2025 y Mediana G3
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'right', color: '#475569' }}>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Línea</th>
                    <th style={{ padding: '8px' }}>Val. 2027</th>
                    <th style={{ padding: '8px' }}>Gasto 2027</th>
                    <th style={{ padding: '8px' }}>Brecha</th>
                    <th style={{ padding: '8px' }}>Índice 2027</th>
                    <th style={{ padding: '8px' }}>Med. G3</th>
                  </tr>
                </thead>
                <tbody>
                  {simResult.lineas.map(l => (
                    <tr key={l.key} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'right' }}>
                      <td style={{ textAlign: 'left', padding: '9px 8px', fontWeight: 700, color: '#0f172a' }}>{l.nombre}</td>
                      <td style={{ padding: '9px 8px', fontWeight: 700 }}>{fmtMM(l.val)}</td>
                      <td style={{ padding: '9px 8px' }}>{fmtMM(l.cost)}</td>
                      <td style={{ padding: '9px 8px', fontWeight: 800, color: l.brecha >= 0 ? '#059669' : '#dc2626' }}>{fmtMMSigned(l.brecha)}</td>
                      <td style={{ padding: '9px 8px' }}>
                        <span style={{
                          padding: '3px 8px', borderRadius: '999px', fontWeight: 800, fontSize: '0.75rem',
                          background: l.indice >= l.medianaG3 ? '#dcfce7' : '#fef2f2',
                          color: l.indice >= l.medianaG3 ? '#166534' : '#991b1b',
                        }}>
                          {fmtPct(l.indice, 1)}
                        </span>
                      </td>
                      <td style={{ padding: '9px 8px', color: '#64748b', fontWeight: 600 }}>{fmtPct(l.medianaG3, 1)}</td>
                    </tr>
                  ))}
                  <tr style={{ background: '#f1f5f9', fontWeight: 900, textAlign: 'right', borderTop: '2px solid #cbd5e1' }}>
                    <td style={{ textAlign: 'left', padding: '10px 8px', color: '#0f172a' }}>TOTAL HOSPITAL</td>
                    <td style={{ padding: '10px 8px', color: '#0f172a' }}>{fmtMM(simResult.totalVal)}</td>
                    <td style={{ padding: '10px 8px', color: '#0f172a' }}>{fmtMM(simResult.totalCost)}</td>
                    <td style={{ padding: '10px 8px', color: simResult.brecha >= 0 ? '#059669' : '#dc2626' }}>{fmtMMSigned(simResult.brecha)}</td>
                    <td style={{ padding: '10px 8px', color: '#0f172a' }}>{fmtPct(simResult.indice, 2)}</td>
                    <td style={{ padding: '10px 8px', color: '#475569' }}>86,8%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // RENDER TAB C: COSTOS SIGCOM VS. DIVPRE & HOJA 7 COMPROMISOS
  // ==========================================================================
  const renderCostosHoja7Tab = () => {
    const hoja7Actividad = [
      { ind: 'Egresos hospitalarios', base25: '5.874 (PM 0,905)', real25: '5.954 SIGCOM · 6.546 Censo', ritmo26: '6.338 GRD (PM 0,939) · 6.503 SIGCOM', metaDigera: '6.395 (PM 0,924)', propuesta: `${fmtInt(simParams.egresos)} (PM ${fmtDec(simParams.pmEgresos, 3)})`, nota: 'Ritmo 2026 ya supera la meta y con mayor complejidad.' },
      { ind: 'Cirugía Mayor Ambulatoria (CMA)', base25: '2.863 (PM 0,575)', real25: '3.614 SIGCOM · 3.361 Pab. princ.', ritmo26: '3.832 GRD · 4.518 SIGCOM · 4.541 Pab.', metaDigera: '4.132 (PM 0,580)', propuesta: `${fmtInt(simParams.cma)} (PM ${fmtDec(simParams.pmCMA, 3)})`, nota: 'Condición habilitante: codificar en CMBD las ~734 CMA de urgencia.' },
      { ind: 'Consultas médicas de especialidad', base25: '57.291 (REM 55.533)', real25: '64.570 SIGCOM · 67.571 RCE N+C+A', ritmo26: '66.371 SIGCOM · ~78.100 RCE N+C+A', metaDigera: '83.063 (+45%)', propuesta: `${fmtInt(simParams.consultasMed)}`, nota: 'Meta +45% solo aporta $578 MM netos; conciliar primero brecha RCE vs REM A07.' },
      { ind: 'Consultas otros profesionales', base25: '24.841', real25: '43.392 SIGCOM · 31.832 RCE cons.', ritmo26: '47.917 SIGCOM · ~39.900 RCE cons.', metaDigera: 'Sin meta panel', propuesta: '47.900 (SIGCOM)', nota: 'Ficha subregistra 43% y arancel MLE grupo 26 paga solo $4.240/atención.' },
      { ind: 'Atenciones de urgencia', base25: '42.107 (XA: 46.953)', real25: '46.953 SIGCOM · 46.944 DAU cerr.', ritmo26: '44.912 SIGCOM · ~44.500 DAU cerr.', metaDigera: 'Sin meta panel', propuesta: '45.000 – 46.953', nota: 'Reclamar omisión de 4.846 atenciones entre bloque XA y componente D.' },
      { ind: 'Quirófanos habilitados (Meta 2028)', base25: '5 (XA: 6)', real25: '6 infraestructura', ritmo26: '5 Pab. Electivos + 1 Urg. 24/7', metaDigera: '35–60 h/sem/pab', propuesta: '6 (5 Elect. + 1 Urg. 24/7)', nota: 'Capacidad oficial del hospital: 125 camas y 6 pabellones (5 electivos + 1 urgencia 24/7).' },
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Executive Hoja 7 Table */}
        <div style={{ ...cardStyle, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', background: 'linear-gradient(90deg, #eff6ff 0%, #f8fafc 100%)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Target size={18} color="#1d4ed8" />
                <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
                  Hoja 7 · Matriz Ejecutiva de Referencias para Compromisos 2027
                </h2>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '0.79rem', color: '#475569' }}>
                Vinculada en vivo al Simulador 2027 (Índice proyectado actual: <strong>{fmtPct(simResult.indice, 2)}</strong> · Valorización: <strong>{fmtMM(simResult.totalVal)}</strong>).
              </p>
            </div>
            <button
              onClick={exportToExcel}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#10b981', color: 'white', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
            >
              <FileSpreadsheet size={15} /> Descargar Respaldo Excel
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left', color: '#334155' }}>
                  <th style={{ padding: '10px 12px' }}>Indicador Hoja 7</th>
                  <th style={{ padding: '10px 12px' }}>Base 2025 DIGERA</th>
                  <th style={{ padding: '10px 12px' }}>Real Local 2025</th>
                  <th style={{ padding: '10px 12px' }}>Ritmo Real 2026</th>
                  <th style={{ padding: '10px 12px' }}>Meta DIGERA 2027</th>
                  <th style={{ padding: '10px 12px', background: '#ecfdf5', color: '#065f46' }}>Propuesta Hospital 2027</th>
                  <th style={{ padding: '10px 12px' }}>Argumento Técnico</th>
                </tr>
              </thead>
              <tbody>
                {hoja7Actividad.map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 800, color: '#0f172a' }}>{r.ind}</td>
                    <td style={{ padding: '10px 12px', color: '#475569' }}>{r.base25}</td>
                    <td style={{ padding: '10px 12px', color: '#334155' }}>{r.real25}</td>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0369a1' }}>{r.ritmo26}</td>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#b45309' }}>{r.metaDigera}</td>
                    <td style={{ padding: '10px 12px', fontWeight: 900, color: '#047857', background: '#f0fdf4' }}>{r.propuesta}</td>
                    <td style={{ padding: '10px 12px', fontSize: '0.75rem', color: '#475569' }}>{r.nota}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* April 2026 Spike Forensics + 4-Line Share Comparison */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '18px' }}>
          {/* Monthly SIGCOM direct cost trend isolating April 2026 spike */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
                  Diagnóstico Forense SIGCOM · Spike Abril 2026 (Equipos Menores)
                </h3>
                <p style={{ margin: '3px 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                  En <strong>2026-04</strong> se cargaron <strong>$1.833,8 MM</strong> en EQUIPOS MENORES justo dentro de la ventana DIGERA (Ene 25–May 26).
                </p>
              </div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '4px 9px', borderRadius: '999px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', whiteSpace: 'nowrap' }}>
                +$1.834 MM único
              </span>
            </div>
            <div style={{ height: '250px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sigcomStats.monthlyTrend} margin={{ top: 8, right: 10, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ym" tick={{ fontSize: 10, fill: '#475569' }} angle={-35} textAnchor="end" interval={1} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `$${v}`} />
                  <Tooltip formatter={(v, n) => [`$${fmtDec(v, 1)} MM`, n]} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="rrhhMM" name="RRHH" stackId="a" fill="#0ea5e9" />
                  <Bar dataKey="insumosNormMM" name="Insumos regulares" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="spikeEqMenMM" name="Spike Abr EQUIPOS MENORES" stackId="a" fill="#dc2626" />
                  <Bar dataKey="ggMM" name="Gastos Generales" stackId="a" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ marginTop: '10px', padding: '10px 12px', background: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca', fontSize: '0.75rem', color: '#7f1d1d' }}>
              <strong>Top Centros de Costo afectados en Abril 2026 (Equipos Menores):</strong>{' '}
              {sigcomStats.apr2026ByCC.slice(0, 6).map(x => `${x.cc} ($${fmtDec(x.eqMenoresMM, 0)}M)`).join(' · ')}
            </div>
          </div>

          {/* 4-Line Share Comparison */}
          <div style={{ ...cardStyle, padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '0.93rem', fontWeight: 800, color: '#0f172a' }}>
              Reparto % por Línea · Plan DIVPRE vs. SIGCOM Real
            </h3>
            <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: '#64748b' }}>
              Las proporciones por línea coinciden casi exactamente; la diferencia clave está en el <strong>techo total de gasto</strong> ($56.258 MM DIVPRE vs $50.213 MM SIGCOM 2026 sin spike).
            </p>
            <div style={{ height: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lineShareComparison} margin={{ top: 8, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="linea" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={v => `${v}%`} />
                  <Tooltip formatter={(v, n) => [`${v}%`, n]} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="digeraPct" name="Plan DIVPRE 2026 (%)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sigcomWinPct" name="SIGCOM Ene25-May26 (%)" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sigcom26Pct" name="SIGCOM 2026 10m (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ marginTop: '10px', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.75rem', color: '#334155' }}>
              <strong>Nota CC Externo:</strong> En SIGCOM, <em>CENTRO DE COSTOS EXTERNO</em> suma <strong>${fmtDec(sigcomStats.ccExterno2025MM, 0)} MM</strong> (2025) y <strong>${fmtDec(sigcomStats.ccExterno2026AnualMM, 0)} MM</strong> (2026 anual, ~7% del hospital) cargados a Atención Abierta sin consultas asociadas en el denominador.
            </div>
          </div>
        </div>

        {/* St.21 & St.22 Item-by-Item Tables */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '18px' }}>
          {/* St.21 Table */}
          <div style={{ ...cardStyle, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                Subtítulo 21 (Personal) · Plan DIVPRE 2026 ($35.075 MM) vs. SIGCOM Real
              </div>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b91c1c', background: '#fef2f2', padding: '3px 10px', borderRadius: '999px' }}>
                Distorsión detectada: Suplencias = $0 en Plan 2026 (vs $1.535 MM devengado 2025)
              </span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'right', color: '#334155' }}>
                    <th style={{ textAlign: 'left', padding: '9px 12px' }}>Ítem St.21</th>
                    <th style={{ padding: '9px 12px' }}>Plan 2026 Ficha</th>
                    <th style={{ padding: '9px 12px' }}>% St.21</th>
                    <th style={{ padding: '9px 12px' }}>Mediana G3</th>
                    <th style={{ padding: '9px 12px' }}>Deveng. 2025 Ficha</th>
                    <th style={{ padding: '9px 12px' }}>SIGCOM 2025</th>
                    <th style={{ padding: '9px 12px' }}>SIGCOM 2026 Anual</th>
                    <th style={{ textAlign: 'left', padding: '9px 12px' }}>Observación</th>
                  </tr>
                </thead>
                <tbody>
                  {sigcomStats.st21Comparison.map(it => (
                    <tr key={it.key} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'right', background: it.key === 'suplencias' || it.key === 'remuneraciones' ? '#fffbeb' : 'white' }}>
                      <td style={{ textAlign: 'left', padding: '9px 12px', fontWeight: 700, color: '#0f172a' }}>{it.nombre}</td>
                      <td style={{ padding: '9px 12px', fontWeight: 700 }}>${fmtDec(it.planMM, 0)} MM</td>
                      <td style={{ padding: '9px 12px', fontWeight: 700 }}>{fmtPct(it.pctPlan, 1)}</td>
                      <td style={{ padding: '9px 12px', color: '#64748b' }}>{fmtPct(it.medianaG3Pct, 1)}</td>
                      <td style={{ padding: '9px 12px', color: '#475569' }}>{it.g25PanelMM !== null ? `$${fmtDec(it.g25PanelMM, 0)} MM` : '—'}</td>
                      <td style={{ padding: '9px 12px', color: '#0369a1', fontWeight: 600 }}>{it.sigcom25MM > 0 ? `$${fmtDec(it.sigcom25MM, 0)} MM` : '—'}</td>
                      <td style={{ padding: '9px 12px', color: '#047857', fontWeight: 700 }}>{it.sigcom26AnualMM > 0 ? `$${fmtDec(it.sigcom26AnualMM, 0)} MM` : '—'}</td>
                      <td style={{ textAlign: 'left', padding: '9px 12px', fontSize: '0.74rem', color: '#475569' }}>{it.nota}</td>
                    </tr>
                  ))}
                  <tr style={{ background: '#f1f5f9', fontWeight: 900, textAlign: 'right', borderTop: '2px solid #cbd5e1' }}>
                    <td style={{ textAlign: 'left', padding: '10px 12px' }}>TOTAL ST.21 / RRHH</td>
                    <td style={{ padding: '10px 12px' }}>$35.075 MM</td>
                    <td style={{ padding: '10px 12px' }}>100,0%</td>
                    <td style={{ padding: '10px 12px' }}>—</td>
                    <td style={{ padding: '10px 12px' }}>—</td>
                    <td style={{ padding: '10px 12px', color: '#0369a1' }}>${fmtDec(sigcomStats.rh2025 / 1e6, 0)} MM</td>
                    <td style={{ padding: '10px 12px', color: '#047857' }}>${fmtDec((sigcomStats.rh2026 * sigcomStats.factor2026) / 1e6, 0)} MM</td>
                    <td style={{ textAlign: 'left', padding: '10px 12px', fontSize: '0.74rem' }}>SIGCOM 2026 anualizado ($33.930 MM) está $1.145 MM bajo Plan DIVPRE.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* St.22 Table */}
          <div style={{ ...cardStyle, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                Subtítulo 22 (Bienes y Servicios) · Plan DIVPRE 2026 ($21.183 MM) vs. SIGCOM Real
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.78rem', fontWeight: 700, color: '#0369a1', cursor: 'pointer' }}>
                <input type="checkbox" checked={excludeAprSpike} onChange={e => setExcludeAprSpike(e.target.checked)} />
                Excluir spike Abril 2026 ($1.834 MM Equipos Menores) en columna SIGCOM 2026
              </label>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'right', color: '#334155' }}>
                    <th style={{ textAlign: 'left', padding: '9px 12px' }}>Cuenta St.22</th>
                    <th style={{ textAlign: 'center', padding: '9px 12px' }}>Clase</th>
                    <th style={{ padding: '9px 12px' }}>Plan 2026 DIVPRE</th>
                    <th style={{ padding: '9px 12px' }}>Gasto 2025 Ficha</th>
                    <th style={{ padding: '9px 12px' }}>SIGCOM 2025</th>
                    <th style={{ padding: '9px 12px', background: '#ecfdf5', color: '#065f46' }}>
                      SIGCOM 2026 Anual {excludeAprSpike ? '(sin Spike)' : '(c/ Spike)'}
                    </th>
                    <th style={{ padding: '9px 12px' }}>M$/UPH Villa.</th>
                    <th style={{ padding: '9px 12px' }}>Med. G3/UPH</th>
                    <th style={{ padding: '9px 12px' }}>Δ vs G3</th>
                  </tr>
                </thead>
                <tbody>
                  {sigcomStats.st22Comparison.map(c => {
                    const diffUph = c.perUph - c.medianaG3Uph;
                    const s26Val = excludeAprSpike ? c.sigcom26AnualCleanMM : c.sigcom26AnualRawMM;
                    return (
                      <tr key={c.key} style={{ borderBottom: '1px solid #f1f5f9', textAlign: 'right', background: c.spikeAlert ? '#fff7ed' : 'white' }}>
                        <td style={{ textAlign: 'left', padding: '9px 12px', fontWeight: 700, color: '#0f172a' }}>
                          {c.nombre}
                          {c.spikeAlert && (
                            <span style={{ marginLeft: '6px', fontSize: '0.67rem', fontWeight: 800, padding: '2px 6px', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c' }}>
                              Spike Abr 26
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', padding: '9px 12px' }}>
                          <span style={{
                            fontSize: '0.69rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px',
                            background: c.clase === 'Variable' ? '#e0f2fe' : c.clase === 'Gestionable' ? '#fef3c7' : '#f1f5f9',
                            color: c.clase === 'Variable' ? '#0369a1' : c.clase === 'Gestionable' ? '#b45309' : '#475569',
                          }}>
                            {c.clase}
                          </span>
                        </td>
                        <td style={{ padding: '9px 12px', fontWeight: 700 }}>${fmtDec(c.planMM, 0)} MM</td>
                        <td style={{ padding: '9px 12px', color: '#475569' }}>${fmtDec(c.g25PanelMM, 0)} MM</td>
                        <td style={{ padding: '9px 12px', color: '#0369a1', fontWeight: 600 }}>{c.sigcom25MM > 0 ? `$${fmtDec(c.sigcom25MM, 0)} MM` : '—'}</td>
                        <td style={{ padding: '9px 12px', color: '#047857', fontWeight: 800, background: '#f0fdf4' }}>{s26Val > 0 ? `$${fmtDec(s26Val, 0)} MM` : '—'}</td>
                        <td style={{ padding: '9px 12px', fontWeight: 700 }}>${fmtDec(c.perUph, 0)}</td>
                        <td style={{ padding: '9px 12px', color: '#64748b' }}>${fmtDec(c.medianaG3Uph, 0)}</td>
                        <td style={{ padding: '9px 12px', fontWeight: 800, color: diffUph > 25 ? '#dc2626' : diffUph < 0 ? '#059669' : '#475569' }}>
                          {diffUph >= 0 ? `+$${fmtDec(diffUph, 0)}` : `−$${fmtDec(Math.abs(diffUph), 0)}`}
                        </td>
                      </tr>
                    );
                  })}
                  <tr style={{ background: '#f1f5f9', fontWeight: 900, textAlign: 'right', borderTop: '2px solid #cbd5e1' }}>
                    <td style={{ textAlign: 'left', padding: '10px 12px' }}>TOTAL ST.22 / INSUMOS + GG</td>
                    <td style={{ textAlign: 'center', padding: '10px 12px' }}>—</td>
                    <td style={{ padding: '10px 12px' }}>$21.183 MM</td>
                    <td style={{ padding: '10px 12px' }}>$20.516 MM</td>
                    <td style={{ padding: '10px 12px', color: '#0369a1' }}>${fmtDec((sigcomStats.ins2025 + sigcomStats.gg2025) / 1e6, 0)} MM</td>
                    <td style={{ padding: '10px 12px', color: '#047857', background: '#dcfce7' }}>
                      ${fmtDec(((sigcomStats.ins2026 - (excludeAprSpike ? sigcomStats.apr2026EqMenores : 0) + sigcomStats.gg2026) * sigcomStats.factor2026) / 1e6, 0)} MM
                    </td>
                    <td style={{ padding: '10px 12px' }}>$3.042</td>
                    <td style={{ padding: '10px 12px' }}>$2.833</td>
                    <td style={{ padding: '10px 12px', color: '#dc2626' }}>+$209</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: '20px 2.5rem 40px 2.5rem', maxWidth: '1600px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
      {activeSubTab === 'auditoria' && renderAuditoriaTab()}
      {activeSubTab === 'simulador' && renderSimuladorTab()}
      {activeSubTab === 'costos_hoja7' && renderCostosHoja7Tab()}
    </div>
  );
}
