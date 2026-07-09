import { NextRequest, NextResponse } from 'next/server';
import { TiemposConsultaExternaService } from '@/services/tiempos-consulta-externa.service';

export async function GET(request: NextRequest) {
  const service = new TiemposConsultaExternaService();

  try {
    const { searchParams } = new URL(request.url);
    const fechaInicio = searchParams.get('fechaInicio');
    const fechaFin = searchParams.get('fechaFin');
    const tipo = searchParams.get('tipo');

    if (!fechaInicio || !fechaFin) {
      return NextResponse.json(
        { success: false, mensaje: 'Se requieren fechaInicio y fechaFin.' },
        { status: 400 }
      );
    }

    // Si se piden solo diagnosticos filtrados por especialidad
    if (tipo === 'diagnosticos') {
      const especialidadId = searchParams.get('especialidadId');
      if (!especialidadId) {
        return NextResponse.json(
          { success: false, mensaje: 'Se requiere especialidadId para tipo=diagnosticos.' },
          { status: 400 }
        );
      }
      const data = await service.getTopDiagnosticos(fechaInicio, fechaFin, Number(especialidadId));
      return NextResponse.json({ success: true, data });
    }

    // Respuesta completa por defecto
    const data = await service.getTiemposConsultaExterna(fechaInicio, fechaFin);
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, mensaje: error.message || 'Error al obtener indicadores.' },
      { status: 500 }
    );
  }
}