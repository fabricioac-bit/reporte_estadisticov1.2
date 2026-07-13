import { NextResponse } from 'next/server';
import { ExamenesService } from '@/services/examenes.service';

export async function GET() {
  try {
    const service = new ExamenesService();
    const departamentos = await service.obtenerDepartamentos();
    return NextResponse.json(departamentos);
  } catch (error: any) {
    console.error('❌ Error al obtener departamentos:', error.message);
    return NextResponse.json([], { status: 500 });
  }
}
