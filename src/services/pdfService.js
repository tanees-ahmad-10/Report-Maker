import { jsPDF } from 'jspdf';

function addWrappedText(pdf, text, x, y, width, lineHeight, bottom = 276) {
  const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
  for (const paragraph of paragraphs) {
    const lines = paragraph ? pdf.splitTextToSize(paragraph, width) : [''];
    for (const line of lines) {
      if (y > bottom) {
        pdf.addPage();
        y = 20;
      }
      if (line) pdf.text(line, x, y);
      y += lineHeight;
    }
  }
  return y;
}

export function createPdf(document) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 20;
  const usableWidth = pageWidth - margin * 2;
  const date = document.date || new Date().toISOString().slice(0, 10);
  const title = document.name || 'Daily Work Report';
  const employees = document.employees?.length
    ? document.employees
    : [{ name: 'Report', report: document.content || '' }];

  pdf.setProperties({ title, subject: `${title} - ${date}`, creator: 'HR Daily Report Manager' });

  // Header appears on the first page; subsequent pages retain the same margins and page numbering.
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(85);
  pdf.text(`Date: ${date}`, margin, 18);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(25);
  const titleLines = pdf.splitTextToSize(title, usableWidth);
  pdf.text(titleLines, margin, 29);

  let y = 29 + titleLines.length * 7 + 5;
  pdf.setDrawColor(125);
  pdf.setLineWidth(0.35);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 12;

  employees.forEach((employee, index) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(25);
    const nameLines = pdf.splitTextToSize(employee.name || `Person ${index + 1}`, usableWidth);
    if (y + nameLines.length * 7 + 10 > 276) {
      pdf.addPage();
      y = 20;
    }
    pdf.text(nameLines, margin, y);
    y += nameLines.length * 7 + 2;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(40);
    y = addWrappedText(pdf, employee.report || '', margin, y, usableWidth, 6, 276);
    y += 5;

    if (index < employees.length - 1) {
      if (y > 276) {
        pdf.addPage();
        y = 20;
      }
      pdf.setDrawColor(155);
      pdf.setLineWidth(0.25);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 10;
    }
  });

  const pageCount = pdf.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(130);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, 287, { align: 'right' });
  }
  return pdf.output('blob');
}


export function createPeriodPdf(document) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 20;
  const usableWidth = pageWidth - margin * 2;
  const title = document.name || 'Employee Period Report';
  const entries = document.periodEntries || [];
  pdf.setProperties({ title, subject: `${title} - ${document.dateStart} to ${document.dateEnd}`, creator: 'HR Daily Report Manager' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(85);
  pdf.text(`Period: ${document.dateStart} to ${document.dateEnd}`, margin, 18);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(25);
  const titleLines = pdf.splitTextToSize(title, usableWidth);
  pdf.text(titleLines, margin, 29);
  let y = 29 + titleLines.length * 7 + 5;
  pdf.setDrawColor(125);
  pdf.setLineWidth(0.35);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 11;

  entries.forEach((person, personIndex) => {
    const nameLines = pdf.splitTextToSize(person.name || `Person ${personIndex + 1}`, usableWidth);
    if (y + nameLines.length * 7 + 15 > 276) { pdf.addPage(); y = 20; }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(25);
    pdf.text(nameLines, margin, y);
    y += nameLines.length * 7 + 3;

    (person.reports || []).forEach((entry, entryIndex) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(75);
      if (y > 272) { pdf.addPage(); y = 20; }
      pdf.text(`Date: ${entry.date || 'Undated'}`, margin, y);
      y += 5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(40);
      y = addWrappedText(pdf, entry.report || '', margin, y, usableWidth, 5.5, 276);
      y += 4;
      if (entryIndex < person.reports.length - 1) {
        if (y > 276) { pdf.addPage(); y = 20; }
        pdf.setDrawColor(215);
        pdf.setLineWidth(0.2);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 7;
      }
    });
    if (personIndex < entries.length - 1) {
      if (y > 270) { pdf.addPage(); y = 20; }
      pdf.setDrawColor(135);
      pdf.setLineWidth(0.3);
      pdf.line(margin, y + 2, pageWidth - margin, y + 2);
      y += 12;
    }
  });

  if (!entries.length) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.text('No daily reports were found for this period.', margin, y);
  }
  const pageCount = pdf.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(130);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, 287, { align: 'right' });
  }
  return pdf.output('blob');
}

export function openPdf(blob, filename = 'daily-work-report.pdf') {
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
