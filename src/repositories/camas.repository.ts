import { executeQuery } from '../lib/db';
import { ServicioCama, PacienteCamaDetalle } from '@/types/camas';

export class CamasRepository {
  // 1. Mantiene intacto tu método actual de monitoreo por servicios
  async getMonitoreoCamasActual(): Promise<ServicioCama[]> {
    const query = `
      SELECT 
          S.Nombre AS dservicio,
          E.Nombre AS despecialidad,
          DH.Nombre AS dDpto,
          COUNT(C.IdCama) AS TotalCamas,
          SUM(CASE WHEN C.IdEstadoCama = 1 THEN 1 ELSE 0 END) AS CamasDisponibles,
          SUM(CASE WHEN C.IdEstadoCama = 2 THEN 1 ELSE 0 END) AS CamasReservadas,
          SUM(CASE WHEN C.IdEstadoCama = 3 THEN 1 ELSE 0 END) AS CamasOcupadas,
          SUM(CASE WHEN C.IdEstadoCama = 4 THEN 1 ELSE 0 END) AS CamasNecesitaLimpieza,
          SUM(CASE WHEN C.IdEstadoCama = 5 THEN 1 ELSE 0 END) AS CamasNecesitaReparacion,
          SUM(CASE WHEN C.IdEstadoCama = 6 THEN 1 ELSE 0 END) AS CamasNoDisponibles,
          ROUND(CAST(SUM(CASE WHEN C.IdEstadoCama = 3 THEN 1 ELSE 0 END) AS FLOAT) / COUNT(C.IdCama) * 100, 2) AS PorcentajeOcupacion
      FROM dbo.Camas C
      LEFT OUTER JOIN dbo.Servicios S ON C.IdServicioUbicacionActual = S.IdServicio
      LEFT OUTER JOIN dbo.Especialidades E ON S.IdEspecialidad = E.IdEspecialidad
      LEFT OUTER JOIN dbo.DepartamentosHospital DH ON E.IdDepartamento = DH.IdDepartamento
      GROUP BY 
          S.Nombre, 
          E.Nombre, 
          DH.Nombre
      ORDER BY 
          PorcentajeOcupacion DESC;
    `;
    
    const result = await executeQuery(query);
    return (result.recordset ? result.recordset : result) as ServicioCama[];
  }

  // 2. MÉTODO CORREGIDO: Trae el listado nominal uniendo Pacientes y la Atención más reciente
  async getPacientesCamasOcupadas(): Promise<PacienteCamaDetalle[]> {
    const query = `
      WITH UltimaAtencion AS (
        SELECT 
          IdPaciente,
          IdAtencion,
          FechaIngreso,
          HoraIngreso,
          ROW_NUMBER() OVER (
            PARTITION BY IdPaciente 
            ORDER BY IdAtencion DESC -- Cambio clave: prioriza la última cuenta física creada
          ) AS rn
        FROM dbo.Atenciones
      )
      SELECT 
        RTRIM(LTRIM(
          ISNULL(P.ApellidoPaterno, '') + ' ' + 
          ISNULL(P.ApellidoMaterno, '') + ', ' + 
          ISNULL(P.PrimerNombre, '') + ' ' + 
          ISNULL(P.SegundoNombre, '')
        )) AS nombre,
        RTRIM(LTRIM(C.Codigo)) AS cama,
        RTRIM(LTRIM(S.Nombre)) AS servicio,
        P.NroDocumento AS documento,
        CASE 
          WHEN P.IdTipoSexo = 1 THEN 'Masculino'
          WHEN P.IdTipoSexo = 2 THEN 'Femenino'
          ELSE 'Desconocido'
        END AS sexo,
        CAST(A.IdAtencion AS VARCHAR) AS nroCuenta,
        CONVERT(VARCHAR(10), A.FechaIngreso, 120) + ' ' + ISNULL(A.HoraIngreso, '') AS fechaIngreso,
        'Paciente Hospitalizado' AS diagnostico
      FROM dbo.Camas C
      INNER JOIN dbo.Pacientes P ON C.IdPaciente = P.IdPaciente
      LEFT OUTER JOIN dbo.Servicios S ON C.IdServicioUbicacionActual = S.IdServicio
      LEFT OUTER JOIN UltimaAtencion A ON P.IdPaciente = A.IdPaciente AND A.rn = 1
      WHERE C.IdEstadoCama = 3
    `;

    const result = await executeQuery(query);
    return (result.recordset ? result.recordset : result) as PacienteCamaDetalle[];
  }
}