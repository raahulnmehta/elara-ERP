/**
 * Currency & Date formatting utilities for Elara Living ERP
 * All financial calculations operate on integer paise.
 * Displays formatted in Indian numbering convention (e.g. ₹12,50,000) and DD-MM-YYYY.
 */

export function paiseToRupees(paise: number | undefined | null): number {
  if (!paise || isNaN(paise)) return 0;
  return Math.round(paise) / 100;
}

export function rupeesToPaise(rupees: number | string | undefined | null): number {
  if (rupees === undefined || rupees === null || rupees === '') return 0;
  const num = typeof rupees === 'string' ? parseFloat(rupees.replace(/,/g, '')) : rupees;
  if (isNaN(num)) return 0;
  return Math.round(num * 100);
}

export function formatINR(paise: number | undefined | null, includeDecimals = false): string {
  if (paise === undefined || paise === null || isNaN(paise)) return '₹0';
  const rupees = paise / 100;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: includeDecimals ? 2 : 0,
    minimumFractionDigits: includeDecimals ? 2 : 0,
  }).format(rupees);
}

export function formatCompactINR(paise: number | undefined | null): string {
  if (!paise || isNaN(paise)) return '₹0';
  const rupees = paise / 100;

  if (rupees >= 10000000) {
    return `₹${(rupees / 10000000).toFixed(2)} Cr`;
  }
  if (rupees >= 100000) {
    return `₹${(rupees / 100000).toFixed(2)} Lakh`;
  }
  return formatINR(paise);
}

export function formatDate(dateInput: string | number | Date | undefined | null): string {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    return `${day}-${month}-${year}`;
  } catch {
    return String(dateInput);
  }
}

export function formatDateTime(dateInput: string | number | Date | undefined | null): string {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;

    return `${day}-${month}-${year} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  } catch {
    return String(dateInput);
  }
}

export function getCurrentDateYMD(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
