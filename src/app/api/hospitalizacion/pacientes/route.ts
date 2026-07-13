import { NextResponse } from 'next/server';
import { obtenerPacientesPorEspecialidad } from '@/services/hospitalizacionService';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fechaInicio = searchParams.get('fechaInicio');
    const fechaFin = searchParams.get('fechaFin');
    const paramsEspecialidad = searchParams.get('especialidad');

    // Validación por si acaso faltan parámetros obligatorios
    if (!fechaInicio || !fechaFin || !paramsEspecialidad) {
      return NextResponse.json(
        { error: "Faltan parámetros requeridos (fechaInicio, fechaFin, especialidad)" }, 
        { status: 400 }
      );
    }

    // Le pedimos la lista detallada al Servicio nuevo que acabamos de guardar
    const datosPacientes = await obtenerPacientesPorEspecialidad(fechaInicio, fechaFin, paramsEspecialidad);
    
    return NextResponse.json(datosPacientes);
  } catch (error) {
    console.error("Error en API de Detalle de Pacientes:", error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}