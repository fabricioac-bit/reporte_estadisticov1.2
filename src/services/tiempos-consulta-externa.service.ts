// services/tiempos-consulta-externa.service.ts
import { TiemposConsultaExternaRepository, TiemposConsultaExternaData } from '../repositories/tiempos-consulta-externa.repository';

export class TiemposConsultaExternaService {
  private repository = new TiemposConsultaExternaRepository();

  async getTiemposConsultaExterna(fechaInicio: string, fechaFin: string): Promise<TiemposConsultaExternaData> {

    // Ejecutar las 4 consultas en paralelo
    const [
      tiempos,
      pseudoatendidos,
      atendidosReales,
      noAtendidos,
    ] = await Promise.all([
      this.repository.getTiemposConsultaExterna(fechaInicio, fechaFin),
      this.repository.getPseudoatendidos(fechaInicio, fechaFin),
      this.repository.getAtendidosReales(fechaInicio, fechaFin),
      this.repository.getNoAtendidos(fechaInicio, fechaFin),
    ]);

    return {
      ...tiempos,
      indicadores: {
        CitasTotales: tiempos.indicadores.CitasTotales,
        CitasAtendidas: atendidosReales,
        CitasPseudoatendidas: pseudoatendidos,
        CitasNoAtendidos: noAtendidos,
        CitasEliminadas: tiempos.indicadores.CitasEliminadas,
      },
    };
  }
}