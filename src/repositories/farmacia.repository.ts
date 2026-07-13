import mssql from 'mssql';
import { executeQuery } from '@/lib/db';
import { FarmaciaItem } from '../types/farmacia';

// Interfaz para el nuevo gráfico de barras por servicio médico
export interface VentasServicioItem {
  ServicioOriginario: string;
  TotalVentas: number;
  TotalUnidades: number;
}

export class FarmaciaRepository {
  /**
   * Obtiene la rotación de medicamentos y demanda histórica 
   * Filtrado por rango de fechas y servicio, incluyendo los datos completos del paciente y el servicio.
   */
 async obtenerReporteMedicamentos(
    fechaInicio: string,
    fechaFin: string,
    servicio?: string
  ): Promise<FarmaciaItem[]> {
    
    let query = `
      SELECT 
        VFA.idCuentaAtencion,
        VFA.dfinanciamiento, 
        VFA.Nombre,
        VFA.cantidad,
        VFA.Total,
        CONVERT(VARCHAR(10), VFA.fechaCreacion, 120) AS fechaCreacion,
        ISNULL(
          RTRIM(LTRIM(P.ApellidoPaterno)) + ' ' + 
          RTRIM(LTRIM(P.ApellidoMaterno)) + ' ' + 
          RTRIM(LTRIM(P.PrimerNombre)) + ' ' + 
          ISNULL(RTRIM(LTRIM(P.SegundoNombre)), ''), 
          'COMPRA INMEDIATA'
        ) AS PACIENTE,
        ISNULL(S.Nombre, 'SIN SERVICIO ASIGNADO') AS ServicioOriginario
      FROM sigh.dbo.vw_Farmacia_Alerta200 VFA
      LEFT JOIN Atenciones A ON VFA.idCuentaAtencion = A.IdAtencion
      LEFT JOIN Pacientes P ON A.IdPaciente = P.IdPaciente
      LEFT JOIN Servicios S ON A.IdServicioIngreso = S.IdServicio
      WHERE VFA.fechaCreacion BETWEEN @fInicio AND @fFin
    `;

    const params: Record<string, { type: any; value: any }> = {
      fInicio: { type: mssql.VarChar, value: fechaInicio },
      fFin: { type: mssql.VarChar, value: fechaFin },
    };

    if (servicio && servicio !== 'TODOS') {
      params.servicio = { type: mssql.VarChar, value: servicio };
      query += ` AND VFA.dfinanciamiento = @servicio`;
    }

    query += ` ORDER BY VFA.fechaCreacion ASC;`;

    const resultado = await executeQuery<FarmaciaItem>(query, params);
    return resultado.recordset;
  }

  /**
   * Obtiene el consolidado de ventas e inversión de medicamentos
   * Agrupado por el servicio médico de procedencia.
   */
  async obtenerVentasPorServicio(
    fechaInicio: string,
    fechaFin: string
  ): Promise<VentasServicioItem[]> {
    
    const query = `
      SELECT 
        ISNULL(S.Nombre, 'SIN SERVICIO ASIGNADO') AS ServicioOriginario,
        SUM(VFA.Total) AS TotalVentas,
        SUM(VFA.cantidad) AS TotalUnidades
      FROM sigh.dbo.vw_Farmacia_Alerta200 VFA
      INNER JOIN Atenciones A ON VFA.idCuentaAtencion = A.IdAtencion
      INNER JOIN Servicios S ON A.IdServicioIngreso = S.IdServicio
      WHERE VFA.fechaCreacion BETWEEN @fInicio AND @fFin
      GROUP BY S.Nombre
      ORDER BY TotalVentas DESC;
    `;

    const params: Record<string, { type: any; value: any }> = {
      fInicio: { type: mssql.VarChar, value: fechaInicio },
      fFin: { type: mssql.VarChar, value: fechaFin },
    };

    const resultado = await executeQuery<VentasServicioItem>(query, params);
    return resultado.recordset;
  }
}