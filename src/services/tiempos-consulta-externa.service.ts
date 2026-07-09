// services/tiempos-consulta-externa.service.ts
import {
  TiemposConsultaExternaRepository,
  TiemposConsultaExternaData,
  DepartamentoFiltro,
  EspecialidadFiltro,
  DiagnosticoTop,
} from '../repositories/tiempos-consulta-externa.repository';

export interface TiemposConsultaExternaResponse {
  indicadores: TiemposConsultaExternaData['indicadores'];
  evolucion: TiemposConsultaExternaData['evolucion'];
  topEliminadas: TiemposConsultaExternaData['topEliminadas'];
  topSinAtender: TiemposConsultaExternaData['topSinAtender'];
  topDiagnosticos: DiagnosticoTop[];
  departamentos: DepartamentoFiltro[];
  especialidades: EspecialidadFiltro[];
}

export class TiemposConsultaExternaService {
  private repository = new TiemposConsultaExternaRepository();

  async getTiemposConsultaExterna(fechaInicio: string, fechaFin: string): Promise<TiemposConsultaExternaResponse> {

    const [
      tiempos,
      pseudoatendidos,
      atendidosReales,
      noAtendidos,
      departamentos,
      especialidades,
    ] = await Promise.all([
      this.repository.getTiemposConsultaExterna(fechaInicio, fechaFin),
      this.repository.getPseudoatendidos(fechaInicio, fechaFin),
      this.repository.getAtendidosReales(fechaInicio, fechaFin),
      this.repository.getNoAtendidos(fechaInicio, fechaFin),
      this.repository.getDepartamentos(fechaInicio, fechaFin),
      this.repository.getEspecialidades(fechaInicio, fechaFin),
    ]);

    return {
      indicadores: {
        CitasTotales: tiempos.indicadores.CitasTotales,
        CitasAtendidas: atendidosReales,
        CitasPseudoatendidas: pseudoatendidos,
        CitasNoAtendidos: noAtendidos,
        CitasEliminadas: tiempos.indicadores.CitasEliminadas,
      },
      evolucion: tiempos.evolucion,
      topEliminadas: tiempos.topEliminadas,
      topSinAtender: tiempos.topSinAtender,
      topDiagnosticos: [],
      departamentos,
      especialidades,
    };
  }

  async getTopDiagnosticos(fechaInicio: string, fechaFin: string, especialidadId?: number): Promise<DiagnosticoTop[]> {
    return this.repository.getTopDiagnosticos(fechaInicio, fechaFin, especialidadId);
  }

  async getEspecialidadesPorDepartamento(fechaInicio: string, fechaFin: string, departamentoId: number): Promise<EspecialidadFiltro[]> {
    return this.repository.getEspecialidades(fechaInicio, fechaFin, departamentoId);
  }
}