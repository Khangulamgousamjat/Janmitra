import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

export interface ReceiptPdfData {
  public_reference: string;
  submission_mode: string;
  status: string;
  title: string;
  category_id: string;
  category_name: string;
  department_name: string;
  sla_days: number;
  submitted_at: string;
  resolution_due_at: string;
  evidence_counts: Record<string, number>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates and shares an official grievance receipt PDF (expo-print + expo-sharing).
 * SECURITY: Strictly excludes raw evidence bytes, citizen contact PII & officer identity!
 */
export const pdfExportService = {
  buildReceiptHtml(receipt: ReceiptPdfData): string {
    const imgCount = receipt.evidence_counts.IMAGE ?? 0;
    const vidCount = receipt.evidence_counts.VIDEO ?? 0;
    const pdfCount = receipt.evidence_counts.PDF ?? 0;
    const audCount = receipt.evidence_counts.AUDIO ?? 0;
    const isGuest = receipt.submission_mode === "GUEST";

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>JanMitra Receipt ${escapeHtml(receipt.public_reference)}</title>
  <style>
    body { font-family: sans-serif; color: #2B181B; background: #FCF8F3; margin: 0; padding: 24px; }
    .card { background: #FFFFFF; border: 1px solid #E5D4C1; border-radius: 12px; padding: 24px; }
    .hdr { border-bottom: 2px solid #14475A; padding-bottom: 12px; margin-bottom: 16px; }
    .id { font-size: 20px; font-weight: 800; color: #14475A; letter-spacing: 0.5px; }
    .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #F4E9DC; font-size: 13px; }
    .lbl { color: #6E5557; font-weight: 700; }
    .warn { margin-top: 16px; padding: 10px 12px; border: 1px solid #EBD2AE; background: #FDF4E7; border-radius: 8px; font-size: 12px; color: #9E5E12; }
    .foot { margin-top: 16px; font-size: 11px; color: #6E5557; }
  </style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6E5557;">JanMitra Public Grievance Portal</div>
      <div class="id">${escapeHtml(receipt.public_reference)}</div>
    </div>
    <div class="row"><span class="lbl">Title</span><span>${escapeHtml(receipt.title)}</span></div>
    <div class="row"><span class="lbl">Category</span><span>${escapeHtml(receipt.category_id)} — ${escapeHtml(receipt.category_name)}</span></div>
    <div class="row"><span class="lbl">Department</span><span>${escapeHtml(receipt.department_name)}</span></div>
    <div class="row"><span class="lbl">Status</span><span>${escapeHtml(receipt.status)}</span></div>
    <div class="row"><span class="lbl">Submitted At</span><span>${escapeHtml(receipt.submitted_at)}</span></div>
    <div class="row"><span class="lbl">Target SLA (${receipt.sla_days}d)</span><span>${escapeHtml(receipt.resolution_due_at)}</span></div>
    <div class="row"><span class="lbl">Evidence Attached</span><span>${imgCount} image(s), ${vidCount} video(s), ${pdfCount} PDF(s)${audCount > 0 ? `, ${audCount} voice note(s)` : ""}</span></div>
    ${isGuest ? `<div class="warn">Save or share this receipt now — later public tracking shows status only (no receipt re-download).</div>` : ""}
    <div class="foot">This acknowledgement receipt excludes raw evidence files and officer identity.</div>
  </div>
</body>
</html>`;
  },

  async printAndShareReceipt(receipt: ReceiptPdfData): Promise<string> {
    const html = this.buildReceiptHtml(receipt);
    const { uri } = await Print.printToFileAsync({ html });
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `Receipt ${receipt.public_reference}`,
      });
    }
    return uri;
  },

  buildMultiExportHtml(report: {
    generated_at: string;
    count: number;
    privacy_note: string;
    items: {
      public_reference: string;
      title: string;
      status: string;
      department_name: string;
      submitted_at: string | null;
    }[];
  }): string {
    const rows = report.items
      .map(
        (item) => `<tr>
          <td>${escapeHtml(item.public_reference)}</td>
          <td>${escapeHtml(item.title)}</td>
          <td>${escapeHtml(item.department_name)}</td>
          <td>${escapeHtml(item.status)}</td>
          <td>${escapeHtml(item.submitted_at ?? "—")}</td>
        </tr>`,
      )
      .join("");
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>JanMitra Export (${report.count})</title>
<style>
  body { font-family: sans-serif; color: #2B181B; padding: 20px; }
  h1 { color: #14475A; font-size: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
  th, td { border: 1px solid #E5D4C1; padding: 8px; text-align: left; }
  th { background: #F4E9DC; }
  .note { margin-top: 12px; font-size: 11px; color: #6E5557; }
</style></head>
<body>
  <h1>JanMitra Grievance Report (${report.count})</h1>
  <div style="font-size:11px;color:#6E5557;">Generated: ${escapeHtml(report.generated_at)}</div>
  <table><thead><tr><th>ID</th><th>Title</th><th>Department</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="note">${escapeHtml(report.privacy_note)}</p>
</body></html>`;
  },

  async printAndShareMultiExport(report: {
    generated_at: string;
    count: number;
    privacy_note: string;
    items: {
      public_reference: string;
      title: string;
      status: string;
      department_name: string;
      submitted_at: string | null;
    }[];
  }): Promise<string> {
    const html = this.buildMultiExportHtml(report);
    const { uri } = await Print.printToFileAsync({ html });
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `JanMitra Report (${report.count})`,
      });
    }
    return uri;
  },
};
