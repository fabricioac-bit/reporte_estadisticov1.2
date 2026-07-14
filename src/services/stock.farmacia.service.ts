import { StockFarmaciaRepository, ProductoVencimientoRow } from '@/repositories/stock.farmacia.repository';

export interface ParamsFarmaciaStock {
  anio?: string;
  mes?: string;
  stockMinimo?: string | number;
}

export class StockFarmaciaService {
  private repository = new StockFarmaciaRepository();

  async obtenerDatosStockDashboard(params: ParamsFarmaciaStock): Promise<any> {
    const anioStr = params.anio || '2026';
    const mesStr = params.mes || '07';
    const limiteStock = Number(params.stockMinimo) || 500;

    const fechaInicioMensual = `${anioStr}-${mesStr}-01 00:00:00`;
    const ultimoDia = new Date(parseInt(anioStr), parseInt(mesStr), 0).getDate();
    const fechaFinMensual = `${anioStr}-${mesStr}-${ultimoDia} 23:59:59`;

    // 1. Ejecutamos las consultas principales del mes seleccionado en paralelo
    const [registrosVencimiento, registrosStockMinimo, registrosMayorDemanda] = await Promise.all([
      this.repository.obtenerProductosRiesgoVencimiento({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual }),
      this.repository.obtenerProductosStockMinimo({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual, limiteStock }),
      this.repository.obtenerProductosMayorDemanda({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual })
    ]);

    // KPIs del mes seleccionado
    const valorTotalEnRiesgo = registrosVencimiento.reduce((acc: number, row: ProductoVencimientoRow) => acc + Number(row.DineroEnRiesgo || 0), 0);
    const totalLotesProximosVencer = registrosVencimiento.length;
    const totalProductosCriticos = registrosStockMinimo.length; // Esto da exactamente 29
    const consumoSemanal = registrosMayorDemanda.length > 0 ? registrosMayorDemanda[0].TotalUnidadesMovidas : 0;

    const mesesNombres = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    // 2. Traemos todo el año histórico agrupado de un solo golpe
    const [historicoVencimientos, historicoStockBajo] = await Promise.all([
      this.repository.obtenerHistoricoVencimientosAnual({ anio: anioStr }),
      this.repository.obtenerHistoricoStockBajoAnual({ anio: anioStr, limiteStock })
    ]);

    // 3. Mapeamos las tendencias en memoria para los 12 meses del año consultado
    const resultadosVencimientos: any[] = [];
    const resultadosStockBajo: any[] = [];

    // Cambiado de "mesActualIndex" a 12 meses (0 a 11) para cubrir todo el año consultado sin cortes de zona horaria o de servidor
    for (let i = 0; i < 12; i++) {
      const numMes = i + 1;
      
      const dataVenc = historicoVencimientos.find(h => h.Mes === numMes);
      resultadosVencimientos.push({
        mesNombre: mesesNombres[i],
        cantidad: dataVenc ? dataVenc.Cantidad : 0
      });

      const dataStock = historicoStockBajo.find(h => h.Mes === numMes);
      resultadosStockBajo.push({
        name: mesesNombres[i],
        cantidad: dataStock ? dataStock.Cantidad : 0 // Reflejará exactamente los productos únicos críticos por mes
      });
    }

    const paletaColores = ['#0284c7', '#0d9488', '#f59e0b', '#7c3aed', '#64748b', '#ec4899', '#10b981', '#ef4444'];
    
    const distribucionAlmacen = resultadosVencimientos
      .filter(item => item.cantidad > 0)
      .map((item, index) => ({
        name: item.mesNombre,
        value: item.cantidad,
        color: paletaColores[index % paletaColores.length]
      }));

    return {
      kpis: {
        valorTotalEnRiesgo,
        totalLotesProximosVencer,
        totalProductosCriticos, // Enviará exactamente 29
        consumoSemanal
      },
      productosVencimiento: registrosVencimiento,
      distribucionAlmacen, 
      productosStockMinimo: registrosStockMinimo,
      productosMayorDemanda: registrosMayorDemanda,
      tendenciaStockBajo: resultadosStockBajo // Ahora mapeado de forma consistente y alineado con los 29
    };
  }
}