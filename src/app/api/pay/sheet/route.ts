import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/http";
import { readPaySheet } from "@/lib/pay-sheet";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Choose a CSV or Excel file.");
    const sheet = await readPaySheet(file);
    return NextResponse.json(sheet);
  } catch (error) {
    return toErrorResponse(error);
  }
}
