import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "@/lib/env";

// Test photos for /dev/stati: flat colors that match (or fight) each hour band, plus awkward
// shapes. Written once into UPLOAD_DIR so they go through the real /api/uploads path.
const W = 800;
const H = 1000;

function svg(body: string, w = W, h = H) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
}

const noise = Array.from({ length: 400 }, (_, i) => {
  const x = (i * 97) % W;
  const y = (i * 61) % H;
  const hue = (i * 37) % 360;
  return `<rect x="${x}" y="${y}" width="60" height="40" fill="hsl(${hue},70%,${30 + (i % 5) * 12}%)"/>`;
}).join("");

const SWATCHES: Record<string, Buffer> = {
  white: svg(`<rect width="100%" height="100%" fill="#ffffff"/>`),
  black: svg(`<rect width="100%" height="100%" fill="#000000"/>`),
  "hour-orange": svg(`<rect width="100%" height="100%" fill="#f2a65a"/>`),
  "hour-blue": svg(`<rect width="100%" height="100%" fill="#bcd8e0"/>`),
  night: svg(`<rect width="100%" height="100%" fill="#101317"/>`),
  "hour-yellow": svg(`<rect width="100%" height="100%" fill="#f3e3a6"/>`),
  red: svg(`<rect width="100%" height="100%" fill="#b71c1c"/>`),
  green: svg(`<rect width="100%" height="100%" fill="#2e7d32"/>`),
  gradient: svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>`,
  ),
  noise: svg(`<rect width="100%" height="100%" fill="#777"/>${noise}`),
  portrait: svg(`<rect width="100%" height="100%" fill="#8d6e63"/><circle cx="300" cy="600" r="220" fill="#ffcc80"/>`, 600, 1200),
  panorama: svg(`<rect width="100%" height="100%" fill="#4fc3f7"/><rect y="250" width="100%" height="150" fill="#33691e"/>`, 1600, 400),
};

export const SWATCH_NAMES = Object.keys(SWATCHES);

export function swatchFile(name: string) {
  return `dev-swatch-${name}.jpg`;
}

export async function ensureSwatches() {
  await mkdir(env.UPLOAD_DIR, { recursive: true });
  await Promise.all(
    SWATCH_NAMES.map(async (name) => {
      const file = path.join(env.UPLOAD_DIR, swatchFile(name));
      try {
        await access(file);
      } catch {
        await writeFile(file, await sharp(SWATCHES[name]).jpeg({ quality: 85 }).toBuffer());
      }
    }),
  );
}
