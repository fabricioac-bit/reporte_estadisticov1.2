'use client';

import React from 'react';
import { X, Calendar, Clock, UserCheck, FileText, AlertTriangle, TrendingUp } from 'lucide-react';

interface DetalleDiaData {
  cuposDisponibles: number;
  citasProgramadas: number;
  atendidosReales: number;
  pseudoatendidos: number;
  productividad: number;
}

interface DetalleDiaModalProps {
  medico: string;
  especialidad: string;
  turno: string;
  dia: string;
  fecha: string;
  data: DetalleDiaData;
  onClose: () => void;
}

export default function DetalleDiaModal({ medico, especialidad, turno, dia, fecha, data, onClose }: DetalleDiaModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4 mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CABECERA */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">{medico}</h3>
            <p className="text-xs text-slate-500">{especialidad}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg transition">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* INFO DEL DIA */}
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>{fecha}</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{turno === 'M' ? 'Mañana' : 'Tarde'}</span>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <KpiSmall icon={<Calendar className="w-4 h-4" />} label="Cupos" value={data.cuposDisponibles} color="text-blue-600" bg="bg-blue-50" />
          <KpiSmall icon={<FileText className="w-4 h-4" />} label="Citas" value={data.citasProgramadas} color="text-slate-600" bg="bg-slate-100" />
          <KpiSmall icon={<UserCheck className="w-4 h-4" />} label="Atendidos" value={data.atendidosReales} color="text-emerald-600" bg="bg-emerald-50" />
          <KpiSmall icon={<TrendingUp className="w-4 h-4" />} label="Productividad" value={`${data.productividad}%`} color="text-violet-600" bg="bg-violet-50" />
        </div>

        {/* PSEUDOATENDIDOS (condicional) */}
        {data.pseudoatendidos > 0 && (
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <span className="text-xs font-bold text-amber-700">Pseudoatendidos detectados</span>
              <p className="text-lg font-black text-amber-600">{data.pseudoatendidos}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiSmall({ icon, label, value, color, bg }: { icon: React.ReactNode; label: string; value: string | number; color: string; bg: string }) {
  return (
    <div className="bg-white border border-slate-100 p-3 rounded-xl flex items-center gap-3">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${bg} ${color}`}>
        {icon}
      </div>
      <div>
        <span className="text-[10px] font-bold text-slate-400 uppercase block">{label}</span>
        <span className="text-lg font-black text-slate-800">{value}</span>
      </div>
    </div>
  );
}