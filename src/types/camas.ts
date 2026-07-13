export interface ServicioCama {
  dservicio: string;
  despecialidad: string;
  dDpto: string;
  TotalCamas: number;
  CamasDisponibles: number;
  CamasReservadas: number;
  CamasOcupadas: number;
  CamasNecesitaLimpieza: number;
  CamasNecesitaReparacion: number;
  CamasNoDisponibles: number;
  PorcentajeOcupacion: number;
}

export interface CamasKpis {
  totalCamas: number;
  ocupadas: number;
  disponibles: number;
  mantenimiento: number;
}

// Interfaz para el listado nominal de pacientes que agregamos desde la base de datos
export interface PacienteCamaDetalle {
  nombre: string;
  cama: string;
  servicio: string;
  documento: string;
  sexo: string;
  fechaIngreso: string; // Dinámico obtenido de Atenciones
  diagnostico: string;
  nroCuenta: string;    // Número de cuenta de atención más reciente
}

// API Response principal que incluye la colección de pacientes
export interface CamasApiResponse {
  kpis: CamasKpis;
  servicios: ServicioCama[];
  pacientes: PacienteCamaDetalle[];
}