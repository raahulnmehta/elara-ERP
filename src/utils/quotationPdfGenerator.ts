import { jsPDF } from 'jspdf';
import { Quotation, Store, BOQItem, Employee } from '../types/erp';
import { formatINR, formatDate } from './formatters';

// Number to Indian Words converter
function numberToIndianWords(num: number): string {
  if (num === 0) return 'Zero Rupees Only';

  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ',
    'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const inWords = (n: number): string => {
    let str = '';
    if (n > 99) {
      str += a[Math.floor(n / 100)] + 'Hundred ';
      n %= 100;
    }
    if (n > 19) {
      str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
    } else if (n > 0) {
      str += a[n];
    }
    return str;
  };

  let rupees = Math.floor(num);
  let words = '';

  const crore = Math.floor(rupees / 10000000);
  rupees %= 10000000;
  if (crore > 0) {
    words += inWords(crore) + 'Crore ';
  }

  const lakh = Math.floor(rupees / 100000);
  rupees %= 100000;
  if (lakh > 0) {
    words += inWords(lakh) + 'Lakh ';
  }

  const thousand = Math.floor(rupees / 1000);
  rupees %= 1000;
  if (thousand > 0) {
    words += inWords(thousand) + 'Thousand ';
  }

  if (rupees > 0) {
    words += inWords(rupees);
  }

  return words.trim() + ' Rupees Only';
}

export interface GeneratePdfOptions {
  quotation: Quotation;
  store?: Store;
  designer?: Employee;
  companyDetails?: {
    name?: string;
    tagline?: string;
    address?: string;
    gstin?: string;
    email?: string;
    phone?: string;
    website?: string;
  };
}

