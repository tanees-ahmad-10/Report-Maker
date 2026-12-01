import { jsPDF } from 'jspdf';

export function createPdf({ name, category, date, content }) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 20;
  const usableWidth = pageWidth - margin * 2;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(110);
  pdf.text(`Date: ${date}`, margin, 18);
  pdf.text(`Category: ${category || 'General'}`, margin, 24);

  pdf.setDrawColor(220);
  pdf.line(margin, 29, pageWidth - margin, 29);

  pdf.setFontSize(15);
  pdf.setTextColor(25);
  const titleLines = pdf.splitTextToSize(name || 'Untitled document', usableWidth);
  pdf.text(titleLines, margin, 40);

  const bodyStart = 40 + titleLines.length * 7 + 8;
  pdf.setFontSize(12);
  pdf.setTextColor(35);
  const lines = pdf.splitTextToSize(content || '', usableWidth);
  const lineHeight = 6;
  let y = bodyStart;

  for (const line of lines) {
    if (y > 275) {
      pdf.addPage();
      y = 20;
    }
    pdf.text(line, margin, y);
    y += lineHeight;
  }

  pdf.setFontSize(9);
  pdf.setTextColor(130);
  const pageCount = pdf.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, 287, { align: 'right' });
  }

  return pdf.output('blob');
}

export function openPdf(blob) {
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const link = document.createElement('a');
    link.href = url;
    link.download = 'document.pdf';
    link.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
