import encodeQR from "qr";

export function receiptQr(origin: string, hash: string): string {
  return encodeQR(`${origin.replace(/\/$/, "")}/tx/${hash}`, "data-url", {
    border: 1,
    scale: 6,
    ecc: "medium",
  });
}
