import mssql from 'mssql';
import { executeQuery } from '@/lib/db';

export interface ProductoVencimientoRow {
  idAlmacen: number;
  NombreAlmacen: string;
  idProducto: number;
  NombreProducto: string;
  Lote: string;
  FechaVencimiento: Date;
  StockActual: number;
  DineroEnRiesgo: number;
}

export interface HighDemandRow {
  idProducto: number;
  NombreProducto: string;
  VecesSolicitado: number;
  TotalUnidadesMovidas: number;
}

export class StockFarmaciaRepository {
  
  private obtenerFechaFinDeMesCompleta(fechaStr: string): string {
    if (!fechaStr) return '';
    const soloFecha = fechaStr.includes('T') ? fechaStr.split('T')[0] : fechaStr.split(' ')[0];
    const partes = soloFecha.split('-');
    
    const anio = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10);
    
    const ultimoDia = new Date(anio, mes, 0).getDate();
    const mesFormateado = mes < 10 ? `0${mes}` : `${mes}`;
    
    return `${anio}-${mesFormateado}-${ultimoDia} 23:59:59`;
  }

  // 1. Consulta base mensual (Riesgo Vencimiento)
  async obtenerProductosRiesgoVencimiento(params: { fechaInicio: string; fechaFin: string }): Promise<ProductoVencimientoRow[]> {
    const fechaCorteFija = this.obtenerFechaFinDeMesCompleta(params.fechaFin);

    const query = `
      SELECT 
          fsm.idAlmacen,
          fa.descripcion AS NombreAlmacen,
          fsm.idProducto,
          MAX(f.Nombre) AS NombreProducto, 
          fsm.Lote,
          fsm.FechaVencimiento,
          SUM(fsm.Saldo) AS StockActual,   
          SUM(fsm.Saldo * fsm.Precio) AS DineroEnRiesgo
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      INNER JOIN FarmaciaSaldo f WITH (NOLOCK) ON fsm.idProducto = f.IdProducto
      INNER JOIN farmAlmacen fa WITH (NOLOCK) ON fsm.idAlmacen = fa.idAlmacen
      WHERE fsm.SaldoFecha = CONVERT(datetime, @fechaFin, 120)
        AND fsm.Saldo > 0
        AND fsm.FechaVencimiento <= CONVERT(datetime, @fechaFin, 120)
      GROUP BY 
          fsm.idAlmacen,
          fa.descripcion,
          fsm.idProducto,
          fsm.Lote,
          fsm.FechaVencimiento
      ORDER BY fsm.FechaVencimiento ASC;
    `;

    const resultado = await executeQuery<ProductoVencimientoRow>(query, {
      fechaFin: { type: mssql.VarChar, value: fechaCorteFija }
    });

    return resultado.recordset || [];
  }

  // 2. Consulta base mensual (Stock Mínimo)
  async obtenerProductosStockMinimo(params: { fechaInicio: string; fechaFin: string; limiteStock: number }): Promise<any[]> {
    const fechaCorteFija = this.obtenerFechaFinDeMesCompleta(params.fechaFin);

    const query = `
      SELECT 
          fsm.idAlmacen,
          fsm.idProducto,
          f.Nombre AS NombreProducto,
          fsm.Lote,
          SUM(fsm.Saldo) AS StockActual,
          MAX(fsm.Precio) AS Precio
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      INNER JOIN FarmaciaSaldo f WITH (NOLOCK) ON fsm.idProducto = f.IdProducto
      WHERE fsm.SaldoFecha = CONVERT(datetime, @fechaFin, 120)
      GROUP BY 
          fsm.idAlmacen,
          fsm.idProducto,
          f.Nombre,
          fsm.Lote
      HAVING SUM(fsm.Saldo) <= @limiteStock
         AND SUM(fsm.Saldo) > 0
      ORDER BY StockActual ASC;
    `;

    const resultado = await executeQuery<any>(query, {
      fechaFin: { type: mssql.VarChar, value: fechaCorteFija },
      limiteStock: { type: mssql.Int, value: params.limiteStock }
    });

    return resultado.recordset || [];
  }

  // 3. Consulta base mensual (Mayor Demanda)
  async obtenerProductosMayorDemanda(params: { fechaInicio: string; fechaFin: string }): Promise<HighDemandRow[]> {
    const fechaCorteFija = this.obtenerFechaFinDeMesCompleta(params.fechaFin);

    const query = `
      SELECT TOP 10
          fsm.idProducto,
          MAX(f.Nombre) AS NombreProducto, 
          COUNT(fsm.Lote) AS VecesSolicitado, 
          SUM(fsm.Saldo) AS TotalUnidadesMovidas 
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      INNER JOIN FarmaciaSaldo f WITH (NOLOCK) ON fsm.idProducto = f.IdProducto
      WHERE fsm.IdTipoSalidaBienInsumo = 1 
        AND fsm.Saldo > 0
        AND fsm.SaldoFecha = CONVERT(datetime, @fechaFin, 120)
      GROUP BY 
          fsm.idProducto
      ORDER BY TotalUnidadesMovidas DESC;
    `;

    const resultado = await executeQuery<HighDemandRow>(query, {
      fechaFin: { type: mssql.VarChar, value: fechaCorteFija }
    });

    return resultado.recordset || [];
  }

  // 4. Conteo de riesgo de vencimiento anual agrupado por mes
  async obtenerHistoricoVencimientosAnual(params: { anio: string }): Promise<{ Mes: number; Cantidad: number }[]> {
    const query = `
      SELECT 
          MONTH(fsm.SaldoFecha) AS Mes,
          COUNT(DISTINCT CAST(fsm.idProducto AS VARCHAR(50)) + '-' + ISNULL(fsm.Lote, 'S/L')) AS Cantidad
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      WHERE YEAR(fsm.SaldoFecha) = @anio
        AND fsm.Saldo > 0
        AND fsm.FechaVencimiento <= fsm.SaldoFecha
      GROUP BY MONTH(fsm.SaldoFecha);
    `;

    const resultado = await executeQuery<{ Mes: number; Cantidad: number }>(query, {
      anio: { type: mssql.VarChar, value: params.anio }
    });

    return resultado.recordset || [];
  }

  // 5. MODIFICADO Y CORREGIDO AL 100% PARA COINCIDIR CON EL KPI MENSUAL (29/29)
  async obtenerHistoricoStockBajoAnual(params: { anio: string; limiteStock: number }): Promise<{ Mes: number; Cantidad: number }[]> {
    const query = `
      SELECT 
          Mes,
          COUNT(*) AS Cantidad
      FROM (
          SELECT 
              MONTH(fsm.SaldoFecha) AS Mes,
              fsm.idAlmacen,
              fsm.idProducto,
              fsm.Lote,
              SUM(fsm.Saldo) AS StockActual
          FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
          INNER JOIN FarmaciaSaldo f WITH (NOLOCK) ON fsm.idProducto = f.IdProducto
          WHERE YEAR(fsm.SaldoFecha) = @anio
            -- Compara la fecha truncando la hora o asegurándose de que coincida con el último día del mes
            AND CAST(fsm.SaldoFecha AS DATE) = EOMONTH(fsm.SaldoFecha)
          GROUP BY MONTH(fsm.SaldoFecha), fsm.idAlmacen, fsm.idProducto, fsm.Lote
          HAVING SUM(fsm.Saldo) <= @limiteStock AND SUM(fsm.Saldo) > 0
      ) AS Sub
      GROUP BY Mes;
    `;

    const resultado = await executeQuery<{ Mes: number; Cantidad: number }>(query, {
      anio: { type: mssql.VarChar, value: params.anio },
      limiteStock: { type: mssql.Int, value: params.limiteStock }
    });

    return resultado.recordset || [];
  }
}