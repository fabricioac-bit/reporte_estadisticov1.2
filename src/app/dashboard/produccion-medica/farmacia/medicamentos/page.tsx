'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios'; 
import { Calendar, RefreshCw, BarChart3, TrendingUp, Package, DollarSign, X, FileText, Download } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, Cell, AreaChart, Area } from 'recharts';
import { FarmaciaItem } from '@/types/farmacia';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface VentasServicioItem {
  ServicioOriginario: string;
  TotalVentas: number;
  TotalUnidades: number;
}

export default function FarmaciaMedicamentosDashboard() {
  const BAR_COLORS = ['#0284c7', '#0d9488', '#0891b2', '#4f46e5', '#2563eb'];

  const [fechaInicio, setFechaInicio] = useState('2026-07-01');
  const [fechaFin, setFechaFin] = useState('2026-07-11');
  const [rawData, setRawData] = useState<FarmaciaItem[]>([]);
  const [dataServicios, setDataServicios] = useState<VentasServicioItem[]>([]);
  
  const [servicioGrafico3, setServicioGrafico3] = useState('TODOS');
  const [servicioGrafico4, setServicioGrafico4] = useState('TODOS');
  
  // Modales independientes
  const [isModal3Open, setIsModal3Open] = useState(false);
  const [isModal4Open, setIsModal4Open] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchFarmaciaData = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `/api/produccion-medica/farmacia/medicamentos?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`
      );
      
      if (response.data.medicamentos) {
        setRawData(response.data.medicamentos);
        setDataServicios(response.data.servicios);
      } else {
        setRawData(response.data);
        const resServicios = await axios.get(
          `/api/produccion-medica/farmacia/servicios?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`
        );
        setDataServicios(resServicios.data);
      }
    } catch (error) {
      console.error("Error cargando datos de farmacia:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarmaciaData();
  }, [fechaInicio, fechaFin]);

  // --- PROCESAMIENTO GLOBAL ---
  const totalCantidad = rawData.reduce((acc, curr) => acc + curr.cantidad, 0);
  const medicamentosAgrupados = rawData.reduce((acc: Record<string, number>, curr) => {
    acc[curr.Nombre] = (acc[curr.Nombre] || 0) + curr.cantidad;
    return acc;
  }, {});

  const dataBarras = Object.entries(medicamentosAgrupados)
    .map(([name, value]) => ({
      name,
      value,
      porcentaje: totalCantidad > 0 ? `${((value / totalCantidad) * 100).toFixed(1)}%` : '0%'
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const tendenciasAgrupadas = rawData.reduce((acc: Record<string, { cantidad: number; total: number }>, curr) => {
    const fecha = curr.fechaCreacion;
    if (!acc[fecha]) acc[fecha] = { cantidad: 0, total: 0 };
    acc[fecha].cantidad += curr.cantidad;
    acc[fecha].total += curr.Total;
    return acc;
  }, {});

  const dataLineas = Object.entries(tendenciasAgrupadas)
    .map(([fecha, valores]) => ({
      fecha,
      cantidad: valores.cantidad,
      total: valores.total
    }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const totalInversion = rawData.reduce((acc, curr) => acc + curr.Total, 0);
  const totalRecetas = new Set(rawData.map(item => item.idCuentaAtencion)).size;

  // --- FILTRADOS EXCLUSIVOS POR GRÁFICO (PARA VISTAS Y MODALES) ---
  const serviciosFiltradosG3 = servicioGrafico3 === 'TODOS'
    ? dataServicios
    : dataServicios.filter(item => item.ServicioOriginario === servicioGrafico3);

  const serviciosFiltradosG4 = servicioGrafico4 === 'TODOS'
    ? dataServicios
    : dataServicios.filter(item => item.ServicioOriginario === servicioGrafico4);

  // Filtrado de la data cruda de pacientes para el Modal 4 según su selector de servicio
  const rawDataFiltradaG4 = servicioGrafico4 === 'TODOS'
    ? rawData
    : rawData.filter(item => item.ServicioOriginario === servicioGrafico4);

  // --- FUNCIÓN EXPORTAR REPORTE CLÍNICO A PDF (AHORA RECONOCE EL FILTRO DEL G4) ---
// --- FUNCIÓN EXPORTAR REPORTE CLÍNICO A PDF ---
  const descargarPDFDetalle = () => {
    // Inicializar jsPDF de manera compatible
    const doc = new jsPDF({
      orientation: 'landscape', // Cambiado a horizontal para que quepan bien todas las columnas
      unit: 'mm',
      format: 'a4'
    });

    doc.setFontSize(14);
    doc.text('REPORTE DETALLADO DE MEDICAMENTOS DISPENSADOS POR SERVICIO', 14, 15);
    doc.setFontSize(10);
    doc.text(`Rango: ${fechaInicio} al ${fechaFin} | Filtro: ${servicioGrafico4}`, 14, 22);

    const tableRows: any[] = [];
    
    // Usamos la data ya filtrada por el gráfico 4
    rawDataFiltradaG4.forEach((item) => {
      const costoUnidad = item.Total / (item.cantidad || 1);
      const nombreServicio = item.ServicioOriginario || 'SIN SERVICIO ASIGNADO';
      const nombrePaciente = item.PACIENTE || 'COMPRA INMEDIATA';

      tableRows.push([
        nombreServicio,
        nombrePaciente,
        item.idCuentaAtencion || 'N/A',
        item.Nombre || 'N/A',
        `S/. ${costoUnidad.toFixed(2)}`,
        `${item.cantidad} u`,
        `S/. ${item.Total.toFixed(2)}`
      ]);
    });

    // Ejecución segura de autoTable
    autoTable(doc, {
      head: [['Servicio', 'Paciente', 'N° Cuenta', 'Medicamento', 'Costo U.', 'Cant.', 'Total']],
      body: tableRows,
      startY: 28,
      theme: 'grid',
      styles: { fontSize: 8, font: 'helvetica' },
      headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' }
      }
    });

    doc.save(`Detalle_Dispensacion_Farmacia_${servicioGrafico4}_${fechaInicio}_${fechaFin}.pdf`);
  };

  return (
    <div className="p-6 bg-slate-50 min-h-screen text-slate-800 space-y-6">
      
      {/* Encabezado Principal Global */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-5 rounded-xl border border-slate-200 shadow-sm gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 uppercase">
            Módulo de Producción Médica — <span className="text-sky-600">Farmacia</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">Análisis de rotación de medicamentos y demanda histórica institucional</p>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <div className="flex items-center gap-2 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-medium">
            <Calendar className="w-4 h-4 text-sky-600" />
            <input 
              type="date" 
              value={fechaInicio} 
              onChange={(e) => setFechaInicio(e.target.value)}
              className="bg-transparent text-slate-800 outline-none"
            />
            <span className="text-slate-400 font-bold">AL</span>
            <input 
              type="date" 
              value={fechaFin} 
              onChange={(e) => setFechaFin(e.target.value)}
              className="bg-transparent text-slate-800 outline-none"
            />
          </div>

          <button 
            onClick={fetchFarmaciaData}
            disabled={loading}
            className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 p-2.5 rounded-lg transition text-white shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border-l-4 border-l-sky-500 border-y border-r border-slate-200 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs text-slate-500 font-bold tracking-wider uppercase">Medicamentos Dispensados</p>
            <h3 className="text-2xl font-bold mt-1 text-slate-900">{totalCantidad.toLocaleString()}</h3>
          </div>
          <div className="p-3 bg-sky-50 rounded-xl text-sky-600"><Package className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border-l-4 border-l-teal-500 border-y border-r border-slate-200 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs text-slate-500 font-bold tracking-wider uppercase">Monto Invertido</p>
            <h3 className="text-2xl font-bold mt-1 text-teal-600">S/. {totalInversion.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
          </div>
          <div className="p-3 bg-teal-50 rounded-xl text-teal-600"><DollarSign className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border-l-4 border-l-indigo-500 border-y border-r border-slate-200 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs text-slate-500 font-bold tracking-wider uppercase">Atenciones Recetadas</p>
            <h3 className="text-2xl font-bold mt-1 text-indigo-600">{totalRecetas.toLocaleString()}</h3>
          </div>
          <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600"><BarChart3 className="w-5 h-5" /></div>
        </div>

        <div className="bg-white p-5 rounded-xl border-l-4 border-l-cyan-500 border-y border-r border-slate-200 flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs text-slate-500 font-bold tracking-wider uppercase">Promedio x Receta</p>
            <h3 className="text-2xl font-bold mt-1 text-cyan-600">{(totalRecetas > 0 ? totalCantidad / totalRecetas : 0).toFixed(1)} <span className="text-xs text-slate-400 font-normal">unds</span></h3>
          </div>
          <div className="p-3 bg-cyan-50 rounded-xl text-cyan-600"><TrendingUp className="w-5 h-5" /></div>
        </div>
      </div>

      {/* Sección de Gráficos Superiores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-xs font-bold text-slate-700 mb-4 uppercase tracking-wider">Tendencia diaria de consumo e Inversión</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dataLineas}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="fecha" stroke="#94a3b8" fontSize={11} />
                <YAxis yAxisId="left" stroke="#94a3b8" fontSize={11} />
                <YAxis yAxisId="right" orientation="right" stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#334155' }} />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="cantidad" name="Unidades" stroke="#0284c7" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <Line yAxisId="right" type="monotone" dataKey="total" name="Inversión (S/.)" stroke="#0d9488" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-xs font-bold text-slate-700 mb-4 uppercase tracking-wider">Top 5 Medicamentos de Mayor Rotación</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataBarras} layout="vertical" margin={{ top: 10, right: 40, left: 25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" unit="%" stroke="#94a3b8" fontSize={11} axisLine={false} />
                <YAxis dataKey="name" type="category" stroke="#475569" fontSize={11} fontStyle="bold" width={100} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                <Bar dataKey="value" fill="#0284c7" radius={[0, 4, 4, 0]} barSize={22}>
                  <LabelList dataKey="porcentaje" position="insideRight" fill="#fff" fontSize={10} fontWeight="bold" />
                  {dataBarras.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Sección Inferior */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Gráfico 3: Financiero */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Distribución Financiera por Servicio</h2>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select 
                value={servicioGrafico3} 
                onChange={(e) => setServicioGrafico3(e.target.value)}
                className="bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[10px] uppercase px-2.5 py-1.5 rounded-lg outline-none cursor-pointer focus:border-sky-500 transition"
              >
                <option value="TODOS">[ TODOS ]</option>
                {dataServicios.map((item, idx) => (
                  <option key={idx} value={item.ServicioOriginario}>{item.ServicioOriginario}</option>
                ))}
              </select>
              <button 
                onClick={() => setIsModal3Open(true)}
                className="flex items-center gap-1 bg-sky-50 text-sky-700 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg border border-sky-200 text-[10px] font-bold transition"
              >
                <FileText className="w-3.5 h-3.5" /> Detalle
              </button>
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviciosFiltradosG3} margin={{ top: 20, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="ServicioOriginario" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={10} axisLine={false} unit="S/." />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1' }} />
                <Bar dataKey="TotalVentas" fill="#0284c7" radius={[4, 4, 0, 0]} barSize={30}>
                  <LabelList dataKey="TotalVentas" position="top" formatter={(v: any) => `S/.${Math.round(v)}`} stroke="#475569" fontSize={9} fontWeight="bold" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico 4: Diseño de Área Apilada */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Unidades Dispensadas por Servicio</h2>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select 
                value={servicioGrafico4} 
                onChange={(e) => setServicioGrafico4(e.target.value)}
                className="bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[10px] uppercase px-2.5 py-1.5 rounded-lg outline-none cursor-pointer focus:border-emerald-500 transition"
              >
                <option value="TODOS">[ TODOS ]</option>
                {dataServicios.map((item, idx) => (
                  <option key={idx} value={item.ServicioOriginario}>{item.ServicioOriginario}</option>
                ))}
              </select>
              <button 
                onClick={() => setIsModal4Open(true)}
                className="flex items-center gap-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg border border-emerald-200 text-[10px] font-bold transition"
              >
                <FileText className="w-3.5 h-3.5" /> Detalle
              </button>
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={serviciosFiltradosG4} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorUnidades" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="ServicioOriginario" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={10} axisLine={false} unit=" u" />
                <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1' }} />
                <Area type="monotone" dataKey="TotalUnidades" name="Medicamentos" stroke="#0d9488" strokeWidth={2.5} fillOpacity={1} fill="url(#colorUnidades)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* MODAL 3: Filtrado en base al selector del G3 */}
      {isModal3Open && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-4xl flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-sky-600" /> Reporte Analítico de Producción por Servicios
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">Consolidado general filtrado por: <span className="font-bold text-sky-600">{servicioGrafico3}</span></p>
              </div>
              <button onClick={() => setIsModal3Open(false)} className="text-slate-400 hover:text-slate-600 p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500 uppercase font-bold text-[10px] bg-slate-50">
                    <th className="py-3 px-3">Servicio Médico Originario</th>
                    <th className="py-3 px-3 text-right">Medicamentos (Unidades)</th>
                    <th className="py-3 px-3 text-right">Recaudación Total (S/.)</th>
                    <th className="py-3 px-3 text-right">Ticket Promedio por Unidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                  {serviciosFiltradosG3.map((item, idx) => {
                    const ticketPromedio = item.TotalUnidades > 0 ? item.TotalVentas / item.TotalUnidades : 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3 uppercase text-[11px] font-bold text-slate-800">{item.ServicioOriginario}</td>
                        <td className="py-3 px-3 text-right text-emerald-600 font-bold">{item.TotalUnidades} u</td>
                        <td className="py-3 px-3 text-right text-slate-900 font-bold">S/. {item.TotalVentas.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-right text-slate-400 font-medium">S/. {ticketPromedio.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50 rounded-b-xl">
              <button 
                onClick={() => setIsModal3Open(false)} 
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition"
              >
                Cerrar Ventana
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Filtrado en base al selector del G4 */}
      {isModal4Open && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-5xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Desglose Técnico de Dispensación Paciente por Servicio</h3>
                <p className="text-[10px] text-slate-400 font-medium">Lista filtrada para el servicio: <span className="font-bold text-emerald-600">{servicioGrafico4}</span></p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={descargarPDFDetalle}
                  className="flex items-center gap-1 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg transition shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" /> Exportar PDF
                </button>
                <button onClick={() => setIsModal4Open(false)} className="text-slate-400 hover:text-slate-600 p-1.5"><X className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500 uppercase font-bold text-[10px] bg-slate-50">
                    <th className="py-2 px-2">Servicio Originario</th>
                    <th className="py-2 px-2">Paciente</th>
                    <th className="py-2 px-2">N° Cuenta</th>
                    <th className="py-2 px-2">Medicamento</th>
                    <th className="py-2 px-2 text-right">Costo Unidad</th>
                    <th className="py-2 px-2 text-right">Cantidad</th>
                    <th className="py-2 px-2 text-right">Costo Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {rawDataFiltradaG4.map((item: any, index) => {
                    const costoUnidad = item.Total / (item.cantidad || 1);
                    const nombreServicio = item.ServicioOriginario || item.servicio || 'N/A';
                    const nombrePaciente = item.PACIENTE || item.Paciente || 'COMPRA INMEDIATA';

                    return (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="py-2 px-2 uppercase text-[10px] font-bold text-slate-900">{nombreServicio}</td>
                        <td className="py-2 px-2 uppercase text-[11px]">{nombrePaciente}</td>
                        <td className="py-2 px-2 text-slate-500 font-mono">{item.idCuentaAtencion || 'N/A'}</td>
                        <td className="py-2 px-2 text-sky-800 font-semibold">{item.Nombre || 'N/A'}</td>
                        <td className="py-2 px-2 text-right text-slate-400">S/. {costoUnidad.toFixed(2)}</td>
                        <td className="py-2 px-2 text-right font-bold text-teal-600">{item.cantidad} u</td>
                        <td className="py-2 px-2 text-right font-bold text-slate-900">S/. {item.Total.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}