import React, { useState, useMemo } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip 
} from 'recharts';


const PROCEDENCIA_CONFIG = [
  { id: 'AMBULANCIA', name: 'AMBULANCIA', color: '#60a5fa' },
  { id: 'AMBULANCIA OTRO CONSULTORIO', name: 'AMBULANCIA OTRO CONSULTORIO', color: '#f59e0b' },
  { id: 'AMBULANCIA OTRO HOSPITAL', name: 'AMBULANCIA OTRO HOSPITAL', color: '#f97316' },
  { id: 'PROPIOS MEDIOS', name: 'PROPIOS MEDIOS', color: '#4f5d88' },
  { id: 'VEHICULO POLICIAL', name: 'VEHICULO POLICIAL', color: '#06b6d4' }
];

const DEFAULT_PROCEDENCIAS = PROCEDENCIA_CONFIG.map(p => p.id);

const MONTH_NAMES = {
  1: 'enero',
  2: 'febrero',
  3: 'marzo',
  4: 'abril',
  5: 'mayo',
  6: 'junio',
  7: 'julio',
  8: 'agosto',
  9: 'septiembre',
  10: 'octubre',
  11: 'noviembre',
  12: 'diciembre'
};

export default function DistribucionProcedencia({ 
  records = [], 
  year = 'Todos', 
  month = 'Todos' 
}) {
  const [selectedProcedencias, setSelectedProcedencias] = useState(DEFAULT_PROCEDENCIAS);

  // Extraer las procedencias presentes en los registros o usar las predeterminadas
  const allProcedencias = useMemo(() => {
    const set = new Set(DEFAULT_PROCEDENCIAS);
    records.forEach(r => {
      const val = (r.medio_llegada || r.procedencia || '').trim().toUpperCase();
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [records]);

  // Manejar selección / toggle de procedencia
  const toggleProcedencia = (proc) => {
    if (selectedProcedencias.includes(proc)) {
      if (selectedProcedencias.length > 1) {
        setSelectedProcedencias(selectedProcedencias.filter(p => p !== proc));
      }
    } else {
      setSelectedProcedencias([...selectedProcedencias, proc]);
    }
  };

  const handleSelectAll = () => {
    if (selectedProcedencias.length === allProcedencias.length) {
      setSelectedProcedencias(['PROPIOS MEDIOS']);
    } else {
      setSelectedProcedencias(allProcedencias);
    }
  };

  // Filtrar registros por las procedencias activas
  const activeRecords = useMemo(() => {
    return records.filter(r => {
      const val = (r.medio_llegada || r.procedencia || 'PROPIOS MEDIOS').trim().toUpperCase();
      return selectedProcedencias.includes(val);
    });
  }, [records, selectedProcedencias]);

  // Lista de meses presentes en los datos
  const monthsInRecords = useMemo(() => {
    const set = new Set();
    records.forEach(r => {
      if (r.month) set.add(parseInt(r.month, 10));
    });
    return Array.from(set).sort((a, b) => a - b);
  }, [records]);

  // Cálculo para el Gráfico Donut
  const { donutData, donutTotal } = useMemo(() => {
    const counts = {};
    selectedProcedencias.forEach(p => { counts[p] = 0; });

    activeRecords.forEach(r => {
      const p = (r.medio_llegada || r.procedencia || 'PROPIOS MEDIOS').trim().toUpperCase();
      if (counts[p] !== undefined) {
        counts[p] += 1;
      }
    });

    const total = Object.values(counts).reduce((acc, c) => acc + c, 0);

    const data = selectedProcedencias.map(p => {
      const val = counts[p] || 0;
      const pct = total > 0 ? ((val / total) * 100) : 0;
      const cfg = PROCEDENCIA_CONFIG.find(c => c.id === p);
      return {
        name: p,
        value: val,
        percentage: pct,
        color: cfg ? cfg.color : '#64748b'
      };
    }).filter(d => d.value > 0);

    return { donutData: data, donutTotal: total };
  }, [activeRecords, selectedProcedencias]);

  // Construcción de la tabla de contingencia por Mes y Procedencia
  const { tableRows, monthTotals, grandTotalTable } = useMemo(() => {
    const rowsMap = {};
    allProcedencias.forEach(p => {
      rowsMap[p] = {
        name: p,
        months: {},
        total: 0
      };
      monthsInRecords.forEach(m => {
        rowsMap[p].months[m] = 0;
      });
    });

    const mTotals = {};
    monthsInRecords.forEach(m => { mTotals[m] = 0; });
    let totalAll = 0;

    records.forEach(r => {
      const p = (r.medio_llegada || r.procedencia || 'PROPIOS MEDIOS').trim().toUpperCase();
      const m = parseInt(r.month, 10);

      if (rowsMap[p]) {
        if (rowsMap[p].months[m] !== undefined) {
          rowsMap[p].months[m] += 1;
          mTotals[m] += 1;
        }
        rowsMap[p].total += 1;
        totalAll += 1;
      }
    });

    return {
      tableRows: Object.values(rowsMap),
      monthTotals: mTotals,
      grandTotalTable: totalAll
    };
  }, [records, allProcedencias, monthsInRecords]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '28px' }}>
      
      {/* Banner Principal Superior */}
      <div style={{ 
        background: '#252f48', 
        color: 'white', 
        padding: '12px 20px', 
        borderRadius: '12px', 
        fontWeight: 800, 
        fontSize: '0.92rem',
        letterSpacing: '0.2px',
        boxShadow: '0 4px 14px rgba(0,0,0,0.06)'
      }}>
        Pacientes admitidos según procedencia y clasificación según selector de demanda
      </div>

      {/* Grid de 2 Columnas: Donut Chart con Selector a la Izquierda + Tabla Detallada a la Derecha */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'minmax(360px, 460px) 1fr', 
        gap: '20px', 
        alignItems: 'stretch' 
      }}>
        
        {/* ========================================================================= */}
        {/* COLUMNA IZQUIERDA: GRÁFICO DONUT Y SELECTOR DE PROCEDENCIA */}
        {/* ========================================================================= */}
        <div style={{ 
          background: 'white', 
          borderRadius: '16px', 
          border: '1px solid #e2e8f0', 
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)', 
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Título de la tarjeta Donut */}
          <div style={{ 
            background: '#4f5d88', 
            color: 'white', 
            padding: '10px 16px', 
            fontSize: '0.85rem', 
            fontWeight: 700 
          }}>
            Distribución porcentual de consultas de urgencia <span style={{color:'green'}}>procedencia</span> según  del paciente
          </div>

          <div style={{ padding: '20px 16px', display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
            
            {/* Lista vertical de selección de procedencia */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '150px', flexShrink: 0 }}>
              <button
                onClick={handleSelectAll}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  textAlign: 'center',
                  background: selectedProcedencias.length === allProcedencias.length ? '#4f5d88' : '#e2e8f0',
                  color: selectedProcedencias.length === allProcedencias.length ? 'white' : '#475569',
                  transition: 'all 0.2s ease',
                  boxShadow: selectedProcedencias.length === allProcedencias.length ? '0 2px 6px rgba(79, 93, 136, 0.3)' : 'none'
                }}
              >
                Seleccionar todo
              </button>

              {allProcedencias.map(proc => {
                const isSelected = selectedProcedencias.includes(proc);
                const cfg = PROCEDENCIA_CONFIG.find(c => c.id === proc);
                const color = cfg ? cfg.color : '#4f5d88';

                return (
                  <button
                    key={proc}
                    onClick={() => toggleProcedencia(proc)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textAlign: 'center',
                      lineHeight: 1.15,
                      background: isSelected ? '#6374a4' : '#f1f5f9',
                      color: isSelected ? 'white' : '#64748b',
                      borderLeft: isSelected ? `4px solid ${color}` : '4px solid transparent',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
                    }}
                    title={proc}
                  >
                    {proc}
                  </button>
                );
              })}
            </div>

            {/* Gráfico Donut con el Total en el Centro */}
            <div style={{ position: 'relative', flex: 1, height: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              
              {/* Valor Total dentro del hueco del Donut */}
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                pointerEvents: 'none',
                zIndex: 1
              }}>
                <span style={{ fontSize: '1.9rem', fontWeight: 900, color: '#1e293b', letterSpacing: '-0.5px', display: 'block', lineHeight: 1 }}>
                  {donutTotal.toLocaleString()}
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Consultas
                </span>
              </div>

              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={95}
                    paddingAngle={1}
                    label={({ percent }) => `${(percent * 100).toFixed(2)}%`}
                    labelLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
                  >
                    {donutData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.color} 
                      />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value, name) => [
                      `${value.toLocaleString()} (${((value / (donutTotal || 1)) * 100).toFixed(2)}%)`, 
                      name
                    ]} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* COLUMNA DERECHA: TABLA DE CONTINGENCIA MES VS PROCEDENCIA */}
        {/* ========================================================================= */}
        <div style={{ 
          background: 'white', 
          borderRadius: '16px', 
          border: '1px solid #e2e8f0', 
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)', 
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Título de la tabla y botón de descarga */}
          <div style={{ 
            background: '#2e3856', 
            color: 'white', 
            padding: '10px 18px', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            fontSize: '0.85rem',
            fontWeight: 700 
          }}>
            <span>Distribución de consultas de urgencia según origen de procedencia. Hospital de Villarrica</span>
          </div>

          {/* Tabla con encabezados multinivel */}
          <div style={{ overflowX: 'auto', flex: 1, padding: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead>
                {/* Nivel 1: Año */}
                <tr style={{ background: '#2e3856', color: 'white' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                    Año
                  </th>
                  <th 
                    colSpan={monthsInRecords.length > 0 ? monthsInRecords.length * 2 : 2} 
                    style={{ padding: '6px 10px', textAlign: 'center', fontWeight: 800, borderRight: '1px solid rgba(255,255,255,0.2)' }}
                  >
                    {year !== 'Todos' ? year : 'Período Completo'}
                  </th>
                  <th colSpan={2} style={{ padding: '6px 10px', textAlign: 'center', fontWeight: 800, background: '#1e293b' }}>
                    Total
                  </th>
                </tr>

                {/* Nivel 2: Mes */}
                <tr style={{ background: '#2e3856', color: 'white', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                    Mes
                  </th>
                  {monthsInRecords.map(m => (
                    <th 
                      key={m} 
                      colSpan={2} 
                      style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 700, textTransform: 'capitalize', borderRight: '1px solid rgba(255,255,255,0.1)' }}
                    >
                      {MONTH_NAMES[m] || `Mes ${m}`}
                    </th>
                  ))}
                  <th colSpan={2} style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 800, background: '#1e293b' }}>
                    Total
                  </th>
                </tr>

                {/* Nivel 3: Procedencia y Columnas N / % */}
                <tr style={{ background: '#3b4872', color: 'white' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, minWidth: '170px' }}>
                    Procedencia
                  </th>
                  {monthsInRecords.map(m => (
                    <React.Fragment key={m}>
                      <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, minWidth: '40px', background: '#455584' }}>N</th>
                      <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, minWidth: '48px', background: '#3b4872' }}>%</th>
                    </React.Fragment>
                  ))}
                  <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '45px', background: '#24304f' }}>N</th>
                  <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '48px', background: '#1e293b' }}>%</th>
                </tr>
              </thead>

              <tbody>
                {tableRows.map((row) => {
                  const isFilteredOut = !selectedProcedencias.includes(row.name);
                  const grandPct = grandTotalTable > 0 ? ((row.total / grandTotalTable) * 100).toFixed(1) : '0.0';

                  return (
                    <tr 
                      key={row.name} 
                      style={{ 
                        borderBottom: '1px solid #f1f5f9',
                        opacity: isFilteredOut ? 0.35 : 1,
                        background: isFilteredOut ? '#f8fafc' : 'white',
                        transition: 'opacity 0.2s'
                      }}
                    >
                      {/* Celda Nombre Procedencia en Estilo Badge Azul */}
                      <td style={{ padding: '4px 6px' }}>
                        <div style={{
                          background: '#6374a4',
                          color: 'white',
                          padding: '6px 10px',
                          borderRadius: '4px',
                          fontWeight: 700,
                          fontSize: '0.74rem',
                          whiteSpace: 'nowrap'
                        }}>
                          {row.name}
                        </div>
                      </td>

                      {/* Columnas de Meses */}
                      {monthsInRecords.map(m => {
                        const count = row.months[m] || 0;
                        const mTotal = monthTotals[m] || 0;
                        const pct = mTotal > 0 ? ((count / mTotal) * 100).toFixed(1) : '0.0';

                        return (
                          <React.Fragment key={m}>
                            <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 600, color: count > 0 ? '#1e293b' : '#94a3b8' }}>
                              {count > 0 ? count.toLocaleString() : ''}
                            </td>
                            <td style={{ padding: '6px 6px', textAlign: 'center', color: count > 0 ? '#475569' : '#94a3b8', fontSize: '0.73rem' }}>
                              {count > 0 ? `${pct} %` : ''}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      {/* Total Fila */}
                      <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, color: '#0f172a', background: '#f8fafc' }}>
                        {row.total.toLocaleString()}
                      </td>
                      <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, color: '#1e3a8a', background: '#f8fafc', fontSize: '0.73rem' }}>
                        {grandPct} %
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Fila Final Total */}
              <tfoot>
                <tr style={{ background: '#2e3856', color: 'white', fontWeight: 800 }}>
                  <td style={{ padding: '8px 10px', fontWeight: 800, textTransform: 'capitalize' }}>
                    Total
                  </td>
                  {monthsInRecords.map(m => {
                    const mTot = monthTotals[m] || 0;
                    return (
                      <React.Fragment key={m}>
                        <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 800 }}>
                          {mTot.toLocaleString()}
                        </td>
                        <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 700, fontSize: '0.73rem' }}>
                          100.0 %
                        </td>
                      </React.Fragment>
                    );
                  })}
                  <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, background: '#1e293b' }}>
                    {grandTotalTable.toLocaleString()}
                  </td>
                  <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, background: '#1e293b', fontSize: '0.73rem' }}>
                    100.0 %
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

        </div>

      </div>

    </div>
  );
}
