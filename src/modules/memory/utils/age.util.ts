export interface ExactAgeBreakdown {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  formatted: string;
  narrative: string;
}

export function calculateExactAge(
  birthDate:
    | { year: number; monthIndex: number; day: number; isoDate?: string }
    | string,
  occurredAt: Date | string
): ExactAgeBreakdown {
  const birth =
    typeof birthDate === "string"
      ? new Date(birthDate)
      : new Date(Date.UTC(birthDate.year, birthDate.monthIndex, birthDate.day));
  const occurred = new Date(occurredAt);

  const diffMs = occurred.getTime() - birth.getTime();
  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const isPreBirth = diffMs < 0;

  const start = isPreBirth ? occurred : birth;
  const end = isPreBirth ? birth : occurred;

  let years = end.getUTCFullYear() - start.getUTCFullYear();
  let months = end.getUTCMonth() - start.getUTCMonth();
  let days = end.getUTCDate() - start.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0));
    days += prevMonth.getUTCDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (isPreBirth) {
    const parts: string[] = [];
    if (years > 0) parts.push(`${years}y`);
    if (months > 0) parts.push(`${months}m`);
    parts.push(`${days}d`);
    const formatted = `Before birth (-${parts.join(" ")})`;
    const narrative = `${years > 0 ? `${years} years, ` : ""}${months} months, ${days} days before birth`;
    return { years, months, days, totalDays, formatted, narrative };
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years}y`);
  if (months > 0 || years > 0) parts.push(`${months}m`);
  parts.push(`${days}d`);
  const formatted = parts.join(" ");

  const narrativeParts: string[] = [];
  if (years > 0) narrativeParts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (months > 0) narrativeParts.push(`${months} ${months === 1 ? "month" : "months"}`);
  if (days > 0 || narrativeParts.length === 0) narrativeParts.push(`${days} ${days === 1 ? "day" : "days"}`);
  const narrative = `${narrativeParts.join(", ")} old`;

  return { years, months, days, totalDays, formatted, narrative };
}

