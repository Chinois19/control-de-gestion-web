import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList
} from 'recharts';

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

// Etiqueta en píldora sobre cada punto de la línea (estilo Power BI)
const CustomPointLabel = ({ x, y, value }) => {
  if (x == null || y == null || value == null) return null;
  const text = `${Number(value).toFixed(1)} %`;
  const width = Math.max(42, text.length * 6.2 + 10);
  return (
    <g transform={`translate(${x}, ${y - 22})`}>
      <rect
        x={-width / 2}
        y={-8}
        width={width}
        height={18}
        rx={4}
        fill="#f1f5f9"
        stroke="#e2e8f0"
        strokeWidth={1}
      />
      <text
        x={0}
        y={4}
        textAnchor="middle"
        fill="#334155"
        fontSize={10}
        fontWeight={700}
      >
        {text}
      </text>
    </g>
  );
};

// Tick personalizado en eje X con mes rotado y año debajo cuando cambia
const CustomXAxisTick = ({ x, y, payload, chartData }) => {
  const item = chartData[payload?.index];
  if (!item) return null;

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={4}
        dx={-6}
        textAnchor="end"
        fill="#475569"
        fontSize={10.5}
        fontWeight={600}
        transform="rotate(-90)"
      >
        {item.mesLabel}
      </text>
      {item.showYearLabel && (
        <text
          x={0}
          y={76}
          textAnchor="middle"
          fill="#64748b"
          fontSize={10.5}
          fontWeight={700}
        >
          {item.year}
        </text>
      )}
    </g>
  );
};

