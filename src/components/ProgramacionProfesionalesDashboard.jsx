import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronRight, ArrowLeft, Users, Info, Clock, Activity, BookOpen, AlertTriangle, CheckCircle, Filter, Briefcase, BarChart3 } from 'lucide-react';
import { programacionProfesionales } from '../data/programacionVillarrica2026';
import GlosaTooltip from './GlosaTooltip';
import EvaluacionProgramacionProfesionales from './EvaluacionProgramacionProfesionales';
import { matchesAllTokens, rebuildProfesional, rebuildGroup } from '../utils/programacionFilters';

// ─── SHARED HELPERS ──────────────────────────────────────────────────────────
const RR_CONFIG = {
  R:  { label: 'Requiere Rendimiento', color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: '✓' },
  NR: { label: 'No Requiere Rendimiento', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: '—' },
  'Act. No ident': { label: 'No identificada', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: '!' },
};

const PROCESO_COLORS = {
  Ambulatorio: { color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
  Hospitalizado: { color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  Quirúrgico: { color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)' },
  Urgencia: { color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  HD: { color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
  'UTM-LAB-AP': { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  'A. Social': { color: '#ec4899', bg: 'rgba(236,72,153,0.12)' },
  Farmacia: { color: '#14b8a6', bg: 'rgba(20,184,166,0.12)' },
};

const PROFESION_COLORS = {
  'Enfermero(a)': '#0ea5e9', 'Kinesiólogo(a)': '#10b981', 'Matrón(a)': '#8b5cf6',
  'Psicólogo(a) Clínica': '#f59e0b', 'Asistente Social': '#ef4444',
  'Tecnólogo(a) Médico(a)': '#6366f1', 'Nutricionista': '#ec4899',
  'Terapeuta Ocupacional': '#14b8a6', 'Químico(a)-Farmacéutico(a)': '#f97316',
  'Fonoaudiólogo(a)': '#a855f7',
};

const fmt = (n) => (n || 0).toLocaleString('es-CL');
const fmtH = (n) => `${(n || 0).toLocaleString('es-CL', { maximumFractionDigits: 1 })}h`;

function RRBadge({ rr, size = 'sm' }) {
  const cfg = RR_CONFIG[rr] || RR_CONFIG['Act. No ident'];
  return (
    <span style={{
      background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}33`,
      borderRadius: '20px', padding: size === 'sm' ? '2px 8px' : '4px 12px',
      fontSize: size === 'sm' ? '0.68rem' : '0.75rem', fontWeight: 700,
      whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px'
    }}>
      {cfg.icon} {rr}
    </span>
  );
}

function ActividadesTable({ actividades, filterRR }) {
  const filtered = filterRR === 'todos' ? actividades : actividades.filter(a => a.rr === filterRR);
  if (!filtered.length) return (
    <div style={{ padding: '16px', color: '#94a3b8', fontSize: '0.82rem', textAlign: 'center' }}>
      No hay actividades para el filtro seleccionado
    </div>
  );
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
        <thead>
          <tr style={{ background: 'rgba(99,102,241,0.06)' }}>
            {['Actividad', 'Proceso', 'Horas Asig.', 'Rendim./h', 'Prod. 1°Sem', 'Prod. 2°Sem', 'Total', 'R.R.'].map(h => (
              <th key={h} style={{ padding: '8px 12px', textAlign: 'left', color: '#64748b', fontWeight: 700, fontSize: '0.68rem', textTransform: 'uppercase', borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filtered.map((act, i) => {
            const procCfg = PROCESO_COLORS[act.proceso] || {};
            return (
              <tr key={i} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? 'transparent' : 'rgba(248,250,252,0.5)' }}>
                <td style={{ padding: '8px 12px', maxWidth: '280px' }}>
                  <GlosaTooltip glosa={act.glosa} actividad={act.actividad} rendimiento={act.rendimiento} rceLabel="Registro en RCE Profesionales" />
                </td>
                <td style={{ padding: '8px 12px' }}>
                  {act.proceso ? (
                    <span style={{ background: procCfg.bg, color: procCfg.color, padding: '2px 8px', borderRadius: '20px', fontSize: '0.68rem', fontWeight: 600 }}>
                      {act.proceso}
                    </span>
                  ) : '—'}
                </td>
                <td style={{ padding: '8px 12px', fontWeight: 600, color: '#1e293b' }}>{fmtH(act.horas)}</td>
                <td style={{ padding: '8px 12px', color: '#64748b' }}>{act.rendimiento || '—'}</td>
                <td style={{ padding: '8px 12px', color: act.rr === 'R' ? '#059669' : '#64748b', fontWeight: act.rr === 'R' ? 600 : 400 }}>{fmt(act.prod1Sem)}</td>
                <td style={{ padding: '8px 12px', color: act.rr === 'R' ? '#059669' : '#64748b', fontWeight: act.rr === 'R' ? 600 : 400 }}>{fmt(act.prod2Sem)}</td>
                <td style={{ padding: '8px 12px', fontWeight: 700, color: act.rr === 'R' ? '#1e293b' : '#94a3b8' }}>{fmt(act.prod1Sem + act.prod2Sem)}</td>
                <td style={{ padding: '8px 12px' }}><RRBadge rr={act.rr} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ProfesionalRow({ prof, filterRR, autoOpen }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  const actsR = prof.actividades.filter(a => a.rr === 'R');
  const totalR = actsR.reduce((s, a) => s + a.prod1Sem + a.prod2Sem, 0);
  return (
    <div style={{ borderBottom: '1px solid #f1f5f9' }}>
      <div onClick={() => setOpen(!open)} style={{
        display: 'grid', gridTemplateColumns: '1fr 80px 90px 90px 90px 90px 100px',
        alignItems: 'center', padding: '10px 16px', cursor: 'pointer',
        gap: '12px', background: open ? 'rgba(99,102,241,0.04)' : 'transparent',
        transition: 'background 0.2s',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ChevronRight size={14} style={{ transform: open ? 'rotate(90deg)' : 'none', transition: '0.2s', color: '#6366f1', flexShrink: 0 }} />
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1e293b' }}>{prof.nombre}</span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>({prof.actividades.length} actos)</span>
        </div>
        <span style={{ fontSize: '0.82rem', color: '#64748b', textAlign: 'right' }}>{fmtH(prof.totalHorasAsignadas)}</span>
        <span style={{ fontSize: '0.82rem', color: '#64748b', textAlign: 'right' }}>{fmt(prof.prod1Sem)}</span>
        <span style={{ fontSize: '0.82rem', color: '#64748b', textAlign: 'right' }}>{fmt(prof.prod2Sem)}</span>
        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', textAlign: 'right' }}>{fmt(prof.totalProd)}</span>
        <span style={{ fontSize: '0.82rem', color: '#10b981', fontWeight: 600, textAlign: 'right' }}>{fmt(totalR)}</span>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '2px' }}>
          {actsR.length > 0 && <RRBadge rr="R" />}
          {prof.actividades.some(a => a.rr === 'NR') && <span style={{ marginLeft: '4px' }}><RRBadge rr="NR" /></span>}
        </div>
      </div>
      {open && (
        <div style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <ActividadesTable actividades={prof.actividades} filterRR={filterRR} />
        </div>
      )}
    </div>
  );
}

function ProfesionRow({ grp, filterRR, profColor, autoOpen }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (autoOpen) setOpen(true); }, [autoOpen]);
  const allActs = grp.profesionales.flatMap(p => p.actividades);
  const totalR = allActs.filter(a => a.rr === 'R').reduce((s, a) => s + a.prod1Sem + a.prod2Sem, 0);
  const pctR = grp.totalProd > 0 ? Math.round((totalR / grp.totalProd) * 100) : 0;
  const color = profColor || '#6366f1';

  return (
    <div style={{ border: `1px solid ${color}22`, borderLeft: `4px solid ${color}`, borderRadius: '12px', overflow: 'hidden', marginBottom: '10px', background: 'white' }}>
      <div onClick={() => setOpen(!open)} style={{
        display: 'grid', gridTemplateColumns: '1fr 80px 90px 90px 90px 90px 100px',
        alignItems: 'center', padding: '16px', cursor: 'pointer',
        background: open ? `${color}08` : 'white',
        gap: '12px', transition: 'background 0.2s',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'rotate(-90deg)', transition: '0.2s', color, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1e293b' }}>{grp.nombre}</div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
              {grp.numProfesionales} profesional{grp.numProfesionales !== 1 ? 'es' : ''}
              {pctR > 0 && <span style={{ color: '#10b981', marginLeft: '8px' }}>• {pctR}% evaluable</span>}
            </div>
          </div>
        </div>
        <span style={{ fontSize: '0.88rem', fontWeight: 700, color, textAlign: 'right' }}>{fmtH(grp.totalHorasAsignadas)}</span>
        <span style={{ fontSize: '0.85rem', color: '#64748b', textAlign: 'right' }}>{fmt(grp.prod1Sem)}</span>
        <span style={{ fontSize: '0.85rem', color: '#64748b', textAlign: 'right' }}>{fmt(grp.prod2Sem)}</span>
        <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e293b', textAlign: 'right' }}>{fmt(grp.totalProd)}</span>
        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#10b981', textAlign: 'right' }}>{fmt(totalR)}</span>
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '50px', height: '5px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pctR}%`, background: '#10b981', borderRadius: '3px' }} />
          </div>
        </div>
      </div>
      {open && (
        <div style={{ background: '#fafbfc', borderTop: `1px solid ${color}22` }}>
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 80px 90px 90px 90px 90px 100px',
            gap: '12px', padding: '6px 16px', background: `${color}06`, borderBottom: '1px solid #e2e8f0'
          }}>
            {['Profesional', 'Horas Asig.', '1° Sem', '2° Sem', 'Total', 'Total R', 'R.R.'].map(h => (
              <span key={h} style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', textAlign: h !== 'Profesional' ? 'right' : 'left' }}>{h}</span>
            ))}
          </div>
          {grp.profesionales.map(prof => (
            <ProfesionalRow key={prof.nombre} prof={prof} filterRR={filterRR} autoOpen={autoOpen} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProgramacionProfesionalesDashboard({ onBack, initialSearch }) {
  const [activeTab, setActiveTab] = useState('evaluacion');
  const [searchGrp, setSearchGrp] = useState(initialSearch || '');
  const [searchProf, setSearchProf] = useState('');
  const [filterRR, setFilterRR] = useState('todos');
  const [filterProceso, setFilterProceso] = useState('todos');

  const availableProcesos = useMemo(() => {
    const counts = {};
    programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación').forEach(g =>
      g.profesionales.forEach(p => p.actividades.forEach(a => {
        const pr = (a.proceso || '').trim();
        if (pr) counts[pr] = (counts[pr] || 0) + 1;
      }))
    );
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }, []);

  const totalGrupos = programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación').length;
  const totalProfs = programacionProfesionales.reduce((s, g) => s + g.numProfesionales, 0);
  const totalHoras = programacionProfesionales.reduce((s, g) => s + g.totalHorasAsignadas, 0);
  const totalProd = programacionProfesionales.reduce((s, g) => s + g.totalProd, 0);
  const totalProd1 = programacionProfesionales.reduce((s, g) => s + g.prod1Sem, 0);
  const totalProd2 = programacionProfesionales.reduce((s, g) => s + g.prod2Sem, 0);
  const totalR = programacionProfesionales.flatMap(g => g.profesionales).flatMap(p => p.actividades)
    .filter(a => a.rr === 'R').reduce((s, a) => s + a.prod1Sem + a.prod2Sem, 0);

  const filtered = useMemo(() => {
    let data = programacionProfesionales.filter(g => g.nombre !== 'Sin agrupación');
    if (searchGrp.trim()) {
      const q = searchGrp.toLowerCase();
      data = data.filter(g => g.nombre.toLowerCase().includes(q));
    }
    if (filterProceso !== 'todos') {
      data = data.map(g => {
        const profesionales = g.profesionales
          .map(p => rebuildProfesional(p, p.actividades.filter(a => a.proceso === filterProceso)))
          .filter(p => p.actividades.length > 0);
        return rebuildGroup(g, profesionales);
      }).filter(g => g.profesionales.length > 0);
    }
    if (searchProf.trim()) {
      data = data.map(g => rebuildGroup(g, g.profesionales.filter(p => matchesAllTokens(p.nombre, searchProf))))
        .filter(g => g.profesionales.length > 0);
    }
    return data;
  }, [searchGrp, searchProf, filterProceso]);

  const kpis = [
    { label: 'Grupos Profesionales', value: totalGrupos, color: '#6366f1' },
    { label: 'Total Profesionales', value: fmt(totalProfs), color: '#0ea5e9' },
    { label: 'Horas Asignadas', value: fmtH(totalHoras), color: '#8b5cf6' },
    { label: 'Total Comprometido', value: fmt(totalProd), color: '#10b981' },
    { label: '1° Semestre', value: fmt(totalProd1), color: '#f59e0b' },
    { label: '2° Semestre', value: fmt(totalProd2), color: '#f59e0b' },
    { label: 'Total Evaluable (R)', value: fmt(totalR), color: '#10b981' },
  ];

  return (
    <div style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif", minHeight: '100vh', background: '#f8fafc' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 50%, #0284c7 100%)',
        padding: '32px 40px 28px', color: 'white', position: 'relative', overflow: 'hidden'
      }}>
        <div style={{ position: 'absolute', top: 0, right: 0, width: '300px', height: '100%', background: 'radial-gradient(ellipse at right, rgba(14,165,233,0.3) 0%, transparent 70%)' }} />
        <button onClick={onBack} style={{
          background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
          color: 'white', borderRadius: '10px', padding: '8px 16px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 600, marginBottom: '20px'
        }}>
          <ArrowLeft size={16} /> Volver
        </button>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '20px' }}>
            <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: '16px', padding: '16px', backdropFilter: 'blur(10px)' }}>
              <Briefcase size={32} />
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', color: 'rgba(255,255,255,0.6)', marginBottom: '6px' }}>
                Programación Hospital de Villarrica 2026
              </div>
              <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: 0, letterSpacing: '-0.5px' }}>
                Programación Profesionales
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.7)', marginTop: '8px', fontSize: '0.9rem' }}>
                1° Sem: Reprogramación 19-03-2026 (2).xlsx · 2° Sem: Programacion.RRHH.230626.xlsx · Homologación RCE Profesionales 2026
              </p>
            </div>
          </div>

          {/* Selector de Pestañas: Programación vs Evaluación */}
          <div style={{
            display: 'flex', gap: '10px', background: 'rgba(15,23,42,0.45)', padding: '8px',
            borderRadius: '16px', border: '1px solid rgba(255,255,255,0.18)', backdropFilter: 'blur(12px)', zIndex: 2
          }}>
            <button
              onClick={() => setActiveTab('programacion')}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px',
                borderRadius: '12px', border: 'none', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700,
                background: activeTab === 'programacion' ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'transparent',
                color: activeTab === 'programacion' ? 'white' : 'rgba(255,255,255,0.75)',
                boxShadow: activeTab === 'programacion' ? '0 4px 14px rgba(2,132,199,0.4)' : 'none',
                transition: 'all 0.2s'
              }}
            >
              <BookOpen size={17} /> Programación 2026
            </button>
            <button
              onClick={() => setActiveTab('evaluacion')}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px',
                borderRadius: '12px', border: 'none', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700,
                background: activeTab === 'evaluacion' ? 'linear-gradient(135deg, #10b981, #059669)' : 'transparent',
                color: activeTab === 'evaluacion' ? 'white' : 'rgba(255,255,255,0.75)',
                boxShadow: activeTab === 'evaluacion' ? '0 4px 14px rgba(16,185,129,0.4)' : 'none',
                transition: 'all 0.2s'
              }}
            >
              <BarChart3 size={17} /> Evaluación vs. Producción RCE Profesionales
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', marginTop: '28px' }}>
          {kpis.map((k, i) => (
            <div key={i} style={{
              background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)',
              borderRadius: '14px', padding: '16px', border: '1px solid rgba(255,255,255,0.15)'
            }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.65)', marginBottom: '8px' }}>{k.label}</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 900 }}>{k.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filtros (solo en pestaña Programación; en Evaluación se unifican dentro de Filtros de Evaluación) */}
      {activeTab !== 'evaluacion' && (
        <div style={{ margin: '20px 40px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1', minWidth: '200px', maxWidth: '320px' }}>
            <input
              placeholder="Buscar profesión..."
              value={searchGrp}
              onChange={e => setSearchGrp(e.target.value)}
              style={{ width: '100%', padding: '10px 16px 10px 40px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '0.88rem', outline: 'none', background: 'white', boxSizing: 'border-box' }}
            />
            <Filter size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          </div>
          <div style={{ position: 'relative', flex: '1', minWidth: '220px', maxWidth: '340px' }}>
            <input
              placeholder="Buscar profesional (nombre o apellido)..."
              value={searchProf}
              onChange={e => setSearchProf(e.target.value)}
              style={{ width: '100%', padding: '10px 34px 10px 40px', borderRadius: '10px', border: searchProf.trim() ? '1px solid #0284c7' : '1px solid #e2e8f0', fontSize: '0.88rem', outline: 'none', background: 'white', boxSizing: 'border-box' }}
            />
            <Users size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: searchProf.trim() ? '#0284c7' : '#94a3b8' }} />
            {searchProf && (
              <button onClick={() => setSearchProf('')} title="Limpiar" style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '1rem', lineHeight: 1 }}>×</button>
            )}
          </div>
          <div
            style={{ display: 'flex', gap: '6px', background: 'white', padding: '4px', borderRadius: '10px', border: '1px solid #e2e8f0' }}
            title="Requiere Rendimiento (RR): Solo las actividades ✓ R generan compromiso formal evaluable."
          >
            {['todos', 'R', 'NR'].map(v => (
              <button key={v} onClick={() => setFilterRR(v)} style={{
                padding: '6px 14px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                fontSize: '0.78rem', fontWeight: 700, transition: 'all 0.2s',
                background: filterRR === v ? '#0369a1' : 'transparent',
                color: filterRR === v ? 'white' : '#64748b'
              }}>
                {v === 'todos' ? 'Todos' : v === 'R' ? '✓ Solo R ⓘ' : '— Solo NR'}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '6px', background: 'white', padding: '4px', borderRadius: '10px', border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
            {['todos', ...availableProcesos].map(v => (
              <button key={v} onClick={() => setFilterProceso(v)} style={{
                padding: '6px 12px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                fontSize: '0.76rem', fontWeight: 700, transition: 'all 0.2s',
                background: filterProceso === v ? '#0284c7' : 'transparent',
                color: filterProceso === v ? 'white' : '#64748b'
              }}>
                {v === 'todos' ? 'Todo proceso' : v}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', fontSize: '0.82rem', color: '#94a3b8' }}>
            {filtered.length} grupos · {filtered.reduce((s, g) => s + g.numProfesionales, 0)} profesionales
          </div>
        </div>
      )}

      {activeTab === 'evaluacion' ? (
        <EvaluacionProgramacionProfesionales
          programacionProfesionales={programacionProfesionales}
          profesionColors={PROFESION_COLORS}
          searchGrp={searchGrp}
          setSearchGrp={setSearchGrp}
          searchProf={searchProf}
          setSearchProf={setSearchProf}
          filterProceso={filterProceso}
          setFilterProceso={setFilterProceso}
          availableProcesos={availableProcesos}
          filterRR={filterRR}
          setFilterRR={setFilterRR}
        />
      ) : (
        <>
          {/* Header tabla */}
          <div style={{ margin: '0 40px 4px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 90px 90px 90px 90px 100px', gap: '12px', padding: '8px 16px', background: 'rgba(3,105,161,0.06)', borderRadius: '8px 8px 0 0', border: '1px solid #e2e8f0', borderBottom: 'none' }}>
              {['Grupo Profesional / Profesional', 'Horas Asig.', '1° Sem', '2° Sem', 'Total', 'Total R', 'R.R.'].map(h => (
                <span key={h} style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>{h}</span>
              ))}
            </div>
          </div>

          {/* Grupos */}
          <div style={{ margin: '0 40px', paddingBottom: '60px' }}>
            {filtered.map(grp => (
              <ProfesionRow key={grp.nombre} grp={grp} filterRR={filterRR} profColor={PROFESION_COLORS[grp.nombre]} autoOpen={searchProf.trim().length > 0} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