export function generateQuotationPDF({
  quotation,
  store,
  designer,
  companyDetails,
}: GeneratePdfOptions): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm
  let currentY = 16;

  const company = {
    name: companyDetails?.name || 'ELARA LIVING',
    tagline: companyDetails?.tagline || 'ULTRA-PREMIUM MODULAR INTERIORS & BESPOKE HOMES',
    address: store?.address || companyDetails?.address || '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
    gstin: companyDetails?.gstin || '29AABCE1234F1Z5',
    email: store?.email || companyDetails?.email || 'contact@elaraliving.in',
    phone: store?.phone || companyDetails?.phone || '+91 80 4950 1200',
    website: companyDetails?.website || 'www.elaraliving.in',
  };

  // 1. BRAND HEADER
  // Header background subtle bar
  doc.setFillColor(10, 17, 34); // Slate 950 / Deep Navy
  doc.rect(marginX, currentY, contentWidth, 24, 'F');

  // Decorative gold left indicator
  doc.setFillColor(217, 119, 6); // Amber 600
  doc.rect(marginX, currentY, 4, 24, 'F');

  // Brand Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(company.name, marginX + 8, currentY + 9);

  // Tagline
  doc.setTextColor(245, 158, 11); // Amber 400
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(company.tagline, marginX + 8, currentY + 15);

  // Address on right
  doc.setTextColor(203, 213, 225); // Slate 300
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`Experience Centre: ${store?.name || 'Indiranagar Flagship'}`, pageWidth - marginX - 6, currentY + 7, { align: 'right' });
  doc.text(`GSTIN: ${company.gstin} | ${company.phone}`, pageWidth - marginX - 6, currentY + 12, { align: 'right' });
  doc.text(company.email, pageWidth - marginX - 6, currentY + 17, { align: 'right' });

  currentY += 28;

  // 2. DOCUMENT TITLE & QUOTATION META BANNER
  doc.setFillColor(248, 250, 252); // Slate 50
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.roundedRect(marginX, currentY, contentWidth, 22, 2, 2, 'FD');

  // Left side: Quote # and Version
  doc.setTextColor(15, 23, 42); // Slate 900
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`QUOTATION & ESTIMATE: ${quotation.quoteNumber}`, marginX + 5, currentY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // Slate 500
  doc.text(`Revision: v${quotation.revisionNumber || quotation.version || 1}.0`, marginX + 5, currentY + 13);
  doc.text(`Date Issued: ${formatDate(quotation.createdAt)}`, marginX + 5, currentY + 18);

  // Right side: Validity and Status
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Valid Until: ${formatDate(quotation.validUntil)}`, pageWidth - marginX - 5, currentY + 7, { align: 'right' });
  doc.text(`Sales Owner: ${designer?.fullName || quotation.createdBy || 'Lead Designer'}`, pageWidth - marginX - 5, currentY + 13, { align: 'right' });
  
  // Status Pill
  const statusUpper = (quotation.status || 'DRAFT').toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(statusUpper === 'ACCEPTED' ? 16 : 180, statusUpper === 'ACCEPTED' ? 149 : 83, statusUpper === 'ACCEPTED' ? 193 : 9);
  doc.text(`Status: ${statusUpper}`, pageWidth - marginX - 5, currentY + 18, { align: 'right' });

  currentY += 26;

  // 3. CLIENT DETAILS SECTION
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 20, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 83, 9); // Amber 700
  doc.text('CLIENT & PROJECT DETAILS:', marginX + 5, currentY + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(quotation.clientName, marginX + 5, currentY + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const contactText = [quotation.clientPhone, quotation.clientEmail].filter(Boolean).join(' | ');
  doc.text(contactText || 'Contact details on file', marginX + 5, currentY + 16);

  if (quotation.propertyAddress) {
    doc.text(`Site: ${quotation.propertyAddress}`, pageWidth - marginX - 5, currentY + 11, { align: 'right' });
  }

  currentY += 24;

  // 4. BOQ LINE ITEMS TABLE
  let items: BOQItem[] = [];
  try {
    items = JSON.parse(quotation.itemsJson || '[]');
  } catch {
    items = [];
  }

  // Table Column Widths (Sum = 182mm)
  // # (10), Scope (28), Description & Specs (64), Qty (18), Unit Rate (28), Total (34)
  const colWidths = [10, 30, 62, 18, 28, 34];
  const colX = [
    marginX,
    marginX + colWidths[0],
    marginX + colWidths[0] + colWidths[1],
    marginX + colWidths[0] + colWidths[1] + colWidths[2],
    marginX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3],
    marginX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4],
  ];

  // Helper: Draw Table Header
  const drawTableHeader = (y: number) => {
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(marginX, y, contentWidth, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);

    doc.text('#', colX[0] + 3, y + 5);
    doc.text('SCOPE', colX[1] + 2, y + 5);
    doc.text('SPECIFICATION & FINISH', colX[2] + 2, y + 5);
    doc.text('QTY', colX[3] + 2, y + 5);
    doc.text('UNIT RATE', colX[4] + colWidths[4] - 2, y + 5, { align: 'right' });
    doc.text('LINE TOTAL (INR)', colX[5] + colWidths[5] - 3, y + 5, { align: 'right' });
  };

  drawTableHeader(currentY);
  currentY += 8;

  // Render Table Rows
  items.forEach((item, index) => {
    // Check if new page is needed
    if (currentY > pageHeight - 50) {
      doc.addPage();
      currentY = 16;
      drawTableHeader(currentY);
      currentY += 8;
    }

    const rowHeight = 11;
    // Alternating row background
    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(241, 245, 249);
    doc.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);

    // Col 0: Index
    doc.text(String(index + 1), colX[0] + 3, currentY + 5);

    // Col 1: Scope
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(item.category || 'Interior', colX[1] + 2, currentY + 5);

    // Col 2: Description & Spec
    doc.setFont('helvetica', 'bold');
    doc.text(item.description ? item.description.substring(0, 36) : 'Bespoke Unit', colX[2] + 2, currentY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    const spec = item.materialSpec ? item.materialSpec.substring(0, 44) : 'Action TESA HDHMR, Blum soft-close';
    doc.text(spec, colX[2] + 2, currentY + 8.5);

    // Col 3: Qty
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`${item.quantity} ${item.unit || 'sqft'}`, colX[3] + 2, currentY + 6);

    // Col 4: Unit Rate
    doc.text(formatINR(item.ratePaise), colX[4] + colWidths[4] - 2, currentY + 6, { align: 'right' });

    // Col 5: Total
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(formatINR(item.lineTotalPaise), colX[5] + colWidths[5] - 3, currentY + 6, { align: 'right' });

    currentY += rowHeight;
  });

  currentY += 4;

  // Check overflow before rendering Totals & Financial Box
  if (currentY > pageHeight - 80) {
    doc.addPage();
    currentY = 16;
  }

  // 5. FINANCIAL TOTALS BLOCK
  const totalsBoxX = pageWidth - marginX - 78;
  const totalsBoxWidth = 78;

  doc.setFillColor(250, 250, 250);
  doc.setDrawColor(226, 232, 240);
  doc.rect(totalsBoxX, currentY, totalsBoxWidth, 38, 'FD');

  let totY = currentY + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);

  doc.text('Gross Subtotal:', totalsBoxX + 4, totY);
  doc.text(formatINR(quotation.subtotalPaise), totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 5.5;

  if (quotation.discountPaise > 0) {
    doc.setTextColor(16, 185, 129); // Emerald 600
    doc.text(`Commercial Discount (${quotation.discountPercentage}%):`, totalsBoxX + 4, totY);
    doc.text(`-${formatINR(quotation.discountPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
    totY += 5.5;
  }

  const cgstPaise = Math.round((quotation.gstPaise || 0) / 2);
  const sgstPaise = (quotation.gstPaise || 0) - cgstPaise;

  doc.setTextColor(71, 85, 105);
  doc.text('CGST (9%):', totalsBoxX + 4, totY);
  doc.text(`+${formatINR(cgstPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 5.5;

  doc.text('SGST (9%):', totalsBoxX + 4, totY);
  doc.text(`+${formatINR(sgstPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 6;

  // Grand Total Highlight Bar
  doc.setFillColor(15, 23, 42);
  doc.rect(totalsBoxX, totY - 4, totalsBoxWidth, 9.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(245, 158, 11); // Amber 400
  doc.text('TOTAL AMOUNT:', totalsBoxX + 4, totY + 2.5);
  doc.text(formatINR(quotation.totalPaise), totalsBoxX + totalsBoxWidth - 4, totY + 2.5, { align: 'right' });

  // Amount in words on the left
  const words = numberToIndianWords(quotation.totalPaise / 100);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('AMOUNT IN WORDS:', marginX, currentY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(words, marginX, currentY + 11, { maxWidth: 90 });

  currentY += 42;

  // 6. PAYMENT MILESTONES & WARRANTY TERMS
  if (currentY > pageHeight - 65) {
    doc.addPage();
    currentY = 16;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 24, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 83, 9);
  doc.text('PAYMENT MILESTONES & TERMS:', marginX + 4, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('1. 10% Advance Token on Booking & Design Initiation.', marginX + 4, currentY + 10);
  doc.text('2. 40% on 3D Design Approval, CAD Freeze & Factory Production Order.', marginX + 4, currentY + 14);
  doc.text('3. 40% on Factory Quality Clearance prior to Site Dispatch.', marginX + 4, currentY + 18);
  doc.text('4. 10% on Final Site Installation, Snagging Clearance & Handover.', marginX + 4, currentY + 22);

  // Warranty Box
  doc.text('WARRANTY:', marginX + 110, currentY + 5, { align: 'left' });
  doc.text('• 10-Year Comprehensive Warranty on HDHMR Carcase.', marginX + 110, currentY + 10);
  doc.text('• Lifetime Warranty on Blum & Hafele motion hardware.', marginX + 110, currentY + 14);
  doc.text('• 1-Year Complimentary Maintenance & Calibration.', marginX + 110, currentY + 18);

  currentY += 28;

  // 7. SIGNATURE AUTHORIZATION BLOCK
  if (currentY > pageHeight - 35) {
    doc.addPage();
    currentY = 16;
  }

  const sigY = currentY + 14;
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX + 5, sigY, marginX + 55, sigY);
  doc.line(marginX + contentWidth - 55, sigY, marginX + contentWidth - 5, sigY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', marginX + 30, sigY + 4, { align: 'center' });
  doc.text('Elara Living Design Studio', marginX + 30, sigY + 8, { align: 'center' });

  doc.text('Client Acceptance Signature', marginX + contentWidth - 30, sigY + 4, { align: 'center' });
  doc.text(quotation.clientName, marginX + contentWidth - 30, sigY + 8, { align: 'center' });

  // 8. FOOTER ACROSS ALL PAGES
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(
      `Elara Living ERP • Quotation #${quotation.quoteNumber} (v${quotation.revisionNumber || quotation.version || 1}.0) • Generated: ${new Date().toLocaleDateString('en-IN')}`,
      marginX,
      pageHeight - 6
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });
  }

  return doc;
}

// Download action helper
export function downloadQuotationPDF(options: GeneratePdfOptions): void {
  const doc = generateQuotationPDF(options);
  const fileName = `Quotation_${options.quotation.quoteNumber}_v${options.quotation.revisionNumber || options.quotation.version || 1}.pdf`;
  doc.save(fileName);
}
