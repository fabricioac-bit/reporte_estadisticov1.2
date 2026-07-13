export interface FarmaciaItem {
  idCuentaAtencion: number;
  dfinanciamiento: string;
  Nombre: string;      // Nombre del medicamento
  cantidad: number;
  Total: number;
  fechaCreacion: string;
  PACIENTE?: string;
  ServicioOriginario?: string;
}

// Para ver el stock de farmacia en el dashboard
export interface FarmaciaStockItem {
  idMedicamento: string;
  Nombre: string;
  Laboratorio: string;
  Lote: string;
  FechaVencimiento: string;
  PrecioCosto: number;
  StockMinimo: number;
  StockActual: number;
}

export interface StockKPIs {
  valorTotalEnRiesgo: number;
  totalProductosCriticos: number;
  totalLotesProximosVencer: number;
  consumoSemanal: number;
}

export interface ProductoVencimientoRow {
  idAlmacen: number;
  NombreAlmacen: string;
  idProducto: number;
  NombreProducto: string;
  Lote: string;
  FechaVencimiento: string;
  StockActual: number;
  DineroEnRiesgo: number;
}

export interface AlmacenDistribucion {
  name: string;
  value: number;
  color: string;
}

// Estructura para el segundo gráfico de STOCK MINIMO
export interface StockMinimoRow {
  idAlmacen: number;
  idProducto: number;
  NombreProducto: string;
  Lote: string;
  StockActual: number;
  Precio: number;
}

// Parámetros unificados con la nueva variable stockMinimo
export interface ParamsFarmaciaStock {
  anio: string;
  mes: string;
  stockMinimo?: string | number;
}

// Respuesta final unificada que contiene las colecciones para ambos gráficos
export interface FarmaciaStockResponse {
  kpis: StockKPIs;
  productosVencimiento: ProductoVencimientoRow[];
  distribucionAlmacen: AlmacenDistribucion[];
  productosStockMinimo: StockMinimoRow[]; 
}
// Estructura para el Top 10 de mayor demanda (Nueva consulta)
export interface HighDemandRow {
  idProducto: number;
  NombreProducto: string;
  VecesSolicitado: number;
  TotalUnidadesMovidas: number;
}

// Respuesta final unificada modificada
export interface FarmaciaStockResponse {
  kpis: StockKPIs;
  productosVencimiento: ProductoVencimientoRow[];
  distribucionAlmacen: AlmacenDistribucion[];
  productosStockMinimo: StockMinimoRow[];
  productosMayorDemanda: HighDemandRow[]; // <- Inyectado para el nuevo gráfico
  tendenciaStockBajo: {
    name: string;
    cantidad: number;
    atendidos: number;
  }[];
}