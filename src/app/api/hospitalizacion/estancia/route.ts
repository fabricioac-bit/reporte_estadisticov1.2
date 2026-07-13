import { NextResponse } from 'next/server';
import { CamasService } from '@/services/camas.service';

export async function GET() {
  try {
    const camasService = new CamasService();
    // Este método ahora ya obtiene de forma unificada kpis, servicios y pacientes reales
    const data = await camasService.getReporteGiroCamas();
    
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error en API Estancia Camas:', error);
    return NextResponse.json(
      { error: 'Error al obtener el monitoreo de estancias y camas', details: error.message },
      { status: 500 }
    );
  }
}