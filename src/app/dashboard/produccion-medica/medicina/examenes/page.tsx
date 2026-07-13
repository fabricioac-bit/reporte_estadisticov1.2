'use client';

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import NavbarUpper from '@/components/layout/NavbarUpper';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  FlaskConical,
  Clock,
  FileWarning,
  Calendar,
  Layers,
  Eraser,
  Search,
  TestTube,
} from 'lucide-react';
import {
  RespuestaExamenesDiagnosticos,
  DepartamentoOption,
} from '@/types/examenes';

// =================== CONSTANTES VISUALES ===================
const COLORES_TIPO = ['#1d4ed8', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];
const COLORES_ESTADO: Record<string, string> = {
  Completado: '#1d4ed8',
  'En Proceso': '#60a5fa',
  Pendiente: '#bfdbfe',
};

const obtenerFechasUltimos30Dias = () => {
  const hoy = new Date();
  const hace30 = new Date();
  hace30.setDate(hoy.getDate() - 30);
  const formatear = (fecha: Date) => fecha.toISOString().split('T')[0];
  return { inicio: formatear(hace30), fin: formatear(hoy) };
};

// =================== TOOLTIP REUTILIZABLE ===================
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-slate-200 p-2 rounded-lg shadow-lg max-w-xs pointer-events-none z-50">
        <p className="text-[10px] font-bold text-slate-900 uppercase tracking-wider mb-1 flex items-center gap-1">
          <span className="w-1.5 h-3 bg-blue-600 rounded-full inline-block"></span>
          {label || payload[0].name}
        </p>
        <div className="border-t border-slate-100 pt-1 space-y-1">
          {payload.map((item: any, index: number) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: item.color || item.fill }} />
                <span className="text-[10px] text-slate-500 capitalize">{item.name}:</span>
              </div>
              <span className="text-[10px] font-bold text-slate-800">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

