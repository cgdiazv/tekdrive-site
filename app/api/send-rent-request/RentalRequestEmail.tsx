import { randomUUID } from 'node:crypto';

export interface RentalFormData {
  firstName: string;
  lastName: string;
  idNumber: string;
  birthDate: string;
  licenseNumber: string;
  licenseExpiry: string;
  email: string;
  phone: string;
  address: string;
  referencePoint?: string;
  city: string;
  state: string;
  zipCode?: string;
  country: string;
  workCompany: string;
  workPosition: string;
  workEmail: string;
  workPhone: string;
  workAddress1?: string;
  workAddress2?: string;
  workCity?: string;
  workState?: string;
  workZipCode?: string;
  stayAddress1?: string;
  stayAddress2?: string;
  stayCity?: string;
  stayState?: string;
  stayZipCode?: string;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
  vehicleType: string;
  autoId?: string;
  nombreAuto?: string;
  autoYear?: string;
  autoColor?: string;
  precioPorDia?: number;
  dias?: number;
  total?: number;
  licenseImgUrl: string;
  idImgUrl: string;
  selfieImgUrl: string;
  signatureImgUrl: string;
  createdAt?: string;
  userId?: string;
  userEmail?: string;
}

export interface EmailAttachment {
  filename: string;
  content: string;
  contentType: string;
  contentId: string;
}

function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getExtensionFromMime(mimeType: string): string {
  const normalized = mimeType.toLowerCase();
  if (normalized.includes('png')) return 'png';
  if (normalized.includes('webp')) return 'webp';
  if (normalized.includes('gif')) return 'gif';
  return 'jpg';
}

function renderDocumentBlock(
  label: string,
  src: string | undefined,
  cid: string,
  baseFilename: string,
  attachments: EmailAttachment[],
  maxHeight = '260px'
): string {
  if (!src) return '';

  const imgStyle = `max-width:100%;max-height:${maxHeight};border:1px solid #cbd5e1;border-radius:8px;margin-top:8px;display:block;object-fit:contain;background-color:#ffffff;`;

  const dataUriMatch = src.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUriMatch) {
    const contentType = dataUriMatch[1];
    const base64Content = dataUriMatch[2];
    const ext = getExtensionFromMime(contentType);

    attachments.push({
      filename: `${baseFilename}.${ext}`,
      content: base64Content,
      contentType,
      contentId: cid,
    });

    return `
      <div style="margin-bottom:14px;">
        <p style="margin:6px 0;font-size:13px;color:#334155;line-height:1.5;">
          <span style="font-weight:bold;color:#003853;">${escapeHtml(label)}:</span>
        </p>
        <img src="cid:${cid}" alt="${escapeHtml(label)}" style="${imgStyle}" />
      </div>
    `;
  }

  if (/^https?:\/\//i.test(src)) {
    const safeUrl = escapeHtml(src);
    return `
      <div style="margin-bottom:14px;">
        <p style="margin:6px 0;font-size:13px;color:#334155;line-height:1.5;">
          <span style="font-weight:bold;color:#003853;">${escapeHtml(label)}:</span>
        </p>
        <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;">
          <img src="${safeUrl}" alt="${escapeHtml(label)}" style="${imgStyle}" />
        </a>
        <p style="margin:4px 0 0 0;font-size:11px;">
          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#003853;text-decoration:underline;">Abrir imagen original</a>
        </p>
      </div>
    `;
  }

  return '';
}

function sanitizeFilenamePart(value: string | undefined): string {
  if (!value) return 'cliente';
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned || 'cliente';
}

