// services/dashboard.service.ts
import { DashboardRepository, MensualRaw, RendimientoServicioRaw, FinanciamientoServicioRaw } from '../repositories/dashboard.repository';

export class DashboardService {
  private dashboardRepository = new DashboardRepository();
  private todosLosMeses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  async getDashboardData(anio?: number, mes?: number) {
    try {
      const fechaActual = new Date();
      const anioActual = anio || fechaActual.getFullYear();
      const mesActual = mes || fechaActual.getMonth() + 1;

      // EJECUCIÓN SECUENCIAL: KPIs primero (el más pesado), luego el resto en paralelo
      const kpisRaw = await this.dashboardRepository.getKpisGlobales(anioActual, mesActual);
      
      const [
        rendimientoRaw,
        emergenciaRaw,
        horasRaw,
        rendimientoUnificadoRaw,
        financiamientoRaw
      ] = await Promise.all([
        this.dashboardRepository.getRendimientoMensual(anioActual, mesActual),
        this.dashboardRepository.getRendimientoEmergencia(anioActual, mesActual),
        this.dashboardRepository.getDemandaPorHoras(anioActual),
        this.dashboardRepository.getRendimientoUnificado(anioActual, mesActual),
        this.dashboardRepository.getFinanciamientoPorServicio(anioActual, mesActual)
      ]);

      const kpis = kpisRaw || {};

      const calcularTendencia = (actual: number, anterior: number): number => {
        if (!anterior || anterior === 0) return 0;
        return parseFloat((((actual - anterior) / anterior) * 100).toFixed(1));
      };

      const mesesParaMostrar = this.todosLosMeses.slice(0, mesActual);
      
      const rendimientoMensualFormateado = mesesParaMostrar.map((mesNombre, indice) => {
        const mesNumero = indice + 1;
        const registro = rendimientoRaw.find((r: MensualRaw) => r.MesNum === mesNumero);
        return {
          mes: mesNombre,
          cantidad: registro ? registro.Cantidad : 0
        };
      });

      const emergenciaMensualFormateado = mesesParaMostrar.map((mesNombre, indice) => {
        const mesNumero = indice + 1;
        const registro = emergenciaRaw.find((r: MensualRaw) => r.MesNum === mesNumero);
        return {
          mes: mesNombre,
          cantidad: registro ? registro.Cantidad : 0
        };
      });

      const horasEje = Array.from({ length: 15 }, (_, i) => i + 6);
      const historialQuirurgicoFormateado = horasEje.map(hora => {
        const registro = horasRaw.find((h: MensualRaw) => h.MesNum === hora);
        return {
          mes: `${hora.toString().padStart(2, '0')}:00`,
          cantidad: registro ? registro.Cantidad : 0
        };
      });

      const servicios = [
        { id: 1, nombre: 'CE' },
        { id: 2, nombre: 'Emergencia' },
        { id: 3, nombre: 'Hospitalización' },
      ];

      const rendimientoPorServicio: Record<string, Array<{
        mes: string;
        atendidos: number;
        noAtendidos: number;
        eliminados: number;
      }>> = {};

      servicios.forEach(servicio => {
        rendimientoPorServicio[servicio.nombre] = mesesParaMostrar.map((mesNombre, indice) => {
          const mesNumero = indice + 1;
          const registro = rendimientoUnificadoRaw.find(
            (r: RendimientoServicioRaw) => r.IdTipoServicio === servicio.id && r.MesNum === mesNumero
          );
          return {
            mes: mesNombre,
            atendidos: registro?.Cant_Atendidos || 0,
            noAtendidos: registro?.Cant_NoAtendidos || 0,
            eliminados: registro?.Cant_Eliminadas || 0,
          };
        });
      });

      const financiamientoPorServicio: Record<string, Array<{
        fuente: string;
        atendidos: number;
      }>> = {};

      servicios.forEach(servicio => {
        const registros = financiamientoRaw.filter(
          (f: FinanciamientoServicioRaw) => f.IdTipoServicio === servicio.id
        );
        financiamientoPorServicio[servicio.nombre] = registros.map(r => ({
          fuente: r.NombreFuente,
          atendidos: r.Cant_Atendidos
        }));
      });

      return {
        success: true,
        data: {
          kpis: {
            consultas_medicas: kpis.ConsultasMesActual || 0,
            consultas_tendencia: calcularTendencia(kpis.ConsultasMesActual || 0, kpis.ConsultasMesAnterior || 0),
            atenciones_emergencia: kpis.EmergenciasMesActual || 0,
            emergencia_tendencia: calcularTendencia(kpis.EmergenciasMesActual || 0, kpis.EmergenciasMesAnterior || 0),
            hospitalizacion: kpis.HospitalizacionMesActual || 0,
            hospitalizacion_tendencia: calcularTendencia(kpis.HospitalizacionMesActual || 0, kpis.HospitalizacionMesAnterior || 0),
            Camas_Ocupadas_Hosp: kpis.Camas_Ocupadas_Hosp || 0,
            Camas_Desocupadas_Hosp: kpis.Camas_Desocupadas_Hosp || 0,
            Camas_Ocupadas_Emerg: kpis.Camas_Ocupadas_Emerg || 0,
            Camas_Desocupadas_Emerg: kpis.Camas_Desocupadas_Emerg || 0,
          },
          rendimiento_mensual: rendimientoMensualFormateado,
          emergencia_mensual: emergenciaMensualFormateado,
          historial_quirurgico: historialQuirurgicoFormateado,
          rendimientoPorServicio,
          financiamientoPorServicio,
        }
      };

    } catch (error: any) {
      console.error('[DashboardService] Error en consolidación:', error.message);
      throw error;
    }
  }
}

export const dashboardService = new DashboardService();