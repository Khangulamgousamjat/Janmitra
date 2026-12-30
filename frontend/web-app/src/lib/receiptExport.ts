import { formatStatusLabel } from "@/lib/formatLabels";

export interface ReceiptExportRow {
  label: string;
  value: string;
}

export interface ReceiptExportData {
  filenameBase: string;
  heading: string;
  subheading?: string;
  referenceId: string;
  status?: string;
  rows: ReceiptExportRow[];
  note?: string;
  items?: { ref: string; title: string; meta: string }[];
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return ["—"];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderReceiptCanvas(data: ReceiptExportData): HTMLCanvasElement {
  const W = 1200;
  const PAD = 72;
  const innerW = W - PAD * 2;
  const fontStack = '"Segoe UI", "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif';

  // First pass: measure dynamic height so nothing ever gets clipped
  const measureCanvas = document.createElement("canvas");
  measureCanvas.width = W;
  measureCanvas.height = 200;
  const mctx = measureCanvas.getContext("2d")!;

  let contentH = 380; // header + reference pill
  mctx.font = `700 26px ${fontStack}`;
  for (const row of data.rows) {
    const valLines = wrapCanvasText(mctx, row.value || "—", innerW - 340);
    contentH += Math.max(58, valLines.length * 36 + 26);
  }
  if (data.items && data.items.length > 0) {
    contentH += 72;
    for (const it of data.items.slice(0, 20)) {
      mctx.font = `700 24px ${fontStack}`;
      const tl = wrapCanvasText(mctx, `${it.ref} — ${it.title}`, innerW - 60);
      contentH += tl.length * 32 + 52;
    }
  }
  if (data.note) {
    mctx.font = `600 22px ${fontStack}`;
    contentH += wrapCanvasText(mctx, data.note, innerW - 56).length * 30 + 64;
  }
  const H = Math.max(1180, contentH + 170);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Warm cream background
  ctx.fillStyle = "#FCF8F3";
  ctx.fillRect(0, 0, W, H);

  // Main white receipt card
  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#E5D8C7";
  ctx.stroke();

  // Top Peacock-Teal header band
  ctx.save();
  drawRoundedRect(ctx, 40, 40, W - 80, 176, 32);
  ctx.clip();
  ctx.fillStyle = "#105662";
  ctx.fillRect(40, 40, W - 80, 176);
  // Saffron accent stripe
  ctx.fillStyle = "#D97706";
  ctx.fillRect(40, 206, W - 80, 10);
  ctx.restore();

  // Header brand text
  ctx.fillStyle = "#F3E6D3";
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText("JANMITRA AI · PUBLIC GRIEVANCE PORTAL", PAD + 16, 108);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 40px ${fontStack}`;
  ctx.fillText(data.heading, PAD + 16, 162);

  if (data.subheading) {
    ctx.fillStyle = "#D6EAEF";
    ctx.font = `500 20px ${fontStack}`;
    ctx.fillText(data.subheading, PAD + 16, 194);
  }

  // Reference ID banner
  let y = 252;
  drawRoundedRect(ctx, PAD, y, innerW, 102, 20);
  ctx.fillStyle = "#F4E9DC";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#105662";
  ctx.stroke();

  ctx.fillStyle = "#6B5B4A";
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText("GRIEVANCE REFERENCE / REPORT ID", PAD + 28, y + 36);

  ctx.fillStyle = "#105662";
  ctx.font = `800 34px ${fontStack}`;
  ctx.fillText(data.referenceId, PAD + 28, y + 78);

  if (data.status) {
    const badgeText = formatStatusLabel(data.status).toUpperCase();
    ctx.font = `800 20px ${fontStack}`;
    const bw = ctx.measureText(badgeText).width + 44;
    const bx = PAD + innerW - bw - 24;
    drawRoundedRect(ctx, bx, y + 28, bw, 46, 23);
    ctx.fillStyle = "#105662";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(badgeText, bx + 22, y + 58);
  }

  y += 136;

  // Structured details rows
  for (let i = 0; i < data.rows.length; i += 1) {
    const row = data.rows[i]!;
    ctx.font = `700 26px ${fontStack}`;
    const valLines = wrapCanvasText(ctx, row.value || "—", innerW - 340);
    const rowH = Math.max(58, valLines.length * 36 + 26);

    if (i % 2 === 0) {
      drawRoundedRect(ctx, PAD, y, innerW, rowH, 12);
      ctx.fillStyle = "#FCF8F3";
      ctx.fill();
    }

    ctx.fillStyle = "#6B5B4A";
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText(row.label.toUpperCase(), PAD + 22, y + 38);

    ctx.fillStyle = "#1F2937";
    ctx.font = `700 25px ${fontStack}`;
    valLines.forEach((line, idx) => {
      ctx.fillText(line, PAD + 318, y + 38 + idx * 36);
    });

    y += rowH + 6;
  }

  // Optional multi-grievance list (for My Grievances Combined Report)
  if (data.items && data.items.length > 0) {
    y += 18;
    ctx.fillStyle = "#105662";
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillText(`INCLUDED GRIEVANCES (${data.items.length})`, PAD + 8, y + 26);
    y += 44;

    for (const it of data.items.slice(0, 20)) {
      ctx.font = `700 24px ${fontStack}`;
      const tl = wrapCanvasText(ctx, `${it.ref} — ${it.title}`, innerW - 60);
      const boxH = tl.length * 32 + 50;
      drawRoundedRect(ctx, PAD, y, innerW, boxH, 14);
      ctx.fillStyle = "#FCF8F3";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#E5D8C7";
      ctx.stroke();

      ctx.fillStyle = "#1F2937";
      ctx.font = `700 23px ${fontStack}`;
      tl.forEach((ln, idx) => ctx.fillText(ln, PAD + 24, y + 32 + idx * 32));

      ctx.fillStyle = "#6B5B4A";
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText(it.meta, PAD + 24, y + 32 + tl.length * 32 + 4);
      y += boxH + 12;
    }
  }

  // Optional warning / info note
  if (data.note) {
    y += 16;
    ctx.font = `600 22px ${fontStack}`;
    const noteLines = wrapCanvasText(ctx, data.note, innerW - 56);
    const noteH = noteLines.length * 30 + 36;
    drawRoundedRect(ctx, PAD, y, innerW, noteH, 16);
    ctx.fillStyle = "#FEF3C7";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#D97706";
    ctx.stroke();

    ctx.fillStyle = "#92400E";
    noteLines.forEach((ln, idx) => ctx.fillText(ln, PAD + 26, y + 34 + idx * 30));
  }

  // Footer
  const footerY = H - 86;
  ctx.strokeStyle = "#E5D8C7";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, footerY - 24);
  ctx.lineTo(PAD + innerW, footerY - 24);
  ctx.stroke();

  ctx.fillStyle = "#6B5B4A";
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(
    "Track status anytime at janmitra-gk.vercel.app/track · Official Prototype Acknowledgement",
    PAD,
    footerY + 8,
  );
  const ts = new Date().toLocaleString();
  ctx.font = `600 17px ${fontStack}`;
  ctx.fillText(`Generated: ${ts}`, PAD, footerY + 34);

  return canvas;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
}

/** Direct mobile-proof PNG image download (zero window.print!). */
export async function downloadReceiptPng(data: ReceiptExportData): Promise<void> {
  const canvas = renderReceiptCanvas(data);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not generate receipt image."))),
      "image/png",
      1,
    );
  });
  triggerBlobDownload(blob, `${data.filenameBase}.png`);
}

function buildSingleImagePdfBytes(jpegBytes: Uint8Array, imgW: number, imgH: number): Uint8Array {
  const pageW = 595; // A4 width in pt
  const pageH = 842; // A4 height in pt
  const margin = 20;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(maxW / imgW, maxH / imgH);
  const drawW = +(imgW * scale).toFixed(2);
  const drawH = +(imgH * scale).toFixed(2);
  const offsetX = +((pageW - drawW) / 2).toFixed(2);
  const offsetY = +(pageH - drawH - margin).toFixed(2);

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // 1: Catalog
  offsets.push(bytePos);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  offsets.push(bytePos);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
      `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // 4: JPEG Image XObject (DCTDecode)
  offsets.push(bytePos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // 5: Content stream placing the image cleanly centered on A4
  const contentStream = `q\n${drawW} 0 0 ${drawH} ${offsetX} ${offsetY} cm\n/Im0 Do\nQ\n`;
  const contentBytes = enc.encode(contentStream);
  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr("endstream\nendobj\n");

  // Cross-reference table
  const xrefStart = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]!).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
  );

  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const ch of chunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  return out;
}

/** Direct mobile-proof real PDF download (renders EN/HI/MR crisply, zero window.print!). */
export async function downloadReceiptPdf(data: ReceiptExportData): Promise<void> {
  const canvas = renderReceiptCanvas(data);
  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not generate receipt PDF."))),
      "image/jpeg",
      0.92,
    );
  });
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
  const pdfBytes = buildSingleImagePdfBytes(jpegBytes, canvas.width, canvas.height);
  const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
  new Uint8Array(pdfBuffer).set(pdfBytes);
  const pdfBlob = new Blob([pdfBuffer], { type: "application/pdf" });
  triggerBlobDownload(pdfBlob, `${data.filenameBase}.pdf`);
}
