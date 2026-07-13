'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { RefreshCw, CheckCircle, AlertTriangle, TrendingUp, ChevronLeft, ChevronRight, X, Users, CreditCard, Calendar } from 'lucide-react';
import { CamasApiResponse } from '@/types/camas';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, ScatterChart, Scatter, ZAxis 
} from 'recharts';

export default function EstanciaCamasPage() {
  const [data, setData] = useState<CamasApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isMounted, setIsMounted] = useState(false);
  const [selectedServicio, setSelectedServicio] = useState<string>('TODOS');
  
  // Estado para abrir/cerrar el modal de pacientes reales
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  
  // Estados de paginación
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 8;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/hospitalizacion/estancia');
      if (!response.ok) throw new Error('Error al obtener datos de estancia');
      const json: CamasApiResponse = await response.json();
      setData(json);
    } catch (error) {
      console.error('Error cargando el giro de camas:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const listaServicios = useMemo(() => {
    if (!data?.servicios) return [];
    const nombres = data.servicios
      .map(s => s.dservicio)
      .filter((value, index, self) => self.indexOf(value) === index && value);
    return nombres.sort();
  }, [data?.servicios]);

  const serviciosFiltrados = useMemo(() => {
    if (!data?.servicios) return [];
    if (selectedServicio === 'TODOS') return data.servicios;
    return data.servicios.filter(row => row.dservicio === selectedServicio);
  }, [data?.servicios, selectedServicio]);

  // Filtra la lista nominal de pacientes dependiendo del servicio seleccionado arriba
  const pacientesFiltrados = useMemo(() => {
    if (!data?.pacientes) return [];
    if (selectedServicio === 'TODOS') return data.pacientes;
    return data.pacientes.filter(p => p.servicio === selectedServicio);
  }, [data?.pacientes, selectedServicio]);

  // Reiniciar a la página 1 cuando cambie el filtro del selector
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedServicio]);

  // Segmentación para paginación de la tabla
  const totalPages = Math.ceil(serviciosFiltrados.length / itemsPerPage);
  
  const serviciosPaginados = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    return serviciosFiltrados.slice(start, end);
  }, [serviciosFiltrados, currentPage]);

  const kpisDinamicos = useMemo(() => {
    if (selectedServicio === 'TODOS') {
      return data?.kpis || { totalCamas: 0, ocupadas: 0, disponibles: 0, mantenimiento: 0 };
    }
    return serviciosFiltrados.reduce((acc, curr) => {
      return {
        totalCamas: acc.totalCamas + curr.TotalCamas,
        ocupadas: acc.ocupadas + curr.CamasOcupadas,
        disponibles: acc.disponibles + curr.CamasDisponibles,
        mantenimiento: acc.mantenimiento + curr.CamasNecesitaLimpieza + curr.CamasNecesitaReparacion
      };
    }, { totalCamas: 0, ocupadas: 0, disponibles: 0, mantenimiento: 0 });
  }, [data?.kpis, serviciosFiltrados, selectedServicio]);

  const servicioMayorDemanda = useMemo(() => {
    if (!serviciosFiltrados || serviciosFiltrados.length === 0) return null;
    return serviciosFiltrados.reduce((max, s) => s.CamasOcupadas > max.CamasOcupadas ? s : max, serviciosFiltrados[0]);
  }, [serviciosFiltrados]);

  const chartDataBarras = useMemo(() => {
    return serviciosFiltrados.map(s => {
      const nombreServicio = s.dservicio || 'Sin Nombre';
      return {
        name: nombreServicio.length > 12 ? `${nombreServicio.substring(0, 12)}...` : nombreServicio,
        Disponibles: s.CamasDisponibles,
        Ocupadas: s.CamasOcupadas,
        Mantenimiento: s.CamasNecesitaLimpieza + s.CamasNecesitaReparacion
      };
    });
  }, [serviciosFiltrados]);

  const chartDataScatter = useMemo(() => {
    return serviciosFiltrados.map(s => ({
      name: s.dservicio || 'Sin Nombre',
      totalCamas: s.TotalCamas,
      camasOcupadas: s.CamasOcupadas,
      porcentaje: s.PorcentajeOcupacion
    }));
  }, [serviciosFiltrados]);

  const maxCamasOcupadas = useMemo(() => {
    if (chartDataScatter.length === 0) return 10;
    const max = Math.max(...chartDataScatter.map(d => d.camasOcupadas));
    return max > 0 ? max + 2 : 10;
  }, [chartDataScatter]);

  const chartDataDona = useMemo(() => {
    return [
      { name: 'Disponibles', value: kpisDinamicos.disponibles, color: '#10b981' },
      { name: 'Ocupadas', value: kpisDinamicos.ocupadas, color: '#f43f5e' },
      { name: 'Mantenimiento', value: kpisDinamicos.mantenimiento, color: '#ca8a04' }
    ].filter(item => item.value > 0);
  }, [kpisDinamicos]);

  if (!isMounted) return null;

  return (
    <div className="p-2.5 w-full space-y-2 bg-[#f4f7f9] min-h-screen text-slate-800 antialiased text-xs">
      
      {/* Encabezado */}
      <div className="flex items-center justify-between bg-white p-2.5 rounded border border-slate-200 shadow-sm">
        <h1 className="text-sm font-black text-[#0f2942] uppercase tracking-tight leading-none">
          Giro de Camas: Monitoreo de Ocupación y Estancias
        </h1>
        <button 
          onClick={fetchData} 
          disabled={loading} 
          className="bg-[#11999e] hover:bg-[#0f888c] p-1 rounded text-white transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Selector de Filtro */}
      <div className="bg-white rounded border border-slate-200 shadow-sm p-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 w-full">
          <label htmlFor="servicio-select" className="font-bold text-slate-600 uppercase text-[9px] tracking-wider shrink-0">
            Filtrar Vista:
          </label>
          <select
            id="servicio-select"
            value={selectedServicio}
            onChange={(e) => setSelectedServicio(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:border-[#11999e] focus:bg-white transition-all max-w-xs w-full cursor-pointer"
          >
            <option value="TODOS">🏥 MOSTRAR TODO EL HOSPITAL</option>
            {listaServicios.map((name, i) => (
              <option key={i} value={name}>📍 {name}</option>
            ))}
          </select>
        </div>

        {/* Alerta de Mayor Demanda Absoluta */}
        {servicioMayorDemanda && selectedServicio === 'TODOS' && (
          <div className="hidden md:flex items-center gap-2 bg-rose-50 border border-rose-100 rounded px-2.5 py-1 text-[10px] text-rose-700 font-medium shrink-0">
            <TrendingUp className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>Mayor Carga Asistencial: <strong className="font-black uppercase">{servicioMayorDemanda.dservicio}</strong> ({servicioMayorDemanda.CamasOcupadas} pacientes)</span>
          </div>
        )}
      </div>

      {/* Bloque Principal */}
      <div className={`space-y-2 transition-opacity duration-150 ${loading ? 'opacity-40' : 'opacity-100'}`}>
        
        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="p-2.5 bg-[#2b93bc] rounded text-white shadow-sm flex flex-col justify-between h-14">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-95 leading-none">Total Camas</p>
            <h3 className="text-base font-black m-0">{kpisDinamicos.totalCamas}</h3>
          </div>

          <div 
            onClick={() => setIsModalOpen(true)}
            className="p-2.5 bg-white border border-slate-200 hover:border-rose-300 rounded shadow-sm flex items-center justify-between h-14 cursor-pointer hover:bg-rose-50/30 active:bg-rose-50 transition-all group"
          >
            <div className="flex flex-col justify-between h-full">
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-none group-hover:text-rose-700 transition-colors">
                Camas Ocupadas (Pacientes)
              </p>
              <h3 className="text-base font-black text-rose-600 m-0">{kpisDinamicos.ocupadas}</h3>
            </div>
            <div className="p-1 bg-rose-50 text-rose-500 rounded border border-rose-100 group-hover:bg-rose-100 transition-colors">
              <AlertTriangle className="h-3.5 w-3.5 fill-rose-100" />
            </div>
          </div>

          <div className="p-2.5 bg-white border border-slate-200 rounded shadow-sm flex items-center justify-between h-14">
            <div className="flex flex-col justify-between h-full">
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-none">Camas Libres</p>
              <h3 className="text-base font-black text-emerald-600 m-0">{kpisDinamicos.disponibles}</h3>
            </div>
            <div className="p-1 bg-emerald-50 text-emerald-500 rounded border border-emerald-100">
              <CheckCircle className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="p-2.5 bg-[#707793] rounded text-white shadow-sm flex flex-col justify-between h-14">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-95 leading-none">En Limpieza / Reparación</p>
            <h3 className="text-base font-black m-0">{kpisDinamicos.mantenimiento}</h3>
          </div>
        </div>

        {/* CONTENEDOR DE GRÁFICOS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
          {/* Gráfico 1 */}
          <div className="bg-white p-2.5 rounded border border-slate-200 shadow-sm">
            <p className="text-[9px] font-extrabold text-[#0f2942] uppercase tracking-wider mb-2">Volumen de Distribución por Servicio</p>
            <div className="w-full h-44 text-[8px] font-bold">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataBarras} margin={{ top: 5, right: 5, left: -32, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} />
                  <YAxis stroke="#94a3b8" tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: '10px', borderRadius: '4px' }} />
                  <Bar dataKey="Disponibles" stackId="a" fill="#10b981" />
                  <Bar dataKey="Ocupadas" stackId="a" fill="#f43f5e" />
                  <Bar dataKey="Mantenimiento" stackId="a" fill="#ca8a04" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gráfico 2 */}
          <div className="bg-white p-2.5 rounded border border-slate-200 shadow-sm">
            <p className="text-[9px] font-extrabold text-[#0f2942] uppercase tracking-wider mb-2">Presión Asistencial (Camas Ocupadas Netas vs Tamaño)</p>
            <div className="w-full h-44 text-[8px] font-bold">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 15, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="2 2" stroke="#f1f5f9" />
                  <XAxis type="number" dataKey="totalCamas" name="Total Camas" stroke="#94a3b8" tickLine={false} />
                  <YAxis type="number" dataKey="camasOcupadas" name="Pacientes Internados" domain={[0, maxCamasOcupadas]} stroke="#94a3b8" tickLine={false} />
                  <ZAxis type="number" dataKey="porcentaje" range={[40, 40]} /> 
                  <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }} 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 text-white p-2 rounded shadow-lg border border-slate-800 text-[10px] space-y-0.5 font-sans">
                            <p className="font-black border-b border-slate-700 pb-0.5 text-blue-400 uppercase">{data.name}</p>
                            <p><span className="text-slate-400">Pacientes Actuales:</span> <span className="font-bold text-rose-400">{data.camasOcupadas}</span></p>
                            <p><span className="text-slate-400">Capacidad Total:</span> <span className="font-bold">{data.totalCamas} camas</span></p>
                            <p><span className="text-slate-400">Tasa de Ocupación:</span> <span className="font-bold text-amber-400">{data.porcentaje}%</span></p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Scatter data={chartDataScatter} fill="#df1c40" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gráfico 3 */}
          <div className="bg-white p-2.5 rounded border border-slate-200 shadow-sm flex flex-col justify-between">
            <p className="text-[9px] font-extrabold text-[#0f2942] uppercase tracking-wider mb-1">Distribución Porcentual del Hospital</p>
            <div className="w-full h-36 flex items-center justify-center relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartDataDona} cx="50%" cy="50%" innerRadius={32} outerRadius={50} paddingAngle={3} dataKey="value">
                    {chartDataDona.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute text-center">
                <p className="text-[9px] text-slate-400 font-bold uppercase leading-none">Uso</p>
                <p className="text-xs font-black text-slate-800 leading-none mt-0.5">
                  {kpisDinamicos.totalCamas > 0 ? Math.round((kpisDinamicos.ocupadas / kpisDinamicos.totalCamas) * 100) : 0}%
                </p>
              </div>
            </div>
            <div className="flex justify-center gap-3 text-[8px] font-bold text-slate-500 pt-1 border-t border-slate-50">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#10b981]"></span>Libres</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f43f5e]"></span>Ocupadas</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#ca8a04]"></span>Mantenimiento</span>
            </div>
          </div>
        </div>

        {/* Tabla Principal Paginada */}
        <div className="bg-white rounded border border-slate-200 shadow-sm p-2.5 space-y-2">
          <table className="w-full text-left border-collapse text-[10px]">
            <thead>
              <tr className="bg-slate-100 font-bold text-slate-600 uppercase border-b border-slate-200 tracking-wider">
                <th className="p-2 border-r border-slate-200">Servicio Hospitalario</th>
                <th className="p-2 border-r border-slate-200">Departamento</th>
                <th className="p-2 border-r border-slate-200 text-center">Total Camas</th>
                <th className="p-2 border-r border-slate-200 text-center text-emerald-600">Disponibles</th>
                <th className="p-2 border-r border-slate-200 text-center text-rose-600">Ocupadas</th>
                <th className="p-2 border-r border-slate-200 text-center text-amber-600">Limpieza/Rep.</th>
                <th className="p-2 text-right">Porcentaje de Ocupación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {serviciosPaginados.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="p-2 font-bold text-slate-900 border-r border-slate-100">{row.dservicio || 'Sin Nombre'}</td>
                  <td className="p-2 text-slate-500 border-r border-slate-100">{row.dDpto || 'N/A'}</td>
                  <td className="p-2 text-center font-bold text-slate-900 border-r border-slate-100">{row.TotalCamas}</td>
                  <td className="p-2 text-center font-bold text-emerald-600 bg-emerald-50/20 border-r border-slate-100">{row.CamasDisponibles}</td>
                  <td className="p-2 text-center font-bold text-rose-600 bg-rose-50/20 border-r border-slate-100">{row.CamasOcupadas}</td>
                  <td className="p-2 text-center font-bold text-amber-600 border-r border-slate-100">
                    {row.CamasNecesitaLimpieza + row.CamasNecesitaReparacion}
                  </td>
                  <td className="p-2 text-right font-black">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                      row.PorcentajeOcupacion > 80 ? 'bg-rose-100 text-rose-700' :
                      row.PorcentajeOcupacion > 40 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {row.PorcentajeOcupacion}%
                    </span>
                  </td>
                </tr>
              ))}
              {serviciosPaginados.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-400 font-bold uppercase">
                    No hay registros para mostrar
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* CONTROL DE PAGINACIÓN */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-slate-500 font-bold text-[10px]">
              <div>
                Mostrando <span className="text-slate-800">{(currentPage - 1) * itemsPerPage + 1}</span> al{' '}
                <span className="text-slate-800">
                  {Math.min(currentPage * itemsPerPage, serviciosFiltrados.length)}
                </span>{' '}
                de <span className="text-slate-800">{serviciosFiltrados.length}</span> servicios
              </div>
              
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition disabled:opacity-40 disabled:hover:bg-white"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {/* Números de página */}
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-2 py-1 rounded border transition ${
                      currentPage === page
                        ? 'bg-[#11999e] border-[#11999e] text-white'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition disabled:opacity-40 disabled:hover:bg-white"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VENTANA MODAL PARA AUDITORÍA DE PACIENTES EN CAMAS OCUPADAS CORREGIDA      */}
      {/* ========================================================================= */}
            {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded border border-slate-200 shadow-xl w-full max-w-5xl flex flex-col max-h-[85vh] overflow-hidden">
            
            {/* Cabecera del Modal */}
            <div className="flex items-center justify-between bg-slate-900 p-3 text-white">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-rose-400" />
                <div>
                  <h2 className="text-xs font-black uppercase tracking-wider">
                    Auditoría Nominal: Camas Ocupadas
                  </h2>
                  <p className="text-[10px] text-slate-300 font-medium">
                    Vista actual: <span className="text-rose-300 font-bold uppercase">{selectedServicio === 'TODOS' ? 'Todo el Hospital' : selectedServicio}</span> ({pacientesFiltrados.length} pacientes internados)
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo del Modal con Tabla */}
            <div className="p-3 overflow-y-auto bg-slate-50 flex-1">
              {pacientesFiltrados.length > 0 ? (
                <div className="bg-white rounded border border-slate-200 shadow-xs overflow-hidden">
                  <table className="w-full text-left border-collapse text-[10px]">
                    <thead>
                      <tr className="bg-slate-100 font-bold text-slate-600 uppercase border-b border-slate-200 tracking-wider">
                        <th className="p-2 border-r border-slate-200">Paciente</th>
                        <th className="p-2 border-r border-slate-200 text-center">Nro Documento</th>
                        <th className="p-2 border-r border-slate-200 text-center">Género</th>
                        <th className="p-2 border-r border-slate-200 text-center">Nro Cuenta</th>
                        <th className="p-2 border-r border-slate-200 text-center">Ubicación Cama</th>
                        <th className="p-2 border-r border-slate-200">Servicio</th>
                        <th className="p-2 border-r border-slate-200 text-center">Fecha / Hora Ingreso</th>
                        <th className="p-2">Diagnóstico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {pacientesFiltrados.map((paciente, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 transition-colors">
                          <td className="p-2 font-bold text-slate-900 border-r border-slate-100 uppercase">{paciente.nombre}</td>
                          <td className="p-2 text-center text-slate-600 font-mono border-r border-slate-100">{paciente.documento || 'N/A'}</td>
                          <td className="p-2 text-center border-r border-slate-100">
                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-bold ${
                              paciente.sexo === 'Femenino' 
                                ? 'bg-pink-100 text-pink-700 border border-pink-200' 
                                : 'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}>
                              {paciente.sexo}
                            </span>
                          </td>
                          <td className="p-2 text-center border-r border-slate-100">
                            <div className="flex items-center justify-center gap-1 text-[#2b93bc] font-bold">
                              <CreditCard className="w-3 h-3 text-sky-500 shrink-0" />
                              <span className="font-mono">{paciente.nroCuenta}</span>
                            </div>
                          </td>
                          <td className="p-2 text-center font-extrabold text-rose-600 bg-rose-50/10 border-r border-slate-100">{paciente.cama}</td>
                          <td className="p-2 text-slate-600 border-r border-slate-100 uppercase">{paciente.servicio}</td>
                          <td className="p-2 border-r border-slate-100">
                            <div className="flex items-center justify-center gap-1.5 font-bold text-slate-700">
                              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{paciente.fechaIngreso}</span>
                            </div>
                          </td>
                          <td className="p-2 text-slate-400 italic">{paciente.diagnostico}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center p-8 bg-white border border-slate-200 rounded shadow-xs">
                  <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                    No se registran pacientes en camas ocupadas para este servicio
                  </p>
                </div>
              )}
            </div>

            {/* Pie del Modal */}
            <div className="p-2 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setIsModalOpen(false)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-1.5 rounded text-[10px] uppercase tracking-wide transition shadow-xs"
              >
                Cerrar Ventana
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}