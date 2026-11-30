export type CreditEntry = {
  id: string;
  at: string;
  direction: "debit" | "credit";
  amountCentimes: number;
  label: string;
  ticketNumber: string | null;
};

export function creditBalance(entries: CreditEntry[]): number {
  return entries.reduce((sum, entry) => sum + (entry.direction === "debit" ? entry.amountCentimes : -entry.amountCentimes), 0);
}

export function creditDecision(balanceCentimes: number, nextDebitCentimes: number, limitCentimes: number): {
  allowed: boolean;
  nextBalanceCentimes: number;
  overLimit: boolean;
} {
  const next = balanceCentimes + Math.max(0, nextDebitCentimes);
  const limited = limitCentimes > 0;
  return { allowed: !limited || next <= limitCentimes, nextBalanceCentimes: next, overLimit: limited && next > limitCentimes };
}

export function whatsAppReminderUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const international = digits.startsWith("212") ? digits : digits.startsWith("0") ? `212${digits.slice(1)}` : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}