export function buildRentalRequestEmail(formData: RentalFormData): {
  html: string;
  attachments: EmailAttachment[];
  requestRefId: string;
} {
  const attachments: EmailAttachment[] = [];
  const requestRefId = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const clientSlug = sanitizeFilenamePart(`${formData.firstName || ''} ${formData.lastName || ''}`);

  const sectionStyle =
    'margin-bottom:20px;padding:16px;border:1px solid #e2e8f0;border-radius:12px;background-color:#f8fafc;';
  const headingStyle =
    'border-bottom:2px solid #cbd5e1;padding-bottom:8px;margin:0 0 12px 0;font-size:14px;font-weight:bold;color:#003853;text-transform:uppercase;letter-spacing:0.05em;';
  const fieldStyle = 'margin:6px 0;font-size:13px;color:#334155;line-height:1.5;';
  const labelStyle = 'font-weight:bold;color:#003853;';

  const field = (label: string, value: string | undefined) =>
    `<p style="${fieldStyle}"><span style="${labelStyle}">${escapeHtml(label)}:</span> ${escapeHtml(value || 'N/A')}</p>`;

  const hasStayInfo = Boolean(formData.stayAddress1 || formData.stayCity || formData.stayState);
  const workLocation = `${formData.workCity || ''}${formData.workCity && formData.workState ? ', ' : ''}${formData.workState || ''}${formData.workZipCode ? ` (CP: ${formData.workZipCode})` : ''}`.trim();
  const stayLocation = `${formData.stayCity || 'N/A'}, ${formData.stayState || 'N/A'}${formData.stayZipCode ? ` (CP: ${formData.stayZipCode})` : ''}`;

  const documentsHtml = [
    renderDocumentBlock(
      'Licencia de Conducir',
      formData.licenseImgUrl,
      `licencia-${requestRefId}`,
      `licencia-${clientSlug}-${requestRefId}`,
      attachments
    ),
    renderDocumentBlock(
      'Documento de Identidad / Pasaporte',
      formData.idImgUrl,
      `identidad-${requestRefId}`,
      `identidad-${clientSlug}-${requestRefId}`,
      attachments
    ),
    renderDocumentBlock(
      'Fotografía Selfie del Solicitante',
      formData.selfieImgUrl,
      `selfie-${requestRefId}`,
      `selfie-${clientSlug}-${requestRefId}`,
      attachments
    ),
    renderDocumentBlock(
      'Firma Digital Trazada',
      formData.signatureImgUrl,
      `firma-${requestRefId}`,
      `firma-${clientSlug}-${requestRefId}`,
      attachments,
      '140px'
    ),
  ].join('');

  const html = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>Nueva Solicitud de Renta - Tekdrive</title>
  </head>
  <body style="font-family:Arial,sans-serif;color:#1e293b;background-color:#f1f5f9;padding:20px;margin:0;">
    <div style="max-width:640px;margin:0 auto;padding:24px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;">
      <div style="text-align:center;margin-bottom:24px;border-bottom:2px solid #f1f5f9;padding-bottom:16px;">
        <h1 style="color:#003853;margin:0 0 6px 0;font-size:22px;">Nueva Solicitud de Renta de Vehículo</h1>
        <p style="color:#db5576;margin:0;font-weight:bold;font-size:13px;">Tekdrive Rent a Car — San Pedro Sula</p>
        ${
          formData.userId
            ? `<p style="color:#64748b;font-size:11px;margin-top:6px;">Usuario autenticado: ${escapeHtml(formData.userEmail || formData.userId)}</p>`
            : ''
        }
      </div>

      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">1. Información Personal</h2>
        ${field('Nombre Completo', `${formData.firstName || ''} ${formData.lastName || ''}`.trim())}
        ${field('Documento Identidad/Pasaporte', formData.idNumber)}
        ${field('Fecha de Nacimiento', formData.birthDate)}
        ${field('Email', formData.email)}
        ${field('Teléfono', formData.phone)}
        ${field('Dirección de Residencia', formData.address)}
        ${formData.referencePoint ? field('Punto de Referencia', formData.referencePoint) : ''}
        ${field(
          'Ubicación',
          `${formData.city || ''}, ${formData.state || ''}${formData.zipCode ? ` (CP: ${formData.zipCode})` : ''}, ${formData.country || ''}`
        )}
      </div>

      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">2. Detalles de Licencia</h2>
        ${field('Número de Licencia', formData.licenseNumber)}
        ${field('Fecha de Expiración', formData.licenseExpiry)}
      </div>

      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">3. Información de Trabajo</h2>
        ${field('Empresa', formData.workCompany)}
        ${field('Cargo', formData.workPosition)}
        ${field('Email Laboral', formData.workEmail)}
        ${field('Teléfono Laboral', formData.workPhone)}
        ${formData.workAddress1 ? field('Dirección Laboral', `${formData.workAddress1} ${formData.workAddress2 || ''}`.trim()) : ''}
        ${workLocation ? field('Ciudad/Estado Laboral', workLocation) : ''}
      </div>

      ${
        hasStayInfo
          ? `
      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">4. Información de Alojamiento</h2>
        ${formData.stayAddress1 ? field('Dirección Hospedaje', `${formData.stayAddress1} ${formData.stayAddress2 || ''}`.trim()) : ''}
        ${field('Ubicación Hospedaje', stayLocation)}
      </div>`
          : ''
      }

      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">5. Detalles de la Renta</h2>
        ${
          formData.nombreAuto
            ? `<p style="${fieldStyle}"><span style="${labelStyle}">Vehículo Cotizado:</span> <strong>${escapeHtml(formData.nombreAuto)}${formData.autoYear ? ` (${escapeHtml(formData.autoYear)})` : ''}${formData.autoColor ? ` — ${escapeHtml(formData.autoColor)}` : ''}</strong></p>`
            : ''
        }
        <p style="${fieldStyle}"><span style="${labelStyle}">Tipo de Vehículo Seleccionado:</span> <strong>${escapeHtml(formData.vehicleType || 'N/A')}</strong></p>
        ${field('Fecha y Hora de Recogida', `${formData.pickupDate || 'N/A'} a las ${formData.pickupTime || 'N/A'}`)}
        ${field('Fecha y Hora de Devolución', `${formData.returnDate || 'N/A'} a las ${formData.returnTime || 'N/A'}`)}
        ${formData.dias ? field('Días Estimados', String(formData.dias)) : ''}
        ${
          formData.total
            ? `<p style="${fieldStyle}"><span style="${labelStyle}">Total Estimado:</span> <strong style="color:#db5576;">L.${Number(formData.total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></p>`
            : ''
        }
      </div>

      <div style="${sectionStyle}">
        <h2 style="${headingStyle}">6. Documentación y Firma</h2>
        ${documentsHtml || `<p style="${fieldStyle}">Sin documentos adjuntos.</p>`}
      </div>

      <div style="text-align:center;margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:12px;">
        <p style="margin:4px 0;">Notificación automática del sitio web Tekdrive Rent a Car.</p>
        <p style="margin:4px 0;">San Pedro Sula, Honduras.</p>
      </div>
    </div>
  </body>
</html>`;

  return { html, attachments, requestRefId };
}
