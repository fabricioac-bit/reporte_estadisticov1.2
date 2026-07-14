'use client';

import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import NavbarUpper from '@/components/layout/NavbarUpper';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Search,
  ClipboardList,
  CheckCircle2,
  Ban,
  BarChart3,
  Table2,
  FileText,
  FileSpreadsheet,
  AlertTriangle,
  Users,
  Stethoscope,
  Filter,
  X,
} from 'lucide-react';
import { Workbook } from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface IndicadoresConsultaExterna {
  CitasTotales: number;
  CitasAtendidas: number;
  CitasPseudoatendidas: number;
  CitasNoAtendidos: number;
  CitasEliminadas: number;
}

interface EvolucionMensual {
  mes: string;
  atendidas: number;
  desiertas: number;
  eliminadas: number;
}

interface EspecialidadTop {
  Especialidad: string;
  Eliminadas: number;
  SinAtender: number;
  TotalCitas: number;
}

interface DiagnosticoTop {
  EspecialidadMedico: string;
  CodigoCIE2004: string;
  Descripcion: string;
  Frecuencia: number;
}

interface DepartamentoFiltro {
  IdDepartamento: number;
  Nombre: string;
}

interface EspecialidadFiltro {
  IdEspecialidad: number;
  Nombre: string;
  IdDepartamento: number;
}

interface TiemposData {
  indicadores: IndicadoresConsultaExterna;
  evolucion: EvolucionMensual[];
  topEliminadas: EspecialidadTop[];
  topSinAtender: EspecialidadTop[];
  topDiagnosticos: DiagnosticoTop[];
  departamentos: DepartamentoFiltro[];
  especialidades: EspecialidadFiltro[];
  todoEliminadas?: EspecialidadTop[];
  todoSinAtender?: EspecialidadTop[];
}

type TabActivo = 'eliminadas' | 'ausentes' | 'diagnosticos';

const hoy = new Date();
const primerDiaMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
const formatoFecha = (d: Date) => d.toISOString().split('T')[0];

