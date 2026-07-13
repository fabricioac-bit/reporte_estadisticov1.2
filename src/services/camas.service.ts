import { CamasRepository } from '@/repositories/camas.repository';
import { CamasApiResponse, CamasKpis } from '@/types/camas';

export class CamasService {
  private camasRepository: CamasRepository;

  constructor() {
    this.camasRepository = new CamasRepository();
  }

  async getReporteGiroCamas(): Promise<CamasApiResponse> {
    // Ejecutamos ambas consultas en paralelo en la base de datos
    const [servicios, pacientes] = await Promise.all([
      this.camasRepository.getMonitoreoCamasActual(),
      this.camasRepository.getPacientesCamasOcupadas()
    ]);

    const kpis: CamasKpis = servicios.reduce((acc, curr) => {
      return {
        totalCamas: acc.totalCamas + curr.TotalCamas,
        ocupadas: acc.ocupadas + curr.CamasOcupadas,
        disponibles: acc.disponibles + curr.CamasDisponibles,
        mantenimiento: acc.mantenimiento + curr.CamasNecesitaLimpieza + curr.CamasNecesitaReparacion
      };
    }, { totalCamas: 0, ocupadas: 0, disponibles: 0, mantenimiento: 0 });

    return {
      kpis,
      servicios,
      pacientes // <-- Pasamos los datos nominales de los pacientes reales
    };
  }
}