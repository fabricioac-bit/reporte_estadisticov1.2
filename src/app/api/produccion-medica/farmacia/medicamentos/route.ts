import { NextRequest, NextResponse } from 'next/server';
import { FarmaciaService } from '@/services/farmacia.service';

const farmaciaService = new FarmaciaService();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fechaInicio = searchParams.get('fechaInicio');
    const fechaFin = searchParams.get('fechaFin');
    const servicio = searchParams.get('servicio');

    if (!fechaInicio || !fechaFin) {
      return NextResponse.json({ error: 'Faltan parámetros de fecha.' }, { status: 400 });
    }

    // Invocamos el flujo de datos
    const datosReporte = await farmaciaService.consultarReporte(
      fechaInicio, 
      fechaFin, 
      servicio || undefined
    );

    return NextResponse.json(datosReporte);
  } catch (error) {
    console.error('Error en API Handler (Farmacia):', error);
    return NextResponse.json({ error: 'Error interno de servidor.' }, { status: 500 });
  }
}