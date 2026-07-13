import { NextRequest, NextResponse } from 'next/server';
import { ExamenesService } from '@/services/examenes.service';
import { ParamsFiltroExamenes } from '@/types/examenes';

const obtenerFechasUltimos30Dias = () => {
  const hoy = new Date();
  const hace30 = new Date();
  hace30.setDate(hoy.getDate() - 30);

  const formatear = (fecha: Date) => {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  };

  return { inicio: formatear(hace30), fin: formatear(hoy) };
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    let fechaInicio = searchParams.get('fechaInicio');
    let fechaFin = searchParams.get('fechaFin');
    const tipoExamen = searchParams.get('tipoExamen') || 'Todos';
    const departamentoId = searchParams.get('departamentoId') || 'Todos';

    if (!fechaInicio || !fechaFin || fechaInicio === 'null' || fechaFin === 'null') {
      const fechasDefault = obtenerFechasUltimos30Dias();
      fechaInicio = fechasDefault.inicio;
      fechaFin = fechasDefault.fin;
    }

    const params: ParamsFiltroExamenes = {
      fechaInicio,
      fechaFin,
      ...(tipoExamen && tipoExamen !== 'Todos' && { tipoExamen }),
      ...(departamentoId && departamentoId !== 'Todos' && { departamentoId }),
    };

    const service = new ExamenesService();
    const resultado = await service.obtenerAnalisisExamenes(params);

    return NextResponse.json({ success: true, data: resultado });
  } catch (error: any) {
    console.error('❌ Error en análisis de exámenes diagnósticos:', error.message);
    return NextResponse.json(
      { success: false, mensaje: 'Error en el servidor de base de datos' },
      { status: 500 }
    );
  }
}
