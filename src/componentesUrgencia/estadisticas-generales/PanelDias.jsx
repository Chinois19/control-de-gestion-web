import React, { useState, useMemo, useEffect } from 'react';
import { 
  TrendingUp, 
  Filter, 
  Activity,
} from 'lucide-react';

const DAYS_CONFIG = [
  { id: 1, name: '1) Lunes', dayIndex: 1 },
  { id: 2, name: '2) Martes', dayIndex: 2 },
  { id: 3, name: '3) Miércoles', dayIndex: 3 },
  { id: 4, name: '4) Jueves', dayIndex: 4 },
  { id: 5, name: '5) Viernes', dayIndex: 5 },
  { id: 6, name: '6) Sábado', dayIndex: 6 },
  { id: 0, name: '7) Domingo', dayIndex: 0 }
];

const DAY_ROW_MAP = {
  1: 0, // Lunes
  2: 1, // Martes
  3: 2, // Miércoles
  4: 3, // Jueves
  5: 4, // Viernes
  6: 5, // Sábado
  0: 6  // Domingo
};

const normalizeString = (str) => {
  return (str || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
};

const normalizeTipo = (val) => {
  if (!val || normalizeString(val) === 'TODOS' || normalizeString(val) === 'TODAS') return 'Todas';
  return val;
};

export default function PanelDias({ 
  records = [], 
  loading = false,
  selectedYear: propYear,
  selectedMonth: propMonth,
  selectedTipoConsulta: propTipoConsulta,
  initialYear = '2025', 
  initialMonth = '2', 
  initialTipoConsulta = 'Todas' 
}) {
  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [hoveredCell, setHoveredCell] = useState(null);

  const activeTipoConsulta = propTipoConsulta !== undefined 
    ? normalizeTipo(propTipoConsulta) 
    : normalizeTipo(initialTipoConsulta);

  // Sincronizar si cambian los props de año y mes
  useEffect(() => {
    if (propYear !== undefined) setSelectedYear(propYear);
    else if (initialYear) setSelectedYear(initialYear);
  }, [propYear, initialYear]);

  useEffect(() => {
    if (propMonth !== undefined) setSelectedMonth(propMonth);
    else if (initialMonth) setSelectedMonth(initialMonth);
  }, [propMonth, initialMonth]);

  // Filtrado de registros
  const filteredData = useMemo(() => {
    if (!records || records.length === 0) return [];

    return records.filter(r => {
      const isAllYears = !selectedYear || selectedYear === 'Todos' || selectedYear === 'Todas';
      if (!isAllYears && String(r.year) !== String(selectedYear)) return false;

      const isAllMonths = !selectedMonth || selectedMonth === 'Todos' || selectedMonth === 'Todas';
      if (!isAllMonths && String(r.month) !== String(selectedMonth)) return false;

      const isAllTipos = !activeTipoConsulta || 
        normalizeString(activeTipoConsulta) === 'TODAS' || 
        normalizeString(activeTipoConsulta) === 'TODOS';

      if (!isAllTipos && normalizeString(r.tipo_consulta) !== normalizeString(activeTipoConsulta)) {
        return false;
      }
      return true;
    });
  }, [records, selectedYear, selectedMonth, activeTipoConsulta]);

  // Construcción de la matriz 7x24 y totales
  const { matrix, rowTotals, colTotals, grandTotal, maxVal, promedioDiario } = useMemo(() => {
    const mat = Array.from({ length: 7 }, () => Array(24).fill(0));
    const rTotals = Array(7).fill(0);
    const cTotals = Array(24).fill(0);
    let total = 0;
    let max = 0;
    const uniqueDatesSet = new Set();

    filteredData.forEach(r => {
      if (!r.fecha_admision) return;
      const parts = r.fecha_admision.trim().split(/[ T]/);
      if (parts.length < 2) return;

      const dateStr = parts[0];
      uniqueDatesSet.add(dateStr);

      const [y, m, d] = dateStr.split('-').map(Number);
      const [h] = parts[1].split(':').map(Number);

      if (isNaN(y) || isNaN(m) || isNaN(d) || isNaN(h)) return;

      const dt = new Date(y, m - 1, d, h);
      const dayIdx = dt.getDay(); // 0 = Domingo, 1 = Lunes ...
      const row = DAY_ROW_MAP[dayIdx];

      if (row !== undefined && h >= 0 && h < 24) {
        mat[row][h] += 1;
        rTotals[row] += 1;
        cTotals[h] += 1;
        total += 1;

        if (mat[row][h] > max) {
          max = mat[row][h];
        }
      }
    });

    // Calcular promedio diario
    let daysCount = uniqueDatesSet.size;
    if (daysCount === 0) {
      if (selectedYear !== 'Todos' && selectedMonth !== 'Todos') {
        const yNum = parseInt(selectedYear, 10);
        const mNum = parseInt(selectedMonth, 10);
        daysCount = new Date(yNum, mNum, 0).getDate();
      } else {
        daysCount = 1;
      }
    }

    const avg = daysCount > 0 ? (total / daysCount) : 0;

    return {
      matrix: mat,
      rowTotals: rTotals,
      colTotals: cTotals,
      grandTotal: total,
      maxVal: max,
      promedioDiario: avg
    };
  }, [filteredData, selectedYear, selectedMonth]);

  // Color heatmap dinámico según el valor
  const getCellBg = (val) => {
    if (!val || val === 0) return 'white';
    if (!maxVal || maxVal === 0) return 'white';
    const ratio = val / maxVal;
    if (ratio < 0.15) return '#f0f7ff';
    if (ratio < 0.3) return '#e0f2fe';
    if (ratio < 0.45) return '#bae6fd';
    if (ratio < 0.6) return '#93c5fd';
    if (ratio < 0.75) return '#60a5fa';
    if (ratio < 0.9) return '#3b82f6';
    return '#2563eb';
  };

  const getCellTextColor = (val) => {
    if (!val || val === 0) return '#94a3b8';
    if (!maxVal || maxVal === 0) return '#334155';
    const ratio = val / maxVal;
    if (ratio >= 0.75) return '#ffffff';
    return '#1e293b';
  };

  

  return (
    <div style={{ background: 'white', padding: '24px 28px', borderRadius: '20px', border: '1px solid #e2e8f0', boxShadow: '0 6px 24px rgba(0,0,0,0.03)' }}>
      
      {/* Barra Superior de Filtros y KPI Promedio Diario */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px', marginBottom: '24px' }}>
        
        {/* Controles de Filtro en Estilo Tarjeta Oscura */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          
          {activeTipoConsulta !== 'Todas' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '8px 14px', borderRadius: '12px', fontSize: '0.8rem', fontWeight: 700, color: '#1d4ed8' }}>
              <Filter size={14} />
              <span>Tipo de Consulta: <strong>{activeTipoConsulta}</strong></span>
            </div>
          )}
        </div>

        {/* Tarjeta KPI: NÚMERO DE ATENCIONES PROMEDIO DIARIAS */}
        <div style={{ 
          border: '2px solid #cbd5e1', 
          borderRadius: '16px', 
          padding: '10px 24px', 
          background: 'white', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '16px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.03)'
        }}>
          <div style={{ 
            width: '42px', 
            height: '42px', 
            borderRadius: '50%', 
            border: '2px solid #3b82f6', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            color: '#ea580c',
            background: '#fff7ed' 
          }}>
            <TrendingUp size={22} color="#ea580c" />
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.3px', lineHeight: 1.2 }}>
              Número de
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.3px', lineHeight: 1.2 }}>
              Atenciones
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.3px', lineHeight: 1.2 }}>
              Promedio Diarias
            </div>
          </div>
          <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#1e3a8a', letterSpacing: '-1px', marginLeft: '6px' }}>
            {promedioDiario.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </div>
        </div>

      </div>

      {/* Contenedor de la Tabla Heatmap */}
      <div style={{ border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden' }}>
        
        {/* Banner Título Oscuro */}
        <div style={{ 
          background: '#475569', 
          color: 'white', 
          padding: '10px 18px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          fontSize: '0.88rem',
          fontWeight: 700 
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>Distribución de consultas de urgencia según día de la semana y horario. Hospital de Villarrica</span>
          </div>
          
        
        </div>

        {/* Tabla Heatmap con Desplazamiento Horizontal */}
        <div style={{ overflowX: 'auto', width: '100%', background: 'white', position: 'relative' }}>
          {loading && (
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(255, 255, 255, 0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              zIndex: 10,
              backdropFilter: 'blur(2px)'
            }}>
              <Activity className="animate-spin" size={20} color="#3b82f6" />
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
                Cargando distribución horaria...
              </span>
            </div>
          )}
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '980px', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: '#334155', minWidth: '110px' }}>
                  Día de la semana
                </th>
                {Array.from({ length: 24 }, (_, i) => (
                  <th key={i} style={{ padding: '8px 2px', textAlign: 'center', fontWeight: 700, color: '#475569', minWidth: '32px' }}>
                    {i}
                  </th>
                ))}
                <th style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 800, color: '#0f172a', minWidth: '55px', background: '#f1f5f9' }}>
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {DAYS_CONFIG.map((day, rIdx) => (
                <tr key={day.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '8px 12px', fontWeight: 600, color: '#334155', background: '#f8fafc', whiteSpace: 'nowrap' }}>
                    {day.name}
                  </td>
                  {Array.from({ length: 24 }, (_, h) => {
                    const count = matrix[rIdx][h];
                    const bg = getCellBg(count);
                    const textColor = getCellTextColor(count);
                    const isHovered = hoveredCell && hoveredCell.row === rIdx && hoveredCell.col === h;

                    return (
                      <td
                        key={h}
                        onMouseEnter={() => setHoveredCell({ row: rIdx, col: h, val: count, day: day.name, hour: h })}
                        onMouseLeave={() => setHoveredCell(null)}
                        style={{
                          padding: '7px 2px',
                          textAlign: 'center',
                          fontWeight: count > 0 ? 600 : 400,
                          color: textColor,
                          background: isHovered ? '#fef08a' : bg,
                          borderRight: '1px solid #f1f5f9',
                          cursor: 'default',
                          transition: 'background 0.1s',
                          fontSize: '0.78rem'
                        }}
                        title={`${day.name} a las ${h}:00 hrs: ${count} atenciones`}
                      >
                        {count}
                      </td>
                    );
                  })}
                  <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 800, color: '#0f172a', background: '#f8fafc' }}>
                    {rowTotals[rIdx].toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: '#f8fafc', borderTop: '2px solid #cbd5e1' }}>
                <td style={{ padding: '9px 12px', fontWeight: 900, color: '#0f172a' }}>
                  Total
                </td>
                {colTotals.map((tot, h) => (
                  <td key={h} style={{ padding: '9px 2px', textAlign: 'center', fontWeight: 800, color: '#0f172a', fontSize: '0.78rem' }}>
                    {tot.toLocaleString()}
                  </td>
                ))}
                <td style={{ padding: '9px 12px', textAlign: 'center', fontWeight: 900, color: '#1e3a8a', fontSize: '0.88rem', background: '#eff6ff' }}>
                  {grandTotal.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

      </div>

    </div>
  );
}
