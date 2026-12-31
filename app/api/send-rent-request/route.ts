import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { buildRentalRequestEmail, type RentalFormData } from './RentalRequestEmail';

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    let body: RentalFormData & { id?: string; status?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: 'El formato de los datos enviados no es válido.' },
        { status: 400 }
      );
    }

    if (!body?.firstName || !body?.lastName || !body?.email || !body?.phone) {
      return NextResponse.json(
        { message: 'Faltan datos obligatorios del solicitante.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY no está configurada en el servidor.');
      return NextResponse.json(
        { message: 'El servicio de correo no está configurado en el servidor.' },
        { status: 500 }
      );
    }

    const resend = new Resend(apiKey);
    const { html, attachments, requestRefId } = buildRentalRequestEmail(body);

    const emailResponse = await resend.emails.send({
      from: 'Tekdrive Web <notifications@indevasa.com>',
      to: ['miranda.roger@gmail.com'],
      replyTo: body.email,
      subject: `Nueva Solicitud de Renta - ${body.firstName} ${body.lastName} (${body.nombreAuto || body.vehicleType || 'Vehículo'})`,
      headers: {
        'X-Entity-Ref-ID': requestRefId,
      },
      html,
      ...(attachments.length > 0 ? { attachments } : {}),
    });

    if (emailResponse.error) {
      console.error('Error al enviar email en /api/send-rent-request:', emailResponse.error);
      return NextResponse.json(
        {
          message: `No se pudo enviar el correo de la solicitud (${emailResponse.error.message}).`,
          error: emailResponse.error.message,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        message: 'Solicitud de renta recibida y procesada correctamente',
        rentalId: body.id || null,
        emailId: emailResponse.data?.id || null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error crítico en /api/send-rent-request:', error);
    return NextResponse.json(
      {
        message: 'Error interno al procesar la solicitud.',
        error: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}
