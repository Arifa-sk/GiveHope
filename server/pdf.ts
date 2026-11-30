export interface ReceiptData {
  receiptNumber: string;
  donationDate: string;
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  isAnonymous: boolean;
  organizationName: string;
  registrationNumber: string;
  bankAccountMasked: string;
  campaignTitle: string | null;
  amountInr: number;
  paymentMethod: string;
  transactionRef: string;
  paymentStatus: string;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatInrPlain(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN')}.00`;
}

export function generateDonationReceiptPdfBuffer(data: ReceiptData): Buffer {
  const lines: Array<{ text: string; font: 'F1' | 'F2'; size: number; x: number; y: number; color?: string }> = [];

  // Header band instructions will be drawn before text
  lines.push({ text: 'GiveHope - Helping Hands', font: 'F2', size: 20, x: 54, y: 742, color: '0.09 0.45 0.24' });
  lines.push({ text: 'OFFICIAL DONATION RECEIPT', font: 'F2', size: 11, x: 54, y: 722, color: '0.30 0.35 0.40' });
  lines.push({ text: `Receipt No: ${data.receiptNumber}`, font: 'F2', size: 10, x: 380, y: 742, color: '0.10 0.14 0.18' });
  lines.push({ text: `Date: ${new Date(data.donationDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`, font: 'F1', size: 10, x: 380, y: 725, color: '0.30 0.35 0.40' });

  let y = 665;
  const addRow = (label: string, value: string, boldValue = false) => {
    lines.push({ text: label, font: 'F1', size: 10, x: 54, y, color: '0.35 0.40 0.45' });
    lines.push({ text: value, font: boldValue ? 'F2' : 'F1', size: 10.5, x: 215, y, color: '0.08 0.12 0.18' });
    y -= 24;
  };

  lines.push({ text: 'Donor Details', font: 'F2', size: 12, x: 54, y: 690, color: '0.09 0.45 0.24' });
  addRow('Donor Name', data.isAnonymous ? `${data.donorName} (Displayed Publicly as Anonymous)` : data.donorName, true);
  addRow('Email Address', data.donorEmail);
  addRow('Phone Number', data.donorPhone || 'Not provided');

  y -= 10;
  lines.push({ text: 'Verified Recipient & Allocation', font: 'F2', size: 12, x: 54, y, color: '0.09 0.45 0.24' });
  y -= 24;
  addRow('Organization Name', data.organizationName, true);
  addRow('NGO Registration No.', data.registrationNumber);
  addRow('Verified Bank Account', data.bankAccountMasked);
  addRow('Designated Campaign', data.campaignTitle || 'General Organization Fund');

  y -= 10;
  lines.push({ text: 'Payment Confirmation', font: 'F2', size: 12, x: 54, y, color: '0.09 0.45 0.24' });
  y -= 24;
  addRow('Contribution Amount', formatInrPlain(data.amountInr), true);
  addRow('Payment Method', data.paymentMethod);
  addRow('Transaction Reference', data.transactionRef);
  addRow('Payment Status', data.paymentStatus, true);

  y -= 20;
  lines.push({
    text: 'Verification Note: Funds are directed to the approved organization\'s verified bank',
    font: 'F1',
    size: 9.5,
    x: 54,
    y,
    color: '0.30 0.35 0.40',
  });
  y -= 15;
  lines.push({
    text: 'account via GiveHope platform settlement. Issued for college demonstration & record purposes.',
    font: 'F1',
    size: 9.5,
    x: 54,
    y,
    color: '0.30 0.35 0.40',
  });

  lines.push({
    text: 'Thank you for supporting verified community causes through GiveHope - Helping Hands.',
    font: 'F2',
    size: 10,
    x: 54,
    y: 92,
    color: '0.09 0.45 0.24',
  });

  const streamOps: string[] = [
    // Subtle top accent bar
    '0.09 0.50 0.24 rg',
    '54 768 504 4 re f',
    // Light background summary box around Payment Confirmation
    '0.96 0.98 0.97 rg',
    '48 250 516 142 re f',
    // Divider line under header
    '0.85 0.88 0.90 RG',
    '0.8 w',
    '54 710 m 558 710 l S',
    '54 120 m 558 120 l S',
  ];

  for (const item of lines) {
    streamOps.push('BT');
    streamOps.push(`/${item.font} ${item.size} Tf`);
    if (item.color) {
      streamOps.push(`${item.color} rg`);
    } else {
      streamOps.push('0 0 0 rg');
    }
    streamOps.push(`1 0 0 1 ${item.x} ${item.y} Tm`);
    streamOps.push(`(${escapePdfText(item.text)}) Tj`);
    streamOps.push('ET');
  }

  const contentStream = streamOps.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
