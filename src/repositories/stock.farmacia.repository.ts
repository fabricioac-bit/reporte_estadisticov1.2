import mssql from 'mssql';
import { executeQuery } from '@/lib/db';
import { ProductoVencimientoRow, HighDemandRow } from '@/types/farmacia';

export class StockFarmaciaRepository {
  async obtenerProductosRiesgoVencimiento(params: { fechaInicio: string; fechaFin: string }): Promise<ProductoVencimientoRow[]> {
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
      WHERE fsm.SaldoFecha BETWEEN CONVERT(datetime, @fechaInicio, 120) 
                               AND CONVERT(datetime, @fechaFin, 120)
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
      fechaInicio: { type: mssql.VarChar, value: params.fechaInicio },
      fechaFin: { type: mssql.VarChar, value: params.fechaFin }
    });

    return resultado.recordset;
  }

  // RESTAURADO: Mantiene tu agrupación original por almacén, producto y lote
  async obtenerProductosStockMinimo(params: { fechaInicio: string; fechaFin: string; limiteStock: number }): Promise<any[]> {
    const query = `
      SELECT 
          fsm.idAlmacen,
          fsm.idProducto,
          MAX(f.Nombre) AS NombreProducto, 
          fsm.Lote,
          SUM(fsm.Saldo) AS StockActual,   
          MAX(fsm.Precio) AS Precio
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      INNER JOIN FarmaciaSaldo f WITH (NOLOCK) ON fsm.idProducto = f.IdProducto
      WHERE fsm.Saldo > 0 
        AND fsm.SaldoFecha BETWEEN CONVERT(datetime, @fechaInicio, 120) 
                               AND CONVERT(datetime, @fechaFin, 120)
      GROUP BY 
          fsm.idAlmacen,
          fsm.idProducto,
          fsm.Lote
      HAVING SUM(fsm.Saldo) <= @limiteStock;
    `;

    const resultado = await executeQuery<any>(query, {
      fechaInicio: { type: mssql.VarChar, value: params.fechaInicio },
      fechaFin: { type: mssql.VarChar, value: params.fechaFin },
      limiteStock: { type: mssql.Int, value: params.limiteStock }
    });

    return resultado.recordset;
  }

  async obtenerProductosMayorDemanda(params: { fechaInicio: string; fechaFin: string }): Promise<HighDemandRow[]> {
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
        AND fsm.SaldoFecha BETWEEN CONVERT(datetime, @fechaInicio, 120) 
                               AND CONVERT(datetime, @fechaFin, 120)
      GROUP BY 
          fsm.idProducto
      ORDER BY TotalUnidadesMovidas DESC;
    `;

    const resultado = await executeQuery<HighDemandRow>(query, {
      fechaInicio: { type: mssql.VarChar, value: params.fechaInicio },
      fechaFin: { type: mssql.VarChar, value: params.fechaFin }
    });

    return resultado.recordset;
  }

  async obtenerVencimientosAcumuladosAnual(params: { fechaInicio: string; fechaFin: string }): Promise<any[]> {
    const query = `
      SELECT 
          fsm.FechaVencimiento
      FROM FarmSaldoMensualDetallado fsm WITH (NOLOCK)
      WHERE fsm.SaldoFecha BETWEEN CONVERT(datetime, @fechaInicio, 120) 
                               AND CONVERT(datetime, @fechaFin, 120)
        AND fsm.Saldo > 0
        AND fsm.FechaVencimiento <= CONVERT(datetime, @fechaFin, 120);
    `;

    const resultado = await executeQuery<any>(query, {
      fechaInicio: { type: mssql.VarChar, value: params.fechaInicio },
      fechaFin: { type: mssql.VarChar, value: params.fechaFin }
    });

    return resultado.recordset;
  }
}