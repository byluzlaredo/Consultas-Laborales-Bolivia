import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import { getSignatureBlockLineIndexes } from './laborDocuments';

export const createLaborPdf = (title: string, content: string): Blob => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title, subject: 'Documento laboral' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  const rawLines = content.split('\n');
  const signatureLines = getSignatureBlockLineIndexes(content);
  const pageCenter = pdf.internal.pageSize.getWidth() / 2;
  let y = 24;
  for (const [index, rawLine] of rawLines.entries()) {
    const isTable = rawLine.trim().startsWith('+') || rawLine.trim().startsWith('|');
    const centered = signatureLines.has(index);
    if (isTable) {
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(8);
      if (y > 275) {
        pdf.addPage();
        y = 24;
      }
      pdf.text(rawLine, 18, y);
      y += 4.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
    } else {
      const wrapped = pdf.splitTextToSize(rawLine, 174) as string[];
      if (wrapped.length === 0) {
        y += 4;
      } else {
        for (const line of wrapped) {
          if (y > 275) {
            pdf.addPage();
            y = 24;
          }
          pdf.text(line, centered ? pageCenter : 18, y, centered ? { align: 'center' } : {});
          y += 6;
        }
      }
    }
  }
  return pdf.output('blob');
};

export const createLaborDocx = async (title: string, content: string): Promise<Blob> => {
  const signatureLines = getSignatureBlockLineIndexes(content);
  const paragraphs = content.split('\n').map((line, index) => {
    const isHeading = line.startsWith('Ref.:');
    const isTable = line.trim().startsWith('+') || line.trim().startsWith('|');
    return new Paragraph({
      ...(isHeading ? { heading: HeadingLevel.HEADING_2 } : {}),
      ...(signatureLines.has(index) ? { alignment: AlignmentType.CENTER } : {}),
      children: [
        new TextRun({
          text: line,
          font: isTable ? 'Courier New' : 'Arial',
          size: isTable ? 16 : 22,
          bold: isHeading || (isTable && line.includes('TOTAL LÍQUIDO')),
        }),
      ],
      spacing: { after: isTable ? 30 : line ? 140 : 80 },
      keepNext: Boolean(line && (index < 3 || isTable)),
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
