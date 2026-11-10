import { jsPDF } from 'jspdf';
import { Quotation, Store, Employee } from '../types/erp';
import {
  QuotationItem,
  QuotationTemplateConfig,
  DEFAULT_TEMPLATES,
  DEFAULT_BANK_DETAILS,
} from '../types/quotation';
import { formatINR, formatDate } from './formatters';

// Number to Indian Words converter
export function numberToIndianWords(num: number): string {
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
  template?: QuotationTemplateConfig;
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
  template = DEFAULT_TEMPLATES[0],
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

  const rawBank = quotation.bankDetails || DEFAULT_BANK_DETAILS;
  const bank = Array.isArray(rawBank) ? rawBank[0] : rawBank;

  // 1. BRAND HEADER
  doc.setFillColor(10, 17, 34); // Deep Navy
  doc.rect(marginX, currentY, contentWidth, 24, 'F');

  // Decorative gold left indicator
  doc.setFillColor(217, 119, 6); // Amber 600
  doc.rect(marginX, currentY, 4, 24, 'F');

  // Brand Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(company.name, marginX + 8, currentY + 9);

  // Tagline
  doc.setTextColor(245, 158, 11); // Amber 400
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text(company.tagline, marginX + 8, currentY + 15);

  // Experience Centre & Contact info on right
  doc.setTextColor(203, 213, 225); // Slate 300
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`Centre: ${store?.name || 'Indiranagar Flagship'}`, pageWidth - marginX - 6, currentY + 7, { align: 'right' });
  doc.text(`GSTIN: ${company.gstin} | ${company.phone}`, pageWidth - marginX - 6, currentY + 12, { align: 'right' });
  doc.text(company.email, pageWidth - marginX - 6, currentY + 17, { align: 'right' });

  currentY += 27;

  // 2. DOCUMENT TITLE & QUOTATION META BANNER
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 23, 2, 2, 'FD');

  const quoteNo = quotation.quotationNumber || quotation.quoteNumber || 'EL/QTN/2026-27/0001';
  const quoteTitle = quotation.quotationName || quotation.projectScope || 'Interior Architectural Proposal';

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`${template.headerTitle}: ${quoteNo}`, marginX + 5, currentY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Project Title: ${quoteTitle}`, marginX + 5, currentY + 12);
  doc.text(`Revision: v${quotation.revisionNumber || quotation.version || 1}.0  •  Type: ${(quotation.type || 'Regular').toUpperCase()}`, marginX + 5, currentY + 17);

  // Right side meta
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Date Issued: ${formatDate(quotation.quotationDate || quotation.createdAt)}`, pageWidth - marginX - 5, currentY + 6.5, { align: 'right' });
  doc.text(`Valid Until: ${formatDate(quotation.validUntil)}`, pageWidth - marginX - 5, currentY + 12, { align: 'right' });
  doc.text(`Design Lead: ${designer?.fullName || quotation.assignedDesignerName || quotation.salesOwnerName || quotation.createdBy}`, pageWidth - marginX - 5, currentY + 17, { align: 'right' });

  currentY += 26;

  // 3. CLIENT DETAILS SECTION
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 19, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(180, 83, 9);
  doc.text('CLIENT & SITE INFORMATION:', marginX + 5, currentY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(quotation.clientName, marginX + 5, currentY + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const contactText = [quotation.clientPhone, quotation.clientEmail].filter(Boolean).join('  |  ');
  doc.text(contactText || 'Contact details on verified record', marginX + 5, currentY + 15);

  if (quotation.propertyAddress) {
    doc.text(`Site: ${quotation.propertyAddress}`, pageWidth - marginX - 5, currentY + 10, { align: 'right' });
  }

  currentY += 22;

  // 4. PARSE ITEMS (supports new items array or legacy itemsJson)
  let rawItems: any[] = [];
  if (Array.isArray(quotation.items) && quotation.items.length > 0) {
    rawItems = quotation.items;
  } else {
    try {
      rawItems = JSON.parse(quotation.itemsJson || '[]');
    } catch {
      rawItems = [];
    }
  }

  // Group items by Area
  const groupedByArea: Record<string, any[]> = {};
  rawItems.forEach((item, idx) => {
    const area = item.area || item.category || 'General Works';
    if (!groupedByArea[area]) groupedByArea[area] = [];
    groupedByArea[area].push({ ...item, sNo: item.sNo || idx + 1 });
  });

  // Table Column Widths (Sum = 182mm)
  // S.No (9), Description & Specs (76), Qty (16), UOM (17), USP (28), Total (36)
  const colWidths = [9, 76, 16, 17, 28, 36];
  const colX = [
    marginX,
    marginX + colWidths[0],
    marginX + colWidths[0] + colWidths[1],
    marginX + colWidths[0] + colWidths[1] + colWidths[2],
    marginX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3],
    marginX + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4],
  ];

  const drawTableHeader = (y: number) => {
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(marginX, y, contentWidth, 7, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(255, 255, 255);

    doc.text('S.NO', colX[0] + 2, y + 4.5);
    doc.text('ITEM DESCRIPTION & SPECIFICATION', colX[1] + 2, y + 4.5);
    doc.text('QTY', colX[2] + colWidths[2] - 2, y + 4.5, { align: 'right' });
    doc.text('UOM', colX[3] + 2, y + 4.5);
    doc.text('USP (INR)', colX[4] + colWidths[4] - 2, y + 4.5, { align: 'right' });
    doc.text('NET AMOUNT (INR)', colX[5] + colWidths[5] - 3, y + 4.5, { align: 'right' });
  };

  drawTableHeader(currentY);
  currentY += 7;

  // Render Area Groups and items
  let globalItemIndex = 1;

  Object.entries(groupedByArea).forEach(([areaName, areaItems]) => {
    // Area Section Header
    if (currentY > pageHeight - 45) {
      doc.addPage();
      currentY = 16;
      drawTableHeader(currentY);
      currentY += 7;
    }

    doc.setFillColor(241, 245, 249); // Slate 100
    doc.rect(marginX, currentY, contentWidth, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(15, 23, 42);
    doc.text(areaName.toUpperCase(), marginX + 3, currentY + 4.2);

    // Area subtotal preview on right
    const areaTotalPaise = areaItems.reduce((sum, it) => sum + (it.finalPricePaise || it.lineTotalPaise || 0), 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Area Total: ${formatINR(areaTotalPaise)}`, pageWidth - marginX - 3, currentY + 4.2, { align: 'right' });

    currentY += 6;

    areaItems.forEach((item, rIdx) => {
      if (currentY > pageHeight - 40) {
        doc.addPage();
        currentY = 16;
        drawTableHeader(currentY);
        currentY += 7;
      }

      const rowHeight = template.showMaterialSpecs ? 10.5 : 8.5;
      if (rIdx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
      }

      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

      // S.No
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(String(globalItemIndex++), colX[0] + 2, currentY + 4.5);

      // Description & Material Spec
      const descText = item.name || item.description || 'Custom Specification';
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(descText.substring(0, 48), colX[1] + 2, currentY + 4);

      if (template.showMaterialSpecs) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(100, 116, 139);
        const spec = item.materialSpec || item.dimensionsText || item.description || '';
        doc.text(spec.substring(0, 56), colX[1] + 2, currentY + 8);
      }

      // Quantity
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(51, 65, 85);
      doc.text(String(item.quantity), colX[2] + colWidths[2] - 2, currentY + 5, { align: 'right' });

      // UOM
      doc.text(item.uom || item.unit || 'Nos.', colX[3] + 2, currentY + 5);

      // USP (Unit Selling Price)
      const unitRate = item.uspPaise || item.ratePaise || 0;
      doc.text(formatINR(unitRate), colX[4] + colWidths[4] - 2, currentY + 5, { align: 'right' });

      // Net Amount (Final Price) - Strictly customer selling price, zero internal cost!
      const lineFinal = item.finalPricePaise || item.lineTotalPaise || (item.quantity * unitRate);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatINR(lineFinal), colX[5] + colWidths[5] - 3, currentY + 5, { align: 'right' });

      currentY += rowHeight;
    });
  });

  currentY += 4;

  // Check overflow before rendering Financial Totals & Payment Schedule
  if (currentY > pageHeight - 85) {
    doc.addPage();
    currentY = 16;
  }

  // 5. FINANCIAL SUMMARY & TOTALS CONTAINER
  const totalsBoxWidth = 82;
  const totalsBoxX = pageWidth - marginX - totalsBoxWidth;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.rect(totalsBoxX, currentY, totalsBoxWidth, 42, 'FD');

  let totY = currentY + 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);

  doc.text('Initial Gross Total:', totalsBoxX + 4, totY);
  doc.text(formatINR(quotation.initialSubtotalPaise || quotation.subtotalPaise), totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 5;

  const totalDiscountPaise = (quotation.itemDiscountsPaise || 0) + (quotation.overallDiscountPaise || quotation.discountPaise || 0);
  if (totalDiscountPaise > 0) {
    doc.setTextColor(16, 185, 129); // Emerald 600
    doc.text(`Commercial Discounts (${quotation.discountPercentage}%):`, totalsBoxX + 4, totY);
    doc.text(`-${formatINR(totalDiscountPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
    totY += 5;
  }

  // Additional / Service charges if configured
  if (Array.isArray(quotation.serviceCharges) && quotation.serviceCharges.length > 0) {
    const totalServices = quotation.serviceCharges.reduce((sum, sc) => sum + sc.amountPaise, 0);
    doc.setTextColor(71, 85, 105);
    doc.text('Service & Handling Charges:', totalsBoxX + 4, totY);
    doc.text(`+${formatINR(totalServices)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
    totY += 5;
  }

  const cgstPaise = Math.round((quotation.gstPaise || 0) / 2);
  const sgstPaise = (quotation.gstPaise || 0) - cgstPaise;

  doc.setTextColor(71, 85, 105);
  doc.text('CGST (9%):', totalsBoxX + 4, totY);
  doc.text(`+${formatINR(cgstPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 5;

  doc.text('SGST (9%):', totalsBoxX + 4, totY);
  doc.text(`+${formatINR(sgstPaise)}`, totalsBoxX + totalsBoxWidth - 4, totY, { align: 'right' });
  totY += 6;

  // Grand Total Highlight Container
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(totalsBoxX, totY - 4, totalsBoxWidth, 9.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(245, 158, 11); // Amber 400
  doc.text('TOTAL CONTRACT VALUE:', totalsBoxX + 4, totY + 2.5);
  doc.text(formatINR(quotation.totalPaise), totalsBoxX + totalsBoxWidth - 4, totY + 2.5, { align: 'right' });

  // Amount in words on the left
  const words = numberToIndianWords(quotation.totalPaise / 100);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('AMOUNT IN WORDS (INR):', marginX, currentY + 5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(words, marginX, currentY + 10, { maxWidth: 90 });

  // Bank Account Container on the left
  if (template.showBankDetails) {
    const bankBoxY = currentY + 18;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(marginX, bankBoxY, 90, 24, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(180, 83, 9);
    doc.text('NEFT / RTGS PAYMENT DETAILS:', marginX + 3, bankBoxY + 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(71, 85, 105);
    const acctHolder = bank.accountHolder || (bank as any).accountName || 'ELARA LIVING PRIVATE LIMITED';
    const ifscStr = bank.ifsc || (bank as any).ifscCode || 'HDFC0001200';
    doc.text(`Account Holder: ${acctHolder}`, marginX + 3, bankBoxY + 8);
    doc.text(`Bank & Branch: ${bank.bankName}, ${bank.branch}`, marginX + 3, bankBoxY + 12);
    doc.text(`Account No: ${bank.accountNumber}  |  IFSC: ${ifscStr}`, marginX + 3, bankBoxY + 16);
    doc.text(`GSTIN: ${bank.gstin}  |  UPI: ${bank.upiId || 'elaraliving@hdfcbank'}`, marginX + 3, bankBoxY + 20);
  }

  currentY += 46;

  // 6. PAYMENT PLAN MILESTONES
  if (currentY > pageHeight - 55) {
    doc.addPage();
    currentY = 16;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, contentWidth, 23, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(180, 83, 9);
  doc.text('APPROVED PAYMENT SCHEDULE & MILESTONES:', marginX + 4, currentY + 4.5);

  const paymentPlan = quotation.paymentPlan || [
    { id: '1', milestoneName: '1. Booking Advance', percentage: 10, amountPaise: Math.round(quotation.totalPaise * 0.1) },
    { id: '2', milestoneName: '2. 3D Design & CAD Freeze', percentage: 40, amountPaise: Math.round(quotation.totalPaise * 0.4) },
    { id: '3', milestoneName: '3. Factory Production Dispatch', percentage: 40, amountPaise: Math.round(quotation.totalPaise * 0.4) },
    { id: '4', milestoneName: '4. Installation & Handover', percentage: 10, amountPaise: Math.round(quotation.totalPaise * 0.1) },
  ];

  const milestoneColWidth = contentWidth / paymentPlan.length;
  paymentPlan.forEach((m, mIdx) => {
    const mx = marginX + mIdx * milestoneColWidth;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${m.milestoneName} (${m.percentage}%)`, mx + 3, currentY + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(71, 85, 105);
    doc.text(`Amount: ${formatINR(m.amountPaise)}`, mx + 3, currentY + 14);
    if (m.tentativeDueDate) {
      doc.text(`Due: ${formatDate(m.tentativeDueDate)}`, mx + 3, currentY + 18);
    }
  });

  currentY += 27;

  // 7. TERMS & SIGNATURE BLOCK
  if (currentY > pageHeight - 38) {
    doc.addPage();
    currentY = 16;
  }

  // Terms note
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Terms & Warranty:', marginX, currentY + 2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  const termsText = quotation.termsAndConditions || '10-Year Comprehensive Warranty on Action TESA HDHMR Carcase. Lifetime warranty on Blum & Hafele motion hardware.';
  doc.text(termsText, marginX, currentY + 5.5, { maxWidth: contentWidth });

  currentY += 10;

  // Signatures
  const sigY = currentY + 14;
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX + 5, sigY, marginX + 60, sigY);
  doc.line(marginX + contentWidth - 60, sigY, marginX + contentWidth - 5, sigY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', marginX + 32, sigY + 3.5, { align: 'center' });
  doc.text('Elara Living Design Studio', marginX + 32, sigY + 7, { align: 'center' });

  doc.text('Customer Acceptance Signature', marginX + contentWidth - 32, sigY + 3.5, { align: 'center' });
  doc.text(quotation.clientName, marginX + contentWidth - 32, sigY + 7, { align: 'center' });

  // 8. MULTI-PAGE FOOTER
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Elara Living ERP • Quotation #${quoteNo} (v${quotation.revisionNumber || quotation.version || 1}.0) • ${template.footerNote}`,
      marginX,
      pageHeight - 6
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });
  }

  return doc;
}

export function downloadQuotationPDF(options: GeneratePdfOptions): void {
  const doc = generateQuotationPDF(options);
  const qNum = (options.quotation.quotationNumber || options.quotation.quoteNumber || 'Quotation').replace(/[\/\\:]/g, '_');
  const fileName = `${qNum}_v${options.quotation.revisionNumber || options.quotation.version || 1}.pdf`;
  doc.save(fileName);
}
