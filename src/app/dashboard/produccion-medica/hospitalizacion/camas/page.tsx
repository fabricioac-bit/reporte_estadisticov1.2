'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Calendar, Users, TrendingUp, AlertTriangle, X, FileText, FileSpreadsheet, File } from 'lucide-react';

interface ReporteData {
  Especialidad: string;
  ATENDIDO: number;
  Porcentaje: number;
}

interface PacienteDetalle {
  HistoriaClinica: string;
  NroCuenta: string;
  Paciente: string;
  FechaIngreso: string;
  HoraIngreso: string;
  FechaEgreso: string;
  HoraEgreso: string;
  Servicio: string;
}

interface TrendData {
  mes: string;
  Hospitalizados: number;
}

export default function CamasHospitalizacionDashboard() {
  const [fechaInicio, setFechaInicio] = useState('2026-01-01');
  const [fechaFin, setFechaFin] = useState('2026-07-09');
  
  const [rawData, setRawData] = useState<ReporteData[]>([]);
  const [trendData, setTrendData] = useState<TrendData[]>([]);
  const [servicioFiltro, setServicioFiltro] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingTrend, setLoadingTrend] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pacientesDetalle, setPacientesDetalle] = useState<PacienteDetalle[]>([]);
  const [loadingModal, setLoadingModal] = useState(false);
  const [especialidadSeleccionadaModal, setEspecialidadSeleccionadaModal] = useState('');

  const COLORS = ['#009696', '#ff6b4a', '#22a6b3', '#6ab04c', '#4834d4', '#be2edd', '#f0932b', '#eb4d4b'];

  // Carga los datos principales en base al filtro seleccionado por el usuario
  const fetchData = async () => {
    setLoading(true);
    try {
      const fInicioClean = fechaInicio.replace(/-/g, '');
      const fFinClean = fechaFin.replace(/-/g, '');
      const response = await axios.get(`/api/hospitalizacion/camas?fechaInicio=${fInicioClean}&fechaFin=${fFinClean}`);
      setRawData(response.data);
    } catch (error) {
      console.error("Error cargando datos principales:", error);
    } finally {
      setLoading(false);
    }
  };

  // Opción 2: Consulta de forma paralela el acumulado real mes por mes de tu BD
  const fetchTrendData = async () => {
    setLoadingTrend(true);
    try {
      const mesesDef = [
        { nombre: 'Ene', inicio: '20260101', fin: '20260131' },
        { nombre: 'Feb', inicio: '20260201', fin: '20260228' },
        { nombre: 'Mar', inicio: '20260301', fin: '20260331' },
        { nombre: 'Abr', inicio: '20260401', fin: '20260430' },
        { nombre: 'May', inicio: '20260501', fin: '20260531' },
        { nombre: 'Jun', inicio: '20260601', fin: '20260630' },
        { nombre: 'Jul', inicio: '20260701', fin: '20260709' } // Corte al día de hoy
      ];

      const promesas = mesesDef.map(m =>
        axios.get(`/api/hospitalizacion/camas?fechaInicio=${m.inicio}&fechaFin=${m.fin}`)
      );

      const respuestas = await Promise.all(promesas);

      const dataProcesada = respuestas.map((res, index) => {
        const totalMes = res.data.reduce((sum: number, item: ReporteData) => sum + item.ATENDIDO, 0);
        return {
          mes: mesesDef[index].nombre,
          Hospitalizados: totalMes
        };
      });

      setTrendData(dataProcesada);
    } catch (error) {
      console.error("Error al construir la tendencia mensual real:", error);
    } finally {
      setLoadingTrend(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchTrendData();
  }, [fechaInicio, fechaFin]);

  const abrirDetallePacientes = async (especialidadNombre: string) => {
    setEspecialidadSeleccionadaModal(especialidadNombre);
    setIsModalOpen(true);
    setLoadingModal(true);
    setPacientesDetalle([]);

    try {
      const fInicioClean = fechaInicio.replace(/-/g, '');
      const fFinClean = fechaFin.replace(/-/g, '');
      const response = await axios.get(
        `/api/hospitalizacion/pacientes?fechaInicio=${fInicioClean}&fechaFin=${fFinClean}&especialidad=${encodeURIComponent(especialidadNombre)}`
      );
      setPacientesDetalle(response.data);
    } catch (error) {
      console.error("Error cargando detalle de pacientes:", error);
    } finally {
      setLoadingModal(false);
    }
  };

  const exportarExcelPacientes = (especialidadNombre: string) => {
    const fInicioClean = fechaInicio.replace(/-/g, '');
    const fFinClean = fechaFin.replace(/-/g, '');
    window.open(`/api/hospitalizacion/exportar?fechaInicio=${fInicioClean}&fechaFin=${fFinClean}&especialidad=${encodeURIComponent(especialidadNombre)}`, '_blank');
  };

  const exportarPdfPacientes = (especialidadNombre: string) => {
    const fInicioClean = fechaInicio.replace(/-/g, '');
    const fFinClean = fechaFin.replace(/-/g, '');
    window.open(`/api/hospitalizacion/exportar-pdf?fechaInicio=${fInicioClean}&fechaFin=${fFinClean}&especialidad=${encodeURIComponent(especialidadNombre)}`, '_blank');
  };

  const listaServiciosDisponibles = Array.from(new Set(rawData.map(item => item.Especialidad))).sort();
  const dataFiltrada = servicioFiltro ? rawData.filter(item => item.Especialidad === servicioFiltro) : rawData;
  const totalPacientes = dataFiltrada.reduce((sum, item) => sum + item.ATENDIDO, 0);
  
  const dataProcesadaGraficos = dataFiltrada.map(item => ({
    ...item,
    Porcentaje: totalPacientes > 0 ? parseFloat(((item.ATENDIDO * 100) / totalPacientes).toFixed(2)) : 0
  }));

  const mayorDemanda = dataProcesadaGraficos[0] ? dataProcesadaGraficos[0] : null;
  const menorDemanda = dataProcesadaGraficos.length > 0 ? dataProcesadaGraficos[dataProcesadaGraficos.length - 1] : null;

  // Data temporal real para el Gráfico 2 (Camas Disponibles) usando los datos mapeados
  const dataCamasRealTemporal = dataProcesadaGraficos.map(item => ({
    Especialidad: item.Especialidad.replace('HOSP ', '').substring(0, 12),
    Pacientes: item.ATENDIDO
  })).slice(0, 6);

  return (
    <div className="p-6 bg-[#f1f5f9] min-h-screen text-gray-800 font-sans relative">
      <div className="max-w-[1600px] mx-auto space-y-6">
        
        {/* ENCABEZADO PRINCIPAL */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-white p-5 rounded-xl shadow-sm border border-gray-100 gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-gray-900 uppercase">Módulo de Hospitalización - Reportes Estadísticos</h1>
            <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
              Dr. Alejandro Ruiz — Director Médico
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-2 rounded-lg text-sm">
              <Calendar className="w-4 h-4 text-gray-400" />
              <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="bg-transparent font-medium outline-none" />
              <span className="text-gray-400">al</span>
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="bg-transparent font-medium outline-none" />
            </div>
            
            <select 
              value={servicioFiltro}
              onChange={(e) => setServicioFiltro(e.target.value)}
              className="bg-gray-50 border border-gray-200 px-3 py-2 rounded-lg text-sm font-semibold text-gray-700 outline-none cursor-pointer focus:border-teal-500 transition-colors uppercase max-w-[320px]"
            >
              <option value="">[ TODOS LOS SERVICIOS ]</option>
              {listaServiciosDisponibles.map((servicio, idx) => (
                <option key={idx} value={servicio}>{servicio}</option>
              ))}
            </select>
          </div>
        </div>

        {/* TARJETAS KPI */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between relative overflow-hidden group hover:shadow-md transition-all duration-200">
            <div className="absolute top-0 left-0 w-1 h-full bg-teal-500" />
            <div className="space-y-1 pl-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Altas Totales (Filtrado)</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-gray-900 tracking-tight">{totalPacientes.toLocaleString()}</span>
                <span className="text-[11px] font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-md">Pacientes</span>
              </div>
            </div>
            <div className="p-3 bg-teal-50 text-teal-600 rounded-xl group-hover:scale-105 transition-transform duration-200">
              <Users className="w-5 h-5" />
            </div>
          </div>
          
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between relative overflow-hidden group hover:shadow-md transition-all duration-200">
            <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
            <div className="space-y-0.5 pl-1 max-w-[75%]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Mayor Demanda</p>
              <p className="text-sm font-extrabold text-gray-800 uppercase tracking-tight truncate">{mayorDemanda?.Especialidad || 'N/A'}</p>
              <p className="text-xs font-bold text-red-500">{mayorDemanda ? `${mayorDemanda.ATENDIDO} Atenciones (${mayorDemanda.Porcentaje}%)` : '-'}</p>
            </div>
            <div className="p-3 bg-red-50 text-red-500 rounded-xl group-hover:scale-105 transition-transform duration-200">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between relative overflow-hidden group hover:shadow-md transition-all duration-200">
            <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
            <div className="space-y-0.5 pl-1 max-w-[75%]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Menor Ocupación</p>
              <p className="text-sm font-extrabold text-gray-800 uppercase tracking-tight truncate">{menorDemanda?.Especialidad || 'N/A'}</p>
              <p className="text-xs font-bold text-emerald-600">{menorDemanda ? `${menorDemanda.ATENDIDO} Atenciones (${menorDemanda.Porcentaje}%)` : '-'}</p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:scale-105 transition-transform duration-200">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* ESTRUCTURA TRI-GRÁFICA CON DATOS REALES INTERNOS */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch w-full">
          
          {/* GRÁFICO 1: TENDENCIA MENSUAL EN LÍNEA (100% Real por Opción 2) */}
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between min-h-[380px]">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900">Tendencia Real de Hospitalizados</h3>
              <p className="text-[11px] text-gray-400 font-medium mt-0.5">Evolución de atenciones a lo largo del año actual</p>
            </div>
            <div className="w-full flex-1 min-h-[260px] mt-4">
              {loadingTrend ? (
                <div className="h-full flex items-center justify-center text-xs font-medium text-gray-400 animate-pulse">Calculando histórico desde Base de Datos...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="mes" tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} formatter={(value) => [`${value} Atenciones`, 'Total Real']} />
                    <Area type="monotone" dataKey="Hospitalizados" stroke="#0284c7" strokeWidth={3} fillOpacity={1} fill="url(#trendGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* GRÁFICO 2: CAMAS DISPONIBLES / PACIENTES POR ÁREA (Barras) */}
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between min-h-[380px]">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900">Volumen por Especialidad</h3>
              <p className="text-[11px] text-gray-400 font-medium mt-0.5">Métrica real de hospitalizados activos por rama médica</p>
            </div>
            <div className="w-full flex-1 min-h-[260px] mt-4">
              {loading ? (
                <div className="h-full flex items-center justify-center text-xs font-medium text-gray-400">Sincronizando...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataCamasRealTemporal} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="Especialidad" tick={{ fill: '#64748b', fontSize: 9, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }} formatter={(value) => [`${value} Pacientes`, 'Ingresados']} />
                    <Bar dataKey="Pacientes" fill="#10b981" radius={[4, 4, 0, 0]} barSize={25} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* GRÁFICO 3: DISTRIBUCIÓN POR ÁREAS (Pie Chart con Tooltip Detallado) */}
<div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between min-h-[380px]">
  <div>
    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900">Participación por Área</h3>
    <p className="text-[11px] text-gray-400 font-medium mt-0.5">Porcentaje de impacto clínico de la muestra actual</p>
  </div>
  <div className="w-full flex-1 flex flex-col items-center justify-center min-h-[260px] mt-2">
    <div className="w-full h-[180px] relative flex items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie 
            data={dataProcesadaGraficos} 
            dataKey="ATENDIDO" 
            nameKey="Especialidad" 
            cx="50%" 
            cy="50%" 
            innerRadius={50} 
            outerRadius={75} 
            paddingAngle={2}
          >
            {dataProcesadaGraficos.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          {/* TOOLTIP MEJORADO: Muestra Nombre y Cantidad Real */}
          <Tooltip 
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                  <div className="bg-white p-2 border border-slate-200 shadow-lg rounded-lg text-xs">
                    <p className="font-bold text-slate-800 uppercase">{payload[0].name}</p>
                    <p className="font-semibold text-teal-600">Pacientes: {payload[0].value}</p>
                  </div>
                );
              }
              return null;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute text-center pointer-events-none">
        <p className="text-xl font-black text-gray-900 leading-none">{totalPacientes}</p>
        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-tight mt-1">Totales</p>
      </div>
    </div>
    
    {/* Leyenda Compacta */}
    <div className="w-full grid grid-cols-2 gap-x-2 gap-y-1 mt-3 max-h-[90px] overflow-y-auto text-[10px] scrollbar-none">
      {dataProcesadaGraficos.slice(0, 6).map((item, index) => (
        <div key={index} className="flex items-center gap-1.5 truncate text-gray-600">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
          <span className="truncate uppercase font-medium">{item.Especialidad.replace('HOSP ', '')} ({item.Porcentaje}%)</span>
        </div>
      ))}
    </div>
  </div>
</div>

        </div>

        {/* TABLA ESTADÍSTICA GENERAL */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-white">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900">Detalle de Atenciones Estadísticas</h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold text-gray-500 uppercase border-b border-gray-200 tracking-wider">
                  <th className="p-4 pl-6 w-24">Ranking</th>
                  <th className="p-4">Servicio / Especialidad</th>
                  <th className="p-4 text-center">Atenciones (ATENDIDO)</th>
                  <th className="p-4 text-center">% Impacto</th>
                  <th className="p-4 text-right pr-6 w-80">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-gray-400 font-medium">Sincronizando información...</td>
                  </tr>
                ) : dataProcesadaGraficos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-gray-400 font-medium">No se encontraron registros.</td>
                  </tr>
                ) : (
                  dataProcesadaGraficos.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-4 pl-6 font-bold text-gray-400">
                        {idx + 1 === 1 ? '1. ⭐' : `${idx + 1}. ➖`}
                      </td>
                      <td className="p-4 font-bold text-gray-700 uppercase tracking-tight text-xs">{row.Especialidad}</td>
                      <td className="p-4 text-center font-bold text-gray-900">{row.ATENDIDO}</td>
                      <td className="p-4 text-center font-semibold text-gray-600">{row.Porcentaje}%</td>
                      
                      <td className="p-4 text-right pr-6 text-xs font-semibold flex items-center justify-end gap-2 h-14">
                        <button 
                          onClick={() => abrirDetallePacientes(row.Especialidad)}
                          className="px-3 py-1.5 bg-slate-100 text-slate-700 font-bold text-[11px] rounded-lg hover:bg-teal-600 hover:text-white transition-all cursor-pointer border border-transparent active:scale-95"
                        >
                          Ver Detalle
                        </button>
                        
                        <button 
                          onClick={() => exportarExcelPacientes(row.Especialidad)}
                          className="flex items-center gap-1 text-emerald-600 hover:text-emerald-700 border border-emerald-200/60 bg-emerald-50/40 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer text-[11px] font-bold active:scale-95"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                        </button>

                        <button 
                          onClick={() => exportarPdfPacientes(row.Especialidad)}
                          className="flex items-center gap-1 text-rose-600 hover:text-rose-700 border border-rose-200/60 bg-rose-50/40 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer text-[11px] font-bold active:scale-95"
                        >
                          <File className="w-3.5 h-3.5" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL DETALLE DE PACIENTES */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 transition-opacity duration-300 animate-fadeIn">
          <div className="bg-white w-full max-w-6xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[85vh]">
            
            <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-50 text-teal-600 rounded-lg">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-md font-bold text-slate-900 uppercase tracking-tight">Detalle de Pacientes Hospitalizados</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">
                    Especialidad: <span className="font-bold text-teal-600 uppercase">{especialidadSeleccionadaModal}</span>
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {loadingModal ? (
                <div className="py-12 text-center text-sm font-semibold text-slate-400 flex flex-col items-center justify-center gap-2">
                  <span className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin"></span>
                  Consultando base de datos clínica...
                </div>
              ) : pacientesDetalle.length === 0 ? (
                <div className="py-12 text-center text-sm font-medium text-slate-400">No hay registros detallados en este periodo.</div>
              ) : (
                <div className="border border-slate-100 rounded-xl overflow-hidden shadow-sm overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[900px]">
                    <thead>
                      <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                        <th className="p-3.5 pl-5 w-28">H.C.</th>
                        <th className="p-3.5 w-28">N° Cuenta</th>
                        <th className="p-3.5">Nombre Completo del Paciente</th>
                        <th className="p-3.5 text-center w-32">Fecha Ingreso</th>
                        <th className="p-3.5 text-center w-28">Hora Ingreso</th>
                        <th className="p-3.5 text-center w-32">Fecha Egreso</th>
                        <th className="p-3.5 text-center w-28">Hora Egreso</th>
                        <th className="p-3.5 w-56">Servicio Específico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                      {pacientesDetalle.map((paciente, index) => (
                        <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-3.5 pl-5 font-mono text-slate-400 font-bold">{paciente.HistoriaClinica}</td>
                          <td className="p-3.5 font-mono text-slate-600 font-bold">{paciente.NroCuenta}</td>
                          <td className="p-3.5 font-bold text-slate-800 uppercase tracking-tight">{paciente.Paciente}</td>
                          <td className="p-3.5 text-center text-slate-600 font-semibold">{paciente.FechaIngreso}</td>
                          <td className="p-3.5 text-center font-mono text-slate-500 text-[11px]">{paciente.HoraIngreso}</td>
                          <td className="p-3.5 text-center text-slate-600 font-semibold">{paciente.FechaEgreso}</td>
                          <td className="p-3.5 text-center font-mono text-slate-500 text-[11px]">{paciente.HoraEgreso}</td>
                          <td className="p-3.5 text-teal-600 uppercase font-semibold text-[11px]">{paciente.Servicio}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/30 flex justify-between items-center px-6">
              <span className="text-xs font-semibold text-slate-400">Total en ventana: {pacientesDetalle.length} registro(s)</span>
              <button onClick={() => setIsModalOpen(false)} className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors cursor-pointer">
                Cerrar Ventana
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}