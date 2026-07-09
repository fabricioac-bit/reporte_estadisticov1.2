// repositories/tiempos-consulta-externa.repository.ts
import mssql from 'mssql';
import { executeQuery } from '../lib/db';

export interface IndicadoresConsultaExterna {
  CitasTotales: number;
  CitasAtendidas: number;
  CitasPseudoatendidas: number;
  CitasNoAtendidos: number;
  CitasEliminadas: number;
}

export interface EvolucionMensual {
  mes: string;
  atendidas: number;
  desiertas: number;
  eliminadas: number;
}

export interface EspecialidadTop {
  Especialidad: string;
  Eliminadas: number;
  SinAtender: number;
  TotalCitas: number;
}

export interface DiagnosticoTop {
  EspecialidadMedico: string;
  CodigoCIE2004: string;
  Descripcion: string;
  Frecuencia: number;
}

export interface DepartamentoFiltro {
  IdDepartamento: number;
  Nombre: string;
}

export interface EspecialidadFiltro {
  IdEspecialidad: number;
  Nombre: string;
  IdDepartamento: number;
}

export interface TiemposConsultaExternaData {
  indicadores: IndicadoresConsultaExterna;
  evolucion: EvolucionMensual[];
  topEliminadas: EspecialidadTop[];
  topSinAtender: EspecialidadTop[];
  topDiagnosticos: DiagnosticoTop[];
  departamentos: DepartamentoFiltro[];
  especialidades: EspecialidadFiltro[];
}

export class TiemposConsultaExternaRepository {

