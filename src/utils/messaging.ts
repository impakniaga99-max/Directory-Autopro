import type { Customer, MessageTemplate } from '../types/customer';

/** Normalize Malaysian phone numbers to E.164 digits without '+' for wa.me links. */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('60')) return digits;
  if (digits.startsWith('0')) return `60${digits.slice(1)}`;
  return `60${digits}`;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('01')) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('011')) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

export function normalizeWebsiteUrl(website: string): string {
  const trimmed = website.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function formatWebsiteDisplay(website: string): string {
  return website.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export function interpolateTemplate(text: string, customer: Customer): string {
  return text
    .replaceAll('{nama}', customer.name)
    .replaceAll('{syarikat}', customer.company)
    .replaceAll('{laman_web}', customer.website || '-')
    .replaceAll('{kawasan}', `${customer.city}, ${customer.state}`);
}

export function buildWhatsAppUrl(customer: Customer, template: MessageTemplate): string {
  const phone = normalizeWhatsAppPhone(customer.phone);
  const message = interpolateTemplate(template.whatsappBody, customer);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildMailtoRawUrl(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildGmailComposeUrl(to: string, subject: string, body: string): string {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    to.trim()
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildOutlookComposeUrl(to: string, subject: string, body: string): string {
  return `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(
    to.trim()
  )}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildMailtoUrl(customer: Customer, template: MessageTemplate): string {
  const subject = interpolateTemplate(template.emailSubject, customer);
  const body = interpolateTemplate(template.emailBody, customer);
  return buildMailtoRawUrl(customer.email, subject, body);
}

export function buildDirectionsUrl(customer: Customer): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${customer.lat},${customer.lng}`;
}

export function buildGoogleMapsSearchUrl(customer: Customer): string {
  return `https://www.google.com/maps/search/?api=1&query=${customer.lat},${customer.lng}`;
}

export type GoogleMapsEmbedType = 'm' | 'k';

export function buildGoogleMapsEmbedUrl(params: {
  lat: number;
  lng: number;
  zoom: number;
  mapType?: GoogleMapsEmbedType;
  pin?: boolean;
}): string {
  const { lat, lng, zoom, mapType = 'm', pin = false } = params;
  const base = new URL('https://maps.google.com/maps');
  if (pin) {
    base.searchParams.set('q', `${lat},${lng}`);
  } else {
    base.searchParams.set('ll', `${lat},${lng}`);
  }
  base.searchParams.set('hl', 'ms');
  base.searchParams.set('z', String(zoom));
  base.searchParams.set('t', mapType);
  base.searchParams.set('output', 'embed');
  return base.toString();
}

export function parseGoogleMapsCoords(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }
  }

  return null;
}

export function buildShareLocationText(customer: Customer): string {
  const directionsUrl = buildDirectionsUrl(customer);
  const lines = [
    `📍 *${customer.name}*`,
    customer.company ? `Syarikat: ${customer.company}` : '',
    `Alamat: ${customer.address}, ${customer.city}, ${customer.state}`,
    customer.phone ? `Telefon: ${formatPhoneDisplay(customer.phone)}` : '',
    customer.email ? `Emel: ${customer.email}` : '',
    customer.website ? `Laman Web: ${normalizeWebsiteUrl(customer.website)}` : '',
    '',
    `Arah Laluan (Google Maps):`,
    directionsUrl,
  ].filter((line, idx, arr) => {
    if (line === '') return arr[idx - 1] !== '';
    return true;
  });
  return lines.join('\n');
}

export function buildShareLocationWhatsAppUrl(customer: Customer): string {
  return `https://wa.me/?text=${encodeURIComponent(buildShareLocationText(customer))}`;
}

export function formatMalayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('ms-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function exportCustomersCsv(customers: Customer[]): void {
  const headers = [
    'Nama',
    'Nama Syarikat',
    'No Telefon (WhatsApp)',
    'Alamat Emel',
    'Laman Web',
    'Catatan',
    'Status',
    'Alamat',
    'Bandar',
    'Negeri',
    'Latitud',
    'Longitud',
    'Hubungan Terakhir',
  ];
  const escapeCsv = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };
  const rows = customers.map((c) =>
    [
      c.name,
      c.company,
      c.phone,
      c.email,
      c.website,
      c.notes,
      c.status,
      c.address,
      c.city,
      c.state,
      c.lat,
      c.lng,
      c.lastContactDate,
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `jejak-autopro-pelanggan-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