export default function EstadisticasAbandono({
  records = [],
  year = 'Todos'
}) {
  // Agrupar registros por Año y Mes
  const { yearsStructure, matrixData, chartData, grandTotals, yearsLabel } = useMemo(() => {
    const yearMonthMap = {};

    records.forEach(r => {
      const y = parseInt(r.year, 10);
      const m = parseInt(r.month, 10);
      if (isNaN(y) || isNaN(m) || m < 1 || m > 12) return;

      if (!yearMonthMap[y]) yearMonthMap[y] = {};
      if (!yearMonthMap[y][m]) {
        yearMonthMap[y][m] = { admitidos: 0, abandonos: 0, total: 0 };
      }

      const est = (r.estado_atencion || '').toUpperCase();
      const isAbandono = est.includes('ABANDONO') || est.includes('FUGA');

      yearMonthMap[y][m].total += 1;
      if (isAbandono) {
        yearMonthMap[y][m].abandonos += 1;
      } else {
        yearMonthMap[y][m].admitidos += 1;
      }
    });

    const sortedYears = Object.keys(yearMonthMap)
      .map(Number)
      .sort((a, b) => a - b);

    const structure = sortedYears.map(y => ({
      year: y,
      months: Object.keys(yearMonthMap[y])
        .map(Number)
        .sort((a, b) => a - b)
    }));

    // Totales por año y gran total
    const mat = {};
    let gAdmitidos = 0;
    let gAbandonos = 0;
    let gTotal = 0;

    structure.forEach(yObj => {
      let yAdmitidos = 0;
      let yAbandonos = 0;
      let yTotal = 0;
      const mCells = {};

      yObj.months.forEach(m => {
        const cell = yearMonthMap[yObj.year][m];
        const pct = cell.total > 0 ? (cell.abandonos / cell.total) * 100 : 0;
        mCells[m] = {
          admitidos: cell.admitidos,
          abandonos: cell.abandonos,
          total: cell.total,
          pct
        };
        yAdmitidos += cell.admitidos;
        yAbandonos += cell.abandonos;
        yTotal += cell.total;
      });

      mat[yObj.year] = {
        months: mCells,
        total: {
          admitidos: yAdmitidos,
          abandonos: yAbandonos,
          total: yTotal,
          pct: yTotal > 0 ? (yAbandonos / yTotal) * 100 : 0
        }
      };

      gAdmitidos += yAdmitidos;
      gAbandonos += yAbandonos;
      gTotal += yTotal;
    });

    // Serie cronológica para el gráfico de línea
    const series = [];
    structure.forEach(yObj => {
      const midIdx = Math.floor(yObj.months.length / 2);
      yObj.months.forEach((m, idx) => {
        const cell = mat[yObj.year].months[m];
        series.push({
          key: `${yObj.year}-${String(m).padStart(2, '0')}`,
          year: yObj.year,
          month: m,
          mesLabel: MONTH_NAMES[m] || `Mes ${m}`,
          periodoLabel: `${MONTH_NAMES[m] || m} ${yObj.year}`,
          admitidos: cell.admitidos,
          abandonos: cell.abandonos,
          total: cell.total,
          pctAbandono: Number(cell.pct.toFixed(1)),
          showYearLabel: idx === midIdx
        });
      });
    });

    let yLabel = '';
    if (year !== 'Todos' && year !== 'Todas') {
      yLabel = String(year);
    } else if (sortedYears.length === 1) {
      yLabel = String(sortedYears[0]);
    } else if (sortedYears.length > 1) {
      yLabel = `${sortedYears[0]}-${String(sortedYears[sortedYears.length - 1]).slice(-2)}`;
    }

    return {
      yearsStructure: structure,
      matrixData: mat,
      chartData: series,
      grandTotals: {
        admitidos: gAdmitidos,
        abandonos: gAbandonos,
        total: gTotal,
        pct: gTotal > 0 ? (gAbandonos / gTotal) * 100 : 0
      },
      yearsLabel: yLabel
    };
  }, [records, year]);

  const maxPct = useMemo(() => {
    if (chartData.length === 0) return 10;
    const maxVal = Math.max(...chartData.map(d => d.pctAbandono));
    return Math.max(10, Math.ceil((maxVal + 3) / 5) * 5);
  }, [chartData]);

  const formatNum = (n) => (n != null ? n.toLocaleString('es-CL') : '0');
  const formatPct = (p) => `${(p || 0).toFixed(1)} %`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '12px' }}>
      {/* Banner Principal Superior */}
      <div
        style={{
          background: '#252f48',
          color: 'white',
          padding: '12px 20px',
          borderRadius: '12px',
          fontWeight: 800,
          fontSize: '0.95rem',
          letterSpacing: '0.2px',
          boxShadow: '0 4px 14px rgba(0,0,0,0.06)'
        }}
      >
        Estadísticas de abandono según periodo
      </div>

      {/* Grid de 2 Columnas: Tabla Pivote a la Izquierda + Gráfico de Línea a la Derecha */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '20px',
          alignItems: 'stretch'
        }}
      >
        {/* COLUMNA IZQUIERDA: TABLA TOTAL DE ADMISIONES SEGÚN ESTADO DE ATENCIÓN */}
        <div
          style={{
            background: 'white',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0
          }}
        >
          {/* Título de la Tabla */}
          <div
            style={{
              background: '#3b4664',
              color: 'white',
              padding: '10px 16px',
              textAlign: 'center',
              fontSize: '0.88rem',
              fontWeight: 800,
              letterSpacing: '0.2px'
            }}
          >
            Total de admisiones urgencia según estado de atención {yearsLabel}
          </div>

          {/* Contenedor con scroll horizontal */}
          <div style={{ overflowX: 'auto', flex: 1, padding: '12px' }}>
            {yearsStructure.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                Sin registros para los filtros seleccionados.
              </div>
            ) : (
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'separate',
                  borderSpacing: '2px',
                  fontSize: '0.78rem'
                }}
              >
                <thead>
                  {/* Fila 1: Años */}
                  <tr>
                    <th
                      style={{
                        background: '#556594',
                        color: 'white',
                        padding: '7px 12px',
                        textAlign: 'center',
                        fontWeight: 700,
                        minWidth: '125px',
                        position: 'sticky',
                        left: 0,
                        zIndex: 2
                      }}
                    >
                      Año
                    </th>
                    {yearsStructure.map(yObj => (
                      <th
                        key={yObj.year}
                        colSpan={yObj.months.length + 1}
                        style={{
                          background: '#556594',
                          color: 'white',
                          padding: '7px 10px',
                          textAlign: 'center',
                          fontWeight: 800
                        }}
                      >
                        {yObj.year}
                      </th>
                    ))}
                    {yearsStructure.length > 1 && (
                      <th
                        style={{
                          background: '#2e3856',
                          color: 'white',
                          padding: '7px 10px',
                          textAlign: 'center',
                          fontWeight: 800
                        }}
                      >
                        Total
                      </th>
                    )}
                  </tr>

                  {/* Fila 2: Meses y Total anual */}
                  <tr>
                    <th
                      style={{
                        background: '#6777a6',
                        color: 'white',
                        padding: '7px 12px',
                        position: 'sticky',
                        left: 0,
                        zIndex: 2
                      }}
                    />
                    {yearsStructure.map(yObj => (
                      <React.Fragment key={yObj.year}>
                        {yObj.months.map(m => (
                          <th
                            key={`${yObj.year}-${m}`}
                            style={{
                              background: '#556594',
                              color: 'white',
                              padding: '7px 8px',
                              textAlign: 'center',
                              fontWeight: 700,
                              textTransform: 'lowercase',
                              minWidth: '64px'
                            }}
                          >
                            {MONTH_NAMES[m] || m}
                          </th>
                        ))}
                        <th
                          style={{
                            background: '#3b4872',
                            color: 'white',
                            padding: '7px 10px',
                            textAlign: 'center',
                            fontWeight: 800,
                            minWidth: '68px'
                          }}
                        >
                          Total
                        </th>
                      </React.Fragment>
                    ))}
                    {yearsStructure.length > 1 && (
                      <th
                        style={{
                          background: '#1e293b',
                          color: 'white',
                          padding: '7px 10px',
                          textAlign: 'center',
                          fontWeight: 800,
                          minWidth: '72px'
                        }}
                      >
                        General
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {[
                    { key: 'admitidos', label: 'Admitidos', isPct: false, color: '#2b4075' },
                    { key: 'abandonos', label: 'Abandonos', isPct: false, color: '#1e293b' },
                    { key: 'total', label: 'Demanda total', isPct: false, color: '#2b4075' },
                    { key: 'pct', label: '% de Abandono', isPct: true, color: '#1e293b' }
                  ].map(rowDef => (
                    <tr key={rowDef.key}>
                      <td
                        style={{
                          background: rowDef.isPct ? '#e2e8f0' : '#f1f5f9',
                          color: '#334155',
                          padding: '8px 12px',
                          fontWeight: rowDef.isPct ? 800 : 600,
                          textAlign: 'left',
                          whiteSpace: 'nowrap',
                          position: 'sticky',
                          left: 0,
                          zIndex: 1
                        }}
                      >
                        {rowDef.label}
                      </td>

                      {yearsStructure.map(yObj => {
                        const yData = matrixData[yObj.year];
                        return (
                          <React.Fragment key={yObj.year}>
                            {yObj.months.map(m => {
                              const cell = yData.months[m];
                              const val = cell[rowDef.key];
                              return (
                                <td
                                  key={`${yObj.year}-${m}`}
                                  style={{
                                    background: '#f8fafc',
                                    color: rowDef.color,
                                    padding: '8px 8px',
                                    textAlign: 'right',
                                    fontWeight: rowDef.key === 'total' ? 700 : 600,
                                    fontVariantNumeric: 'tabular-nums',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {rowDef.isPct ? formatPct(val) : formatNum(val)}
                                </td>
                              );
                            })}

                            {/* Columna Total del Año */}
                            <td
                              style={{
                                background: '#dce4f2',
                                color: '#0f172a',
                                padding: '8px 10px',
                                textAlign: 'right',
                                fontWeight: 800,
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {rowDef.isPct
                                ? formatPct(yData.total[rowDef.key])
                                : formatNum(yData.total[rowDef.key])}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      {/* Gran Total */}
                      {yearsStructure.length > 1 && (
                        <td
                          style={{
                            background: '#cbd5e1',
                            color: '#0f172a',
                            padding: '8px 10px',
                            textAlign: 'right',
                            fontWeight: 900,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {rowDef.isPct
                            ? formatPct(grandTotals[rowDef.key])
                            : formatNum(grandTotals[rowDef.key])}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* COLUMNA DERECHA: GRÁFICO DE LÍNEA % DE ABANDONO */}
        <div
          style={{
            background: 'white',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0
          }}
        >
          {/* Título del Gráfico */}
          <div
            style={{
              background: '#4f5d88',
              color: 'white',
              padding: '10px 16px',
              textAlign: 'center',
              fontSize: '0.88rem',
              fontWeight: 800,
              letterSpacing: '0.2px'
            }}
          >
            % de abandono servicio de urgencia Hospital de Villarrica, según año y mes
          </div>

          <div style={{ padding: '18px 16px 12px 8px', flex: 1, minHeight: '320px' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: '60px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                Sin datos suficientes para graficar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart
                  data={chartData}
                  margin={{ top: 32, right: 24, left: 16, bottom: 72 }}
                >
                  <CartesianGrid strokeDasharray="2 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="key"
                    interval={0}
                    tick={<CustomXAxisTick chartData={chartData} />}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                    label={{
                      value: 'Mes',
                      position: 'insideBottom',
                      offset: -62,
                      style: { fontSize: 11.5, fontWeight: 800, fill: '#334155' }
                    }}
                  />
                  <YAxis
                    domain={[0, maxPct]}
                    tickFormatter={(v) => `${v} %`}
                    fontSize={11}
                    stroke="#64748b"
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: '% de Abandono',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 0,
                      style: { fontSize: 11.5, fontWeight: 800, fill: '#334155', textAnchor: 'middle' }
                    }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div
                          style={{
                            background: 'white',
                            border: '1px solid #cbd5e1',
                            borderRadius: '10px',
                            padding: '10px 14px',
                            boxShadow: '0 8px 20px rgba(0,0,0,0.1)',
                            fontSize: '0.8rem'
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#1e293b', textTransform: 'capitalize', marginBottom: '6px' }}>
                            {d.periodoLabel}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', color: '#475569' }}>
                            <div>Admitidos: <strong style={{ color: '#2b4075' }}>{formatNum(d.admitidos)}</strong></div>
                            <div>Abandonos: <strong style={{ color: '#dc2626' }}>{formatNum(d.abandonos)}</strong></div>
                            <div>Demanda total: <strong style={{ color: '#0f172a' }}>{formatNum(d.total)}</strong></div>
                            <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                              % de Abandono: <strong style={{ color: '#2e418a' }}>{formatPct(d.pctAbandono)}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="linear"
                    dataKey="pctAbandono"
                    name="% de Abandono"
                    stroke="#2e418a"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#475569', stroke: '#ffffff', strokeWidth: 1.5 }}
                    activeDot={{ r: 6, fill: '#1e3a8a', stroke: '#ffffff', strokeWidth: 2 }}
                    isAnimationActive={false}
                  >
                    <LabelList dataKey="pctAbandono" content={<CustomPointLabel />} />
                  </Line>
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
