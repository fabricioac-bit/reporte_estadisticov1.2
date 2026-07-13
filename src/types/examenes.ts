// Tipos para el módulo de Exámenes Diagnósticos (Medicina)

export interface ExamenesKPIs {
  totalExamenes: number;
  variacionTotalExamenes: number; // % vs periodo anterior
  tiempoPromedioResultado: number; // en días
  variacionTiempoResultado: number; // % vs periodo anterior
  resultadosPendientes: number;
}

export interface ExamenPorTipo {
  tipo: string; // ej: Hemograma, Rayos X, Ecografía, RM
  cantidad: number;
  porcentaje: number;
}

export interface ExamenPorServicio {
  servicio: string; // ej: Emergencia, UCI, Medicina General
  laboratorio: number;
  imagenologia: number;
  otros: number;
}

export interface EstadoSolicitudExamen {
  estado: 'Completado' | 'En Proceso' | 'Pendiente';
  cantidad: number;
}

export interface FilaTopExamen {
  id: number;
  nombreExamen: string;
  volumenPorcentaje: number;
  costoPromedio: number;
  servicioSolicitante: string;
}

export interface RespuestaExamenesDiagnosticos {
  kpis: ExamenesKPIs;
  porTipo: ExamenPorTipo[];
  porServicio: ExamenPorServicio[];
  porEstado: EstadoSolicitudExamen[];
  topExamenes: FilaTopExamen[];
}

export interface ParamsFiltroExamenes {
  fechaInicio: string;
  fechaFin: string;
  tipoExamen?: string; // 'Todos' | 'Laboratorio' | 'Imagenologia' | ...
  departamentoId?: string; // 'Todos' | id de servicio/departamento
}

export interface DepartamentoOption {
  id: string;
  nombre: string;
}
