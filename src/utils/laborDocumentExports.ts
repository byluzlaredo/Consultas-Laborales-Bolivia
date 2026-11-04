import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';

export const createLaborPdf = (title: string, content: string): Blob => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title, subject: 'Documento laboral' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  const lines = pdf.splitTextToSize(content, 174) as string[];
  let y = 24;
  for (const line of lines) {
    if (y > 275) {
      pdf.addPage();
      y = 24;
    }
    pdf.text(line, 18, y);
    y += 6.5;
  }
  return pdf.output('blob');
};

export const createLaborDocx = async (title: string, content: string): Promise<Blob> => {
  const paragraphs = content.split('\n').map((line, index) => {
    const isHeading = line.startsWith('Ref.:');
    return new Paragraph({
      ...(isHeading ? { heading: HeadingLevel.HEADING_2 } : {}),
      children: [new TextRun({ text: line, font: 'Arial', size: 22, bold: isHeading })],
      spacing: { after: line ? 160 : 100 },
      keepNext: Boolean(line && index < 3),
    });
  });
  return Packer.toBlob(new Document({
    title,
    sections: [{
      properties: {
        page: {
          margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
        },
      },
      children: paragraphs,
    }],
  }));
};
