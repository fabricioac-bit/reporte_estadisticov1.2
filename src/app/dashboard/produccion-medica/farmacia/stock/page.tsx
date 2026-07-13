'use client';

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { FarmaciaStockResponse } from '@/types/farmacia';
import { AlertTriangle, RefreshCw, Calendar, Sliders, PackageX, X, Eye, Download } from 'lucide-react';
import { ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, ReferenceLine, AreaChart, Area } from 'recharts';

interface ModalConfig {
  isOpen: boolean;
  title: string;
  type: 'riesgo' | 'lotes' | 'criticos' | 'demanda';
}

const NOMBRES_MESES: Record<string, string> = {
  '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril',
  '05': 'Mayo', '06': 'Junio', '07': 'Julio', '08': 'Agosto',
  '09': 'Setiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre'
};

export default function StockFarmaciaPage() {
  const [data, setData] = useState<FarmaciaStockResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [mes, setMes] = useState<string>('07');
  const [anio, setAnio] = useState<string>('2026');
  const [stockMinimo, setStockMinimo] = useState<string>('500');
  const [isMounted, setIsMounted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Referencia al elemento que se va a convertir en PDF
  const modalRef = useRef<HTMLDivElement>(null);

  const [modal, setModal] = useState<ModalConfig>({
    isOpen: false,
    title: '',
    type: 'riesgo'
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/produccion-medica/farmacia/stock?mes=${mes}&anio=${anio}&stockMinimo=${stockMinimo}`);
      if (!response.ok) throw new Error('Error al obtener datos');
      const json: FarmaciaStockResponse = await response.json();
      setData(json);
    } catch (error) {
      console.error('Error al cargar reporte de stock:', error);
    } finally {
      setLoading(false);
    }
  }, [mes, anio, stockMinimo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const tendenciaFormateada = useMemo(() => {
    if (!data?.tendenciaStockBajo) return [];
    const listado = [...data.tendenciaStockBajo];
    const nombreMesActual = NOMBRES_MESES[mes];
    
    const existeMesActual = listado.some(item => item?.name?.toLowerCase() === nombreMesActual?.toLowerCase());
    if (!existeMesActual && nombreMesActual) {
      listado.push({ name: nombreMesActual, cantidad: 0, atendidos: 0 });
    }
    return listado;
  }, [data?.tendenciaStockBajo, mes]);

  const distribucionFormateada = useMemo(() => {
    if (!data?.distribucionAlmacen) return [];
    const listado = [...data.distribucionAlmacen];
    const nombreMesActual = NOMBRES_MESES[mes];

    const existeMesActual = listado.some(item => item?.name?.toLowerCase() === nombreMesActual?.toLowerCase());
    if (!existeMesActual && nombreMesActual) {
      listado.push({ name: nombreMesActual.toUpperCase(), value: 0, color: '#94a3b8' });
    }
    return listado;
  }, [data?.distribucionAlmacen, mes]);

  const abrirModal = (title: string, type: 'riesgo' | 'lotes' | 'criticos' | 'demanda') => {
    setModal({ isOpen: true, title, type });
  };

  const cerrarModal = () => {
    setModal(prev => ({ ...prev, isOpen: false }));
  };

  const formatFecha = (fechaString: string) => {
    if (!isMounted || !fechaString) return '---';
    try {
      return new Date(fechaString).toLocaleDateString('es-PE');
    } catch {
      return 'Sin fecha';
    }
  };

  // Función para generar y descargar el PDF directamente
  const descargarPDF = async () => {
    if (!modalRef.current) return;
    setIsExporting(true);

    try {
      // Importación dinámica para evitar problemas de SSR en Next.js
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      const element = modalRef.current;
      
      // Captura el contenedor como una imagen respetando los estilos CSS
      const canvas = await html2canvas(element, {
        scale: 2, // Mejora la calidad de los textos
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const imgData = canvas.toDataURL('image/png');
      
      // Configuración del documento PDF en formato A4
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210; // Ancho A4 en mm
      const pageHeight = 295; // Alto A4 en mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // Primera página
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Páginas adicionales si el modal es muy largo
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      // Nombre del archivo basado en el tipo de reporte
      const nombreArchivo = `Reporte_${modal.type}_${mes}_${anio}.pdf`;
      pdf.save(nombreArchivo);
    } catch (error) {
      console.error('Error al generar el PDF:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-2.5 w-full space-y-2 bg-[#f4f7f9] min-h-screen text-slate-800 antialiased text-xs relative">
      
      {/* Encabezado y Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 bg-white p-2.5 rounded border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-sm font-black text-[#0f2942] uppercase tracking-tight leading-none">
            Estadísticas de Stock de Productos: Panel General
          </h1>
        </div>
        
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px]">
            <Sliders className="w-3 h-3 text-slate-400" />
            <span className="font-bold text-slate-500 uppercase">Stock Mín:</span>
            <input 
              type="number" 
              value={stockMinimo}
              onChange={(e) => setStockMinimo(e.target.value)}
              className="bg-transparent font-bold text-slate-700 outline-none w-10 text-center"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-[10px]">
            <Calendar className="w-3 h-3 text-slate-400" />
            <select 
              value={mes} 
              onChange={(e) => setMes(e.target.value)}
              className="bg-transparent font-bold text-slate-700 outline-none cursor-pointer uppercase text-[10px]"
            >
              {Object.entries(NOMBRES_MESES).map(([key, value]) => (
                <option key={key} value={key}>{value}</option>
              ))}
            </select>
            <span className="text-slate-300">|</span>
            <select 
              value={anio} 
              onChange={(e) => setAnio(e.target.value)}
              className="bg-transparent font-bold text-slate-700 outline-none cursor-pointer text-[10px]"
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
          </div>

          <button 
            onClick={fetchData} 
            disabled={loading} 
            className="bg-[#11999e] hover:bg-[#0f888c] p-1 rounded text-white transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Contenido principal */}
      <div className={`space-y-2 transition-opacity duration-150 ${loading ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
        
        {/* Fila de KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div onClick={() => abrirModal('Auditoría: Valor Total del Stock en Riesgo', 'riesgo')} className="p-2.5 bg-[#2b93bc] hover:bg-[#237b9e] rounded text-white shadow-sm flex flex-col justify-between h-14 cursor-pointer transition-all hover:scale-[1.01] group relative">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-95 leading-none flex items-center justify-between">
              Valor del Stock en Riesgo (Mes)
              <Eye className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
            </p>
            <h3 className="text-base font-black tracking-tight leading-none m-0">
              S/. {data?.kpis?.valorTotalEnRiesgo?.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
            </h3>
          </div>

          <div onClick={() => abrirModal('Auditoría: Lotes Próximos a Vencer en el Mes', 'lotes')} className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded shadow-sm flex items-center justify-between h-14 cursor-pointer transition-all hover:scale-[1.01] group">
            <div className="flex flex-col justify-between h-full">
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-none">Lotes por Vencer en el Mes</p>
              <h3 className="text-base font-black text-slate-900 leading-none m-0">
                {data?.kpis?.totalLotesProximosVencer || 0} <span className="text-[9px] text-slate-400 font-normal">lotes</span>
              </h3>
            </div>
            <div className="p-1 bg-amber-50 text-amber-500 group-hover:bg-amber-100 rounded border border-amber-100 transition-colors">
              <AlertTriangle className="h-3.5 w-3.5 fill-amber-100" />
            </div>
          </div>

          <div onClick={() => abrirModal('Auditoría: Alertas de Productos Críticos (Stock Bajo)', 'criticos')} className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded shadow-sm flex items-center justify-between h-14 cursor-pointer transition-all hover:scale-[1.01] group">
            <div className="flex flex-col justify-between h-full">
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-none">Bajos en Stock (Críticos)</p>
              <h3 className="text-base font-black text-rose-600 leading-none m-0">
                {data?.kpis?.totalProductosCriticos || 0} <span className="text-[9px] text-slate-400 font-normal">prod.</span>
              </h3>
            </div>
            <div className="p-1 bg-rose-50 text-rose-500 group-hover:bg-rose-100 rounded border border-rose-100 transition-colors">
              <PackageX className="h-3.5 w-3.5" />
            </div>
          </div>

          <div onClick={() => abrirModal('Auditoría: Insumos de Mayor Demanda del Período', 'demanda')} className="p-2.5 bg-[#2cb978] hover:bg-[#229761] rounded text-white shadow-sm flex flex-col justify-between h-14 cursor-pointer transition-all hover:scale-[1.01] group relative">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-95 leading-none flex items-center justify-between">
              Máxima Demanda Mensual (Top 1)
              <Eye className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
            </p>
            <div className="flex items-baseline justify-between gap-1">
              <h3 className="text-base font-black tracking-tight leading-none m-0 truncate max-w-[70%]">
                {data?.productosMayorDemanda && data.productosMayorDemanda.length > 0 ? data.productosMayorDemanda[0].NombreProducto : 'Sin datos'}
              </h3>
              <span className="text-[10px] font-black opacity-90 whitespace-nowrap">({data?.kpis?.consumoSemanal?.toLocaleString() || 0} u.)</span>
            </div>
          </div>
        </div>

        {/* Gráfico de Tendencias */}
        <div className="bg-white rounded border border-slate-200 shadow-sm p-2.5 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1 mb-2">
            <h2 className="text-[10px] font-extrabold text-[#0f2942] uppercase tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-3 bg-[#e05252] inline-block rounded-sm"></span>
              Tendencias de Movimiento e Insumos de Mayor Demanda (Top 10)
            </h2>
            <div className="flex items-center gap-3 text-[9px] font-bold text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-[#ff4554]"></span> Total Unidades</span>
              <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-[#2cb978]"></span> Veces Solicitado</span>
            </div>
          </div>

          <div className="w-full h-40">
            {data?.productosMayorDemanda && data.productosMayorDemanda.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.productosMayorDemanda} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="1 3" vertical={true} stroke="#e2e8f0" />
                  <XAxis dataKey="NombreProducto" tick={{ fill: '#334155', fontSize: 8, fontWeight: 700 }} interval={0} tickFormatter={(val) => val.length > 12 ? `${val.substring(0, 10)}..` : val} />
                  <YAxis yAxisId="left" tick={{ fill: '#ff4554', fontSize: 8, fontWeight: 700 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: '#2cb978', fontSize: 8, fontWeight: 700 }} />
                  <Tooltip contentStyle={{ fontSize: '9px', padding: '4px', borderRadius: '4px', fontWeight: 'bold' }} wrapperStyle={{ zIndex: 100 }} />
                  <Line yAxisId="left" type="monotone" dataKey="TotalUnidadesMovidas" stroke="#ff4554" strokeWidth={1.5} dot={{ r: 2 }} activeDot={{ r: 4 }} />
                  <Line yAxisId="right" type="monotone" dataKey="VecesSolicitado" stroke="#2cb978" strokeWidth={1.5} dot={{ r: 2 }} activeDot={{ r: 4 }} />
                  {data.productosMayorDemanda.map((row, idx) => (
                    <ReferenceLine key={idx} yAxisId="left" x={row.NombreProducto} stroke="#cbd5e1" strokeWidth={0.5} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 font-bold text-[10px]">No hay transacciones registradas en este mes.</div>
            )}
          </div>
        </div>

        {/* Sección Distribución Inferior */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 items-stretch">
          <div className="bg-white rounded border border-slate-200 shadow-sm p-2.5 flex flex-col h-[230px]">
            <h2 className="text-[10px] font-extrabold text-[#0f2942] uppercase tracking-wider mb-2 border-b border-slate-100 pb-1">
              Alerta de Productos Bajos en Stock (Menores a {stockMinimo} u.)
            </h2>
            <div className="w-full flex-1 min-h-0">
              {data?.productosStockMinimo && data.productosStockMinimo.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.productosStockMinimo.slice(0, 8)} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="NombreProducto" tick={{ fill: '#64748b', fontSize: 8, fontWeight: 700 }} interval={0} tickFormatter={(val) => val.length > 10 ? `${val.substring(0, 8)}..` : val} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 8, fontWeight: 700 }} />
                    <Tooltip contentStyle={{ fontSize: '9px', fontWeight: 'bold' }} formatter={(val) => [val, 'Stock Actual']} />
                    <Bar dataKey="StockActual" fill="#008080" radius={[2, 2, 0, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 font-bold text-[10px]">Inventario óptimo.</div>
              )}
            </div>
          </div>

          <div className="bg-[#0b132b] rounded border border-slate-900 shadow-xl p-2.5 flex flex-col h-[230px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-2">
              <h2 className="text-[10px] font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-1">
                <span className="w-1.5 h-3 bg-[#00b4d8] inline-block rounded-sm"></span>
                Tendencia Temporal de Alertas (Ene - Actual)
              </h2>
              <div className="flex items-center gap-2 text-[7px] font-bold uppercase tracking-wider">
                <span className="flex items-center gap-0.5 text-[#a855f7]"><span className="w-1.5 h-1.5 rounded-full bg-[#a855f7]"></span> Críticos</span>
                <span className="flex items-center gap-0.5 text-[#00b4d8]"><span className="w-1.5 h-1.5 rounded-full bg-[#00b4d8]"></span> Atendidos</span>
              </div>
            </div>

            <div className="w-full flex-1 min-h-0">
              {tendenciaFormateada.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tendenciaFormateada} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorCriticos" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.5}/>
                        <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0}/>
                      </linearGradient>
                      <linearGradient id="colorAtendidos" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00b4d8" stopOpacity={0.6}/>
                        <stop offset="95%" stopColor="#00b4d8" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" opacity={0.3} />
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 8, fontWeight: 700 }} axisLine={{ stroke: '#1e293b' }} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 8, fontWeight: 700 }} axisLine={{ stroke: '#1e293b' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', fontSize: '9px', color: '#f8fafc', fontWeight: 'bold' }} itemStyle={{ color: '#f8fafc' }} />
                    <Area type="linear" dataKey="cantidad" stroke="#a855f7" strokeWidth={2} fillOpacity={1} fill="url(#colorCriticos)" />
                    <Area type="linear" dataKey="atendidos" stroke="#00b4d8" strokeWidth={2} fillOpacity={1} fill="url(#colorAtendidos)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 font-bold text-[10px]">Sin histórico disponible.</div>
              )}
            </div>
          </div>

          <div className="bg-white rounded border border-slate-200 shadow-sm p-2.5 flex flex-col h-[230px]">
            <h2 className="text-[10px] font-extrabold text-[#0f2942] uppercase tracking-wider border-b border-slate-100 pb-1 mb-1">
              Vencimientos de Lotes por Mes
            </h2>
            <div className="flex-1 w-full flex flex-col justify-between overflow-hidden">
              <div className="w-full h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={distribucionFormateada.filter(item => item.value > 0)} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={22} outerRadius={34} paddingAngle={2}>
                      {distribucionFormateada.filter(item => item.value > 0).map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(val) => [`${val} Prod./Lotes`, 'Total']} contentStyle={{ fontSize: '9px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="border-t border-slate-50 pt-1.5 overflow-y-auto max-h-[85px]">
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[8px] font-bold text-slate-500">
                  {distribucionFormateada.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-slate-50 pb-0.5">
                      <span className="truncate uppercase flex items-center gap-1 pr-1">
                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }}></span>{entry.name}
                      </span>
                      <span className="text-slate-900 font-black flex-shrink-0">{entry.value} u.</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* MODAL CON DESCARGA DIRECTA DE PDF */}
      {modal.isOpen && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          {/* Asignamos la referencia useRef aquí */}
          <div ref={modalRef} className="bg-white rounded-md border border-slate-200 shadow-xl w-full max-w-4xl flex flex-col max-h-[85vh] text-[10px]">
            <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-md">
              <h2 className="text-xs font-black text-[#0f2942] uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-600"></span>
                {modal.title}
              </h2>
              
              <div className="flex items-center gap-1.5">
                {/* BOTÓN NUEVO CORREGIDO PARA DESCARGA DIRECTA */}
                <button 
                  onClick={descargarPDF} 
                  disabled={isExporting}
                  title="Descargar archivo PDF"
                  className="flex items-center gap-1 px-2 py-1 text-[9px] font-bold uppercase bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-colors disabled:opacity-50"
                >
                  <Download className="w-3 h-3" />
                  {isExporting ? 'Generando...' : 'Descargar PDF'}
                </button>
                
                <button onClick={cerrarModal} className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-600 uppercase border-b border-slate-200 tracking-wider">
                    <th className="p-2 border-r border-slate-200">Producto / Insumo</th>
                    {(modal.type === 'riesgo' || modal.type === 'lotes') && (
                      <>
                        <th className="p-2 border-r border-slate-200">Lote</th>
                        <th className="p-2 border-r border-slate-200">Almacén de Ubicación</th>
                        <th className="p-2 border-r border-slate-200 text-center">F. Vencimiento</th>
                        <th className="p-2 text-right">Dinero en Riesgo</th>
                      </>
                    )}
                    {modal.type === 'criticos' && (
                      <>
                        <th className="p-2 border-r border-slate-200 text-center">Límite Permitido</th>
                        <th className="p-2 text-right">Stock Actual Físico</th>
                      </>
                    )}
                    {modal.type === 'demanda' && (
                      <>
                        <th className="p-2 border-r border-slate-200 text-center">Veces Solicitado</th>
                        <th className="p-2 text-right">Total Unidades Movidas</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {(modal.type === 'riesgo' || modal.type === 'lotes') && (data?.productosVencimiento || []).map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2 font-bold text-slate-900 border-r border-slate-100">{row.NombreProducto}</td>
                      <td className="p-2 font-mono text-slate-500 border-r border-slate-100">{row.Lote || 'N/A'}</td>
                      <td className="p-2 text-slate-600 border-r border-slate-100">{row.NombreAlmacen}</td>
                      <td className="p-2 text-center font-bold text-amber-600 border-r border-slate-100">{formatFecha(row.FechaVencimiento)}</td>
                      <td className="p-2 text-right font-black text-rose-600">S/. {Number(row.DineroEnRiesgo || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))}

                  {modal.type === 'criticos' && (data?.productosStockMinimo || []).map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2 font-bold text-slate-900 border-r border-slate-100">{row.NombreProducto}</td>
                      <td className="p-2 text-center text-slate-500 border-r border-slate-100 font-bold">{stockMinimo} u.</td>
                      <td className="p-2 text-right font-black text-rose-600">{Number(row.StockActual || 0).toLocaleString()} u.</td>
                    </tr>
                  ))}

                  {modal.type === 'demanda' && (data?.productosMayorDemanda || []).map((row, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2 font-bold text-slate-900 border-r border-slate-100">{row.NombreProducto}</td>
                      <td className="p-2 text-center text-emerald-600 font-black border-r border-slate-100">{Number(row.VecesSolicitado || 0).toLocaleString()} veces</td>
                      <td className="p-2 text-right font-black text-slate-900">{Number(row.TotalUnidadesMovidas || 0).toLocaleString()} u.</td>
                    </tr>
                  ))}

                  {((modal.type === 'riesgo' || modal.type === 'lotes') && !data?.productosVencimiento?.length) ||
                    (modal.type === 'criticos' && !data?.productosStockMinimo?.length) ||
                    (modal.type === 'demanda' && !data?.productosMayorDemanda?.length) ? (
                      <tr>
                        <td colSpan={5} className="text-center p-6 text-slate-400 font-bold">No se encontraron registros de auditoría para este indicador.</td>
                      </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="p-2 border-t border-slate-100 bg-slate-50 rounded-b-md text-right text-[9px] text-slate-400 font-semibold">
              Mostrando auditoría del período seleccionado: {mes}/{anio}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}