import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MultiSelectSearch from './MultiSelectSearch';
import { 
  ArrowLeft, 
  Calendar, 
  Filter, 
  Database, 
  TrendingUp, 
  Users, 
  AlertTriangle, 
  CheckCircle, 
  Search, 
  Activity, 
  ChevronRight,
  ChevronLeft, 
  Plus, 
  Minus,
  FileText,
  Clock,
  Layers,
  Heart,
  Eye,
  Settings,
  Sparkles
} from 'lucide-react';

export default function TacDashboard({ onBack, initialTab = 'summary', initialFilterNsp = false }) {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(initialTab === 'patients' ? 'rem' : initialTab); // 'summary', 'pivot', 'classification', 'rem'
  const [lastUpdated, setLastUpdated] = useState('Nunca');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  
  // Filters
  const [startDate, setStartDate] = useState('2025-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [periodPreset, setPeriodPreset] = useState('2025_2026');
  const [selectedFuncionario, setSelectedFuncionario] = useState([]);
  const [selectedEstablecimiento, setSelectedEstablecimiento] = useState([]);
  const [selectedRangoEdad, setSelectedRangoEdad] = useState([]);
  const [selectedEstadoAtencion, setSelectedEstadoAtencion] = useState(initialFilterNsp ? ['No se presentó'] : []);
  const [selectedProcedencia, setSelectedProcedencia] = useState([]);
  const [selectedModalidad, setSelectedModalidad] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Pagination for REM rows
  const [remPage, setRemPage] = useState(1);
  const itemsPerPage = 12;

  // Pivot Table Expansion
  const [expandedEstablishments, setExpandedEstablishments] = useState({});

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab === 'patients' ? 'rem' : initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (initialFilterNsp) {
      setSelectedEstadoAtencion(['No se presentó']);
    }
  }, [initialFilterNsp]);

  // Load REDCap TAC Data
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        let data;
        try {
          const resGz = await fetch('/data/tac_cached.json.gz?' + Date.now());
          if (resGz.ok && typeof DecompressionStream !== 'undefined') {
            const ds = new DecompressionStream('gzip');
            const decompressed = resGz.body.pipeThrough(ds);
            data = await new Response(decompressed).json();
          }
        } catch (e) {
          console.warn('Fallback a .json sin comprimir para TAC:', e);
        }

        if (!data) {
          const response = await fetch('/data/tac_cached.json');
          if (!response.ok) {
            throw new Error('No se pudo cargar el caché de tomografías de REDCap.');
          }
          data = await response.json();
        }
        
        // Parse dates and clean numbers
        const cleaned = data.records.map((r, idx) => {
          let examsCount = 0;
          const examsList = [];
          
          // Loop through all 4 description columns to count all exams in this single visit
          for (let i = 1; i <= 4; i++) {
            const key = i === 1 ? 'descripci_n_del_ex_men' : `descripci_n_del_ex_men_${i}`;
            if (r[key] && r[key].toString().trim() !== '') {
              examsCount++;
              examsList.push(r[key].toString().trim());
            }
          }

          return {
            ...r,
            id: r.record_id || String(idx),
            edad: parseInt(r.edad_en_a_os, 10) || 0,
            fecha: r.fecha_de_atenci_n || 'Sin Fecha',
            estadoAtencion: r.estado_de_atenci_n || 'Se presentó',
            pertinencia: r.pertinencia_en_la_derivaci || 'Sí',
            comuna: (r.bdup_comunanombre || 'Desconocida').trim().toUpperCase(),
            medico: r.funcionario_que_atiende || 'No Informado',
            examsCount,
            examsList
          };
        });
        
        setRawData(cleaned);
        
        // Format last updated timestamp
        if (data.lastUpdated) {
          const d = new Date(data.lastUpdated);
          setLastUpdated(d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }));
        }
        setLoading(false);
      } catch (err) {
        console.error(err);
        setError(err.message);
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Filter Helper: Determine Age Range
  function getAgeRange(age) {
    if (age < 15) return 'Pediátrico (<15)';
    if (age >= 15 && age <= 64) return 'Adulto (15-64)';
    return 'Adulto Mayor (>=65)';
  }

  // Handle Preset Changes
  const handlePeriodPresetChange = (val) => {
    setPeriodPreset(val);
    if (val === '2025') {
      setStartDate('2025-01-01');
      setEndDate('2025-12-31');
    } else if (val === '2026') {
      setStartDate('2026-01-01');
      setEndDate('2026-12-31');
    } else if (val === '2025_2026') {
      setStartDate('2025-01-01');
      setEndDate('2026-12-31');
    } else if (val === 'historico') {
      setStartDate('2018-01-01');
      setEndDate('2026-12-31');
    }
  };

  // Extract Unique Values for Dropdowns
  const uniqueDropdowns = useMemo(() => {
    const establecimientos = new Set();
    const funcionarios = new Set();
    const procedencias = new Set();
    const modalidades = new Set();

    rawData.forEach(r => {
      if (r.establecimiento_de_origen) establecimientos.add(r.establecimiento_de_origen);
      if (r.medico) funcionarios.add(r.medico);
      if (r.procedencia_de_derivaci_n) procedencias.add(r.procedencia_de_derivaci_n);
      if (r.modalidad_de_atenci_n && r.modalidad_de_atenci_n.trim() !== '') {
        modalidades.add(r.modalidad_de_atenci_n.trim());
      }
    });

    return {
      establecimientos: Array.from(establecimientos).sort(),
      funcionarios: Array.from(funcionarios).sort(),
      procedencias: Array.from(procedencias).sort(),
      modalidades: Array.from(modalidades).sort()
    };
  }, [rawData]);

  // Apply Filter Logic to Data
  const filteredData = useMemo(() => {
    return rawData.filter(r => {
      // Date Range Filter
      if (r.fecha !== 'Sin Fecha') {
        if (r.fecha < startDate || r.fecha > endDate) return false;
      } else {
        return false;
      }

      // Dropdown Filters (multi-select)
      if (selectedEstablecimiento.length > 0 && !selectedEstablecimiento.includes(r.establecimiento_de_origen)) return false;
      if (selectedFuncionario.length > 0 && !selectedFuncionario.includes(r.medico)) return false;
      if (selectedEstadoAtencion.length > 0 && !selectedEstadoAtencion.includes(r.estadoAtencion)) return false;
      if (selectedProcedencia.length > 0 && !selectedProcedencia.includes(r.procedencia_de_derivaci_n)) return false;
      if (selectedModalidad.length > 0 && !selectedModalidad.includes((r.modalidad_de_atenci_n || 'Sin Informar').trim())) return false;
      
      // Age range filter
      if (selectedRangoEdad.length > 0) {
        const range = getAgeRange(r.edad);
        if (!selectedRangoEdad.includes(range)) return false;
      }

      // Text Search query (safe for non-patient terms)
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const cc = (r.centro_de_costo_perc || '').toLowerCase();
        const id = String(r.record_id || '').toLowerCase();
        const hasExamMatch = r.examsList.some(exam => exam.toLowerCase().includes(query));
        
        if (!cc.includes(query) && !id.includes(query) && !hasExamMatch) {
          return false;
        }
      }

      return true;
    });
  }, [rawData, startDate, endDate, selectedEstablecimiento, selectedFuncionario, selectedEstadoAtencion, selectedRangoEdad, selectedProcedencia, selectedModalidad, searchQuery]);

  // KPIs & Calculations
  const stats = useMemo(() => {
    const total = filteredData.length;
    let totalExams = 0;
    let presentCount = 0;
    let absentCount = 0;
    let sumAge = 0;
    let urgentCount = 0;
    let openCount = 0;
    let closedCount = 0;
    let nonPertinent = 0;

    filteredData.forEach(r => {
      totalExams += r.examsCount;
      if (r.estadoAtencion === 'Se presentó') presentCount++;
      else absentCount++;
      
      sumAge += r.edad;

      if (r.procedencia_de_derivaci_n === 'Urgencia') urgentCount++;
      else if (r.procedencia_de_derivaci_n === 'Atención Abierta') openCount++;
      else if (r.procedencia_de_derivaci_n === 'Atención Cerrada') closedCount++;

      if (r.pertinencia === 'No') nonPertinent++;
    });

    const presentPercent = total > 0 ? ((presentCount / total) * 100).toFixed(1) : '0.0';
    const nspPercent = total > 0 ? ((absentCount / total) * 100).toFixed(1) : '0.0';
    const avgAge = total > 0 ? (sumAge / total).toFixed(1) : '0.0';

    // TAC lost capacity (typically 20 min per visit)
    const totalHoursLost = (absentCount * 20) / 60;

    // Find worst origin centre for NSP
    const nspByCentre = {};
    filteredData.forEach(r => {
      if (r.estadoAtencion === 'No se presentó' && r.establecimiento_de_origen) {
        nspByCentre[r.establecimiento_de_origen] = (nspByCentre[r.establecimiento_de_origen] || 0) + 1;
      }
    });

    let worstEstablishment = 'Ninguno';
    let worstCount = 0;
    Object.entries(nspByCentre).forEach(([centre, cnt]) => {
      if (cnt > worstCount) {
        worstCount = cnt;
        worstEstablishment = centre;
      }
    });

    return {
      total,
      totalExams,
      presentCount,
      absentCount,
      presentPercent,
      nspPercent,
      avgAge,
      urgentCount,
      openCount,
      closedCount,
      nonPertinent,
      totalHoursLost,
      worstEstablishment,
      worstCount,
      worstHoursLost: (worstCount * 20) / 60
    };
  }, [filteredData]);

  // YoY calculation helper for TAC
  const getYoYStats = (key) => {
    let currentCount = 0;
    filteredData.forEach(r => {
      if (key === 'total') currentCount++;
      if (key === 'totalExams') currentCount += r.examsCount;
      if (key === 'urgentCount' && r.procedencia_de_derivaci_n === 'Urgencia') currentCount++;
      if (key === 'closedCount' && r.procedencia_de_derivaci_n === 'Atención Cerrada') currentCount++;
    });

    const startYear = new Date(startDate).getFullYear();
    const endYear = new Date(endDate).getFullYear();
    const startMonth = new Date(startDate).getMonth();
    const endMonth = new Date(endDate).getMonth();
    const startDay = new Date(startDate).getDate();
    const endDay = new Date(endDate).getDate();

    const priorStart = new Date(startYear - 1, startMonth, startDay).toISOString().substring(0, 10);
    const priorEnd = new Date(endYear - 1, endMonth, endDay).toISOString().substring(0, 10);

    let priorCount = 0;
    rawData.forEach(r => {
      if (!r.fecha || r.fecha === 'Sin Fecha') return;
      if (selectedEstablecimiento.length > 0 && !selectedEstablecimiento.includes(r.establecimiento_de_origen)) return;
      if (selectedFuncionario.length > 0 && !selectedFuncionario.includes(r.medico)) return;
      if (selectedEstadoAtencion.length > 0 && !selectedEstadoAtencion.includes(r.estadoAtencion)) return;
      if (selectedProcedencia.length > 0 && !selectedProcedencia.includes(r.procedencia_de_derivaci_n)) return;

      if (r.fecha >= priorStart && r.fecha <= priorEnd) {
        if (key === 'total') priorCount++;
        if (key === 'totalExams') priorCount += r.examsCount;
        if (key === 'urgentCount' && r.procedencia_de_derivaci_n === 'Urgencia') priorCount++;
        if (key === 'closedCount' && r.procedencia_de_derivaci_n === 'Atención Cerrada') priorCount++;
      }
    });

    if (priorCount === 0) return { diff: 0, text: '0.0% vs año ant.', trend: 'neutral' };
    const pctDiff = ((currentCount - priorCount) / priorCount) * 100;
    const diffText = `${pctDiff >= 0 ? '↑' : '↓'} ${Math.abs(pctDiff).toFixed(1)}% vs año ant.`;
    return {
      diff: pctDiff,
      text: diffText,
      trend: pctDiff >= 0 ? 'positive' : 'negative'
    };
  };

  // Monthly Curve Data (Area Chart)
  const monthlyChartData = useMemo(() => {
    const monthlyMap = {};
    filteredData.forEach(r => {
      if (r.fecha !== 'Sin Fecha') {
        const monthKey = r.fecha.substring(0, 7); // 'YYYY-MM'
        if (!monthlyMap[monthKey]) {
          monthlyMap[monthKey] = { key: monthKey, total: 0, exams: 0, present: 0, absent: 0 };
        }
        // In the monthly chart, we represent total performed exams (production)
        monthlyMap[monthKey].total += r.examsCount;
        monthlyMap[monthKey].exams += r.examsCount;
        if (r.estadoAtencion === 'Se presentó') {
          monthlyMap[monthKey].present++;
        } else {
          monthlyMap[monthKey].absent++;
        }
      }
    });

    const sorted = Object.keys(monthlyMap).sort().map(key => {
      const parts = key.split('-');
      const year = parts[0];
      const monthNum = parts[1];
      const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const label = `${monthNames[parseInt(monthNum, 10) - 1]} ${year}`;
      
      const denominator = monthlyMap[key].present + monthlyMap[key].absent;
      const nspRate = denominator > 0 ? (monthlyMap[key].absent / denominator) * 100 : 0;
      
      return {
        key,
        label,
        total: monthlyMap[key].total,
        exams: monthlyMap[key].exams,
        present: monthlyMap[key].present,
        absent: monthlyMap[key].absent,
        nspRate
      };
    });

    return sorted;
  }, [filteredData]);

  const maxChartVal = useMemo(() => {
    if (monthlyChartData.length === 0) return 100;
    const maxVal = Math.max(...monthlyChartData.map(d => d.total));
    return maxVal > 0 ? maxVal : 100;
  }, [monthlyChartData]);

  // Pivot Table Matrix: Centre vs Month (Based on true Exams Production)
  const pivotMatrix = useMemo(() => {
    const establishmentsMap = {};
    const monthsSet = new Set();

    filteredData.forEach(r => {
      if (r.establecimiento_de_origen && r.fecha !== 'Sin Fecha' && r.examsCount > 0) {
        const monthKey = r.fecha.substring(0, 7);
        monthsSet.add(monthKey);

        if (!establishmentsMap[r.establecimiento_de_origen]) {
          establishmentsMap[r.establecimiento_de_origen] = {
            name: r.establecimiento_de_origen,
            totalExams: 0,
            months: {},
            categories: {}
          };
        }

        const est = establishmentsMap[r.establecimiento_de_origen];
        est.totalExams += r.examsCount;
        est.months[monthKey] = (est.months[monthKey] || 0) + r.examsCount;

        // Categorize each exam inside the list
        r.examsList.forEach(exam => {
          const p = exam.toLowerCase();
          let cat = 'Otros';
          if (p.includes('cráneo') || p.includes('craneo') || p.includes('encefál') || p.includes('encefal') || p.includes('hipotálamo') || p.includes('fosa') || p.includes('temporal') || p.includes('oído') || p.includes('órbita') || p.includes('cuello')) cat = 'Cerebral y Cuello';
          else if (p.includes('abdomen') || p.includes('pelvis') || p.includes('tórax') || p.includes('torax') || p.includes('pielografía') || p.includes('urografía')) cat = 'Abdomen/Tórax';
          else if (p.includes('angio')) cat = 'Angiotomografías';
          else if (p.includes('columna') || p.includes('cervical') || p.includes('dorsal') || p.includes('lumbar') || p.includes('musculoesquelética')) cat = 'Osteoarticular';
          
          est.categories[cat] = (est.categories[cat] || 0) + 1;
        });
      }
    });

    const sortedMonths = Array.from(monthsSet).sort();
    const sortedRows = Object.values(establishmentsMap).sort((a, b) => b.totalExams - a.totalExams);

    return {
      columns: sortedMonths,
      rows: sortedRows,
      grandTotal: sortedRows.reduce((sum, r) => sum + r.totalExams, 0)
    };
  }, [filteredData]);

  // Exam Classification & Frequency
  const examCategories = useMemo(() => {
    const counts = {
      brain_neck: { label: 'Cerebral, Facial y Cuello', count: 0, list: {} },
      body_chest: { label: 'Abdomen, Pelvis y Tórax', count: 0, list: {} },
      angio: { label: 'Angiotomografías (Angio-TAC)', count: 0, list: {} },
      spine_musculoskeletal: { label: 'Osteoarticular y Columna', count: 0, list: {} }
    };

    filteredData.forEach(r => {
      r.examsList.forEach(exam => {
        const p = exam.toLowerCase();
        let cat = null;

        if (p.includes('angio')) {
          cat = 'angio';
        } else if (p.includes('cráneo') || p.includes('craneo') || p.includes('encefál') || p.includes('encefal') || p.includes('hipotálamo') || p.includes('hipofisis') || p.includes('fosa posterior') || p.includes('temporal') || p.includes('oído') || p.includes('oido') || p.includes('órbita') || p.includes('orbita') || p.includes('maxilofacial') || p.includes('cuello') || p.includes('partes blandas')) {
          cat = 'brain_neck';
        } else if (p.includes('abdomen') || p.includes('pelvis') || p.includes('tórax') || p.includes('torax') || p.includes('pielografía') || p.includes('pielografia') || p.includes('urografía') || p.includes('urografia') || p.includes('colonoscopía') || p.includes('enterografía') || p.includes('enterografia')) {
          cat = 'body_chest';
        } else if (p.includes('columna') || p.includes('cervical') || p.includes('dorsal') || p.includes('lumbar') || p.includes('musculoesquelética') || p.includes('musculoesqueltica') || p.includes('articulación') || p.includes('rodilla') || p.includes('pie') || p.includes('tobillo') || p.includes('hombro') || p.includes('codo') || p.includes('mano')) {
          cat = 'spine_musculoskeletal';
        }

        if (cat) {
          counts[cat].count++;
          counts[cat].list[exam] = (counts[cat].list[exam] || 0) + 1;
        }
      });
    });

    return counts;
  }, [filteredData]);

  // SECURE REM STATIC CALCULATION
  const remData = useMemo(() => {
    const isFonasa = (prev) => {
      if (!prev) return false;
      const p = String(prev).trim().toLowerCase();
      if (p === '1' || p === 'a' || p === 'b' || p === 'c' || p === 'd' || p === 'f') return true;
      if (p.includes('fonasa') || p.includes('fonaesa') || p.includes('fonarsa') || p.includes('fonsa')) return true;
      if (p.startsWith('f ') || p.startsWith('f-') || p === 'a' || p === 'b' || p === 'c' || p === 'd') return true;
      return false;
    };

    const isOperativo = (r) => {
      const modal = String(r.modalidad_de_atenci_n || '').trim().toLowerCase();
      return modal.includes('convenio') || modal.includes('operativo');
    };

    const aggregation = {};

    filteredData.forEach(r => {
      // In clinical REM statistics, we register only performed (attended) procedures
      if (r.estadoAtencion !== 'Se presentó') return;

      r.examsList.forEach(exam => {
        if (!aggregation[exam]) {
          aggregation[exam] = {
            name: exam,
            beneficiarios: 0,
            noBeneficiarios: 0,
            atencionCerrada: 0,
            atencionAbierta: 0,
            urgencia: 0,
            convenios: 0,
            operativos: 0,
            compras: 0,
            total: 0
          };
        }

        const item = aggregation[exam];
        item.total++;

        if (isFonasa(r.bdup_prevision)) {
          item.beneficiarios++;
        } else {
          item.noBeneficiarios++;
        }

        if (r.procedencia_de_derivaci_n === 'Atención Cerrada') {
          item.atencionCerrada++;
        } else if (r.procedencia_de_derivaci_n === 'Atención Abierta') {
          item.atencionAbierta++;
        } else if (r.procedencia_de_derivaci_n === 'Urgencia') {
          item.urgencia++;
        }

        const modStr = String(r.modalidad_de_atenci_n || '').toLowerCase();
        if (modStr.includes('convenio')) {
          item.convenios++;
        } else if (modStr.includes('operativo') || modStr.includes('ronda') || modStr.includes('terreno') || modStr.includes('campaña')) {
          item.operativos++;
        } else if (modStr.includes('compra') || modStr.includes('licitaci')) {
          item.compras++;
        }
      });
    });

    return Object.values(aggregation).sort((a, b) => b.total - a.total);
  }, [filteredData]);

  // Paginated REM rows
  const paginatedRemData = useMemo(() => {
    const startIdx = (remPage - 1) * itemsPerPage;
    return remData.slice(startIdx, startIdx + itemsPerPage);
  }, [remData, remPage]);

  const totalRemPages = Math.ceil(remData.length / itemsPerPage);

  const toggleEstablishment = (name) => {
    setExpandedEstablishments(prev => ({
      ...prev,
      [name]: !prev[name]
    }));
  };

  return (
    <div className="radiology-portal">
      {/* Header Panel - Neon Purple style matching light theme layout */}
      <header className="portal-header neon-purple">
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <button className="circle-back-btn purple-back" onClick={onBack} title="Volver al portal estratégico">
            <ArrowLeft size={22} />
          </button>
          <div>
            <div className="header-badges">
              <span className="update-badge purple-update">📅 Carga Semanal: {lastUpdated}</span>
            </div>
            <h1 className="portal-title text-glow-purple">Producción de TAC</h1>
            <p className="portal-subtitle">Monitoreo de Tomografía Axial Computarizada y derivaciones • Villarrica</p>
          </div>
        </div>
      </header>

      {/* Tabs Menu - Purple Variant */}
      <div className="portal-tabs purple-tabs">
        <button className={`portal-tab ${activeTab === 'summary' ? 'active' : ''}`} onClick={() => { setActiveTab('summary'); setRemPage(1); }}>
          <Activity size={18} /> Resumen de Capacidad
        </button>
        <button className={`portal-tab ${activeTab === 'pivot' ? 'active' : ''}`} onClick={() => { setActiveTab('pivot'); setRemPage(1); }}>
          <Layers size={18} /> Matriz de Derivaciones
        </button>
        <button className={`portal-tab ${activeTab === 'classification' ? 'active' : ''}`} onClick={() => { setActiveTab('classification'); setRemPage(1); }}>
          <Heart size={18} /> Clasificación de Exámenes
        </button>
        <button className={`portal-tab ${activeTab === 'rem' ? 'active' : ''}`} onClick={() => { setActiveTab('rem'); setRemPage(1); }}>
          <FileText size={18} /> Resumen Mensual (REM)
        </button>
      </div>

      <div className="portal-layout">
        {/* Collapsible Sidebar */}
        {sidebarCollapsed && (
          <button
            onClick={() => setSidebarCollapsed(false)}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 16px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #a855f7, #8b5cf6)',
              border: 'none',
              boxShadow: '0 4px 16px rgba(168,85,247,0.35)',
              cursor: 'pointer',
              color: 'white',
              flexShrink: 0,
              alignSelf: 'flex-start',
              marginTop: '4px',
              fontSize: '0.82rem',
              fontWeight: 700,
              letterSpacing: '0.3px',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap'
            }}
            title="Expandir panel de filtros"
            onMouseEnter={e => e.currentTarget.style.boxShadow = '0 6px 20px rgba(168,85,247,0.5)'}
            onMouseLeave={e => e.currentTarget.style.boxShadow = '0 4px 16px rgba(168,85,247,0.35)'}
          >
            <Filter size={14} />
            Filtros
            <ChevronRight size={14} />
          </button>
        )}
        <aside
          className={`portal-sidebar glass-card border-glow-purple`}
          style={{
            width: sidebarCollapsed ? '0px' : undefined,
            padding: sidebarCollapsed ? '0px' : undefined,
            opacity: sidebarCollapsed ? 0 : 1,
            overflow: sidebarCollapsed ? 'hidden' : 'visible',
            transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
            border: sidebarCollapsed ? 'none' : undefined,
            boxShadow: sidebarCollapsed ? 'none' : undefined,
            flexShrink: 0,
            marginRight: sidebarCollapsed ? '0px' : undefined
          }}
        >
          <div className="sidebar-section-title text-glow-purple" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Filter size={18} /> <span>Filtros Tomografía</span>
            </div>
            <button
              onClick={() => setSidebarCollapsed(true)}
              style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '6px' }}
              title="Colapsar filtros"
            >
              <ChevronLeft size={16} />
            </button>
          </div>


          <div className="filter-item" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label>DESDE</label>
              <input 
                type="date" 
                value={startDate} 
                onChange={(e) => { setStartDate(e.target.value); setPeriodPreset('custom'); }} 
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid rgba(168, 85, 247, 0.2)', background: 'rgba(255,255,255,0.02)', color: '#0f172a', fontSize: '0.8rem', outline: 'none' }}
              />
            </div>
            <div>
              <label>HASTA</label>
              <input 
                type="date" 
                value={endDate} 
                onChange={(e) => { setEndDate(e.target.value); setPeriodPreset('custom'); }} 
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid rgba(168, 85, 247, 0.2)', background: 'rgba(255,255,255,0.02)', color: '#0f172a', fontSize: '0.8rem', outline: 'none' }}
              />
            </div>
          </div>

          <div className="filter-item">
            <label>ORIGEN DEL PACIENTE</label>
            <MultiSelectSearch
              options={uniqueDropdowns.procedencias.map(p => ({ value: p, label: p }))}
              selectedValues={selectedProcedencia}
              onChange={setSelectedProcedencia}
              placeholder="Todas las procedencias"
              searchPlaceholder="Buscar procedencia..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>CENTRO DERIVADOR (ESTABLECIMIENTO)</label>
            <MultiSelectSearch
              options={uniqueDropdowns.establecimientos.map(e => ({ value: e, label: e }))}
              selectedValues={selectedEstablecimiento}
              onChange={setSelectedEstablecimiento}
              placeholder="Todos los centros de la red"
              searchPlaceholder="Buscar centro..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>GRUPO DE EDAD</label>
            <MultiSelectSearch
              options={[
                { value: 'Pediátrico (<15)', label: 'Pediátrico (Menores de 15)' },
                { value: 'Adulto (15-64)', label: 'Adulto (Entre 15 y 64 años)' },
                { value: 'Adulto Mayor (>=65)', label: 'Adulto Mayor (65 o más años)' },
              ]}
              selectedValues={selectedRangoEdad}
              onChange={setSelectedRangoEdad}
              placeholder="Todos los grupos"
              searchPlaceholder="Buscar grupo..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>ESTADO DE ASISTENCIA</label>
            <MultiSelectSearch
              options={[
                { value: 'Se presentó', label: 'Se presentó (Atendido)' },
                { value: 'No se presentó', label: 'No se presentó (NSP)' },
              ]}
              selectedValues={selectedEstadoAtencion}
              onChange={setSelectedEstadoAtencion}
              placeholder="Todos los estados"
              searchPlaceholder="Buscar estado..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>TECNÓLOGO MÉDICO</label>
            <MultiSelectSearch
              options={uniqueDropdowns.funcionarios.map(f => ({ value: f, label: f }))}
              selectedValues={selectedFuncionario}
              onChange={setSelectedFuncionario}
              placeholder="Todos los profesionales"
              searchPlaceholder="Buscar profesional..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>MODALIDAD DE ATENCIÓN</label>
            <MultiSelectSearch
              options={uniqueDropdowns.modalidades.map(m => ({ value: m, label: m }))}
              selectedValues={selectedModalidad}
              onChange={setSelectedModalidad}
              placeholder="Todas las modalidades"
              searchPlaceholder="Buscar modalidad..."
              minWidth="100%"
            />
          </div>

          <div className="filter-item">
            <label>BÚSQUEDA POR PRESTACIÓN</label>
            <div style={{ position: 'relative' }}>
              <input 
                type="text" 
                placeholder="Ej: Cráneo, Abdomen, Angio..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '12px 12px 12px 34px', borderRadius: '12px', border: '1.5px solid rgba(168, 85, 247, 0.15)', background: 'white', fontWeight: '600', color: '#1e293b', outline: 'none' }}
              />
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            </div>
          </div>

          <div className="sidebar-stats purple-stats">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontWeight: 600, fontSize: '0.8rem', color: 'rgba(0,0,0,0.4)' }}>Registros Filtrados</span>
              <span style={{ fontWeight: 800, color: '#a855f7' }}>{filteredData.length.toLocaleString()}</span>
            </div>
            <div className="sidebar-progress-bg" style={{ background: 'rgba(168, 85, 247, 0.1)' }}>
              <div className="sidebar-progress-fill" style={{ width: `${rawData.length > 0 ? (filteredData.length / rawData.length) * 100 : 0}%`, background: 'linear-gradient(90deg, #a855f7, #c084fc)' }}></div>
            </div>
            <p style={{ fontSize: '0.7rem', color: 'rgba(0,0,0,0.3)', marginTop: '6px' }}>
              De un universo total de {rawData.length.toLocaleString()} atenciones
            </p>
          </div>
        </aside>

        {/* Main Content Pane */}
        <main className="portal-content-pane">
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', gap: '15px' }}>
              <div className="purple-spinner"></div>
              <p style={{ color: 'rgba(0,0,0,0.5)', fontWeight: 700 }}>Procesando base de datos de tomografías (25,619 registros)...</p>
            </div>
          ) : error ? (
            <div style={{ padding: '40px', background: 'rgba(239, 68, 68, 0.05)', border: '1.5px dashed #ef4444', borderRadius: '20px', color: '#b91c1c', textAlign: 'center' }}>
              <AlertTriangle size={32} style={{ margin: '0 auto 10px auto' }} />
              <h4>Error al inicializar base de datos</h4>
              <p>{error}</p>
            </div>
          ) : (
            <>
              {selectedEstadoAtencion.includes('No se presentó') && stats.total === 0 && (
                <div style={{
                  background: 'rgba(168, 85, 247, 0.05)',
                  border: '1.5px dashed rgba(168, 85, 247, 0.4)',
                  borderRadius: '24px',
                  padding: '24px',
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px',
                  color: '#6b21a8'
                }}>
                  <div style={{
                    background: 'rgba(168, 85, 247, 0.1)',
                    minWidth: '48px',
                    width: '48px',
                    height: '48px',
                    borderRadius: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#a855f7'
                  }}>
                    <AlertTriangle size={24} />
                  </div>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <h4 style={{ fontWeight: 800, margin: 0, fontSize: '0.95rem' }}>Información sobre Ausentismo (NSP) en TAC</h4>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', opacity: 0.8, lineHeight: 1.5 }}>
                      Actualmente, la base de datos integrada de REDCap para el servicio de <strong>TAC</strong> registra un <strong>100% de asistencia</strong> ("Se presentó") para todas las atenciones agendadas en 2025 y 2026. Por lo tanto, al aplicar el filtro de "No se presentó", no existen registros que mostrar.
                    </p>
                  </div>
                  <button 
                    onClick={() => setSelectedEstadoAtencion([])}
                    style={{
                      background: 'linear-gradient(135deg, #a855f7, #8b5cf6)',
                      border: 'none',
                      color: 'white',
                      padding: '10px 20px',
                      borderRadius: '12px',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(168,85,247,0.2)'
                    }}
                  >
                    Restablecer Filtro
                  </button>
                </div>
              )}
              
              <AnimatePresence mode="wait">
                
                {/* Tab 1: Summary Panel */}
                {activeTab === 'summary' && (
                  <motion.div key="summary" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="tab-pane-layout">
                  {/* Grid KPIs */}
                  <div className="metrics-summary-bar">
                    {(() => {
                      const yoyTotal = getYoYStats('total');
                      const yoyExams = getYoYStats('totalExams');
                      const yoyUrgent = getYoYStats('urgentCount');
                      const yoyClosed = getYoYStats('closedCount');

                      return (
                        <>
                          <div className="metric-box glass-card border-purple">
                            <span className="m-label">TOTAL PROCEDIMIENTOS</span>
                            <h3 className="m-value" style={{ color: '#8b5cf6' }}>{stats.total.toLocaleString()}</h3>
                            <p className="m-desc">Atenciones/visitas agendadas</p>
                            <div className={`yoy-indicator ${yoyTotal.trend}`} style={{ fontSize: '0.74rem', fontWeight: '800', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px', color: yoyTotal.trend === 'positive' ? '#2e7d32' : (yoyTotal.trend === 'negative' ? '#c62828' : '#64748b') }}>
                              {yoyTotal.text}
                            </div>
                          </div>

                          <div className="metric-box glass-card border-violet">
                            <span className="m-label">PRODUCCIÓN REAL EXÁMENES</span>
                            <h3 className="m-value" style={{ color: '#a855f7' }}>{stats.totalExams.toLocaleString()}</h3>
                            <p className="m-desc">Exámenes en las 4 columnas</p>
                            <div className={`yoy-indicator ${yoyExams.trend}`} style={{ fontSize: '0.74rem', fontWeight: '800', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px', color: yoyExams.trend === 'positive' ? '#2e7d32' : (yoyExams.trend === 'negative' ? '#c62828' : '#64748b') }}>
                              {yoyExams.text}
                            </div>
                          </div>

                          <div className="metric-box glass-card border-pink">
                            <span className="m-label">URGENCIA DIRECTA</span>
                            <h3 className="m-value" style={{ color: '#ec4899' }}>{stats.urgentCount.toLocaleString()}</h3>
                            <p className="m-desc">Derivadas desde urgencia</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: '10px', background: 'rgba(236, 72, 153, 0.1)', color: '#ec4899' }}>
                                {stats.total > 0 ? ((stats.urgentCount / stats.total) * 100).toFixed(1) : 0}% de carga
                              </span>
                              <div className={`yoy-indicator ${yoyUrgent.trend}`} style={{ fontSize: '0.74rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '2px', color: yoyUrgent.trend === 'positive' ? '#2e7d32' : (yoyUrgent.trend === 'negative' ? '#c62828' : '#64748b') }}>
                                {yoyUrgent.text}
                              </div>
                            </div>
                          </div>

                          <div className="metric-box glass-card border-emerald">
                            <span className="m-label">ATENCIÓN CERRADA</span>
                            <h3 className="m-value" style={{ color: '#10b981' }}>{stats.closedCount.toLocaleString()}</h3>
                            <p className="m-desc">Hospitalizados Villarrica</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                              <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                                {stats.total > 0 ? ((stats.closedCount / stats.total) * 100).toFixed(1) : 0}% de carga
                              </span>
                              <div className={`yoy-indicator ${yoyClosed.trend}`} style={{ fontSize: '0.74rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '2px', color: yoyClosed.trend === 'positive' ? '#2e7d32' : (yoyClosed.trend === 'negative' ? '#c62828' : '#64748b') }}>
                                {yoyClosed.text}
                              </div>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Monthly Volume Curved Area Chart */}
                  <div className="glass-card chart-container border-glow-purple">
                    <div className="chart-header">
                      <div>
                        <h2 className="c-title text-glow-purple">Volumen Mensual de Escáner (TAC)</h2>
                        <p className="c-subtitle">Distribución secuencial de producción y tasa de inasistencia (NSP %)</p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <div className="legend-item"><span className="legend-color" style={{ background: 'linear-gradient(180deg, #8b5cf6, #c084fc)' }}></span> Producción Realizada</div>
                        <div className="legend-item"><span className="legend-color" style={{ background: '#b91c1c' }}></span> Tasa NSP (%)</div>
                      </div>
                    </div>

                    {monthlyChartData.length === 0 ? (
                      <div className="empty-chart">Sin datos disponibles en las fechas seleccionadas</div>
                    ) : (
                      <div style={{ overflowX: 'auto', width: '100%', marginTop: '20px' }}>
                        <div style={{ minWidth: monthlyChartData.length > 10 ? `${monthlyChartData.length * 80}px` : '100%', height: '240px', position: 'relative' }}>
                          <svg viewBox="0 0 1000 220" width="100%" height="100%" preserveAspectRatio="none" style={{ overflow: 'visible' }}>
                            {/* Gridlines */}
                            <line x1="0" y1="44" x2="1000" y2="44" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />
                            <line x1="0" y1="110" x2="1000" y2="110" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />
                            <line x1="0" y1="176" x2="1000" y2="176" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />
                            
                            <text x="5" y="38" fill="#94a3b8" fontSize="10" fontWeight="700">MAX VOL</text>
                            <text x="5" y="104" fill="#94a3b8" fontSize="10" fontWeight="700">50% VOL</text>
                            <text x="5" y="170" fill="#94a3b8" fontSize="10" fontWeight="700">20% VOL</text>

                            {(() => {
                              const step = 900 / Math.max(1, monthlyChartData.length - 1);
                              const points = monthlyChartData.map((d, i) => ({
                                x: 50 + i * step,
                                y: 190 - (d.total / maxChartVal) * 150,
                                label: d.label,
                                total: d.total,
                                nsp: d.nspRate
                              }));

                              const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                              const areaPath = points.length > 0 ? `${pathData} L ${points[points.length - 1].x} 190 L ${points[0].x} 190 Z` : '';

                              const nspPoints = points.map(p => ({
                                x: p.x,
                                y: 190 - (p.nsp / 100) * 150
                              }));
                              const nspPathData = nspPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

                              return (
                                <React.Fragment>
                                  {/* Area Fill */}
                                  {areaPath && <path d={areaPath} fill="url(#tacAreaGrad)" opacity="0.15" />}
                                  
                                  {/* Production Line */}
                                  {pathData && <path d={pathData} fill="none" stroke="#8b5cf6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 4px 8px rgba(139,92,246,0.3))' }} />}
                                  
                                  {/* NSP Line */}
                                  {nspPathData && <path d={nspPathData} fill="none" stroke="#b91c1c" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />}

                                  <defs>
                                    <linearGradient id="tacAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.8" />
                                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.0" />
                                    </linearGradient>
                                  </defs>

                                  {/* Hover nodes */}
                                  {points.map((p, i) => (
                                    <g key={i} className="chart-interactive-group" style={{ cursor: 'pointer' }}>
                                      <circle cx={p.x} cy={p.y} r="5" fill="#8b5cf6" stroke="#fff" strokeWidth="2" />
                                      <text x={p.x} y={p.y - 12} fill="#4c1d95" fontSize="9" fontWeight="800" textAnchor="middle">{p.total}</text>
                                      
                                      {p.nsp > 0 && (
                                        <g>
                                          <circle cx={nspPoints[i].x} cy={nspPoints[i].y} r="3" fill="#b91c1c" />
                                          <text x={nspPoints[i].x} y={nspPoints[i].y - 8} fill="#b91c1c" fontSize="8" fontWeight="700" textAnchor="middle">{p.nsp.toFixed(1)}%</text>
                                        </g>
                                      )}
                                      
                                      <text x={p.x} y="206" fill="#64748b" fontSize="9" fontWeight="700" textAnchor="middle">{p.label}</text>
                                    </g>
                                  ))}
                                </React.Fragment>
                              );
                            })()}
                          </svg>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Secondary Insights Grid */}
                  <div className="summary-bottom-row">
                    {/* NSP & lost capacity */}
                    <div className="glass-card bottom-card border-glow-purple">
                      <h3 className="bc-title" style={{ color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Clock size={18} style={{ color: '#8b5cf6' }} /> Impacto del Ausentismo (NSP)
                      </h3>
                      <div className="attendance-gauge" style={{ borderBottomColor: 'rgba(168, 85, 247, 0.1)' }}>
                        <div className="gauge-val" style={{ color: '#8b5cf6' }}>
                          {stats.nspPercent}% <span style={{ fontSize: '1rem', color: '#64748b' }}>inasistencia</span>
                        </div>
                      </div>
                      
                      <div className="bc-divider" />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Horas de Tomógrafo Perdidas</span>
                          <strong style={{ fontSize: '1.05rem', color: '#b91c1c' }}>{stats.totalHoursLost.toFixed(0)} hrs</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Centro con Mayor NSP</span>
                          <strong style={{ fontSize: '0.82rem', color: '#0f172a', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={stats.worstEstablishment}>
                            {stats.worstEstablishment}
                          </strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>Capacidad Perdida (Centro Crítico)</span>
                          <strong style={{ fontSize: '0.82rem', color: '#b91c1c' }}>{stats.worstHoursLost.toFixed(0)} hrs</strong>
                        </div>
                      </div>
                    </div>

                    {/* Worst derivative centre */}
                    <div className="glass-card bottom-card border-glow-pink" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', color: '#b91c1c' }}>
                        <AlertTriangle size={24} />
                        <h4 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>Foco Crítico de Derivación</h4>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: '1.6', marginBottom: '16px' }}>
                        El establecimiento derivador con mayor número absoluto de inasistencias en el tomógrafo (TAC):
                      </p>
                      <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.15)', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#b91c1c', margin: 0 }}>{stats.worstEstablishment}</h3>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.8rem' }}>
                          <span>Citas Perdidas (NSP):</span>
                          <strong style={{ color: '#0f172a' }}>{stats.worstCount} atenciones</strong>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.74rem', color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>
                        Se recomienda coordinar llamadas directas y confirmación automatizada para reducir la inasistencia.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Tab 2: Pivot Table Matrix */}
              {activeTab === 'pivot' && (
                <motion.div key="pivot" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="glass-card pivot-card border-glow-purple">
                  <div className="pivot-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
                    <div>
                      <h3 className="pivot-title" style={{ color: '#0f172a', margin: 0 }}>Matriz de Producción de TAC (Establecimiento vs Mes)</h3>
                      <p className="pivot-subtitle" style={{ color: '#64748b', marginTop: '4px' }}>
                        Muestra la sumatoria total de **exámenes realizados** (recorriendo las 4 columnas) por establecimiento derivador.
                      </p>
                    </div>
                    <span className="live-status" style={{ background: 'rgba(168, 85, 247, 0.08)', color: '#a855f7', fontSize: '0.78rem', fontWeight: 800, padding: '6px 14px', borderRadius: '12px' }}>
                      Total Exámenes: {pivotMatrix.grandTotal.toLocaleString()}
                    </span>
                  </div>

                  <div className="pivot-table-wrapper" style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                    <table className="pivot-table">
                      <thead>
                        <tr>
                          <th className="sticky-cell" style={{ textAlign: 'left', minWidth: '240px' }}>Establecimiento Derivador</th>
                          {pivotMatrix.columns.map(col => {
                            const parts = col.split('-');
                            const mNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                            return <th key={col}>{`${mNames[parseInt(parts[1], 10) - 1]} ${parts[0].substring(2)}`}</th>;
                          })}
                          <th style={{ color: '#a855f7' }}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pivotMatrix.rows.map(row => (
                          <React.Fragment key={row.name}>
                            <tr className="main-row" style={{ cursor: 'pointer' }} onClick={() => toggleEstablishment(row.name)}>
                              <td className="sticky-cell est-name-cell" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <ChevronRight size={14} style={{ transition: 'transform 0.2s', transform: expandedEstablishments[row.name] ? 'rotate(90deg)' : 'none', color: '#a855f7' }} />
                                {row.name}
                              </td>
                              {pivotMatrix.columns.map(col => (
                                <td key={col} className="data-cell">{(row.months[col] || 0).toLocaleString()}</td>
                              ))}
                              <td className="row-total-cell" style={{ fontWeight: 800, color: '#a855f7' }}>{row.totalExams.toLocaleString()}</td>
                            </tr>

                            {expandedEstablishments[row.name] && (
                              <tr className="sub-row">
                                <td colSpan={pivotMatrix.columns.length + 2} style={{ padding: '12px 24px' }}>
                                  <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#64748b' }}>Exámenes Distribuidos:</span>
                                    {Object.entries(row.categories).sort((a,b) => b[1] - a[1]).map(([cat, cnt]) => (
                                      <span key={cat} style={{ fontSize: '0.78rem', color: '#334155', background: 'rgba(0,0,0,0.04)', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>
                                        {cat}: <strong>{cnt.toLocaleString()}</strong>
                                      </span>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                      {pivotMatrix.rows.length > 0 && (
                        <tfoot>
                          <tr className="total-row" style={{ borderTop: '2px solid #a855f7' }}>
                            <td className="sticky-cell est-name-cell" style={{ fontWeight: 800 }}>Total General</td>
                            {pivotMatrix.columns.map(col => (
                              <td key={col} className="total-cell">
                                {pivotMatrix.rows.reduce((sum, r) => sum + (r.months[col] || 0), 0).toLocaleString()}
                              </td>
                            ))}
                            <td className="grand-total-cell" style={{ color: '#a855f7', fontWeight: 900 }}>
                              {pivotMatrix.grandTotal.toLocaleString()}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </motion.div>
              )}

              {/* Tab 3: Exam Classification */}
              {activeTab === 'classification' && (
                <motion.div key="classification" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="tab-pane-layout">
                  <div className="details-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                    {Object.entries(examCategories).map(([key, cat]) => {
                      const icons = {
                        brain_neck: <Layers size={24} style={{ color: '#8b5cf6' }} />,
                        body_chest: <Activity size={24} style={{ color: '#ec4899' }} />,
                        angio: <Heart size={24} style={{ color: '#ef4444' }} />,
                        spine_musculoskeletal: <Users size={24} style={{ color: '#10b981' }} />
                      };

                      const borderColors = {
                        brain_neck: 'border-glow-purple',
                        body_chest: 'border-glow-pink',
                        angio: 'border-glow-pink',
                        spine_musculoskeletal: 'border-glow-emerald'
                      };

                      const barColors = {
                        brain_neck: '#8b5cf6',
                        body_chest: '#ec4899',
                        angio: '#ef4444',
                        spine_musculoskeletal: '#10b981'
                      };

                      return (
                        <div key={key} className={`glass-card detail-sub-card ${borderColors[key]}`} style={{ padding: '24px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                            <h3 className="bc-title" style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#0f172a' }}>
                              {icons[key]} {cat.label}
                            </h3>
                            <span style={{ fontSize: '0.8rem', fontWeight: 800, padding: '4px 10px', borderRadius: '20px', background: 'rgba(0,0,0,0.04)' }}>
                              {cat.count.toLocaleString()}
                            </span>
                          </div>
                          <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0 0 16px 0', lineHeight: '1.4' }}>
                            Distribución de tomografías en la red del hospital Villarrica.
                          </p>

                          <div className="bc-divider" style={{ margin: '12px 0' }} />
                          
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '180px', overflowY: 'auto', paddingRight: '4px' }}>
                            {Object.entries(cat.list).sort((a,b) => b[1] - a[1]).slice(0, 5).map(([proc, cnt]) => {
                              const share = cat.count > 0 ? (cnt / cat.count) * 100 : 0;
                              return (
                                <div key={proc} style={{ fontSize: '0.74rem', color: '#334155' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: 600 }}>
                                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '200px' }} title={proc}>
                                      {proc}
                                    </span>
                                    <span>{cnt.toLocaleString()}</span>
                                  </div>
                                  <div className="t-bar-bg" style={{ height: '4px' }}>
                                    <div className="t-bar-fill" style={{ width: `${share}%`, background: barColors[key] }}></div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* Tab 4: REM Statistics Table */}
              {activeTab === 'rem' && (
                <motion.div key="rem" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="glass-card border-glow-purple" style={{ padding: '30px' }}>
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px' }}>
                      <div>
                        <h3 className="pivot-title" style={{ color: '#0f172a', margin: 0 }}>Resumen Estadístico Mensual (REM) - Tomografía</h3>
                        <p className="pivot-subtitle" style={{ color: '#64748b', marginTop: '4px' }}>
                          Consolidado de prestaciones realizadas según previsión, procedencia clínica y convenios operativos.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pivot-table-wrapper" style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                    <table className="pivot-table">
                      <thead>
                        <tr>
                          <th className="sticky-cell" style={{ textAlign: 'left', minWidth: '280px' }}>Tipo de Tomografía Realizada</th>
                          <th>Beneficiarios (FONASA)</th>
                          <th>No Beneficiarios</th>
                          <th>Atención Cerrada</th>
                          <th>Atención Abierta</th>
                          <th>Urgencia</th>
                          <th style={{ background: 'rgba(14, 116, 144, 0.05)', color: '#0e7490', fontWeight: 800 }}>Convenios<div style={{ fontSize: '0.62rem', fontWeight: 600, opacity: 0.8 }}>Prod. Intrahospital</div></th>
                          <th style={{ background: 'rgba(168, 85, 247, 0.05)', color: '#a855f7', fontWeight: 800 }}>Operativo</th>
                          <th style={{ background: 'rgba(180, 83, 9, 0.05)', color: '#b45309', fontWeight: 800 }}>Compras Realizadas</th>
                          <th style={{ background: 'rgba(139, 92, 246, 0.04)', color: '#8b5cf6', fontWeight: 800 }}>Total Realizado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedRemData.length === 0 ? (
                          <tr>
                            <td colSpan={10} style={{ textAlign: 'center', padding: '50px', color: '#64748b', fontSize: '0.9rem', fontWeight: 600 }}>
                              No hay tomografías realizadas registradas para los filtros seleccionados.
                            </td>
                          </tr>
                        ) : (
                          paginatedRemData.map(row => (
                            <tr key={row.name} className="main-row">
                              <td className="sticky-cell est-name-cell" style={{ textAlign: 'left', fontWeight: 700, fontSize: '0.8rem', color: '#0f172a' }}>
                                📋 {row.name}
                              </td>
                              <td className="data-cell">{row.beneficiarios.toLocaleString()}</td>
                              <td className="data-cell">{row.noBeneficiarios.toLocaleString()}</td>
                              <td className="data-cell">{row.atencionCerrada.toLocaleString()}</td>
                              <td className="data-cell">{row.atencionAbierta.toLocaleString()}</td>
                              <td className="data-cell">{row.urgencia.toLocaleString()}</td>
                              <td className="data-cell" style={{ fontWeight: 800, color: '#0e7490', background: 'rgba(14, 116, 144, 0.02)' }}>
                                {row.convenios.toLocaleString()}
                              </td>
                              <td className="data-cell" style={{ fontWeight: 800, color: '#a855f7', background: 'rgba(168, 85, 247, 0.02)' }}>
                                {row.operativos.toLocaleString()}
                              </td>
                              <td className="data-cell" style={{ fontWeight: 800, color: '#b45309', background: 'rgba(180, 83, 9, 0.02)' }}>
                                {row.compras.toLocaleString()}
                              </td>
                              <td className="row-total-cell" style={{ fontWeight: 800, background: 'rgba(139, 92, 246, 0.02)' }}>
                                {row.total.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {remData.length > 0 && (
                        <tfoot>
                          <tr className="total-row">
                            <td className="sticky-cell est-name-cell" style={{ textAlign: 'left', fontWeight: 900 }}>Total General</td>
                            <td className="total-cell" style={{ fontWeight: 800 }}>
                              {remData.reduce((sum, r) => sum + r.beneficiarios, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 800 }}>
                              {remData.reduce((sum, r) => sum + r.noBeneficiarios, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 800 }}>
                              {remData.reduce((sum, r) => sum + r.atencionCerrada, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 800 }}>
                              {remData.reduce((sum, r) => sum + r.atencionAbierta, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 800 }}>
                              {remData.reduce((sum, r) => sum + r.urgencia, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 900, color: '#0e7490', background: 'rgba(14, 116, 144, 0.04)' }}>
                              {remData.reduce((sum, r) => sum + r.convenios, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 900, color: '#a855f7', background: 'rgba(168, 85, 247, 0.04)' }}>
                              {remData.reduce((sum, r) => sum + r.operativos, 0).toLocaleString()}
                            </td>
                            <td className="total-cell" style={{ fontWeight: 900, color: '#b45309', background: 'rgba(180, 83, 9, 0.04)' }}>
                              {remData.reduce((sum, r) => sum + r.compras, 0).toLocaleString()}
                            </td>
                            <td className="grand-total-cell" style={{ fontWeight: 900, color: '#8b5cf6', background: 'rgba(139, 92, 246, 0.05)' }}>
                              {remData.reduce((sum, r) => sum + r.total, 0).toLocaleString()}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>

                  {/* Pagination Controls */}
                  {totalRemPages > 1 && (
                    <div className="table-pagination-nav">
                      <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        Página <strong>{remPage}</strong> de {totalRemPages}
                      </span>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={() => setRemPage(p => Math.max(p - 1, 1))} disabled={remPage === 1}>
                          Anterior
                        </button>
                        <button onClick={() => setRemPage(p => Math.min(p + 1, totalRemPages))} disabled={remPage === totalRemPages}>
                          Siguiente
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Operativos Highlights Card */}
                  <div style={{ marginTop: '24px', display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                    <div className="glass-card border-glow-purple" style={{ padding: '20px', flex: 1, minWidth: '280px', display: 'flex', alignItems: 'center', gap: '18px', background: 'rgba(168, 85, 247, 0.02)' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(168, 85, 247, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a855f7', flexShrink: 0 }}>
                        <Layers size={24} />
                      </div>
                      <div>
                        <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#a855f7', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          Tomografías por Convenio
                        </span>
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#475569', lineHeight: '1.4' }}>
                          Se identificaron <strong style={{ color: '#a855f7', fontSize: '0.95rem', fontWeight: 900 }}>{remData.reduce((sum, r) => sum + r.operativos, 0).toLocaleString()} exámenes</strong> en convenios de integración de la red y operativos especiales de reducción de listas.
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            </>
          )}
        </main>
      </div>

      {/* Styled JSX block - Neon Purple Light Theme Edition */}
      <style dangerouslySetInnerHTML={{ __html: `
        .radiology-portal {
          font-family: 'Inter', sans-serif;
          animation: fadeIn 0.4s ease;
          color: #1e293b;
        }

        /* Header Styles */
        .portal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 40px;
          flex-wrap: wrap;
          gap: 20px;
          padding-bottom: 24px;
          border-bottom: 1.5px solid rgba(168, 85, 247, 0.1);
        }

        .portal-title {
          font-size: 2.5rem;
          font-weight: 900;
          letter-spacing: -1px;
          line-height: 1.1;
          color: #0f172a;
        }

        .portal-subtitle {
          color: #64748b;
          font-size: 0.95rem;
          margin-top: 4px;
        }

        .circle-back-btn {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          border: 1px solid rgba(168, 85, 247, 0.2);
          background: white;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #8b5cf6;
          transition: all 0.2s;
          box-shadow: 0 10px 20px rgba(0,0,0,0.03);
        }

        .circle-back-btn:hover {
          background: rgba(168, 85, 247, 0.05);
          transform: translateX(-3px);
          box-shadow: 0 0 15px rgba(168, 85, 247, 0.2);
        }

        .header-badges {
          display: flex;
          gap: 10px;
          margin-bottom: 8px;
          flex-wrap: wrap;
        }

        .live-status {
          background: rgba(168, 85, 247, 0.1);
          color: #8b5cf6;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 4px 12px;
          border-radius: 20px;
          display: flex;
          align-items: center;
          gap: 6px;
          text-transform: uppercase;
        }

        .pulse-dot {
          width: 6px;
          height: 6px;
          background: #8b5cf6;
          border-radius: 50%;
          animation: pulse-ring 1.8s infinite;
        }

        @keyframes pulse-ring {
          0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(168, 85, 247, 0.7); }
          70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(168, 85, 247, 0); }
          100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(168, 85, 247, 0); }
        }

        .api-badge {
          background: rgba(168, 85, 247, 0.08);
          color: #8b5cf6;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 4px 12px;
          border-radius: 20px;
          text-transform: uppercase;
        }

        .update-badge {
          background: rgba(236, 72, 153, 0.08);
          color: #ec4899;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 4px 12px;
          border-radius: 20px;
        }

        /* Tabs Menu */
        .portal-tabs {
          display: flex;
          gap: 8px;
          margin-bottom: 40px;
          border-bottom: 1.5px solid rgba(168, 85, 247, 0.1);
          padding-bottom: 12px;
          overflow-x: auto;
        }

        .portal-tab {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          background: none;
          border: none;
          font-size: 0.95rem;
          font-weight: 700;
          color: #64748b;
          cursor: pointer;
          border-radius: 10px;
          transition: all 0.2s;
          white-space: nowrap;
        }

        .portal-tab:hover {
          color: #8b5cf6;
          background: rgba(168, 85, 247, 0.03);
        }

        .portal-tab.active {
          color: #8b5cf6;
          border-bottom: 3.5px solid #8b5cf6;
          background: rgba(168, 85, 247, 0.05);
          border-radius: 10px 10px 0 0;
        }

        /* Layout Grid */
        .portal-layout {
          display: grid;
          grid-template-columns: 320px 1fr;
          gap: 30px;
          align-items: start;
        }

        @media (max-width: 1024px) {
          .portal-layout {
            grid-template-columns: 1fr;
          }
        }

        /* Glass Cards */
        .glass-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border-radius: 24px;
          border: 1px solid rgba(255, 255, 255, 0.5);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.03);
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .border-glow-purple {
          border: 1px solid rgba(168, 85, 247, 0.2) !important;
          box-shadow: 0 8px 32px 0 rgba(168, 85, 247, 0.03) !important;
        }

        .border-glow-pink {
          border: 1px solid rgba(236, 72, 153, 0.2) !important;
          box-shadow: 0 8px 32px 0 rgba(236, 72, 153, 0.03) !important;
        }

        .border-glow-emerald {
          border: 1px solid rgba(16, 185, 129, 0.2) !important;
          box-shadow: 0 8px 32px 0 rgba(16, 185, 129, 0.03) !important;
        }

        .metric-box.border-purple {
          border: 1px solid rgba(139, 92, 246, 0.2) !important;
          border-left: 6px solid #8b5cf6 !important;
          box-shadow: 0 8px 32px 0 rgba(139, 92, 246, 0.03) !important;
        }

        .metric-box.border-violet {
          border: 1px solid rgba(168, 85, 247, 0.2) !important;
          border-left: 6px solid #a855f7 !important;
          box-shadow: 0 8px 32px 0 rgba(168, 85, 247, 0.03) !important;
        }

        .metric-box.border-pink {
          border: 1px solid rgba(236, 72, 153, 0.2) !important;
          border-left: 6px solid #ec4899 !important;
          box-shadow: 0 8px 32px 0 rgba(236, 72, 153, 0.03) !important;
        }

        .metric-box.border-emerald {
          border: 1px solid rgba(16, 185, 129, 0.2) !important;
          border-left: 6px solid #10b981 !important;
          box-shadow: 0 8px 32px 0 rgba(16, 185, 129, 0.03) !important;
        }

        /* Sidebar Styling */
        .portal-sidebar {
          padding: 30px;
        }

        .sidebar-section-title {
          display: flex;
          align-items: center;
          gap: 10px;
          font-weight: 800;
          font-size: 1rem;
          color: #0f172a;
          margin-bottom: 24px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .filter-item {
          margin-bottom: 20px;
        }

        .filter-item label {
          display: block;
          font-size: 0.72rem;
          font-weight: 800;
          color: #94a3b8;
          margin-bottom: 8px;
          letter-spacing: 0.5px;
        }

        .filter-item select {
          width: 100%;
          padding: 12px;
          border-radius: 12px;
          border: 1.5px solid rgba(168, 85, 247, 0.15);
          background: white;
          font-weight: 600;
          color: #1e293b;
          outline: none;
          transition: all 0.2s;
        }

        .filter-item select:focus {
          border-color: #8b5cf6;
          box-shadow: 0 0 0 3px rgba(168, 85, 247, 0.1);
        }

        .sidebar-stats {
          margin-top: 30px;
          padding-top: 24px;
          border-top: 1.5px solid rgba(168, 85, 247, 0.1);
        }

        .sidebar-progress-bg {
          height: 6px;
          background: rgba(168, 85, 247, 0.08);
          border-radius: 3px;
          overflow: hidden;
        }

        .sidebar-progress-fill {
          height: 100%;
          transition: width 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .portal-content-pane {
          min-width: 0;
        }

        .tab-pane-layout {
          display: flex;
          flex-direction: column;
          gap: 30px;
        }

        /* KPIs Summary Bar */
        .metrics-summary-bar {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
        }

        .metric-box {
          padding: 24px;
          display: flex;
          flex-direction: column;
        }

        .m-label {
          font-size: 0.72rem;
          font-weight: 800;
          color: #94a3b8;
          letter-spacing: 0.5px;
        }

        .m-value {
          font-size: 2rem;
          font-weight: 900;
          margin: 8px 0 4px 0;
          letter-spacing: -0.5px;
        }

        .m-desc {
          font-size: 0.8rem;
          color: #64748b;
        }

        /* Chart Styling */
        .chart-container {
          padding: 30px;
        }

        .chart-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 15px;
          margin-bottom: 20px;
        }

        .c-title {
          font-size: 1.4rem;
          font-weight: 800;
        }

        .c-subtitle {
          font-size: 0.85rem;
          color: #64748b;
          margin-top: 4px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.8rem;
          font-weight: 700;
          color: #64748b;
        }

        .legend-color {
          width: 12px;
          height: 12px;
          border-radius: 3px;
        }

        .empty-chart {
          height: 240px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #94a3b8;
          font-size: 0.95rem;
          border: 1.5px dashed rgba(168, 85, 247, 0.2);
          border-radius: 20px;
        }

        /* Bottom rows */
        .summary-bottom-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 30px;
        }

        .bottom-card {
          padding: 30px;
        }

        .bc-title {
          font-size: 1.1rem;
          font-weight: 800;
          margin-bottom: 20px;
        }

        .bc-divider {
          height: 1px;
          background: rgba(0,0,0,0.05);
          margin: 20px 0;
        }

        .attendance-gauge {
          padding-bottom: 20px;
          border-bottom: 1.5px solid rgba(0,0,0,0.04);
          margin-bottom: 20px;
          text-align: center;
        }

        .gauge-val {
          font-size: 1.8rem;
          font-weight: 900;
        }

        .tamizaje-item {
          margin-bottom: 14px;
        }

        .t-info {
          display: flex;
          justify-content: space-between;
          font-size: 0.8rem;
          font-weight: 700;
          margin-bottom: 6px;
        }

        .t-bar-bg {
          height: 6px;
          background: rgba(0,0,0,0.04);
          border-radius: 3px;
          overflow: hidden;
        }

        .t-bar-fill {
          height: 100%;
          border-radius: 3px;
        }

        /* Pivot Matrix Tab styling */
        .pivot-card {
          padding: 30px;
        }

        .pivot-header {
          margin-bottom: 30px;
        }

        .pivot-title {
          font-size: 1.4rem;
          font-weight: 800;
        }

        .pivot-subtitle {
          font-size: 0.85rem;
          color: #64748b;
          margin-top: 4px;
        }

        .pivot-table-wrapper {
          overflow-x: auto;
          border-radius: 16px;
          border: 1px solid rgba(0,0,0,0.06);
          box-shadow: 0 4px 12px rgba(0,0,0,0.01);
        }

        .pivot-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.82rem;
        }

        .pivot-table th, .pivot-table td {
          padding: 12px 16px;
          text-align: right;
          border-bottom: 1px solid rgba(0,0,0,0.04);
          font-weight: 600;
        }

        .pivot-table th {
          background: #f8fafc;
          color: #475569;
          font-weight: 700;
        }

        .pivot-table th.sticky-cell, .pivot-table td.sticky-cell {
          position: sticky;
          left: 0;
          text-align: left;
          z-index: 10;
          font-weight: 700;
        }

        .pivot-table th.sticky-cell {
          background: #f8fafc;
        }

        .pivot-table td.sticky-cell {
          background: white;
          color: #0f172a;
          cursor: pointer;
          transition: all 0.2s;
        }

        .pivot-table tr:hover td.sticky-cell {
          background: #f8fafc;
        }

        .pivot-table td.data-cell {
          font-family: 'SF Mono', Courier, monospace;
          font-weight: 700;
        }

        .pivot-table tr.main-row:hover {
          background: rgba(0,0,0,0.01);
        }

        .pivot-table tr.sub-row {
          background: rgba(248, 250, 252, 0.5);
        }

        .pivot-table tr.sub-row td {
          padding: 8px 16px;
          color: #64748b;
        }

        .pivot-table tr.total-row td {
          background: #f8fafc;
          font-weight: 800;
          border-top: 2px solid rgba(168, 85, 247, 0.2);
        }

        .pivot-table td.grand-total-cell {
          background: rgba(168, 85, 247, 0.05) !important;
          font-family: 'SF Mono', Courier, monospace;
        }

        /* Detail tab classification grids */
        .details-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
          gap: 30px;
        }

        .detail-sub-card {
          border-radius: 24px;
        }

        .table-pagination-nav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 30px;
          padding-top: 20px;
          border-top: 1.5px solid rgba(168, 85, 247, 0.1);
        }

        .table-pagination-nav button {
          padding: 10px 20px;
          border-radius: 12px;
          border: 1px solid rgba(168, 85, 247, 0.2);
          background: white;
          font-weight: 700;
          color: #8b5cf6;
          cursor: pointer;
          transition: all 0.2s;
        }

        .table-pagination-nav button:hover:not(:disabled) {
          background: rgba(168, 85, 247, 0.05);
          box-shadow: 0 0 10px rgba(168, 85, 247, 0.1);
        }

        .table-pagination-nav button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        /* Spinner keyframe */
        .purple-spinner {
          border: 4px solid rgba(168, 85, 247, 0.1);
          border-top: 4px solid #8b5cf6;
          border-radius: 50%;
          width: 50px;
          height: 50px;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      ` }} />
    </div>
  );
}
