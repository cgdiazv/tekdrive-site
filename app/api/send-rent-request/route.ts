import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Resend } from 'resend';
import { buildRentalRequestEmail, type RentalFormData } from './RentalRequestEmail';

export const maxDuration = 30;

const MAX_FIRESTORE_DOC_BYTES = 950_000;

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

    // 1. Guardar en Firestore solo si el cliente aún no guardó un documento y cabe dentro del límite de 1 MiB
    let rentalDocId: string | null = body.id || null;
    if (!rentalDocId) {
      const docPayload = {
        ...body,
        status: body.status || 'Pendiente',
        createdAt: body.createdAt || new Date().toISOString(),
      };
      const payloadBytes = Buffer.byteLength(JSON.stringify(docPayload), 'utf8');

      if (payloadBytes < MAX_FIRESTORE_DOC_BYTES) {
        try {
          const docRef = await addDoc(collection(db, 'rentals'), docPayload);
          rentalDocId = docRef.id;
        } catch (firestoreErr) {
          console.warn('Advertencia al guardar en Firestore desde API:', firestoreErr);
        }
      } else {
        console.warn(
          `Documento de renta omitido en Firestore por tamaño (${payloadBytes} bytes); se procesará por correo.`
        );
      }
    }

    // 2. Enviar la notificación por correo electrónico con Resend (HTML directo + adjuntos inline)
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY no está configurada en el servidor.');
      return NextResponse.json(
        { message: 'El servicio de correo no está configurado en el servidor.' },
        { status: 500 }
      );
    }

    const resend = new Resend(apiKey);
    const { html, attachments } = buildRentalRequestEmail(body);

    const emailResponse = await resend.emails.send({
      from: 'Tekdrive Web <notifications@indevasa.com>',
      to: ['miranda.roger@gmail.com'],
      replyTo: body.email,
      subject: `Nueva Solicitud de Renta - ${body.firstName} ${body.lastName} (${body.vehicleType || 'Vehículo'})`,
      html,
      ...(attachments.length > 0 ? { attachments } : {}),
    });

    if (emailResponse.error) {
      console.error('Error al enviar email en /api/send-rent-request:', emailResponse.error);
      return NextResponse.json(
        {
          message: 'No se pudo enviar el correo de la solicitud. Intenta nuevamente.',
          error: emailResponse.error.message,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        message: 'Solicitud de renta recibida y procesada correctamente',
        rentalId: rentalDocId,
        emailId: emailResponse.data?.id || null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error crítico en /api/send-rent-request:', error);
    return NextResponse.json(
      {
        message: 'Error al procesar la solicitud',
        error: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}
