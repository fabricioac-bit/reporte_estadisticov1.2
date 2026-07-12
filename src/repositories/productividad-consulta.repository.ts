// repositories/productividad-consulta.repository.ts
import mssql from 'mssql';
import { executeQuery } from '../lib/db';

export interface ProduccionDiaria {
  Medico: string;
  TipoEmpleado: string;
  Especialidad: string;
  Turno: string;
  [dia: string]: any;
  TOTAL: number;
  ['% Prod']?: number | string;
}

export interface DetalleDiaData {
  cuposDisponibles: number;
  citasProgramadas: number;
  atendidosReales: number;
  pseudoatendidos: number;
  productividad: number;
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

export interface MedicoFiltro {
  IdMedico: number;
  Medico: string;
  TipoEmpleado: string;
}

export interface AnioFiltro {
  anio: number;
}

export interface ProduccionConsultaFilters {
  departamentoId?: number | null;
  especialidadId?: number | null;
  medicoId?: number | null;
  turno?: string | null;
}

const obtenerDiasEntreFechas = (fechaInicio: string, fechaFin: string): string[] => {
  const [anioInicio, mesInicio, diaInicio] = fechaInicio.split('-').map(Number);
  const [anioFin, mesFin, diaFin] = fechaFin.split('-').map(Number);
  const inicio = new Date(anioInicio, mesInicio - 1, diaInicio);
  const fin = new Date(anioFin, mesFin - 1, diaFin);
  const dias: string[] = [];
  const actual = new Date(inicio);
  while (actual <= fin) {
    dias.push(String(actual.getDate()).padStart(2, '0'));
    actual.setDate(actual.getDate() + 1);
  }
  return dias;
};

const obtenerDiasPivot = (fechaInicio: string, fechaFin: string) => {
  const [anioInicio, mesInicio, diaInicio] = fechaInicio.split('-').map(Number);
  const [anioFin, mesFin, diaFin] = fechaFin.split('-').map(Number);
  const inicio = new Date(anioInicio, mesInicio - 1, diaInicio);
  const fin = new Date(anioFin, mesFin - 1, diaFin);
  const dias: Array<{ clave: string; etiqueta: string }> = [];
  const cruzaMes = inicio.getMonth() !== fin.getMonth() || inicio.getFullYear() !== fin.getFullYear();
  const actual = new Date(inicio);
  while (actual <= fin) {
    const dia = String(actual.getDate()).padStart(2, '0');
    const etiqueta = cruzaMes
      ? `${String(actual.getMonth() + 1).padStart(2, '0')}-${dia}`
      : dia;
    dias.push({ clave: etiqueta, etiqueta });
    actual.setDate(actual.getDate() + 1);
  }
  return dias;
};

const obtenerTurnoDesdeHora = (horaInicio: string | null | undefined): string => {
  if (!horaInicio) return 'T';
  const hora = horaInicio.split(':').map(Number);
  const minutos = hora[0] * 60 + hora[1];
  return minutos >= 7 * 60 && minutos < 14 * 60 ? 'M' : 'T';
};

const construirClaveFila = (row: { Medico?: string; Especialidad?: string; Turno?: string }) => {
  const medico = (row.Medico ?? '').trim();
  const especialidad = (row.Especialidad ?? '').trim();
  const turno = (row.Turno ?? '').trim();
  return `${medico}::${especialidad}::${turno}`;
};

export class ProductividadConsultaRepository {

  async getAniosDisponibles(): Promise<AnioFiltro[]> {
    const query = `
SELECT DISTINCT
    YEAR(a.FyHFinal) AS anio
FROM Atenciones a
WHERE a.FyHFinal IS NOT NULL
    AND a.IdTipoServicio = 1
ORDER BY anio DESC
`;
    const result = await executeQuery<AnioFiltro>(query);
    return result.recordset;
  }

