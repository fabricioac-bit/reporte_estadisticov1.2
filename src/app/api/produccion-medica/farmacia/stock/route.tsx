import { NextRequest, NextResponse } from 'next/server';
import { StockFarmaciaService } from '@/services/stock.farmacia.service';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  
  // Extraer parámetros dinámicos con valores por defecto (Año actual 2026)
  const mes = searchParams.get('mes') || '07';
  const anio = searchParams.get('anio') || '2026';
  const stockMinimo = searchParams.get('stockMinimo') || '500'; // <- Nuevo parámetro leído desde la URL

  const stockService = new StockFarmaciaService();

  try {
    // Se añade stockMinimo a los parámetros enviados al servicio
    const data = await stockService.obtenerDatosStockDashboard({ anio, mes, stockMinimo });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error en API Route de Stock Farmacia Vencimientos:", error);
    return NextResponse.json(
      { error: 'Error interno al procesar el reporte de vencimientos de stock' }, 
      { status: 500 }
    );
  }
}