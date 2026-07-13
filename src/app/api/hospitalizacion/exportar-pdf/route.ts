import { NextRequest, NextResponse } from 'next/server';
import { getPacientesPorEspecialidad } from '@/repositories/hospitalizacionRepository';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fechaInicio = searchParams.get('fechaInicio') || '';
    const fechaFin = searchParams.get('fechaFin') || '';
    const especialidad = searchParams.get('especialidad') || '';

    if (!fechaInicio || !fechaFin || !especialidad) {
      return NextResponse.json({ error: 'Faltan parámetros requeridos.' }, { status: 400 });
    }

    const pacientes = await getPacientesPorEspecialidad(fechaInicio, fechaFin, especialidad);

    // Crear el documento PDF en orientación Horizontal (landscape) para que quepan las columnas
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Encabezado del PDF
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('REPORTE DETALLADO DE PACIENTES HOSPITALIZADOS', 14, 15);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Especialidad: ${especialidad.toUpperCase()}`, 14, 22);
    doc.text(`Periodo: ${fechaInicio.substring(6,8)}/${fechaInicio.substring(4,6)}/${fechaInicio.substring(0,4)} al ${fechaFin.substring(6,8)}/${fechaFin.substring(4,6)}/${fechaFin.substring(0,4)}`, 14, 27);

    // Estructurar las columnas y filas para la tabla del PDF
    const columnas = ['H.C.', 'N° Cuenta', 'Nombre Completo del Paciente', 'F. Ingreso', 'H. Ingreso', 'F. Egreso', 'H. Egreso', 'Servicio'];
    const filas = pacientes.map(p => [
      p.HistoriaClinica,
      p.NroCuenta,
      p.Paciente,
      p.FechaIngreso,
      p.HoraIngreso,
      p.FechaEgreso,
      p.HoraEgreso,
      p.Servicio
    ]);

    // Generar la tabla auto-ajustable
    (doc as any).autoTable({
      head: [columnas],
      body: filas,
      startY: 33,
      theme: 'striped',
      headStyles: { fillHexColor: '#009696', textColor: 255, fontStyle: 'bold', fontSize: 9 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: {
        2: { cellWidth: 60 }, // Nombre del paciente más ancho
        7: { cellWidth: 45 }  // Servicio específico
      }
    });

    // Retornar el archivo binario del PDF al navegador
    const pdfBuffer = doc.output('arraybuffer');
    const nombreArchivo = `Pacientes_${especialidad.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
      },
    });
  } catch (error) {
    console.error('Error exportando PDF:', error);
    return NextResponse.json({ error: 'Error interno al generar el PDF' }, { status: 500 });
  }
}