  async getDepartamentos(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<DepartamentoFiltro[]> {
    const query = `
SELECT DISTINCT
    d.IdDepartamento,
    d.Nombre
FROM Atenciones a
INNER JOIN Citas c ON c.IdAtencion = a.IdAtencion
INNER JOIN ProgramacionMedica pr ON pr.IdProgramacion = c.IdProgramacion
INNER JOIN Especialidades esp ON esp.IdEspecialidad = a.IdEspecialidadMedico
INNER JOIN DepartamentosHospital d ON d.IdDepartamento = esp.IdDepartamento
LEFT JOIN Medicos m ON m.IdMedico = pr.IdMedico
WHERE a.FyHFinal IS NOT NULL
    AND a.IdTipoServicio = 1
    AND a.FyHFinal >= @FECHAINICIO
    AND a.FyHFinal < DATEADD(DAY, 1, @FECHAFIN)
    AND d.IdDepartamento NOT IN (10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20)
    AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
    AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
    AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
ORDER BY d.IdDepartamento ASC
`;
    const result = await executeQuery<DepartamentoFiltro>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      ESPECIALIDAD_ID: { type: mssql.Int, value: filters.especialidadId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });
    return result.recordset;
  }

  async getEspecialidades(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<EspecialidadFiltro[]> {
    const query = `
SELECT DISTINCT
    esp.IdEspecialidad, esp.Nombre, esp.IdDepartamento
FROM Atenciones a
INNER JOIN Citas c ON c.IdAtencion = a.IdAtencion
INNER JOIN ProgramacionMedica pr ON pr.IdProgramacion = c.IdProgramacion
INNER JOIN Especialidades esp ON esp.IdEspecialidad = a.IdEspecialidadMedico
LEFT JOIN DepartamentosHospital d ON d.IdDepartamento = esp.IdDepartamento
LEFT JOIN Medicos m ON m.IdMedico = pr.IdMedico
WHERE a.FyHFinal IS NOT NULL
    AND a.IdTipoServicio = 1
    AND a.FyHFinal >= @FECHAINICIO
    AND a.FyHFinal < DATEADD(DAY, 1, @FECHAFIN)
    AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
    AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
    AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
ORDER BY esp.Nombre ASC
`;
    const result = await executeQuery<EspecialidadFiltro>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });
    return result.recordset;
  }

  async getMedicos(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<MedicoFiltro[]> {
    const query = `
;WITH MedicosAtendieron AS (
    SELECT DISTINCT pr.IdMedico
    FROM Atenciones a
    INNER JOIN Citas c ON c.IdAtencion = a.IdAtencion
    INNER JOIN ProgramacionMedica pr ON pr.IdProgramacion = c.IdProgramacion
    LEFT JOIN Especialidades esp ON esp.IdEspecialidad = a.IdEspecialidadMedico
    WHERE a.FyHFinal IS NOT NULL
        AND a.IdTipoServicio = 1
        AND a.FyHFinal >= @FECHAINICIO
        AND a.FyHFinal < DATEADD(DAY, 1, @FECHAFIN)
        AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
        AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
        AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
)
SELECT DISTINCT
    m.IdMedico,
    COALESCE(e.ApellidoPaterno, '') + ' ' + COALESCE(e.ApellidoMaterno, '') + ' ' + COALESCE(e.Nombres, '') AS Medico,
    te.Descripcion AS TipoEmpleado
FROM Medicos m
INNER JOIN Empleados e ON e.IdEmpleado = m.IdEmpleado
LEFT JOIN TiposEmpleado te ON te.IdTipoEmpleado = e.IdTipoEmpleado
LEFT JOIN MedicosAtendieron ma ON ma.IdMedico = m.IdMedico
WHERE e.IdEmpleado <> 3766
    AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
    AND (@MEDICO_ID IS NOT NULL OR ma.IdMedico IS NOT NULL)
ORDER BY Medico ASC
`;
    const result = await executeQuery<MedicoFiltro>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      ESPECIALIDAD_ID: { type: mssql.Int, value: filters.especialidadId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });
    return result.recordset;
  }

