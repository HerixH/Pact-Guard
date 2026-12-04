import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function toErrorResponse(error: unknown) {
  if (error instanceof ZodError) return jsonError(error.issues[0]?.message ?? "Invalid request", 400);
  if (error instanceof AuthError) return jsonError(error.message, 401);
  if (error instanceof Error && error.message) return jsonError(error.message.slice(0, 300), 400);
  return jsonError("Request failed", 500);
}
