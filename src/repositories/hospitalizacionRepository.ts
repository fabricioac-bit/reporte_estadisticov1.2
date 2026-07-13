import { executeQuery } from '@/lib/db';
import mssql from 'mssql';

// Interfaz para el reporte principal de especialidades
export interface ReporteHospitalizacion {
  Especialidad: string;
  ATENDIDO: number;
  Porcentaje: number;
}

// Interfaz unificada para el listado detallado de pacientes en el modal
export interface PacienteDetalleHospitalizacion {
  HistoriaClinica: string;
  NroCuenta: string;      
  Paciente: string;
  FechaIngreso: string;
  HoraIngreso: string;     
  FechaEgreso: string;     
  HoraEgreso: string;      
  Servicio: string;
}
// 1. FUNCIÓN: Resuelve el conflicto de Collation en la operación CONCAT
export async function getEstadisticasHospitalizacion(fechaInicio: string, fechaFin: string): Promise<ReporteHospitalizacion[]> {
  try {
    const parametros = {
      fechaInicio: { type: mssql.VarChar, value: fechaInicio },
      fechaFin: { type: mssql.VarChar, value: fechaFin }
    };

    const queryTexto = `
      SELECT 
          E.Nombre AS Especialidad,
          -- Contamos las combinaciones forzando una codificación única por defecto para la base de datos
          COUNT(DISTINCT 
              CAST(A.IdAtencion AS VARCHAR) COLLATE DATABASE_DEFAULT + '_' + 
              CONVERT(VARCHAR, H.FechaOcupacion, 112) COLLATE DATABASE_DEFAULT + '_' + 
              ISNULL(H.HoraOcupacion, '00:00') COLLATE DATABASE_DEFAULT
          ) AS ATENDIDO,
          
          ROUND(
              COUNT(DISTINCT 
                  CAST(A.IdAtencion AS VARCHAR) COLLATE DATABASE_DEFAULT + '_' + 
                  CONVERT(VARCHAR, H.FechaOcupacion, 112) COLLATE DATABASE_DEFAULT + '_' + 
                  ISNULL(H.HoraOcupacion, '00:00') COLLATE DATABASE_DEFAULT
              ) * 100.0 / 
              SUM(COUNT(DISTINCT 
                  CAST(A.IdAtencion AS VARCHAR) COLLATE DATABASE_DEFAULT + '_' + 
                  CONVERT(VARCHAR, H.FechaOcupacion, 112) COLLATE DATABASE_DEFAULT + '_' + 
                  ISNULL(H.HoraOcupacion, '00:00') COLLATE DATABASE_DEFAULT
              )) OVER(), 
              2
          ) AS Porcentaje
      FROM Atenciones A
      INNER JOIN AtencionesEstanciaHospitalaria H ON H.IdAtencion = A.IdAtencion
      INNER JOIN Servicios S ON S.IdServicio = H.IdServicio
      INNER JOIN Especialidades E ON E.IdEspecialidad = S.IdEspecialidad
      INNER JOIN Pacientes P ON P.IdPaciente = A.IdPaciente
      INNER JOIN EvaluacionEmergenciaDetalle D ON D.IdAtencion = A.IdAtencion
      WHERE
          A.FechaIngreso BETWEEN @fechaInicio AND @fechaFin
          AND A.FechaEgreso IS NOT NULL
          AND A.IdTipoServicio = 3
      GROUP BY E.Nombre
      ORDER BY ATENDIDO DESC;
    `;

    const result = await executeQuery<ReporteHospitalizacion>(queryTexto, parametros);
    return result.recordset;
  } catch (error) {
    console.error("Error en hospitalizacionRepository (getEstadisticasHospitalizacion):", error);
    throw error;
  }
}
// 2. Obtiene el listado de pacientes de la especialidad cliqueada
export async function getPacientesPorEspecialidad(
  fechaInicio: string,
  fechaFin: string,
  especialidad: string
): Promise<PacienteDetalleHospitalizacion[]> {
  try {
    const parametros = {
      fechaInicio: { type: mssql.VarChar, value: fechaInicio },
      fechaFin: { type: mssql.VarChar, value: fechaFin },
      especialidad: { type: mssql.VarChar, value: especialidad }
    };

    const queryTexto = `
      SELECT 
          P.NroHistoriaClinica AS HistoriaClinica,
          CAST(A.IdAtencion AS VARCHAR) AS NroCuenta,
          CONCAT(P.ApellidoPaterno, ' ', P.ApellidoMaterno, ', ', P.PrimerNombre) AS Paciente,
          CONVERT(VARCHAR, H.FechaOcupacion, 103) AS FechaIngreso,
          ISNULL(H.HoraOcupacion, '---') AS HoraIngreso,
          ISNULL(CONVERT(VARCHAR, H.FechaDesocupacion, 103), '---') AS FechaEgreso,
          ISNULL(H.HoraDesocupacion, '---') AS HoraEgreso,
          S.Nombre AS Servicio
      FROM Atenciones A
      INNER JOIN AtencionesEstanciaHospitalaria H ON H.IdAtencion = A.IdAtencion
      INNER JOIN Servicios S ON S.IdServicio = H.IdServicio
      INNER JOIN Especialidades E ON E.IdEspecialidad = S.IdEspecialidad
      INNER JOIN Pacientes P ON P.IdPaciente = A.IdPaciente
      INNER JOIN EvaluacionEmergenciaDetalle D ON D.IdAtencion = A.IdAtencion
      WHERE
          A.FechaIngreso BETWEEN @fechaInicio AND @fechaFin
          AND A.FechaEgreso IS NOT NULL
          AND A.IdTipoServicio = 3
          AND E.Nombre = @especialidad
      GROUP BY 
          P.NroHistoriaClinica,
          A.IdAtencion,
          P.ApellidoPaterno,
          P.ApellidoMaterno,
          P.PrimerNombre,
          H.FechaOcupacion,
          H.HoraOcupacion,
          H.FechaDesocupacion,
          H.HoraDesocupacion,
          S.Nombre
      ORDER BY H.FechaOcupacion DESC;
    `;

    const result = await executeQuery<PacienteDetalleHospitalizacion>(queryTexto, parametros);
    return result.recordset;
  } catch (error) {
    console.error("Error en hospitalizacionRepository (getPacientesPorEspecialidad):", error);
    throw error;
  }
}