  // ============================================================
  // METODO ORIGINAL
  // ============================================================
  async getTiemposConsultaExterna(fechaInicio: string, fechaFin: string): Promise<TiemposConsultaExternaData> {
    const query = `
;WITH BaseCitas AS (
    SELECT
        a.IdAtencion,
        a.FechaIngreso AS fecha,
        esp.Nombre AS Especialidad,

        CASE 
            WHEN ISNULL(a.IdEstadoAtencion, -1) <> 0 
                 AND a.FyHFinal IS NOT NULL 
            THEN 1 ELSE 0 
        END AS Atendida,

        CASE 
            WHEN ISNULL(a.IdEstadoAtencion, -1) <> 0 
                 AND a.FyHFinal IS NULL 
            THEN 1 ELSE 0 
        END AS Desierta,

        CASE 
            WHEN ISNULL(a.IdEstadoAtencion, -1) = 0 
            THEN 1 ELSE 0 
        END AS Eliminada
    FROM Atenciones a
    INNER JOIN Especialidades esp
        ON esp.IdEspecialidad = a.IdEspecialidadMedico
    WHERE a.EsPacienteExterno <> 1
      AND a.IdTipoServicio = 1
      AND a.FechaIngreso >= @FECHAINICIO
      AND a.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
),
Indicadores AS (
    SELECT
        COUNT(IdAtencion) AS CitasTotales,
        SUM(Atendida) AS CitasAtendidas,
        SUM(Desierta) AS CitasDesiertas,
        SUM(Eliminada) AS CitasEliminadas
    FROM BaseCitas
),
Evolucion AS (
    SELECT
        YEAR(fecha) AS anioNumero,
        MONTH(fecha) AS mesNumero,
        SUM(Atendida) AS atendidas,
        SUM(Desierta) AS desiertas,
        SUM(Eliminada) AS eliminadas
    FROM BaseCitas
    GROUP BY YEAR(fecha), MONTH(fecha)
),
TopEliminadas AS (
    SELECT TOP 5
        Especialidad,
        SUM(Eliminada) AS Eliminadas,
        COUNT(IdAtencion) AS TotalCitas
    FROM BaseCitas
    WHERE Especialidad IS NOT NULL
    GROUP BY Especialidad
    HAVING SUM(Eliminada) > 0
    ORDER BY SUM(Eliminada) DESC
),
TopSinAtender AS (
    SELECT TOP 5
        Especialidad,
        SUM(Desierta) AS SinAtender,
        COUNT(IdAtencion) AS TotalCitas
    FROM BaseCitas
    WHERE Especialidad IS NOT NULL
    GROUP BY Especialidad
    HAVING SUM(Desierta) > 0
    ORDER BY SUM(Desierta) DESC
)
SELECT
    'INDICADORES' AS Tipo,
    CAST(CitasTotales AS VARCHAR(20)) AS Campo1,
    CAST(CitasAtendidas AS VARCHAR(20)) AS Campo2,
    CAST(CitasDesiertas AS VARCHAR(20)) AS Campo3,
    CAST(CitasEliminadas AS VARCHAR(20)) AS Campo4,
    CAST(NULL AS VARCHAR(20)) AS Campo5
FROM Indicadores

UNION ALL

SELECT
    'EVOLUCION',
    CAST(anioNumero AS VARCHAR(20)),
    CAST(mesNumero AS VARCHAR(20)),
    CAST(atendidas AS VARCHAR(20)),
    CAST(desiertas AS VARCHAR(20)),
    CAST(eliminadas AS VARCHAR(20))
FROM Evolucion

UNION ALL

SELECT
    'TOP_ELIMINADAS',
    Especialidad,
    CAST(Eliminadas AS VARCHAR(20)),
    CAST(TotalCitas AS VARCHAR(20)),
    CAST(NULL AS VARCHAR(20)),
    CAST(NULL AS VARCHAR(20))
FROM TopEliminadas

UNION ALL

SELECT
    'TOP_SIN_ATENDER',
    Especialidad,
    CAST(SinAtender AS VARCHAR(20)),
    CAST(TotalCitas AS VARCHAR(20)),
    CAST(NULL AS VARCHAR(20)),
    CAST(NULL AS VARCHAR(20))
FROM TopSinAtender
`;

    const result = await executeQuery<{ Tipo: string; Campo1: string; Campo2: string; Campo3: string; Campo4: string; Campo5: string }>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
    });

    const indicadoresRow = result.recordset.find((item) => item.Tipo === 'INDICADORES');
    const evolucionRows = result.recordset
      .filter((item) => item.Tipo === 'EVOLUCION')
      .map((item) => ({
        anio: Number(item.Campo1),
        mes: String(Number(item.Campo2)).padStart(2, '0'),
        atendidas: Number(item.Campo3),
        desiertas: Number(item.Campo4),
        eliminadas: Number(item.Campo5),
      }));

    const inicio = new Date(fechaInicio + 'T00:00:00');
    const fin = new Date(fechaFin + 'T00:00:00');
    const evolucion: EvolucionMensual[] = [];
    let actual = new Date(inicio.getFullYear(), inicio.getMonth(), 1);

    while (actual <= fin) {
      const anio = actual.getFullYear();
      const mes = String(actual.getMonth() + 1).padStart(2, '0');
      const row = evolucionRows.find((item) => item.anio === anio && item.mes === mes);
      evolucion.push({
        mes: `${anio}-${mes}`,
        atendidas: row?.atendidas || 0,
        desiertas: row?.desiertas || 0,
        eliminadas: row?.eliminadas || 0,
      });
      actual = new Date(actual.getFullYear(), actual.getMonth() + 1, 1);
    }

    const topEliminadas = result.recordset
      .filter((item) => item.Tipo === 'TOP_ELIMINADAS')
      .map((item) => ({
        Especialidad: item.Campo1,
        Eliminadas: Number(item.Campo2),
        TotalCitas: Number(item.Campo3),
        SinAtender: 0,
      }));

    const topSinAtender = result.recordset
      .filter((item) => item.Tipo === 'TOP_SIN_ATENDER')
      .map((item) => ({
        Especialidad: item.Campo1,
        SinAtender: Number(item.Campo2),
        TotalCitas: Number(item.Campo3),
        Eliminadas: 0,
      }));

    return {
      indicadores: {
        CitasTotales: Number(indicadoresRow?.Campo1 || 0),
        CitasAtendidas: 0,
        CitasPseudoatendidas: 0,
        CitasNoAtendidos: 0,
        CitasEliminadas: Number(indicadoresRow?.Campo4 || 0),
      },
      evolucion,
      topEliminadas,
      topSinAtender,
      topDiagnosticos: [],
      departamentos: [],
      especialidades: [],
    };
  }

  // ============================================================
  // PSEUDOATENDIDOS
  // ============================================================
  async getPseudoatendidos(fechaInicio: string, fechaFin: string): Promise<number> {
    const query = `
      SELECT COUNT(1) AS Pseudoatendidos
      FROM SIGH_EXTERNA.dbo.AtencionesCE CE
      INNER JOIN SIGH.dbo.Atenciones A
          ON CE.idAtencion = A.idAtencion
      WHERE A.IdTipoServicio = 1
        AND A.EsPacienteExterno <> 1
        AND A.idEstadoAtencion <> 0
        AND A.FechaIngreso >= @FECHAINICIO
        AND A.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
        AND (
            (
                (' ' + LOWER(ISNULL(CE.CitaMotivo,'')) + ' ') LIKE '% nsp %'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no se presento%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no vino%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no llego%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no asistio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no acudio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no se atendio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%paciente ausente%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%ausente%'
            )
            AND
            (
                (' ' + LOWER(ISNULL(CE.CitaExamenClinico,'')) + ' ') LIKE '% nsp %'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no se presento%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no vino%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no llego%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no asistio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no acudio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no se atendio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%paciente ausente%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%ausente%'
            )
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%refiere%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%manifiesta%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%presenta%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%acude%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%acudio por%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%consulta por%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%refiere%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%manifiesta%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%presenta%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%acude%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%acudio por%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%consulta por%'
            AND LEN(LTRIM(RTRIM(ISNULL(CE.CitaMotivo,'')))) < 80
            AND LEN(LTRIM(RTRIM(ISNULL(CE.CitaExamenClinico,'')))) < 80
            AND (CE.CitaTratamiento IS NULL OR LEN(LTRIM(RTRIM(CE.CitaTratamiento))) < 50)
            AND (CE.CitaObservaciones IS NULL OR LEN(LTRIM(RTRIM(CE.CitaObservaciones))) < 50)
        )
    `;
    const result = await executeQuery<{ Pseudoatendidos: number }>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
    });
    return result.recordset[0]?.Pseudoatendidos || 0;
  }

  // ============================================================
  // ATENDIDOS REALES
  // ============================================================
  async getAtendidosReales(fechaInicio: string, fechaFin: string): Promise<number> {
    const query = `
      SELECT COUNT(1) AS AtendidosReales
      FROM SIGH_EXTERNA.dbo.AtencionesCE CE
      INNER JOIN SIGH.dbo.Atenciones A
          ON CE.idAtencion = A.idAtencion
      WHERE A.IdTipoServicio = 1
        AND A.EsPacienteExterno <> 1
        AND A.idEstadoAtencion <> 0
        AND A.FyHFinal IS NOT NULL
        AND A.FechaIngreso >= @FECHAINICIO
        AND A.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
        AND NOT (
            (
                (' ' + LOWER(ISNULL(CE.CitaMotivo,'')) + ' ') LIKE '% nsp %'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no se presento%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no vino%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no llego%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no asistio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no acudio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%no se atendio%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%paciente ausente%'
                OR LOWER(ISNULL(CE.CitaMotivo,'')) LIKE '%ausente%'
            )
            AND
            (
                (' ' + LOWER(ISNULL(CE.CitaExamenClinico,'')) + ' ') LIKE '% nsp %'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no se presento%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no vino%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no llego%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no asistio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no acudio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%no se atendio%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%paciente ausente%'
                OR LOWER(ISNULL(CE.CitaExamenClinico,'')) LIKE '%ausente%'
            )
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%refiere%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%manifiesta%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%presenta%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%acude%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%acudio por%'
            AND LOWER(ISNULL(CE.CitaMotivo,'')) NOT LIKE '%consulta por%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%refiere%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%manifiesta%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%presenta%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%acude%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%acudio por%'
            AND LOWER(ISNULL(CE.CitaExamenClinico,'')) NOT LIKE '%consulta por%'
            AND LEN(LTRIM(RTRIM(ISNULL(CE.CitaMotivo,'')))) < 80
            AND LEN(LTRIM(RTRIM(ISNULL(CE.CitaExamenClinico,'')))) < 80
            AND (CE.CitaTratamiento IS NULL OR LEN(LTRIM(RTRIM(CE.CitaTratamiento))) < 50)
            AND (CE.CitaObservaciones IS NULL OR LEN(LTRIM(RTRIM(CE.CitaObservaciones))) < 50)
        )
    `;
    const result = await executeQuery<{ AtendidosReales: number }>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
    });
    return result.recordset[0]?.AtendidosReales || 0;
  }

  // ============================================================
  // NO ATENDIDOS
  // ============================================================
  async getNoAtendidos(fechaInicio: string, fechaFin: string): Promise<number> {
    const query = `
      SELECT COUNT(1) AS NoAtendidos
      FROM SIGH.dbo.Atenciones A
      LEFT JOIN SIGH_EXTERNA.dbo.AtencionesCE CE
          ON CE.idAtencion = A.idAtencion
      WHERE A.IdTipoServicio = 1
        AND A.EsPacienteExterno <> 1
        AND A.idEstadoAtencion <> 0
        AND A.FyHFinal IS NULL
        AND A.FechaIngreso >= @FECHAINICIO
        AND A.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
    `;
    const result = await executeQuery<{ NoAtendidos: number }>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
    });
    return result.recordset[0]?.NoAtendidos || 0;
  }

  // ============================================================
  // NUEVO: TOP 5 DIAGNOSTICOS POR ESPECIALIDAD
  // ============================================================
  async getTopDiagnosticos(fechaInicio: string, fechaFin: string, especialidadId?: number): Promise<DiagnosticoTop[]> {
    const query = `
      SELECT *
      FROM (
          SELECT
              es.Nombre AS EspecialidadMedico,
              d.CodigoCIE2004,
              d.Descripcion,
              COUNT(*) AS Frecuencia,
              ROW_NUMBER() OVER (
                  PARTITION BY es.IdEspecialidad
                  ORDER BY COUNT(*) DESC
              ) AS rn
          FROM Atenciones a
          INNER JOIN AtencionesDiagnosticos ad 
              ON ad.IdAtencion = a.IdAtencion
          INNER JOIN Diagnosticos d 
              ON d.IdDiagnostico = ad.IdDiagnostico
          INNER JOIN Especialidades es 
              ON es.IdEspecialidad = a.IdEspecialidadMedico
          WHERE a.EsPacienteExterno <> 1    
            AND a.idEstadoAtencion <> 0
            AND a.IdTipoServicio = 1
            AND a.FyHFinal IS NOT NULL
            AND a.FechaIngreso >= @FECHAINICIO
            AND a.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
            AND (@ESPECIALIDAD_ID IS NULL OR es.IdEspecialidad = @ESPECIALIDAD_ID)
          GROUP BY
              es.IdEspecialidad,
              es.Nombre,
              d.CodigoCIE2004,
              d.Descripcion
      ) t
      WHERE t.rn <= 5
      ORDER BY
          t.EspecialidadMedico,
          t.Frecuencia DESC
    `;
    const result = await executeQuery<DiagnosticoTop>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      ESPECIALIDAD_ID: { type: mssql.Int, value: especialidadId ?? null },
    });
    return result.recordset;
  }

  // ============================================================
  // NUEVO: DEPARTAMENTOS PARA FILTRO
  // ============================================================
  async getDepartamentos(fechaInicio: string, fechaFin: string): Promise<DepartamentoFiltro[]> {
    const query = `
      SELECT DISTINCT
          d.IdDepartamento,
          d.Nombre
      FROM Atenciones a
      INNER JOIN Especialidades esp
          ON esp.IdEspecialidad = a.IdEspecialidadMedico
      INNER JOIN DepartamentosHospital d
          ON d.IdDepartamento = esp.IdDepartamento
      WHERE a.FyHFinal IS NOT NULL
        AND a.IdTipoServicio = 1
        AND a.EsPacienteExterno <> 1
        AND a.idEstadoAtencion <> 0
        AND a.FechaIngreso >= @FECHAINICIO
        AND a.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
        AND d.IdDepartamento NOT IN (10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20)
      ORDER BY d.Nombre ASC
    `;
    const result = await executeQuery<DepartamentoFiltro>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
    });
    return result.recordset;
  }

  // ============================================================
  // NUEVO: ESPECIALIDADES PARA FILTRO
  // ============================================================
  async getEspecialidades(fechaInicio: string, fechaFin: string, departamentoId?: number): Promise<EspecialidadFiltro[]> {
    const query = `
      SELECT DISTINCT
          esp.IdEspecialidad,
          esp.Nombre,
          esp.IdDepartamento
      FROM Atenciones a
      INNER JOIN Especialidades esp
          ON esp.IdEspecialidad = a.IdEspecialidadMedico
      INNER JOIN DepartamentosHospital d
          ON d.IdDepartamento = esp.IdDepartamento
      WHERE a.FyHFinal IS NOT NULL
        AND a.IdTipoServicio = 1
        AND a.EsPacienteExterno <> 1
        AND a.idEstadoAtencion <> 0
        AND a.FechaIngreso >= @FECHAINICIO
        AND a.FechaIngreso < DATEADD(DAY, 1, @FECHAFIN)
        AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
      ORDER BY esp.Nombre ASC
    `;
    const result = await executeQuery<EspecialidadFiltro>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: departamentoId ?? null },
    });
    return result.recordset;
  }
}