import { StockFarmaciaRepository } from '@/repositories/stock.farmacia.repository';
import { 
  ParamsFarmaciaStock, 
  FarmaciaStockResponse, 
  AlmacenDistribucion,
  ProductoVencimientoRow
} from '@/types/farmacia';

export class StockFarmaciaService {
  private repository = new StockFarmaciaRepository();

  async obtenerDatosStockDashboard(params: ParamsFarmaciaStock): Promise<any> {
    const anioStr = params.anio || '2026';
    const mesStr = params.mes || '07';
    const limiteStock = Number(params.stockMinimo) || 500;

    const fechaInicioMensual = `${anioStr}-${mesStr}-01 00:00:00`;
    const ultimoDia = new Date(parseInt(anioStr), parseInt(mesStr), 0).getDate();
    const fechaFinMensual = `${anioStr}-${mesStr}-${ultimoDia} 23:59:59`;

    // 1. Consultas bases de la pantalla
    const [
      registrosVencimiento, 
      registrosStockMinimo,
      registrosMayorDemanda
    ] = await Promise.all([
      this.repository.obtenerProductosRiesgoVencimiento({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual }),
      
      // CAMBIO AQUÍ: Ahora usa fechaInicioMensual para medir estrictamente el mes seleccionado
      this.repository.obtenerProductosStockMinimo({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual, limiteStock }),
      
      this.repository.obtenerProductosMayorDemanda({ fechaInicio: fechaInicioMensual, fechaFin: fechaFinMensual })
    ]);

    // KPIs básicos del mes seleccionado
    const valorTotalEnRiesgo = registrosVencimiento.reduce((acc: number, row: ProductoVencimientoRow) => acc + Number(row.DineroEnRiesgo || 0), 0);
    const totalLotesProximosVencer = registrosVencimiento.length;
    const totalProductosCriticos = registrosStockMinimo.length;
    const consumoSemanal = registrosMayorDemanda.length > 0 ? registrosMayorDemanda[0].TotalUnidadesMovidas : 0;

    const mesesNombres = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const hoy = new Date();
    const mesActualIndex = hoy.getMonth();

    // 2. Ejecución paralela de la DONA (Vencimientos) y de la Tendencia Mensual Real
    const promesasVencimientos: any[] = [];
    const promesasStockBajo: any[] = [];

    for (let i = 0; i <= mesActualIndex; i++) {
      const numMes = String(i + 1).padStart(2, '0');
      const iniMes = `${anioStr}-${numMes}-01 00:00:00`;
      const finMes = `${anioStr}-${numMes}-${new Date(parseInt(anioStr), i + 1, 0).getDate()} 23:59:59`;
      
      // Promesas para la Dona de Vencimientos
      promesasVencimientos.push(
        this.repository.obtenerProductosRiesgoVencimiento({ fechaInicio: iniMes, fechaFin: finMes })
          .then(res => ({ mesNombre: mesesNombres[i], cantidad: res.length }))
      );

      // Promesas para la Tendencia de Stock Bajo (Cada mes evalúa su propio rango real sin acumular)
      promesasStockBajo.push(
        this.repository.obtenerProductosStockMinimo({ fechaInicio: iniMes, fechaFin: finMes, limiteStock })
          .then(res => ({ name: mesesNombres[i], cantidad: res.length }))
      );
    }

    const [resultadosVencimientos, resultadosStockBajo] = await Promise.all([
      Promise.all(promesasVencimientos),
      Promise.all(promesasStockBajo)
    ]);

    const paletaColores = ['#0284c7', '#0d9488', '#f59e0b', '#7c3aed', '#64748b', '#ec4899', '#10b981', '#ef4444'];
    
    const distribucionAlmacen: AlmacenDistribucion[] = resultadosVencimientos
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
        totalProductosCriticos,
        consumoSemanal
      },
      productosVencimiento: registrosVencimiento,
      distribucionAlmacen, 
      productosStockMinimo: registrosStockMinimo,
      productosMayorDemanda: registrosMayorDemanda,
      tendenciaStockBajo: resultadosStockBajo 
    };
  }
}