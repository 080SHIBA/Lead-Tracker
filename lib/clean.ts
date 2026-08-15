import { RawLead, CleanLead } from "./types";

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/\s+/g, "_");
}

function pick(row: Record<string, string>, ...candidates: string[]): string {
  for (const c of candidates) {
    if (row[c] !== undefined && row[c] !== null && row[c].trim() !== "") {
      return row[c].trim();
    }
  }
  return "";
}

function normalizeId(rawId: string, fallbackIndex: number): string {
  const id = rawId.trim();
  if (!id) return `L-${String(fallbackIndex).padStart(4, "0")}`;
  return id.toUpperCase().startsWith("L-") ? id.toUpperCase() : `L-${id}`;
}

function normalizeDate(raw: string): string {
  if (!raw) return "";
  const parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return raw.trim();
  return parsed.toISOString().slice(0, 10); // YYYY-MM-DD
}

function normalizeBudget(raw: string): number | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9.]/g, "");
  if (!digits) return null;
  const value = parseFloat(digits);
  return isNaN(value) ? null : value;
}

function normalizeCompanySize(raw: string): number | null {
  if (!raw) return null;
  // Handles ranges like "11-50" by taking the lower bound
  const digits = raw.match(/\d+/);
  return digits ? parseInt(digits[0], 10) : null;
}

/**
 * Parses raw CSV rows into cleaned, normalized leads and removes duplicates.
 * Dedup key: normalized email if present, else normalized (name + company).
 * Also drops rows explicitly flagged with a "-dup" suffix on the lead ID,
 * in addition to catching real-world duplicates the export didn't flag.
 */
export function cleanLeads(rawRows: RawLead[]): CleanLead[] {
  const seen = new Set<string>();
  const cleaned: CleanLead[] = [];

  rawRows.forEach((row, index) => {
    const normalizedRow: Record<string, string> = {};
    for (const key of Object.keys(row)) {
      normalizedRow[normalizeKey(key)] = row[key] ?? "";
    }

    const rawId = pick(normalizedRow, "lead_id", "id");
    const isFlaggedDup = /-dup$/i.test(rawId.trim());

    const email = pick(normalizedRow, "email", "email_address").toLowerCase();
    const company = pick(normalizedRow, "company", "company_name");
    const fullName = pick(normalizedRow, "full_name", "name");

    const dedupKey = email || `${fullName.toLowerCase()}|${company.toLowerCase()}`;
    if (isFlaggedDup || (dedupKey && seen.has(dedupKey))) return;
    if (dedupKey) seen.add(dedupKey);

    cleaned.push({
      lead_id: normalizeId(rawId.replace(/-dup$/i, ""), index + 1),
      full_name: fullName,
      email,
      company,
      title: pick(normalizedRow, "title", "job_title"),
      company_size: normalizeCompanySize(pick(normalizedRow, "company_size", "employees")),
      monthly_budget: normalizeBudget(pick(normalizedRow, "monthly_budget", "budget")),
      notes: pick(normalizedRow, "notes", "lead_notes", "conversation_notes"),
      created_date: normalizeDate(pick(normalizedRow, "created_date", "date", "created_at")),
    });
  });

  return cleaned;
}
