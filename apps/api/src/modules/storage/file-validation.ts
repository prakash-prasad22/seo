/**
 * Upload validation: extension + declared MIME + magic-byte sniffing.
 * SVG and HTML are deliberately not accepted (script injection risk).
 */
export type FileKind = 'image' | 'document' | 'archive' | 'video' | 'spreadsheet';

const SIGNATURES: { mime: string; ext: string[]; kind: FileKind; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/png', ext: ['png'], kind: 'image', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', ext: ['jpg', 'jpeg'], kind: 'image', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', ext: ['gif'], kind: 'image', test: (b) => b.subarray(0, 4).toString('ascii') === 'GIF8' },
  { mime: 'image/webp', ext: ['webp'], kind: 'image', test: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'image/avif', ext: ['avif'], kind: 'image', test: (b) => b.subarray(4, 12).toString('ascii').startsWith('ftypavi') },
  { mime: 'application/pdf', ext: ['pdf'], kind: 'document', test: (b) => b.subarray(0, 5).toString('ascii') === '%PDF-' },
  // OOXML (docx/xlsx/pptx) and zip share the PK signature
  { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: ['docx'], kind: 'document', test: isZip },
  { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: ['xlsx'], kind: 'spreadsheet', test: isZip },
  { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: ['pptx'], kind: 'document', test: isZip },
  { mime: 'application/zip', ext: ['zip'], kind: 'archive', test: isZip },
  { mime: 'application/msword', ext: ['doc'], kind: 'document', test: isOle },
  { mime: 'application/vnd.ms-excel', ext: ['xls'], kind: 'spreadsheet', test: isOle },
  { mime: 'video/mp4', ext: ['mp4', 'm4v'], kind: 'video', test: (b) => b.subarray(4, 8).toString('ascii') === 'ftyp' },
  { mime: 'video/quicktime', ext: ['mov'], kind: 'video', test: (b) => b.subarray(4, 8).toString('ascii') === 'ftyp' },
  { mime: 'video/webm', ext: ['webm'], kind: 'video', test: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
  { mime: 'text/csv', ext: ['csv'], kind: 'spreadsheet', test: isText },
  { mime: 'text/plain', ext: ['txt'], kind: 'document', test: isText },
];

function isZip(b: Buffer) {
  return b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07);
}
function isOle(b: Buffer) {
  return b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
}
function isText(b: Buffer) {
  const sample = b.subarray(0, 4096);
  if (sample.includes(0)) return false;
  const s = sample.toString('utf8').toLowerCase();
  return !s.includes('<script') && !s.includes('<html');
}

export function detectFile(buffer: Buffer, originalName: string): { mime: string; kind: FileKind; ext: string } | null {
  const ext = originalName.split('.').pop()?.toLowerCase() ?? '';
  const match = SIGNATURES.find((s) => s.ext.includes(ext) && s.test(buffer));
  return match ? { mime: match.mime, kind: match.kind, ext } : null;
}

export const CATEGORY_KINDS: Record<string, FileKind[]> = {
  AVATAR: ['image'],
  MEDIA: ['image', 'video', 'document'],
  RESUME: ['document'],
  PORTFOLIO: ['image', 'document', 'video'],
  PROJECT_FILE: ['image', 'document', 'archive', 'video', 'spreadsheet'],
  REPORT: ['document', 'spreadsheet', 'image'],
  SUBMISSION: ['image', 'document', 'archive', 'video', 'spreadsheet'],
  TICKET_ATTACHMENT: ['image', 'document'],
  INVOICE: ['document'],
  OTHER: ['image', 'document'],
};
