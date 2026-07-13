import {
  ParamsFiltroExamenes,
  ExamenPorTipo,
  ExamenPorServicio,
  EstadoSolicitudExamen,
  FilaTopExamen,
  DepartamentoOption,
} from '@/types/examenes';

/**
 * ============================================================================
 *  REPOSITORIO MOCK — Exámenes Diagnósticos
 * ============================================================================
 *  Este repositorio genera datos de ejemplo (deterministas, no aleatorios)
 *  para poder construir y validar el módulo de Exámenes Diagnósticos antes
 *  de conectar las tablas reales de SQL Server.
 *
 *  CUANDO SE CONECTE LA BASE DE DATOS REAL:
 *  - Mantener exactamente los mismos métodos públicos y sus firmas.
 *  - Reemplazar el cuerpo de cada método por una consulta `executeQuery`
 *    contra SQL Server (ver `triaje.repository.ts` o
 *    `emergencia-atenciones.repository.ts` como referencia de patrón).
 *  - El `service` y la `api route` no necesitarán cambios si se respeta
 *    el contrato (tipos de entrada/salida) definido en `types/examenes.ts`.
 * ============================================================================
 */
export class ExamenesRepository {
  /**
   * Lista de departamentos/servicios solicitantes (para el filtro superior).
   * MOCK: catálogo fijo. REAL: SELECT DISTINCT sobre tabla de Servicios.
   */
  async obtenerDepartamentos(): Promise<DepartamentoOption[]> {
    return [
      { id: '1', nombre: 'Emergencia' },
      { id: '2', nombre: 'UCI' },
      { id: '3', nombre: 'Medicina General' },
      { id: '4', nombre: 'Consulta Externa' },
      { id: '5', nombre: 'Hospitalización' },
    ];
  }

  /**
   * Totales generales de exámenes y tiempos de resultado en el rango de fechas.
   * MOCK: valores fijos representativos. REAL: agregaciones SQL (COUNT, AVG).
   */
  async obtenerTotalesYTiempos(params: ParamsFiltroExamenes): Promise<{
    totalExamenes: number;
    totalExamenesPeriodoAnterior: number;
    tiempoPromedioResultado: number;
    tiempoPromedioPeriodoAnterior: number;
    resultadosPendientes: number;
  }> {
    return {
      totalExamenes: 12500,
      totalExamenesPeriodoAnterior: 11315,
      tiempoPromedioResultado: 3.2,
      tiempoPromedioPeriodoAnterior: 3.48,
      resultadosPendientes: 450,
    };
  }

  /**
   * Distribución de exámenes por tipo (para el gráfico de dona "Most Performed Exams").
   * MOCK: distribución fija. REAL: GROUP BY tipo de examen.
   */
  async obtenerExamenesPorTipo(params: ParamsFiltroExamenes): Promise<ExamenPorTipo[]> {
    return [
      { tipo: 'Hemograma', cantidad: 4375, porcentaje: 35 },
      { tipo: 'Rayos X', cantidad: 2500, porcentaje: 20 },
      { tipo: 'Resonancia Magnética', cantidad: 2500, porcentaje: 20 },
      { tipo: 'Ecografía', cantidad: 1875, porcentaje: 15 },
      { tipo: 'Tomografía', cantidad: 1250, porcentaje: 10 },
    ];
  }

  /**
   * Exámenes por servicio solicitante, desagregado por categoría
   * (para el gráfico de barras "Exams by Service/Department").
   * MOCK: valores fijos por servicio. REAL: GROUP BY servicio + tipo.
   */
  async obtenerExamenesPorServicio(params: ParamsFiltroExamenes): Promise<ExamenPorServicio[]> {
    return [
      { servicio: 'Emergencia', laboratorio: 95, imagenologia: 70, otros: 20 },
      { servicio: 'UCI', laboratorio: 80, imagenologia: 55, otros: 15 },
      { servicio: 'Medicina General', laboratorio: 60, imagenologia: 35, otros: 10 },
      { servicio: 'Consulta Externa', laboratorio: 45, imagenologia: 30, otros: 12 },
      { servicio: 'Hospitalización', laboratorio: 38, imagenologia: 22, otros: 8 },
    ];
  }

  /**
   * Estado de las solicitudes de examen (para el gráfico de dona "Exam Request Status").
   * MOCK: distribución fija. REAL: GROUP BY estado de la orden.
   */
  async obtenerEstadoSolicitudes(params: ParamsFiltroExamenes): Promise<EstadoSolicitudExamen[]> {
    return [
      { estado: 'Completado', cantidad: 8125 },
      { estado: 'En Proceso', cantidad: 2750 },
      { estado: 'Pendiente', cantidad: 1625 },
    ];
  }

  /**
   * Top de exámenes más solicitados (para la tabla "Top 5 Requested Exams").
   * MOCK: filas fijas representativas. REAL: ORDER BY volumen DESC con TOP 5.
   */
  async obtenerTopExamenes(params: ParamsFiltroExamenes): Promise<FilaTopExamen[]> {
    return [
      { id: 1, nombreExamen: 'Hemograma Completo', volumenPorcentaje: 35, costoPromedio: 135, servicioSolicitante: 'UCI' },
      { id: 2, nombreExamen: 'Rayos X', volumenPorcentaje: 20, costoPromedio: 150, servicioSolicitante: 'Hospitalización' },
      { id: 3, nombreExamen: 'Resonancia Magnética', volumenPorcentaje: 15, costoPromedio: 155, servicioSolicitante: 'UCI' },
      { id: 4, nombreExamen: 'Examen de Orina', volumenPorcentaje: 10, costoPromedio: 100, servicioSolicitante: 'Medicina General' },
      { id: 5, nombreExamen: 'Ecografía Abdominal', volumenPorcentaje: 20, costoPromedio: 130, servicioSolicitante: 'Medicina General' },
    ];
  }
}
