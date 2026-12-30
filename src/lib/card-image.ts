import type { PactGuardCard } from "@/lib/card";
import { shortAddress } from "@/lib/format";

const WIDTH = 1012;
const HEIGHT = 638;
const PAD = 48;
const GAP = 36;
const RADIUS = 36;

export type CardJpg = {
  blob: Blob;
  name: string;
  url: string;
};

export async function renderCardJpg(card: PactGuardCard, qr: string): Promise<CardJpg> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH + PAD * 2;
  canvas.height = PAD + HEIGHT + GAP + HEIGHT + PAD;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the card.");

  await document.fonts.ready;
  const [mark, qrImage] = await Promise.all([loadImage("/brand/mark-links.svg"), qr ? loadImage(qr) : Promise.resolve(null)]);

  ctx.fillStyle = "#0b0d0a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(PAD, PAD);
  drawFront(ctx, card, mark, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(PAD, PAD + HEIGHT + GAP);
  drawBack(ctx, card.wallet, qrImage, mark, 0);
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Could not save the card."))), "image/jpeg", 0.92);
  });
  const slug = (card.basename || card.name || shortAddress(card.wallet)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    blob,
    name: `pactguard-card-${slug || "wallet"}.jpg`,
    url: URL.createObjectURL(blob),
  };
}

export async function saveCardJpg(image: CardJpg) {
  const file = new File([image.blob], image.name, { type: "image/jpeg" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "PactGuard card" });
      return "shared" as const;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled" as const;
    }
  }

  const link = document.createElement("a");
  link.href = image.url;
  link.download = image.name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return "downloaded" as const;
}

function drawFront(ctx: CanvasRenderingContext2D, card: PactGuardCard, mark: HTMLImageElement, top: number) {
  paintFace(ctx, top, mark, "front");
  ctx.drawImage(mark, 48, top + 42, 64, 64);
  ctx.fillStyle = "#f4f7ee";
  ctx.font = italic(42);
  ctx.fillText("PACTGUARD", 128, top + 78);
  ctx.fillStyle = "#c6f000";
  ctx.font = label(18);
  ctx.fillText("CARD", 128, top + 104);
  drawContactless(ctx, WIDTH - 92, top + 74);

  drawChip(ctx, 48, top + 150);

  const groups = card.wallet.replace(/^0x/i, "").toUpperCase().match(/.{1,4}/g) ?? [];
  ctx.fillStyle = "#f7fbe8";
  ctx.font = mono(34);
  ctx.fillText(groups.slice(0, 5).join("   "), 48, top + 280);
  ctx.fillText(groups.slice(5).join("   "), 48, top + 328);

  const holder = (card.basename || card.name || shortAddress(card.wallet)).toUpperCase();
  ctx.fillStyle = "#c6f000";
  ctx.font = label(18);
  ctx.fillText("CARDHOLDER", 48, top + 520);
  ctx.fillStyle = "#f4f7ee";
  ctx.font = bold(32);
  ctx.fillText(holder, 48, top + 562);
  if (card.basename && card.name && card.basename !== card.name) {
    ctx.fillStyle = "#d7dec8";
    ctx.font = sans(20);
    ctx.fillText(card.name, 48, top + 592);
  }
  ctx.fillStyle = "#f4f7ee";
  ctx.font = italic(40);
  ctx.textAlign = "right";
  ctx.fillText("PACTGUARD", WIDTH - 48, top + 562);
  ctx.textAlign = "left";
}

function drawBack(ctx: CanvasRenderingContext2D, wallet: string, qr: HTMLImageElement | null, mark: HTMLImageElement, top: number) {
  paintFace(ctx, top, mark, "back");
  ctx.fillStyle = "#050605";
  ctx.fillRect(0, top + 56, WIDTH, 92);

  roundRect(ctx, 48, top + 188, 700, 118, 8);
  ctx.fillStyle = "#f4f1e4";
  ctx.fill();
  ctx.fillStyle = "#4c7300";
  ctx.font = label(16);
  ctx.fillText("WALLET", 68, top + 226);
  ctx.fillStyle = "#1a1d16";
  ctx.font = mono(20);
  ctx.fillText(wallet, 68, top + 262);

  if (qr) {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, WIDTH - 196, top + 188, 148, 148, 8);
    ctx.fill();
    ctx.drawImage(qr, WIDTH - 186, top + 198, 128, 128);
  }

  ctx.fillStyle = "#d7dec8";
  ctx.font = sans(20);
  wrapText(ctx, "This is your wallet address onchain. PactGuard does not hold your funds.", 48, top + 560, WIDTH - 96, 28);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(" ");
  let line = "";
  let top = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth) {
      ctx.fillText(line, x, top);
      line = word;
      top += lineHeight;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, top);
}

