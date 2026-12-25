import encodeQR from "qr";

export function receiptQr(origin: string, hash: string): string {
  return linkQr(`${origin.replace(/\/$/, "")}/tx/${hash}`);
}

export function linkQr(url: string): string {
  return encodeQR(url, "data-url", {
    border: 1,
    scale: 6,
    ecc: "medium",
  });
}
