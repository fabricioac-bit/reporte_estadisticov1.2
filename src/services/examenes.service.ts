import { ExamenesRepository } from '@/repositories/examenes.repository';
import {
  RespuestaExamenesDiagnosticos,
  ExamenesKPIs,
  ParamsFiltroExamenes,
  DepartamentoOption,
} from '@/types/examenes';

export class ExamenesService {
  private repository = new ExamenesRepository();

  /**
   * Catálogo de departamentos/servicios para poblar el filtro superior.
   */
  async obtenerDepartamentos(): Promise<DepartamentoOption[]> {
    return this.repository.obtenerDepartamentos();
  }

  /**
   * Orquesta todas las consultas necesarias para el dashboard de
   * Exámenes Diagnósticos y devuelve un único objeto consolidado.
   */
  async obtenerAnalisisExamenes(params: ParamsFiltroExamenes): Promise<RespuestaExamenesDiagnosticos> {
    const [totalesYTiempos, porTipo, porServicio, porEstado, topExamenes] = await Promise.all([
      this.repository.obtenerTotalesYTiempos(params),
      this.repository.obtenerExamenesPorTipo(params),
      this.repository.obtenerExamenesPorServicio(params),
      this.repository.obtenerEstadoSolicitudes(params),
      this.repository.obtenerTopExamenes(params),
    ]);

    const variacionTotalExamenes = this.calcularVariacionPorcentual(
      totalesYTiempos.totalExamenes,
      totalesYTiempos.totalExamenesPeriodoAnterior
    );

    const variacionTiempoResultado = this.calcularVariacionPorcentual(
      totalesYTiempos.tiempoPromedioResultado,
      totalesYTiempos.tiempoPromedioPeriodoAnterior
    );

    const kpis: ExamenesKPIs = {
      totalExamenes: totalesYTiempos.totalExamenes,
      variacionTotalExamenes,
      tiempoPromedioResultado: totalesYTiempos.tiempoPromedioResultado,
      variacionTiempoResultado,
      resultadosPendientes: totalesYTiempos.resultadosPendientes,
    };

    return {
      kpis,
      porTipo,
      porServicio,
      porEstado,
      topExamenes,
    };
  }

  /**
   * Calcula la variación porcentual entre el valor actual y el del periodo anterior.
   * Resultado redondeado a 1 decimal. Positivo = incremento, negativo = reducción.
   */
  private calcularVariacionPorcentual(actual: number, anterior: number): number {
    if (!anterior || anterior === 0) return 0;
    const variacion = ((actual - anterior) / anterior) * 100;
    return Math.round(variacion * 10) / 10;
  }
}