function paintFace(ctx: CanvasRenderingContext2D, top: number, mark: HTMLImageElement, side: "front" | "back") {
  ctx.save();
  roundRect(ctx, 0, top, WIDTH, HEIGHT, RADIUS);
  ctx.clip();
  const gradient = ctx.createLinearGradient(0, top, WIDTH, top + HEIGHT);
  gradient.addColorStop(0, "#314226");
  gradient.addColorStop(0.38, "#172014");
  gradient.addColorStop(0.68, "#0c110b");
  gradient.addColorStop(1, "#1d2a16");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, top, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(WIDTH, top, 20, WIDTH, top, 420);
  glow.addColorStop(0, "rgba(198, 240, 0, 0.3)");
  glow.addColorStop(1, "rgba(198, 240, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, top, WIDTH, HEIGHT);

  const floor = ctx.createRadialGradient(0, top + HEIGHT, 20, 0, top + HEIGHT, 460);
  floor.addColorStop(0, "rgba(92, 132, 18, 0.34)");
  floor.addColorStop(1, "rgba(92, 132, 18, 0)");
  ctx.fillStyle = floor;
  ctx.fillRect(0, top, WIDTH, HEIGHT);

  ctx.strokeStyle = "rgba(198, 240, 0, 0.055)";
  ctx.lineWidth = 1;
  for (let x = -HEIGHT; x < WIDTH + HEIGHT; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + HEIGHT * 0.53, top + HEIGHT);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
  for (let x = -HEIGHT; x < WIDTH + HEIGHT; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, top + HEIGHT);
    ctx.lineTo(x + HEIGHT * 0.53, top);
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(WIDTH / 2, top + HEIGHT / 2, HEIGHT * 0.2, WIDTH / 2, top + HEIGHT / 2, WIDTH * 0.62);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.28)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, top, WIDTH, HEIGHT);

  ctx.save();
  ctx.globalAlpha = side === "front" ? 0.14 : 0.1;
  if (side === "front") ctx.drawImage(mark, WIDTH * 0.44, top + HEIGHT * 0.42, WIDTH * 0.62, WIDTH * 0.62);
  else ctx.drawImage(mark, WIDTH * 0.23, top + HEIGHT * 0.5, WIDTH * 0.54, WIDTH * 0.54);
  ctx.restore();
  ctx.restore();
}

function drawChip(ctx: CanvasRenderingContext2D, x: number, y: number) {
  roundRect(ctx, x, y, 96, 72, 10);
  ctx.fillStyle = "#d7c27a";
  ctx.fill();
  ctx.strokeStyle = "#b89a45";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 32, y);
  ctx.lineTo(x + 32, y + 72);
  ctx.moveTo(x + 64, y);
  ctx.lineTo(x + 64, y + 72);
  ctx.moveTo(x, y + 24);
  ctx.lineTo(x + 96, y + 24);
  ctx.moveTo(x, y + 48);
  ctx.lineTo(x + 96, y + 48);
  ctx.stroke();
  roundRect(ctx, x + 36, y + 26, 24, 20, 3);
  ctx.fillStyle = "#efe3b0";
  ctx.fill();
}

function drawContactless(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = "#e8f0c8";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (const radius of [16, 28, 40]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, -0.7, 0.7);
    ctx.stroke();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the card image."));
    image.src = src;
  });
}

function italic(size: number) {
  return `italic ${size}px "Archivo Black", sans-serif`;
}

function bold(size: number) {
  return `700 ${size}px Manrope, sans-serif`;
}

function sans(size: number) {
  return `500 ${size}px Manrope, sans-serif`;
}

function label(size: number) {
  return `700 ${size}px Manrope, sans-serif`;
}

function mono(size: number) {
  return `500 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
}