export default function ExamenesDiagnosticosPage() {
  const fechasDefault = obtenerFechasUltimos30Dias();

  // ---------- ESTADOS DE FILTROS ----------
  const [fechaInicio, setFechaInicio] = useState(fechasDefault.inicio);
  const [fechaFin, setFechaFin] = useState(fechasDefault.fin);
  const [departamentoId, setDepartamentoId] = useState('Todos');
  const [departamentos, setDepartamentos] = useState<DepartamentoOption[]>([]);

  // ---------- ESTADOS DE DATOS ----------
  const [datos, setDatos] = useState<RespuestaExamenesDiagnosticos | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cargar catálogo de departamentos una sola vez
  useEffect(() => {
    const cargarDepartamentos = async () => {
      try {
        const res = await axios.get('/api/produccion-medica/medicina/departamentos');
        setDepartamentos(res.data || []);
      } catch (err) {
        console.error('❌ Error al cargar departamentos:', err);
      }
    };
    cargarDepartamentos();
  }, []);

  // Función centralizadora de carga de datos
  const cargarAnalisisExamenes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/produccion-medica/medicina/examenes', {
        params: { fechaInicio, fechaFin, departamentoId },
      });
      if (res.data.success) {
        setDatos(res.data.data);
      } else {
        setError(res.data.mensaje || 'No se pudo cargar el análisis de exámenes.');
      }
    } catch (err: any) {
      setError(err.response?.data?.mensaje || 'Error al cargar el análisis de exámenes.');
    } finally {
      setLoading(false);
    }
  }, [fechaInicio, fechaFin, departamentoId]);

  useEffect(() => {
    cargarAnalisisExamenes();
  }, [cargarAnalisisExamenes]);

  const limpiarFiltros = () => {
    const fechas = obtenerFechasUltimos30Dias();
    setFechaInicio(fechas.inicio);
    setFechaFin(fechas.fin);
    setDepartamentoId('Todos');
  };

  return (
    <div className="space-y-4 w-full text-slate-800">
      <NavbarUpper
        title="Análisis de Exámenes Diagnósticos"
        description="Monitoreo de volumen, tiempos de resultado y demanda por servicio de laboratorio e imagenología."
        onRefresh={cargarAnalisisExamenes}
        isRefreshLoading={loading}
      />

      {/* FILTROS GENERALES */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto flex-1">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 h-[32px]">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-600 outline-none w-full cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 h-[32px]">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-600 outline-none w-full cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 h-[32px]">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={departamentoId}
              onChange={(e) => setDepartamentoId(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 outline-none w-full cursor-pointer appearance-none"
            >
              <option value="Todos">Todos los Departamentos</option>
              {departamentos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-2 sm:pt-0">
          <button onClick={limpiarFiltros} className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-md transition" title="Limpiar Filtros">
            <Eraser className="w-4 h-4" />
          </button>
          <button onClick={cargarAnalisisExamenes} className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs flex items-center gap-1 transition h-[32px]">
            <Search className="w-3.5 h-3.5" /> <span>Filtrar</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="min-h-[300px] flex flex-col items-center justify-center bg-white border border-slate-100 rounded-3xl p-10 shadow-sm">
          <div className="w-10 h-10 border-4 border-slate-100 border-t-blue-600 rounded-full animate-spin mb-3"></div>
          <p className="text-slate-500 text-sm font-semibold">Cargando datos de exámenes diagnósticos...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-100 rounded-3xl p-5 text-red-700 text-sm font-semibold">{error}</div>
      ) : datos ? (
        <>
          {/* ============ KPIs ============ */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl"><FlaskConical className="w-5 h-5" /></div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Total Exámenes</span>
                <div className="flex items-baseline gap-2">
                  <h4 className="text-xl font-black text-slate-900 leading-tight">{datos.kpis.totalExamenes.toLocaleString('es-PE')}</h4>
                  <span className={`text-xs font-bold ${datos.kpis.variacionTotalExamenes >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {datos.kpis.variacionTotalExamenes >= 0 ? '▲' : '▼'} {Math.abs(datos.kpis.variacionTotalExamenes)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl"><Clock className="w-5 h-5" /></div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Tiempo Promedio Resultado</span>
                <div className="flex items-baseline gap-2">
                  <h4 className="text-xl font-black text-slate-900 leading-tight">{datos.kpis.tiempoPromedioResultado} días</h4>
                  <span className={`text-xs font-bold ${datos.kpis.variacionTiempoResultado <= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {datos.kpis.variacionTiempoResultado <= 0 ? '▼' : '▲'} {Math.abs(datos.kpis.variacionTiempoResultado)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-center gap-3">
              <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl"><FileWarning className="w-5 h-5" /></div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Resultados Pendientes</span>
                <h4 className="text-xl font-black text-slate-900 leading-tight">{datos.kpis.resultadosPendientes.toLocaleString('es-PE')}</h4>
              </div>
            </div>
          </div>

          {/* ============ FILA 1: DONA TIPOS + BARRAS SERVICIO ============ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full">
            {/* DONA: MÁS REALIZADOS POR TIPO */}
            <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                <h3 className="font-bold text-sm text-slate-900">Exámenes Más Realizados (por Tipo)</h3>
              </div>
              <div className="h-[260px] flex items-center">
                <ResponsiveContainer width="60%" height="100%">
                  <PieChart>
                    <Tooltip content={<CustomTooltip />} />
                    <Pie
                      data={datos.porTipo}
                      dataKey="porcentaje"
                      nameKey="tipo"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {datos.porTipo.map((entry, index) => (
                        <Cell key={`cell-tipo-${index}`} fill={COLORES_TIPO[index % COLORES_TIPO.length]} strokeWidth={1} stroke="#fff" />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="w-[40%] space-y-1.5">
                  {datos.porTipo.map((item, index) => (
                    <div key={item.tipo} className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: COLORES_TIPO[index % COLORES_TIPO.length] }} />
                      <span className="text-[10px] text-slate-600 font-semibold truncate">{item.tipo}</span>
                      <span className="text-[10px] text-slate-400 ml-auto">{item.porcentaje}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* BARRAS: POR SERVICIO/DEPARTAMENTO */}
            <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                <h3 className="font-bold text-sm text-slate-900">Exámenes por Servicio/Departamento</h3>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={datos.porServicio} margin={{ top: 10, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="servicio" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="laboratorio" name="Laboratorio" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="imagenologia" name="Imagenología" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="otros" name="Otros" fill="#bfdbfe" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ============ FILA 2: DONA ESTADO + TABLA TOP EXÁMENES ============ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full">
            {/* DONA: ESTADO DE SOLICITUDES */}
            <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                <h3 className="font-bold text-sm text-slate-900">Estado de Solicitudes de Examen</h3>
              </div>
              <div className="h-[260px] flex items-center">
                <ResponsiveContainer width="60%" height="100%">
                  <PieChart>
                    <Tooltip content={<CustomTooltip />} />
                    <Pie
                      data={datos.porEstado}
                      dataKey="cantidad"
                      nameKey="estado"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {datos.porEstado.map((entry, index) => (
                        <Cell key={`cell-estado-${index}`} fill={COLORES_ESTADO[entry.estado] || '#94a3b8'} strokeWidth={1} stroke="#fff" />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="w-[40%] space-y-1.5">
                  {datos.porEstado.map((item) => (
                    <div key={item.estado} className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: COLORES_ESTADO[item.estado] || '#94a3b8' }} />
                      <span className="text-[10px] text-slate-600 font-semibold truncate">{item.estado}</span>
                      <span className="text-[10px] text-slate-400 ml-auto">{item.cantidad.toLocaleString('es-PE')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* TABLA: TOP 5 EXÁMENES SOLICITADOS */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-2">
                <TestTube className="w-3.5 h-3.5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">Top 5 Exámenes Solicitados</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 uppercase text-[10px] font-bold tracking-wide">
                      <th className="px-4 py-2 text-left">Examen</th>
                      <th className="px-4 py-2 text-right">Volumen</th>
                      <th className="px-4 py-2 text-right">Costo Prom.</th>
                      <th className="px-4 py-2 text-left">Servicio Solicitante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {datos.topExamenes.map((examen) => (
                      <tr key={examen.id} className="hover:bg-slate-50 transition">
                        <td className="px-4 py-2.5 font-semibold text-slate-700">{examen.nombreExamen}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{examen.volumenPorcentaje}%</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">S/ {examen.costoPromedio.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-slate-600">{examen.servicioSolicitante}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
