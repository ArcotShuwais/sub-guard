// Draws the app icons (192 and 512) from code, so the repo holds no binary art.
// Run by `npm run build` before Vite copies the public folder.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const BG = [8, 10, 22];
const OUT_DIR = new URL("../public/", import.meta.url);

function shade(x, y, size) {
  let r = BG[0];
  let g = BG[1];
  let b = BG[2];

  // Purple glow from the top, teal glow from the bottom right.
  const dx1 = (x - size / 2) / (size * 0.75);
  const dy1 = (y + size * 0.05) / (size * 0.55);
  const glow1 = Math.max(0, 1 - Math.hypot(dx1, dy1)) ** 2;
  r += 96 * glow1;
  g += 60 * glow1;
  b += 210 * glow1;

  const dx2 = (x - size * 1.05) / (size * 0.8);
  const dy2 = (y - size * 0.95) / (size * 0.7);
  const glow2 = Math.max(0, 1 - Math.hypot(dx2, dy2)) ** 2;
  r += 10 * glow2;
  g += 70 * glow2;
  b += 60 * glow2;

  const cx = size / 2;
  const dist = Math.hypot(x - cx, y - cx);
  const radius = size * 0.3;
  const width = size * 0.062;

  if (Math.abs(dist - radius) <= width / 2) {
    const angle = ((Math.atan2(y - cx, x - cx) * 180) / Math.PI + 360) % 360;
    const rel = (angle - 270 + 360) % 360;
    if (rel <= 270) {
      const t = rel / 270;
      r = 0x8f + (0x39 - 0x8f) * t;
      g = 0xf7 + (0xdf - 0xf7) * t;
      b = 0xd0 + (0xc0 - 0xd0) * t;
    } else {
      r = r * 0.18 + 8 * 0.82;
      g = g * 0.18 + 10 * 0.82;
      b = b * 0.18 + 22 * 0.82;
    }
  } else if (Math.abs(dist - radius) <= width * 1.4) {
    const angle = ((Math.atan2(y - cx, x - cx) * 180) / Math.PI + 360) % 360;
    if ((angle - 270 + 360) % 360 <= 270) {
      r = r * 0.9 + 0x6e * 0.1;
      g = g * 0.9 + 0xf2 * 0.1;
      b = b * 0.9 + 0xc4 * 0.1;
    }
  }

  return [r, g, b];
}

function pixels(size) {
  const samples = 2;
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = [];
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const [pr, pg, pb] = shade(
            x + (sx + 0.5) / samples,
            y + (sy + 0.5) / samples,
            size,
          );
          r += pr;
          g += pg;
          b += pb;
        }
      }
      const n = samples * samples;
      row.push([
        Math.floor(Math.floor(r / n) / 2) * 2,
        Math.floor(Math.floor(g / n) / 2) * 2,
        Math.floor(Math.floor(b / n) / 2) * 2,
        255,
      ]);
    }
    rows.push(row);
  }
  return rows;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlibCrc(body));
  return Buffer.concat([length, body, crc]);
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function zlibCrc(buffer) {
  let crc = -1;
  for (const byte of buffer) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  return (crc ^ -1) >>> 0;
}

function writePng(path, rows) {
  const width = rows.length;
  const raw = [];
  let prev = new Uint8Array(width * 4);
  for (const row of rows) {
    const line = new Uint8Array(width * 4);
    row.forEach((pixel, index) => line.set(pixel, index * 4));
    const up = new Uint8Array(line.length + 1);
    up[0] = 2; // "Up" filter: smooth gradients shrink a lot.
    for (let i = 0; i < line.length; i += 1) up[i + 1] = (line[i] - prev[i]) & 0xff;
    raw.push(Buffer.from(up));
    prev = line;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(width, 4);
  header[8] = 8;
  header[9] = 6;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(raw), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const size of [512, 192]) {
  writePng(new URL(`icon-${size}.png`, OUT_DIR), pixels(size));
  console.log(`icon-${size}.png written`);
}