export default function TiemposPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fechaInicio, setFechaInicio] = useState(formatoFecha(primerDiaMes));
  const [fechaFin, setFechaFin] = useState(formatoFecha(hoy));
  const [data, setData] = useState<TiemposData | null>(null);
  const [vistaActiva, setVistaActiva] = useState<'graficos' | 'tablas'>('graficos');
  const [tabActivo, setTabActivo] = useState<TabActivo>('eliminadas');

  const [departamentoSeleccionado, setDepartamentoSeleccionado] = useState<number | null>(null);
  const [especialidadSeleccionada, setEspecialidadSeleccionada] = useState<number | null>(null);
  const [especialidadesFiltradas, setEspecialidadesFiltradas] = useState<EspecialidadFiltro[]>([]);
  const [loadingDiagnosticos, setLoadingDiagnosticos] = useState(false);

  const tablaRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/tiempos-consulta-externa', {
        params: { fechaInicio, fechaFin },
      });
      if (res.data.success) {
        setData(res.data.data);
        setEspecialidadesFiltradas(res.data.data.especialidades || []);
      } else {
        setError(res.data.mensaje || 'No se pudo cargar los indicadores.');
      }
    } catch (err: any) {
      console.error('Error al cargar indicadores:', err);
      setError(err.response?.data?.mensaje || 'Error al cargar indicadores.');
    } finally {
      setLoading(false);
    }
  };

  const loadDiagnosticos = async (especialidadId?: number) => {
    if (!especialidadId) return;
    setLoadingDiagnosticos(true);
    try {
      const res = await axios.get('/api/tiempos-consulta-externa', {
        params: {
          fechaInicio,
          fechaFin,
          tipo: 'diagnosticos',
          especialidadId,
        },
      });
      if (res.data.success && data) {
        setData({
          ...data,
          topDiagnosticos: Array.isArray(res.data.data) ? res.data.data : [],
        });
      }
    } catch (err) {
      console.error('Error al cargar diagnosticos:', err);
    } finally {
      setLoadingDiagnosticos(false);
    }
  };

  const handleDepartamentoChange = (departamentoId: number | null) => {
    setDepartamentoSeleccionado(departamentoId);
    setEspecialidadSeleccionada(null);
    if (data) {
      if (departamentoId) {
        setEspecialidadesFiltradas(
          data.especialidades.filter((esp) => esp.IdDepartamento === departamentoId)
        );
      } else {
        setEspecialidadesFiltradas(data.especialidades);
      }
      setData({
        ...data,
        topDiagnosticos: [],
      });
    }
  };

  const handleEspecialidadChange = (especialidadId: number | null) => {
    setEspecialidadSeleccionada(especialidadId);
    if (especialidadId) {
      loadDiagnosticos(especialidadId);
    } else if (data) {
      setData({
        ...data,
        topDiagnosticos: [],
      });
    }
  };

  const handleLimpiarFiltros = () => {
    setDepartamentoSeleccionado(null);
    setEspecialidadSeleccionada(null);
    if (data) {
      setEspecialidadesFiltradas(data.especialidades);
      setData({
        ...data,
        topDiagnosticos: [],
      });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const topEliminadasOrdenado = [...(data?.topEliminadas ?? [])].sort((a, b) => b.Eliminadas - a.Eliminadas);
  const topSinAtenderOrdenado = [...(data?.topSinAtender ?? [])].sort((a, b) => b.SinAtender - a.SinAtender);

  const exportarPDF = () => {
    if (!data) return;
    const doc = new jsPDF('portrait', 'mm', 'a4');

    // KPIs
    doc.setFontSize(14);
    doc.setTextColor(29, 78, 216);
    doc.text('INDICADORES DE CONSULTA EXTERNA', 14, 12);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Período: ${fechaInicio} al ${fechaFin}`, 14, 18);

    const kpiHeaders = ['Indicador', 'Valor'];
    const kpiRows = [
      ['Citas Totales', data.indicadores.CitasTotales],
      ['Atendidos Reales', data.indicadores.CitasAtendidas],
      ['Pseudoatendidos', data.indicadores.CitasPseudoatendidas],
      ['No Atendidos', data.indicadores.CitasNoAtendidos],
      ['Eliminadas', data.indicadores.CitasEliminadas],
    ];

    autoTable(doc, {
      head: [kpiHeaders],
      body: kpiRows,
      startY: 22,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    let finalY = (doc as any).lastAutoTable.finalY + 6;

    // Tabla según tab activo
    if (tabActivo === 'eliminadas') {
      doc.setFontSize(11);
      doc.setTextColor(220, 38, 38);
      doc.text('Especialidades que más eliminaron', 14, finalY);
      finalY += 5;

      const headers = ['#', 'Especialidad', 'Eliminadas', 'Total Citas'];
      const rows = topEliminadasOrdenado.map((item, i) => [i + 1, item.Especialidad, item.Eliminadas, item.TotalCitas]);

      autoTable(doc, {
        head: [headers],
        body: rows,
        startY: finalY,
        styles: { fontSize: 7 },
        headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold' },
        margin: { left: 14, right: 14 },
      });
    }

    if (tabActivo === 'ausentes') {
      doc.setFontSize(11);
      doc.setTextColor(217, 119, 6);
      doc.text('Especialidades con más citas ausentes', 14, finalY);
      finalY += 5;

      const headers = ['#', 'Especialidad', 'Ausentes', 'Total Citas'];
      const rows = topSinAtenderOrdenado.map((item, i) => [i + 1, item.Especialidad, item.SinAtender, item.TotalCitas]);

      autoTable(doc, {
        head: [headers],
        body: rows,
        startY: finalY,
        styles: { fontSize: 7 },
        headStyles: { fillColor: [217, 119, 6], textColor: 255, fontStyle: 'bold' },
        margin: { left: 14, right: 14 },
      });
    }

    if (tabActivo === 'diagnosticos' && especialidadSeleccionada && data.topDiagnosticos?.length > 0) {
      doc.setFontSize(11);
      doc.setTextColor(37, 99, 235);
      doc.text('Top 5 Diagnósticos por Especialidad', 14, finalY);
      finalY += 5;

      const headers = ['CIE-10', 'Diagnóstico', 'Frec.'];
      const rows = data.topDiagnosticos.map(item => [item.CodigoCIE2004, item.Descripcion, item.Frecuencia]);

      autoTable(doc, {
        head: [headers],
        body: rows,
        startY: finalY,
        styles: { fontSize: 7 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
        margin: { left: 14, right: 14 },
      });
    }

    doc.save(`Indicadores_CE_${fechaInicio}_a_${fechaFin}.pdf`);
  };

  const exportarExcel = async () => {
    if (!data) return;
    const workbook = new Workbook();

    // Hoja KPIs
    const hojaKpi = workbook.addWorksheet('KPIs');
    hojaKpi.columns = [
      { header: 'Indicador', key: 'indicador', width: 25 },
      { header: 'Valor', key: 'valor', width: 15 },
    ];
    const filaKpi = hojaKpi.addRow(['Indicador', 'Valor']);
    filaKpi.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
      cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    hojaKpi.addRow(['Citas Totales', data.indicadores.CitasTotales]);
    hojaKpi.addRow(['Atendidos Reales', data.indicadores.CitasAtendidas]);
    hojaKpi.addRow(['Pseudoatendidos', data.indicadores.CitasPseudoatendidas]);
    hojaKpi.addRow(['No Atendidos', data.indicadores.CitasNoAtendidos]);
    hojaKpi.addRow(['Eliminadas', data.indicadores.CitasEliminadas]);

    // Hoja según tab activo
    if (tabActivo === 'eliminadas') {
      const hoja = workbook.addWorksheet('Eliminadas');
      hoja.columns = [
        { header: '#', key: 'num', width: 5 },
        { header: 'Especialidad', key: 'esp', width: 30 },
        { header: 'Eliminadas', key: 'elim', width: 15 },
        { header: 'Total Citas', key: 'total', width: 15 },
      ];
      const fila = hoja.addRow(['#', 'Especialidad', 'Eliminadas', 'Total Citas']);
      fila.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDC2626' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      topEliminadasOrdenado.forEach((item, i) => {
        hoja.addRow([i + 1, item.Especialidad, item.Eliminadas, item.TotalCitas]);
      });
    }

    if (tabActivo === 'ausentes') {
      const hoja = workbook.addWorksheet('Ausentes');
      hoja.columns = [
        { header: '#', key: 'num', width: 5 },
        { header: 'Especialidad', key: 'esp', width: 30 },
        { header: 'Ausentes', key: 'aus', width: 15 },
        { header: 'Total Citas', key: 'total', width: 15 },
      ];
      const fila = hoja.addRow(['#', 'Especialidad', 'Ausentes', 'Total Citas']);
      fila.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD97706' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      topSinAtenderOrdenado.forEach((item, i) => {
        hoja.addRow([i + 1, item.Especialidad, item.SinAtender, item.TotalCitas]);
      });
    }

    if (tabActivo === 'diagnosticos' && especialidadSeleccionada && data.topDiagnosticos?.length > 0) {
      const hoja = workbook.addWorksheet('Diagnosticos');
      hoja.columns = [
        { header: 'CIE-10', key: 'cie', width: 15 },
        { header: 'Diagnóstico', key: 'diag', width: 50 },
        { header: 'Frecuencia', key: 'frec', width: 15 },
      ];
      const fila = hoja.addRow(['CIE-10', 'Diagnóstico', 'Frecuencia']);
      fila.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
        cell.font = { color: { argb: 'FFFFFFFF' }, bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });
      data.topDiagnosticos.forEach((item) => {
        hoja.addRow([item.CodigoCIE2004, item.Descripcion, item.Frecuencia]);
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `Indicadores_CE_${fechaInicio}_a_${fechaFin}.xlsx`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  };

  const tabs: { key: TabActivo; label: string }[] = [
    { key: 'eliminadas', label: 'Eliminadas' },
    { key: 'ausentes', label: 'Ausentes' },
    { key: 'diagnosticos', label: 'Diagnósticos' },
  ];

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-slate-50 p-4 space-y-3">
      <div className="flex-none space-y-3">
        <NavbarUpper
          title="Indicadores de Consulta Externa"
          description="Seguimiento de citas totales, atendidos reales, pseudoatendidos, no atendidos, eliminadas y top 5 diagnósticos por especialidad."
          onRefresh={loadData}
          isRefreshLoading={loading}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end bg-white border border-slate-100 p-3 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Fecha Inicio</label>
            <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Fecha Fin</label>
            <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500" />
          </div>
          <button onClick={loadData} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3 py-2 rounded-lg shadow-sm flex items-center justify-center gap-1.5 transition">
            <Search className="w-3.5 h-3.5" /><span>Filtrar</span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <KpiCard title="Citas Totales" value={data?.indicadores.CitasTotales ?? 0} icon={<ClipboardList className="w-4 h-4" />} color="text-blue-600" bg="bg-blue-50" />
          <KpiCard title="Atendidos Reales" value={data?.indicadores.CitasAtendidas ?? 0} icon={<CheckCircle2 className="w-4 h-4" />} color="text-emerald-600" bg="bg-emerald-50" />
          <KpiCard title="Pseudoatendidos" value={data?.indicadores.CitasPseudoatendidas ?? 0} icon={<AlertTriangle className="w-4 h-4" />} color="text-red-600" bg="bg-red-50" />
          <KpiCard title="No Atendidos" value={data?.indicadores.CitasNoAtendidos ?? 0} icon={<Users className="w-4 h-4" />} color="text-amber-600" bg="bg-amber-50" />
          <KpiCard title="Eliminadas" value={data?.indicadores.CitasEliminadas ?? 0} icon={<Ban className="w-4 h-4" />} color="text-slate-600" bg="bg-slate-100" />
        </div>

        <div className="flex gap-2 items-center">
          <button onClick={() => setVistaActiva('graficos')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition ${vistaActiva === 'graficos' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            <BarChart3 className="w-3.5 h-3.5" /><span>Gráficos</span>
          </button>
          <button onClick={() => setVistaActiva('tablas')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition ${vistaActiva === 'tablas' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            <Table2 className="w-3.5 h-3.5" /><span>Tablas</span>
          </button>

          {vistaActiva === 'tablas' && (
            <>
              <div className="flex gap-1 ml-4">
                {tabs.map((tab) => (
                  <button key={tab.key} onClick={() => setTabActivo(tab.key)} className={`px-3 py-1 rounded-lg font-bold text-xs transition ${tabActivo === tab.key ? 'bg-slate-800 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <button onClick={exportarPDF} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs bg-white border border-red-200 text-red-600 hover:bg-red-50 transition">
                  <FileText className="w-3.5 h-3.5" /><span>PDF</span>
                </button>
                <button onClick={exportarExcel} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs bg-white border border-emerald-200 text-emerald-600 hover:bg-emerald-50 transition">
                  <FileSpreadsheet className="w-3.5 h-3.5" /><span>Excel</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 bg-white border border-slate-100 rounded-2xl shadow-sm p-4 min-h-0 overflow-hidden">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-3 border-slate-100 border-t-blue-500 rounded-full animate-spin mb-2"></div>
            <p className="text-slate-500 text-xs font-semibold">Cargando indicadores...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-red-700 text-xs font-semibold">{error}</div>
        ) : data ? (
          <div className="h-full w-full" ref={tablaRef}>
            {vistaActiva === 'graficos' && (
              <div className="flex flex-col h-full space-y-2">
                <div className="flex-none">
                  <h3 className="font-bold text-sm text-slate-900">Evolución mensual</h3>
                  <p className="text-[10px] text-slate-400">Del {fechaInicio} al {fechaFin}</p>
                </div>
                <div className="flex-1 min-h-0 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.evolucion} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="mes" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ background: '#0f172a', color: '#fff', borderRadius: '8px', border: 'none', fontSize: '11px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: 4 }} />
                      <Bar dataKey="atendidas" fill="#10b981" radius={[3, 3, 0, 0]} name="Atendidas" label={{ position: 'top', fontSize: 9, fill: '#10b981', fontWeight: 'bold' }} />
                      <Bar dataKey="desiertas" fill="#f59e0b" radius={[3, 3, 0, 0]} name="No Atendidos" label={{ position: 'top', fontSize: 9, fill: '#f59e0b', fontWeight: 'bold' }} />
                      <Bar dataKey="eliminadas" fill="#ef4444" radius={[3, 3, 0, 0]} name="Eliminadas" label={{ position: 'top', fontSize: 9, fill: '#ef4444', fontWeight: 'bold' }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {vistaActiva === 'tablas' && (
              <div className="h-full overflow-hidden">
                {tabActivo === 'eliminadas' && (
                  <div className="flex flex-col border border-slate-100 rounded-xl overflow-hidden h-full">
                    <div className="p-3 border-b border-slate-100 flex-none bg-slate-50/50">
                      <h3 className="font-bold text-xs text-slate-900">Especialidades que más eliminaron</h3>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-xl font-black text-red-600">{data.indicadores.CitasEliminadas}</span>
                        <span className="text-[10px] text-slate-400">eliminadas en total</span>
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto min-h-0">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-white z-10">
                          <tr className="text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                            <th className="py-2 px-3 w-10">#</th>
                            <th className="py-2 px-3">Especialidad</th>
                            <th className="py-2 px-3 text-center w-20">Eliminadas</th>
                            <th className="py-2 px-3 text-center w-20">Total Citas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 text-slate-700">
                          {topEliminadasOrdenado.length === 0 ? (
                            <tr><td colSpan={4} className="py-6 text-center text-slate-400">No hay datos.</td></tr>
                          ) : (
                            topEliminadasOrdenado.map((item, i) => (
                              <tr key={i} className="hover:bg-slate-50/50">
                                <td className="py-2 px-3 font-bold text-slate-400">{i + 1}</td>
                                <td className="py-2 px-3 font-semibold text-slate-800">{item.Especialidad}</td>
                                <td className="py-2 px-3 text-center font-bold text-red-600">{item.Eliminadas}</td>
                                <td className="py-2 px-3 text-center text-slate-600">{item.TotalCitas}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {tabActivo === 'ausentes' && (
                  <div className="flex flex-col border border-slate-100 rounded-xl overflow-hidden h-full">
                    <div className="p-3 border-b border-slate-100 flex-none bg-slate-50/50">
                      <h3 className="font-bold text-xs text-slate-900">Especialidades con más citas ausentes</h3>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-xl font-black text-amber-600">{data.indicadores.CitasNoAtendidos}</span>
                        <span className="text-[10px] text-slate-400">ausentes en total</span>
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto min-h-0">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-white z-10">
                          <tr className="text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                            <th className="py-2 px-3 w-10">#</th>
                            <th className="py-2 px-3">Especialidad</th>
                            <th className="py-2 px-3 text-center w-20">Ausentes</th>
                            <th className="py-2 px-3 text-center w-20">Total Citas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 text-slate-700">
                          {topSinAtenderOrdenado.length === 0 ? (
                            <tr><td colSpan={4} className="py-6 text-center text-slate-400">No hay datos.</td></tr>
                          ) : (
                            topSinAtenderOrdenado.map((item, i) => (
                              <tr key={i} className="hover:bg-slate-50/50">
                                <td className="py-2 px-3 font-bold text-slate-400">{i + 1}</td>
                                <td className="py-2 px-3 font-semibold text-slate-800">{item.Especialidad}</td>
                                <td className="py-2 px-3 text-center font-bold text-amber-600">{item.SinAtender}</td>
                                <td className="py-2 px-3 text-center text-slate-600">{item.TotalCitas}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {tabActivo === 'diagnosticos' && (
                  <div className="flex flex-col border border-slate-100 rounded-xl overflow-hidden h-full">
                    <div className="p-3 border-b border-slate-100 flex-none bg-slate-50/50">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold text-xs text-slate-900">Top 5 Diagnósticos por Especialidad</h3>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <Filter className="w-3 h-3 text-slate-400" />
                        <select value={departamentoSeleccionado ?? ''} onChange={(e) => handleDepartamentoChange(e.target.value ? Number(e.target.value) : null)} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 outline-none focus:border-blue-500">
                          <option value="">Todos los departamentos</option>
                          {data.departamentos.map((dep) => (
                            <option key={dep.IdDepartamento} value={dep.IdDepartamento}>{dep.Nombre}</option>
                          ))}
                        </select>
                        <select value={especialidadSeleccionada ?? ''} onChange={(e) => handleEspecialidadChange(e.target.value ? Number(e.target.value) : null)} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] text-slate-700 outline-none focus:border-blue-500">
                          <option value="">Todas las especialidades</option>
                          {especialidadesFiltradas.map((esp) => (
                            <option key={esp.IdEspecialidad} value={esp.IdEspecialidad}>{esp.Nombre}</option>
                          ))}
                        </select>
                        <button onClick={handleLimpiarFiltros} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-500 bg-white border border-slate-200 hover:bg-slate-50 transition">
                          <X className="w-3 h-3" /><span>Limpiar</span>
                        </button>
                        {loadingDiagnosticos && (
                          <div className="w-4 h-4 border-2 border-slate-200 border-t-blue-500 rounded-full animate-spin"></div>
                        )}
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto min-h-0">
                      {!especialidadSeleccionada ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400">
                          <Stethoscope className="w-10 h-10 mb-2 text-slate-300" />
                          <p className="text-xs font-semibold">Seleccione un departamento y especialidad</p>
                          <p className="text-[10px] mt-1">para ver el top 5 de diagnósticos.</p>
                        </div>
                      ) : (
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 bg-white z-10">
                            <tr className="text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100">
                              <th className="py-2 px-3 w-16">CIE-10</th>
                              <th className="py-2 px-3">Diagnóstico</th>
                              <th className="py-2 px-3 text-center w-14">Frec.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50 text-slate-700">
                            {!data.topDiagnosticos || data.topDiagnosticos.length === 0 ? (
                              <tr><td colSpan={3} className="py-6 text-center text-slate-400">No hay datos para la especialidad seleccionada.</td></tr>
                            ) : (
                              data.topDiagnosticos?.map((item, i) => (
                                <tr key={i} className="hover:bg-slate-50/50">
                                  <td className="py-2 px-3 text-slate-500">{item.CodigoCIE2004}</td>
                                  <td className="py-2 px-3">{item.Descripcion}</td>
                                  <td className="py-2 px-3 text-center font-bold text-blue-600">{item.Frecuencia}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function KpiCard({ title, value, icon, color, bg }: { title: string; value: number; icon: React.ReactNode; color: string; bg: string }) {
  return (
    <div className="bg-white border border-slate-100 p-3 rounded-xl shadow-sm flex items-center justify-between">
      <div className="space-y-0.5">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{title}</span>
        <h3 className="text-lg font-black text-slate-800">{value}</h3>
      </div>
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${bg} ${color}`}>
        {icon}
      </div>
    </div>
  );
}