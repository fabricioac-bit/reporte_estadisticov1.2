import { NextResponse } from 'next/server';
import { obtenerReporteCamas } from '@/services/hospitalizacionService'; // <-- Cambiado al Service

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fechaInicio = searchParams.get('fechaInicio') || '20260201';
    const fechaFin = searchParams.get('fechaFin') || '20260228';

    // Ahora la API le pide los datos al Servicio
    const datos = await obtenerReporteCamas(fechaInicio, fechaFin);
    return NextResponse.json(datos);
  } catch (error) {
    console.error("Error en API de Camas:", error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}