  async getProduccionConsultaExterna(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<ProduccionDiaria[]> {
    const diasPivot = obtenerDiasPivot(fechaInicio, fechaFin);
    if (diasPivot.length === 0) return [];

    const columnasSelect = diasPivot.map((dia) => `CAST([${dia.clave}] AS VARCHAR) AS [${dia.clave}]`).join(',\n        ');
    const columnasTotal = diasPivot.map((dia) => `ISNULL([${dia.clave}], 0)`).join(' + ');
    const columnasPivot = diasPivot.map((dia) => `[${dia.clave}]`).join(', ');

    const query = `
SELECT Medico, TipoEmpleado, Especialidad, Turno, ${columnasSelect}, (${columnasTotal}) AS TOTAL
FROM (
    SELECT
        COALESCE(e.ApellidoPaterno, '') + ' ' + COALESCE(e.ApellidoMaterno, '') + ' ' + COALESCE(e.Nombres, '') AS Medico,
        te.Descripcion AS TipoEmpleado,
        COALESCE(esp.Nombre, 'SIN ESPECIALIDAD') AS Especialidad,
        CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END AS Turno,
        CASE
            WHEN @DIA_CON_MES = 1
            THEN RIGHT('0' + CAST(MONTH(pr.fecha) AS VARCHAR(2)), 2) + '-' + RIGHT('0' + CAST(DAY(pr.fecha) AS VARCHAR(2)), 2)
            ELSE RIGHT('0' + CAST(DAY(pr.fecha) AS VARCHAR(2)), 2)
        END AS Dia,
        COUNT(CASE WHEN (a.FyHFinal IS NOT NULL OR a.FechaEgreso IS NOT NULL) AND vw.idAtencion IS NULL THEN a.IdAtencion END) AS Cantidad
    FROM ProgramacionMedica pr
    LEFT JOIN Citas c ON c.IdProgramacion = pr.IdProgramacion
    LEFT JOIN Atenciones a ON a.IdAtencion = c.IdAtencion AND a.IdTipoServicio = 1
    LEFT JOIN dbo.vw_Pseudoatendidos vw ON vw.idAtencion = a.IdAtencion
    LEFT JOIN Medicos m ON m.IdMedico = pr.IdMedico
    INNER JOIN Empleados e ON e.IdEmpleado = m.IdEmpleado
    LEFT JOIN TiposEmpleado te ON te.IdTipoEmpleado = e.IdTipoEmpleado
    LEFT JOIN Especialidades esp ON esp.IdEspecialidad = pr.IdEspecialidad
    WHERE pr.fecha >= @FECHAINICIO
      AND pr.fecha < DATEADD(DAY, 1, @FECHAFIN)
      AND e.IdEmpleado <> 3766
      AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
      AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
      AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
      AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
    GROUP BY e.ApellidoPaterno, e.ApellidoMaterno, e.Nombres, te.Descripcion, esp.Nombre, pr.IdEspecialidad, pr.HoraInicio, pr.fecha
) src
PIVOT (SUM(Cantidad) FOR Dia IN (${columnasPivot})) p
ORDER BY Medico, Especialidad
`;
    const result = await executeQuery<ProduccionDiaria>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DIA_CON_MES: { type: mssql.Int, value: diasPivot[0]?.clave.includes('-') ? 1 : 0 },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      ESPECIALIDAD_ID: { type: mssql.Int, value: filters.especialidadId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });

    // Verificar si el mes ha terminado
    const hoy = new Date();
    const [anioFin, mesFin, diaFin] = fechaFin.split('-').map(Number);
    const fechaFinDate = new Date(anioFin, mesFin - 1, diaFin);
    const mesTerminado = fechaFinDate < hoy;

    const metricas = mesTerminado
      ? await this.getMetricasProductividadPorMedico(fechaInicio, fechaFin, filters)
      : new Map();

    return result.recordset.map((row) => {
      let porcentaje: number | string = '-';

      if (mesTerminado) {
        const key = construirClaveFila(row);
        const metrica = metricas.get(key);
        porcentaje = metrica && metrica.cuposDisponibles > 0
          ? Math.min(100, Math.round((metrica.atendidosReales / metrica.cuposDisponibles) * 100))
          : 0;
      }

      return {
        ...row,
        ['% Prod']: porcentaje,
      };
    });
  }

