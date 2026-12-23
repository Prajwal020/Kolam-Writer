/**
 * Minimal zero-dependency PDF 1.4 generator wrapping a JPEG raster stream
 * onto a single print-ready page (default A4: 595.28 × 841.89 pt, or fitted aspect).
 * Produces valid PDF structure with exact byte-accurate xref offsets.
 */

export interface PdfOptions {
  readonly jpegBytes: Uint8Array;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly title?: string;
  readonly pageWidthPt?: number;
  readonly pageHeightPt?: number;
}

function escapePdfLiteral(text: string): string {
  return text
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 120);
}

export function buildRasterPdf(opts: PdfOptions): Uint8Array {
  const { jpegBytes, pixelWidth, pixelHeight } = opts;
  if (pixelWidth <= 0 || pixelHeight <= 0 || jpegBytes.length < 4) {
    throw new Error('Invalid image dimensions or JPEG data for PDF export.');
  }

  // Fit page cleanly: A4 default when portrait/near-A4, else match image aspect at ~9" long edge
  const aspect = pixelWidth / pixelHeight;
  const pageW = opts.pageWidthPt ?? (aspect >= 0.65 && aspect <= 0.78 ? 595.28 : aspect >= 1 ? 792 : 792 * aspect);
  const pageH = opts.pageHeightPt ?? (aspect >= 0.65 && aspect <= 0.78 ? 841.89 : aspect >= 1 ? 792 / aspect : 792);

  // Subtle margin only when aspect differs slightly from page
  const fitScale = Math.min(pageW / pixelWidth, pageH / pixelHeight);
  const drawW = pixelWidth * fitScale;
  const drawH = pixelHeight * fitScale;
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 unused
  let cursor = 0;

  const pushStr = (s: string): void => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushBytes = (b: Uint8Array): void => {
    chunks.push(b);
    cursor += b.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // 1: Catalog
  offsets.push(cursor);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets.push(cursor);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: Image XObject (DCTDecode = JPEG)
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Content stream placing the image full-bleed / centered
  const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${offsetX.toFixed(2)} ${offsetY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // 6: Info dictionary
  const title = escapePdfLiteral(opts.title ?? 'Kolam Writer Artwork');
  offsets.push(cursor);
  pushStr(`6 0 obj\n<< /Title (${title}) /Creator (Kolam Writer v3.0) >>\nendobj\n`);

  const xrefStart = cursor;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]!).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
  );

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}
