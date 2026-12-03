import React, { useState, useMemo } from 'react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip 
} from 'recharts';

const CATEGORIA_CONFIG = [
  { id: 'C1', name: 'C1', label: 'C1', color: '#ef4444', desc: 'Resucitación' },
  { id: 'C2', name: 'C2', label: 'C2', color: '#f59e0b', desc: 'Emergencia' },
  { id: 'C3', name: 'C3', label: 'C3', color: '#5b6b9e', desc: 'Urgencia' },
  { id: 'C4', name: 'C4', label: 'C4', color: '#8198cc', desc: 'Urgencia Menor' },
  { id: 'C5', name: 'C5', label: 'C5', color: '#06b6d4', desc: 'Sin Urgencia' }
];

const DEFAULT_CATEGORIAS = CATEGORIA_CONFIG.map(c => c.id);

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

const extractCategory = (r) => {
  const raw = r.selector_demanda || r.categorizacion_urgencia || r.categorizacion || r.triage || '';
  const match = String(raw).match(/C[1-5]/i);
  return match ? match[0].toUpperCase() : null;
};

export default function DistribucionSelectorDemanda({ 
  records = [], 
  year = 'Todos', 
  month = 'Todos',
  tipoConsulta = 'Todas',
  prevision = 'Todas',
  sexo = 'Todos'
}) {
  const [selectedCategorias, setSelectedCategorias] = useState(DEFAULT_CATEGORIAS);

  // Filtrado de registros según los props de filtros del dashboard
  const filteredBaseRecords = useMemo(() => {
    if (!records || records.length === 0) return [];

    return records.filter(r => {
      // Filtro por Año
      if (year !== 'Todos' && year !== 'Todas') {
        const rY = parseInt(r.year, 10);
        const sY = parseInt(year, 10);
        if (!isNaN(rY) && !isNaN(sY) && rY !== sY) return false;
      }

      // Filtro por Mes
      if (month !== 'Todos' && month !== 'Todas') {
        const rM = parseInt(r.month, 10);
        const sM = parseInt(month, 10);
        if (!isNaN(rM) && !isNaN(sM) && rM !== sM) return false;
      }

      // Filtro por Tipo de Consulta
      if (tipoConsulta && tipoConsulta !== 'Todas' && tipoConsulta !== 'Todos') {
        const rTipo = (r.tipo_consulta || '').trim().toUpperCase();
        const sTipo = tipoConsulta.trim().toUpperCase();
        if (rTipo && sTipo && !rTipo.includes(sTipo) && !sTipo.includes(rTipo)) return false;
      }

      // Filtro por Previsión
      if (prevision && prevision !== 'Todas' && prevision !== 'Todos') {
        const rPrev = (r.prevision || '').trim().toUpperCase();
        const sPrev = prevision.trim().toUpperCase();
        if (rPrev && sPrev && !rPrev.includes(sPrev)) return false;
      }

      // Filtro por Sexo
      if (sexo && sexo !== 'Todos' && sexo !== 'Todas') {
        const rSexo = (r.sexo || '').trim().toUpperCase();
        const sSexo = sexo.trim().toUpperCase();
        if (sSexo.startsWith('H') || sSexo.startsWith('MASC')) {
          if (!rSexo.startsWith('H') && !rSexo.startsWith('MASC')) return false;
        } else if (sSexo.startsWith('M') || sSexo.startsWith('FEM')) {
          if (!rSexo.startsWith('M') && !rSexo.startsWith('FEM')) return false;
        }
      }

      return true;
    });
  }, [records, year, month, tipoConsulta, prevision, sexo]);

  // Manejar selección / toggle individual de cada categoría C1 - C5
  const toggleCategoria = (catId) => {
    if (selectedCategorias.includes(catId)) {
      if (selectedCategorias.length > 1) {
        setSelectedCategorias(selectedCategorias.filter(c => c !== catId));
      }
    } else {
      setSelectedCategorias([...selectedCategorias, catId]);
    }
  };

  const handleSelectAll = () => {
    if (selectedCategorias.length === DEFAULT_CATEGORIAS.length) {
      setSelectedCategorias(['C3', 'C4']);
    } else {
      setSelectedCategorias(DEFAULT_CATEGORIAS);
    }
  };

  // Cálculo para el Gráfico Donut (reacciona al toggle de categorías)
  const { donutData, donutTotal } = useMemo(() => {
    const counts = {};
    selectedCategorias.forEach(c => { counts[c] = 0; });

    filteredBaseRecords.forEach(r => {
      const cat = extractCategory(r);
      if (cat && counts[cat] !== undefined) {
        counts[cat] += 1;
      }
    });

    const total = Object.values(counts).reduce((acc, c) => acc + c, 0);

    const data = selectedCategorias.map(cat => {
      const val = counts[cat] || 0;
      const pct = total > 0 ? ((val / total) * 100) : 0;
      const cfg = CATEGORIA_CONFIG.find(c => c.id === cat);
      return {
        name: cat,
        value: val,
        percentage: pct,
        color: cfg ? cfg.color : '#5b6b9e',
        desc: cfg ? cfg.desc : ''
      };
    }).filter(d => d.value > 0);

    return { donutData: data, donutTotal: total };
  }, [filteredBaseRecords, selectedCategorias]);

  // Estructura de Años y Meses presentes en los registros
  const yearsStructure = useMemo(() => {
    const map = {}; // { [year]: Set of months }
    filteredBaseRecords.forEach(r => {
      const y = parseInt(r.year, 10);
      const m = parseInt(r.month, 10);
      if (!isNaN(y) && !isNaN(m)) {
        if (!map[y]) map[y] = new Set();
        map[y].add(m);
      }
    });

    const sortedYears = Object.keys(map).map(Number).sort((a, b) => a - b);
    return sortedYears.map(y => ({
      year: y,
      months: Array.from(map[y]).sort((a, b) => a - b)
    }));
  }, [filteredBaseRecords]);

  // Construcción de la matriz cruzada: Categoría x Año x Mes
  const { matrixData, monthTotals, yearTotals, grandTotalAll } = useMemo(() => {
    const matrix = {};
    DEFAULT_CATEGORIAS.forEach(cat => {
      matrix[cat] = {
        name: cat,
        years: {},
        grandTotal: 0
      };
      yearsStructure.forEach(yObj => {
        matrix[cat].years[yObj.year] = {
          months: {},
          total: 0
        };
        yObj.months.forEach(m => {
          matrix[cat].years[yObj.year].months[m] = 0;
        });
      });
    });

    const mTotals = {};
    const yTotals = {};
    let gTotal = 0;

    yearsStructure.forEach(yObj => {
      mTotals[yObj.year] = {};
      yTotals[yObj.year] = 0;
      yObj.months.forEach(m => {
        mTotals[yObj.year][m] = 0;
      });
    });

    filteredBaseRecords.forEach(r => {
      const cat = extractCategory(r);
      const y = parseInt(r.year, 10);
      const m = parseInt(r.month, 10);

      if (cat && matrix[cat] && matrix[cat].years[y] && matrix[cat].years[y].months[m] !== undefined) {
        matrix[cat].years[y].months[m] += 1;
        matrix[cat].years[y].total += 1;
        matrix[cat].grandTotal += 1;

        mTotals[y][m] += 1;
        yTotals[y] += 1;
        gTotal += 1;
      }
    });

    return {
      matrixData: matrix,
      monthTotals: mTotals,
      yearTotals: yTotals,
      grandTotalAll: gTotal
    };
  }, [filteredBaseRecords, yearsStructure]);

  const yearsLabel = useMemo(() => {
    if (yearsStructure.length === 0) return '';
    if (yearsStructure.length === 1) return `año ${yearsStructure[0].year}`;
    return `años ${yearsStructure.map(y => y.year).join('-')}`;
  }, [yearsStructure]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '28px' }}>
      
      {/* Grid de 2 Columnas: Donut Chart con Selector a la Izquierda + Tabla Detallada a la Derecha */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'minmax(360px, 460px) 1fr', 
        gap: '20px', 
        alignItems: 'stretch' 
      }}>
        
        {/* ========================================================================= */}
        {/* COLUMNA IZQUIERDA: GRÁFICO DONUT Y SELECTOR DE DEMANDA */}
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
            padding: '12px 18px', 
            fontSize: '0.88rem', 
            fontWeight: 700,
            lineHeight: 1.3
          }}>
            Distribución porcentual de consultas de urgencia según Categorización inicial o selector de demanda.
          </div>

          <div style={{ padding: '20px 16px', display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
            
            {/* Lista vertical de selección de categorización */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '135px', flexShrink: 0 }}>
              <button
                onClick={handleSelectAll}
                style={{
                  padding: '9px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  textAlign: 'center',
                  background: selectedCategorias.length === DEFAULT_CATEGORIAS.length ? '#4f5d88' : '#e2e8f0',
                  color: selectedCategorias.length === DEFAULT_CATEGORIAS.length ? 'white' : '#475569',
                  transition: 'all 0.2s ease',
                  boxShadow: selectedCategorias.length === DEFAULT_CATEGORIAS.length ? '0 2px 6px rgba(79, 93, 136, 0.3)' : 'none'
                }}
              >
                Seleccionar todo
              </button>

              {DEFAULT_CATEGORIAS.map(cat => {
                const isSelected = selectedCategorias.includes(cat);
                const cfg = CATEGORIA_CONFIG.find(c => c.id === cat);
                const color = cfg ? cfg.color : '#4f5d88';

                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategoria(cat)}
                    style={{
                      padding: '10px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      textAlign: 'center',
                      background: isSelected ? '#6374a4' : '#f1f5f9',
                      color: isSelected ? 'white' : '#64748b',
                      borderLeft: isSelected ? `5px solid ${color}` : '5px solid transparent',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                    title={`${cat} - ${cfg?.desc || ''}`}
                  >
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            {/* Gráfico Donut con el Total en el Centro */}
            <div style={{ position: 'relative', flex: 1, height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              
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
                <span style={{ fontSize: '2rem', fontWeight: 900, color: '#1e293b', letterSpacing: '-0.5px', display: 'block', lineHeight: 1 }}>
                  {donutTotal.toLocaleString()}
                </span>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '4px', display: 'block' }}>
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
                    innerRadius={65}
                    outerRadius={100}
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
                    formatter={(value, name) => {
                      const cfg = CATEGORIA_CONFIG.find(c => c.id === name);
                      return [
                        `${value.toLocaleString()} (${((value / (donutTotal || 1)) * 100).toFixed(2)}%)`, 
                        `${name} ${cfg ? '- ' + cfg.desc : ''}`
                      ];
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

          </div>
        </div>

        {/* ========================================================================= */}
        {/* COLUMNA DERECHA: TABLA DE CONTINGENCIA MES VS SELECTOR DE DEMANDA */}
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
            padding: '12px 18px', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            fontSize: '0.88rem',
            fontWeight: 700 
          }}>
            <span>Distribución de consultas de urgencia según Categorización inicial (selector de demanda). Hospital de Villarrica {yearsLabel}</span>
          </div>

          {/* Tabla con encabezados multinivel y scroll horizontal estilizado */}
          <div style={{ overflowX: 'auto', flex: 1, padding: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead>
                {/* Nivel 1: Año */}
                <tr style={{ background: '#2e3856', color: 'white' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                    Año
                  </th>
                  {yearsStructure.map(yObj => {
                    const span = (yObj.months.length * 2) + (yObj.months.length > 1 ? 2 : 0);
                    return (
                      <th 
                        key={yObj.year} 
                        colSpan={span} 
                        style={{ padding: '6px 10px', textAlign: 'center', fontWeight: 800, borderRight: '1px solid rgba(255,255,255,0.2)' }}
                      >
                        {yObj.year}
                      </th>
                    );
                  })}
                  {yearsStructure.length > 1 && (
                    <th colSpan={2} style={{ padding: '6px 10px', textAlign: 'center', fontWeight: 800, background: '#1e293b' }}>
                      Total
                    </th>
                  )}
                </tr>

                {/* Nivel 2: Mes */}
                <tr style={{ background: '#2e3856', color: 'white', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, borderRight: '1px solid rgba(255,255,255,0.1)' }}>
                    Mes
                  </th>
                  {yearsStructure.map(yObj => (
                    <React.Fragment key={yObj.year}>
                      {yObj.months.map(m => (
                        <th 
                          key={m} 
                          colSpan={2} 
                          style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 700, textTransform: 'capitalize', borderRight: '1px solid rgba(255,255,255,0.1)' }}
                        >
                          {MONTH_NAMES[m] || `Mes ${m}`}
                        </th>
                      ))}
                      {yObj.months.length > 1 && (
                        <th colSpan={2} style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 800, background: '#24304f', borderRight: '1px solid rgba(255,255,255,0.2)' }}>
                          Total
                        </th>
                      )}
                    </React.Fragment>
                  ))}
                  {yearsStructure.length > 1 && (
                    <th colSpan={2} style={{ padding: '6px 8px', textAlign: 'center', fontWeight: 800, background: '#1e293b' }}>
                      Total
                    </th>
                  )}
                </tr>

                {/* Nivel 3: Columnas N / % */}
                <tr style={{ background: '#3b4872', color: 'white' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, minWidth: '170px' }}>
                    Resultado Protocolo Selector de Demanda
                  </th>
                  {yearsStructure.map(yObj => (
                    <React.Fragment key={yObj.year}>
                      {yObj.months.map(m => (
                        <React.Fragment key={m}>
                          <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, minWidth: '40px', background: '#455584' }}>N</th>
                          <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, minWidth: '48px', background: '#3b4872' }}>%</th>
                        </React.Fragment>
                      ))}
                      {yObj.months.length > 1 && (
                        <React.Fragment>
                          <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '45px', background: '#24304f' }}>N</th>
                          <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '48px', background: '#1e293b' }}>%</th>
                        </React.Fragment>
                      )}
                    </React.Fragment>
                  ))}
                  {yearsStructure.length > 1 && (
                    <React.Fragment>
                      <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '45px', background: '#24304f' }}>N</th>
                      <th style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, minWidth: '48px', background: '#1e293b' }}>%</th>
                    </React.Fragment>
                  )}
                </tr>
              </thead>

              <tbody>
                {DEFAULT_CATEGORIAS.map(cat => {
                  const isFilteredOut = !selectedCategorias.includes(cat);
                  const cfg = CATEGORIA_CONFIG.find(c => c.id === cat);

                  return (
                    <tr 
                      key={cat} 
                      style={{ 
                        borderBottom: '1px solid #f1f5f9',
                        opacity: isFilteredOut ? 0.35 : 1,
                        background: isFilteredOut ? '#f8fafc' : 'white',
                        transition: 'opacity 0.2s'
                      }}
                    >
                      {/* Celda Nombre Categoría en Estilo Badge Azul */}
                      <td style={{ padding: '4px 6px' }}>
                        <div style={{
                          background: '#6374a4',
                          color: 'white',
                          padding: '6px 12px',
                          borderRadius: '4px',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          textAlign: 'center',
                          display: 'inline-block',
                          minWidth: '48px',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                        }}>
                          {cat}
                        </div>
                      </td>

                      {/* Columnas de Meses y Totales por Año */}
                      {yearsStructure.map(yObj => {
                        const yData = matrixData[cat]?.years[yObj.year];
                        const yCount = yData?.total || 0;
                        const yTot = yearTotals[yObj.year] || 0;
                        const yPct = yTot > 0 ? ((yCount / yTot) * 100).toFixed(1) : '0.0';

                        return (
                          <React.Fragment key={yObj.year}>
                            {yObj.months.map(m => {
                              const count = yData?.months[m] || 0;
                              const mTotal = monthTotals[yObj.year]?.[m] || 0;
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

                            {/* Total del Año */}
                            {yObj.months.length > 1 && (
                              <React.Fragment>
                                <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, color: '#0f172a', background: '#f8fafc' }}>
                                  {yCount > 0 ? yCount.toLocaleString() : ''}
                                </td>
                                <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 700, color: '#1e3a8a', background: '#f8fafc', fontSize: '0.73rem' }}>
                                  {yCount > 0 ? `${yPct} %` : ''}
                                </td>
                              </React.Fragment>
                            )}
                          </React.Fragment>
                        );
                      })}

                      {/* Total General si hay múltiples años */}
                      {yearsStructure.length > 1 && (
                        (() => {
                          const gCount = matrixData[cat]?.grandTotal || 0;
                          const gPct = grandTotalAll > 0 ? ((gCount / grandTotalAll) * 100).toFixed(1) : '0.0';
                          return (
                            <React.Fragment>
                              <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 900, color: '#0f172a', background: '#f1f5f9' }}>
                                {gCount > 0 ? gCount.toLocaleString() : ''}
                              </td>
                              <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: 800, color: '#1e3a8a', background: '#f1f5f9', fontSize: '0.73rem' }}>
                                {gCount > 0 ? `${gPct} %` : ''}
                              </td>
                            </React.Fragment>
                          );
                        })()
                      )}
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
                  {yearsStructure.map(yObj => {
                    const yTot = yearTotals[yObj.year] || 0;

                    return (
                      <React.Fragment key={yObj.year}>
                        {yObj.months.map(m => {
                          const mTot = monthTotals[yObj.year]?.[m] || 0;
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

                        {/* Total Año */}
                        {yObj.months.length > 1 && (
                          <React.Fragment>
                            <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, background: '#24304f' }}>
                              {yTot.toLocaleString()}
                            </td>
                            <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 800, background: '#24304f', fontSize: '0.73rem' }}>
                              100.0 %
                            </td>
                          </React.Fragment>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Gran Total */}
                  {yearsStructure.length > 1 && (
                    <React.Fragment>
                      <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, background: '#1e293b' }}>
                        {grandTotalAll.toLocaleString()}
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'center', fontWeight: 900, background: '#1e293b', fontSize: '0.73rem' }}>
                        100.0 %
                      </td>
                    </React.Fragment>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>

        </div>

      </div>

    </div>
  );
}