  private async getMetricasProductividadPorMedico(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<Map<string, { atendidosReales: number; cuposDisponibles: number }>> {
    const query = `
WITH CuposPorDia AS (
    SELECT
        m.IdMedico,
        esp.Nombre AS Especialidad,
        CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END AS Turno,
        pr.fecha,
        DATEDIFF(MINUTE, pr.HoraInicio, pr.HoraFin) / NULLIF(pr.TiempoPromedioAtencion, 0) AS CuposDia,
        ROW_NUMBER() OVER (PARTITION BY m.IdMedico, esp.Nombre, pr.fecha, CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END ORDER BY pr.IdProgramacion) AS rn
    FROM ProgramacionMedica pr
    LEFT JOIN Medicos m ON m.IdMedico = pr.IdMedico
    LEFT JOIN Especialidades esp ON esp.IdEspecialidad = pr.IdEspecialidad
    WHERE pr.fecha >= @FECHAINICIO
        AND pr.fecha < DATEADD(DAY, 1, @FECHAFIN)
        AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
        AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
        AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
        AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
),
CuposFiltrados AS (
    SELECT IdMedico, Especialidad, Turno, CuposDia
    FROM CuposPorDia
    WHERE rn = 1
),
AtendidosPorMedico AS (
    SELECT
        m.IdMedico,
        COALESCE(e.ApellidoPaterno, '') + ' ' + COALESCE(e.ApellidoMaterno, '') + ' ' + COALESCE(e.Nombres, '') AS Medico,
        COALESCE(esp.Nombre, 'SIN ESPECIALIDAD') AS Especialidad,
        CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END AS Turno,
        COUNT(CASE WHEN (a.FyHFinal IS NOT NULL OR a.FechaEgreso IS NOT NULL) AND vw.idAtencion IS NULL THEN a.IdAtencion END) AS TotalAtendidos
    FROM ProgramacionMedica pr
    LEFT JOIN Citas c ON c.IdProgramacion = pr.IdProgramacion
    LEFT JOIN Atenciones a ON a.IdAtencion = c.IdAtencion AND a.IdTipoServicio = 1
    LEFT JOIN dbo.vw_Pseudoatendidos vw ON vw.idAtencion = a.IdAtencion
    LEFT JOIN Medicos m ON m.IdMedico = pr.IdMedico
    INNER JOIN Empleados e ON e.IdEmpleado = m.IdEmpleado
    LEFT JOIN Especialidades esp ON esp.IdEspecialidad = pr.IdEspecialidad
    WHERE pr.fecha >= @FECHAINICIO
        AND pr.fecha < DATEADD(DAY, 1, @FECHAFIN)
        AND e.IdEmpleado <> 3766
        AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
        AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
        AND (@MEDICO_ID IS NULL OR m.IdMedico = @MEDICO_ID)
        AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
    GROUP BY
        m.IdMedico,
        e.ApellidoPaterno,
        e.ApellidoMaterno,
        e.Nombres,
        esp.Nombre,
        CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END
)
SELECT
    apm.Medico,
    apm.Especialidad,
    apm.Turno,
    apm.TotalAtendidos AS AtendidosReales,
    ISNULL(SUM(cf.CuposDia), 0) AS CuposDisponibles
FROM AtendidosPorMedico apm
LEFT JOIN CuposFiltrados cf ON 
    cf.IdMedico = apm.IdMedico
    AND cf.Especialidad = apm.Especialidad 
    AND cf.Turno = apm.Turno
GROUP BY
    apm.IdMedico,
    apm.Medico,
    apm.Especialidad,
    apm.Turno,
    apm.TotalAtendidos
`;

    const result = await executeQuery<{ Medico: string; Especialidad: string; Turno: string; AtendidosReales: number; CuposDisponibles: number }>(query, {
      FECHAINICIO: { type: mssql.Date, value: fechaInicio },
      FECHAFIN: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      ESPECIALIDAD_ID: { type: mssql.Int, value: filters.especialidadId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });

    return result.recordset.reduce((map, item) => {
      const key = construirClaveFila(item);
      map.set(key, {
        atendidosReales: Number(item.AtendidosReales || 0),
        cuposDisponibles: Number(item.CuposDisponibles || 0),
      });
      return map;
    }, new Map<string, { atendidosReales: number; cuposDisponibles: number }>());
  }

  async getCurvaCargaPacientes(
    fechaInicio: string,
    fechaFin: string,
    filters: ProduccionConsultaFilters = {}
  ): Promise<Array<{ dia: string; atenciones: number }>> {
    const dias = obtenerDiasEntreFechas(fechaInicio, fechaFin);
    const query = `
SELECT
    RIGHT('0' + CAST(DAY(pr.fecha) AS VARCHAR(2)), 2) AS dia,
    COUNT(CASE WHEN (a.FyHFinal IS NOT NULL OR a.FechaEgreso IS NOT NULL) AND vw.idAtencion IS NULL THEN a.IdAtencion END) AS atenciones
FROM ProgramacionMedica pr
LEFT JOIN Citas c ON c.IdProgramacion = pr.IdProgramacion
LEFT JOIN Atenciones a ON a.IdAtencion = c.IdAtencion AND a.IdTipoServicio = 1
LEFT JOIN dbo.vw_Pseudoatendidos vw ON vw.idAtencion = a.IdAtencion
LEFT JOIN Especialidades esp ON esp.IdEspecialidad = a.IdEspecialidadMedico
WHERE (a.FyHFinal IS NOT NULL OR a.FechaEgreso IS NOT NULL)
    AND a.IdTipoServicio = 1
    AND pr.fecha >= @fechaInicio
    AND pr.fecha < DATEADD(DAY, 1, @fechaFin)
    AND (@DEPARTAMENTO_ID IS NULL OR esp.IdDepartamento = @DEPARTAMENTO_ID)
    AND (@ESPECIALIDAD_ID IS NULL OR esp.IdEspecialidad = @ESPECIALIDAD_ID)
    AND (@MEDICO_ID IS NULL OR EXISTS (SELECT 1 FROM ProgramacionMedica pr2 WHERE pr2.IdProgramacion = pr.IdProgramacion AND pr2.IdMedico = @MEDICO_ID))
    AND (@TURNO IS NULL OR @TURNO = 'Todos' OR CASE WHEN CAST(pr.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO)
GROUP BY DAY(pr.fecha)
ORDER BY DAY(pr.fecha) ASC
`;
    const result = await executeQuery<{ dia: string; atenciones: number }>(query, {
      fechaInicio: { type: mssql.Date, value: fechaInicio },
      fechaFin: { type: mssql.Date, value: fechaFin },
      DEPARTAMENTO_ID: { type: mssql.Int, value: filters.departamentoId ?? null },
      ESPECIALIDAD_ID: { type: mssql.Int, value: filters.especialidadId ?? null },
      MEDICO_ID: { type: mssql.Int, value: filters.medicoId ?? null },
      TURNO: { type: mssql.NVarChar(1), value: filters.turno ?? null },
    });
    const porDia = new Map(result.recordset.map((item) => [item.dia, item.atenciones]));
    return dias.map((dia) => ({ dia: String(Number(dia)), atenciones: porDia.get(dia) || 0 }));
  }

  async getDetalleDia(medicoId: number, especialidadId: number, fecha: string, turno: string = 'M'): Promise<DetalleDiaData> {
    const query = `
SELECT
    ISNULL((SELECT TOP 1 DATEDIFF(MINUTE, pr2.HoraInicio, pr2.HoraFin) / NULLIF(pr2.TiempoPromedioAtencion, 0)
        FROM ProgramacionMedica pr2
        WHERE pr2.IdMedico = @MEDICO_ID AND pr2.IdEspecialidad = @ESPECIALIDAD_ID AND pr2.fecha = @FECHA
        AND CASE WHEN CAST(pr2.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr2.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO), 0) AS CuposDisponibles,
    ISNULL((SELECT COUNT(c.IdCita)
        FROM ProgramacionMedica pr3
        INNER JOIN Citas c ON c.IdProgramacion = pr3.IdProgramacion
        WHERE pr3.IdMedico = @MEDICO_ID AND pr3.IdEspecialidad = @ESPECIALIDAD_ID AND pr3.fecha = @FECHA
        AND CASE WHEN CAST(pr3.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr3.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO), 0) AS CitasProgramadas,
    ISNULL((SELECT COUNT(a.IdAtencion)
        FROM ProgramacionMedica pr4
        LEFT JOIN Citas c2 ON c2.IdProgramacion = pr4.IdProgramacion
        LEFT JOIN Atenciones a ON a.IdAtencion = c2.IdAtencion AND a.IdTipoServicio = 1
        LEFT JOIN dbo.vw_Pseudoatendidos vw2 ON vw2.idAtencion = a.IdAtencion
        WHERE pr4.IdMedico = @MEDICO_ID AND pr4.IdEspecialidad = @ESPECIALIDAD_ID AND pr4.fecha = @FECHA
        AND CASE WHEN CAST(pr4.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr4.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO
        AND (a.FyHFinal IS NOT NULL OR a.FechaEgreso IS NOT NULL) AND vw2.idAtencion IS NULL), 0) AS AtendidosReales,
    ISNULL((SELECT COUNT(a2.IdAtencion)
        FROM ProgramacionMedica pr5
        LEFT JOIN Citas c3 ON c3.IdProgramacion = pr5.IdProgramacion
        LEFT JOIN Atenciones a2 ON a2.IdAtencion = c3.IdAtencion AND a2.IdTipoServicio = 1
        INNER JOIN dbo.vw_Pseudoatendidos vw3 ON vw3.idAtencion = a2.IdAtencion
        WHERE pr5.IdMedico = @MEDICO_ID AND pr5.IdEspecialidad = @ESPECIALIDAD_ID AND pr5.fecha = @FECHA
        AND CASE WHEN CAST(pr5.HoraInicio AS TIME) >= '07:00:00' AND CAST(pr5.HoraInicio AS TIME) < '14:00:00' THEN 'M' ELSE 'T' END = @TURNO
        AND (a2.FyHFinal IS NOT NULL OR a2.FechaEgreso IS NOT NULL)), 0) AS Pseudoatendidos
`;
    const result = await executeQuery<{ CuposDisponibles: number; CitasProgramadas: number; AtendidosReales: number; Pseudoatendidos: number }>(query, {
      MEDICO_ID: { type: mssql.Int, value: medicoId },
      ESPECIALIDAD_ID: { type: mssql.Int, value: especialidadId },
      FECHA: { type: mssql.Date, value: fecha },
      TURNO: { type: mssql.NVarChar(1), value: turno },
    });
    const row = result.recordset[0] || { CuposDisponibles: 0, CitasProgramadas: 0, AtendidosReales: 0, Pseudoatendidos: 0 };
    const productividad = row.CuposDisponibles > 0 ? Math.min(100, Math.round((row.AtendidosReales / row.CuposDisponibles) * 100)) : 0;
    return {
      cuposDisponibles: row.CuposDisponibles,
      citasProgramadas: row.CitasProgramadas,
      atendidosReales: row.AtendidosReales,
      pseudoatendidos: row.Pseudoatendidos,
      productividad,
    };
  }
}