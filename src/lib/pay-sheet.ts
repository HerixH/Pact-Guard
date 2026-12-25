import { readSheet, type CellValue } from "read-excel-file/node";
import { resolveRecipient } from "@/lib/basename";
import { parseUsdc } from "@/lib/usdc";

export const PAY_SHEET_LIMIT = 40;
export const PAY_SHEET_BYTES = 1_000_000;

export type PaySheetRow = {
  line: number;
  input: string;
  recipient: string;
  name: string;
  amount: string;
  note: string;
  error: string;
};

export type PaySheet = {
  rows: PaySheetRow[];
  total: string;
  ready: boolean;
};

const recipientHeaders = new Set(["recipient", "wallet", "address", "to", "name", "basename", "payee"]);
const amountHeaders = new Set(["amount", "usdc", "value", "pay"]);
const noteHeaders = new Set(["note", "memo", "description", "for"]);

export async function readPaySheet(file: File): Promise<PaySheet> {
  if (file.size <= 0) throw new Error("Choose a CSV or Excel file.");
  if (file.size > PAY_SHEET_BYTES) throw new Error("That sheet is larger than 1 MB.");
  const filename = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  const table = filename.endsWith(".xlsx") || looksLikeXlsx(buffer) ? await readExcel(buffer) : readCsv(buffer.toString("utf8"));
  return reviewPaySheet(table);
}

function looksLikeXlsx(buffer: Buffer): boolean {
  return buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
}

async function readExcel(buffer: Buffer): Promise<string[][]> {
  try {
    const rows = await readSheet(buffer);
    return rows.map((row) => row.map(cellText));
  } catch {
    throw new Error("Could not read that Excel file. Save it as .xlsx or .csv.");
  }
}

function cellText(value: CellValue | null): string {
  if (value == null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return trimAmount(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value instanceof Date) return value.toISOString();
  return String(value).trim();
}

function trimAmount(value: number): string {
  const scaled = Math.round(value * 1_000_000) / 1_000_000;
  return scaled.toFixed(6).replace(/\.?0+$/, "");
}

export function readCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      cell = "";
      if (row.some((value) => value)) rows.push(row);
      row = [];
      continue;
    }
    cell += char;
  }
  row.push(cell.trim());
  if (row.some((value) => value)) rows.push(row);
  return rows;
}

export async function reviewPaySheet(table: string[][]): Promise<PaySheet> {
  if (table.length === 0) throw new Error("That sheet is empty.");
  const header = table[0].map((value) => value.trim().toLowerCase());
  const recipientIndex = header.findIndex((value) => recipientHeaders.has(value));
  const amountIndex = header.findIndex((value) => amountHeaders.has(value));
  const noteIndex = header.findIndex((value) => noteHeaders.has(value));
  if (recipientIndex < 0 || amountIndex < 0) {
    throw new Error("The first row needs a recipient column and an amount column.");
  }

  const body = table.slice(1).filter((row) => row.some((value) => value.trim()));
  if (body.length === 0) throw new Error("That sheet has no payment rows.");
  if (body.length > PAY_SHEET_LIMIT) throw new Error(`A sheet can hold up to ${PAY_SHEET_LIMIT} payments.`);

  const rows: PaySheetRow[] = [];
  let total = 0n;
  for (let index = 0; index < body.length; index += 1) {
    const line = index + 2;
    const input = (body[index][recipientIndex] ?? "").trim();
    const amountRaw = (body[index][amountIndex] ?? "").trim();
    const note = noteIndex >= 0 ? (body[index][noteIndex] ?? "").trim().slice(0, 280) : "";
    const row: PaySheetRow = { line, input, recipient: "", name: "", amount: amountRaw, note, error: "" };
    try {
      if (!input) throw new Error("Missing recipient.");
      const resolved = await resolveRecipient(input);
      row.recipient = resolved.address;
      row.name = resolved.name;
    } catch (error) {
      row.error = error instanceof Error ? error.message : "Could not read that recipient.";
    }
    try {
      const amount = parseUsdc(amountRaw);
      row.amount = formatSheetAmount(amount);
      if (!row.error) total += amount;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Enter a USDC amount.";
      row.error = row.error ? `${row.error} ${message}` : message;
    }
    rows.push(row);
  }

  return {
    rows,
    total: formatSheetAmount(total),
    ready: rows.every((row) => !row.error),
  };
}

function formatSheetAmount(amount: bigint): string {
  const whole = amount / 1_000_000n;
  const fraction = (amount % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole.toString()}.${fraction}` : whole.toString();
}
