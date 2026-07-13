import { 
  getEstadisticasHospitalizacion, 
  getPacientesPorEspecialidad, // <-- NUEVA IMPORTACIÓN
  ReporteHospitalizacion, 
  PacienteDetalleHospitalizacion // <-- NUEVA INTERFAZ
} from '@/repositories/hospitalizacionRepository';

// 1. FUNCIÓN GENERAL: Mantiene el flujo de estadísticas limpio
export async function obtenerReporteCamas(fechaInicio: string, fechaFin: string): Promise<ReporteHospitalizacion[]> {
  // Lógica de negocio (si se requiere en el futuro)
  const datos = await getEstadisticasHospitalizacion(fechaInicio, fechaFin);
  return datos;
}

// 2. NUEVA FUNCIÓN: Sirve de puente para obtener el listado detallado de pacientes del modal
export async function obtenerPacientesPorEspecialidad(
  fechaInicio: string, 
  fechaFin: string, 
  especialidad: string
): Promise<PacienteDetalleHospitalizacion[]> {
  
  // Enviamos los parámetros al repositorio de forma ordenada
  const pacientes = await getPacientesPorEspecialidad(fechaInicio, fechaFin, especialidad);
  return pacientes;
}