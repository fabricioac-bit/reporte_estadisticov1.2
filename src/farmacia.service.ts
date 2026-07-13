import { FarmaciaRepository } from '@/repositories/farmacia.repository';
import { FarmaciaItem } from '@/types/farmacia';

export class FarmaciaService {
  private farmaciaRepository: FarmaciaRepository;

  constructor() {
    this.farmaciaRepository = new FarmaciaRepository();
  }

  async consultarReporte(
    fechaInicio: string, 
    fechaFin: string, 
    servicio?: string
  ): Promise<FarmaciaItem[]> {
    // Llama al repositorio que usa executeQuery
    return await this.farmaciaRepository.obtenerReporteMedicamentos(fechaInicio, fechaFin, servicio);
  }
}