export function errorText(error: unknown): string {
  if (typeof error === "object" && error && "shortMessage" in error) {
    const message = (error as { shortMessage?: unknown }).shortMessage;
    if (typeof message === "string" && message.length > 0) return message;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong";
}
