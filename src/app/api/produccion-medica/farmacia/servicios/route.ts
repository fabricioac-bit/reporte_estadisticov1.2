import { NextResponse } from 'next/server';
import { FarmaciaRepository } from '@/repositories/farmacia.repository'; // Ajusta la ruta a tu repositorio

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fechaInicio = searchParams.get('fechaInicio');
  const fechaFin = searchParams.get('fechaFin');

  if (!fechaInicio || !fechaFin) {
    return NextResponse.json({ error: 'Faltan parámetros requeridos' }, { status: 400 });
  }

  try {
    const repo = new FarmaciaRepository();
    const data = await repo.obtenerVentasPorServicio(fechaInicio, fechaFin);
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error en API servicios:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}