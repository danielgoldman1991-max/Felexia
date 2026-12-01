import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const blue = [0x24, 0x54, 0xd8, 0xff];
const white = [0xff, 0xff, 0xff, 0xff];
const clear = [0x24, 0x54, 0xd8, 0x00];

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const name = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}

function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const start = y * (width * 4 + 1);
    raw[start] = 0;
    for (let x = 0; x < width; x += 1) {
      const color = pixel(x, y, width, height);
      raw.set(color, start + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function inBar(x, y, width, height) {
  const left = width * 0.34;
  const right = width * 0.46;
  const top = height * 0.26;
  const bottom = height * 0.74;
  const midTop = height * 0.46;
  const midBottom = height * 0.56;
  const arm = width * 0.68;
  const midArm = width * 0.6;
  const stem = x >= left && x <= right && y >= top && y <= bottom;
  const cap = x >= left && x <= arm && y >= top && y <= top + (right - left);
  const cross = x >= left && x <= midArm && y >= midTop && y <= midBottom;
  return stem || cap || cross;
}

function mark(x, y, width, height, background) {
  return inBar(x, y, width, height) ? white : background;
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../assets");
mkdirSync(root, { recursive: true });
writeFileSync(resolve(root, "icon.png"), png(1024, 1024, (x, y, width, height) => mark(x, y, width, height, blue)));
writeFileSync(resolve(root, "adaptive-icon.png"), png(1024, 1024, (x, y, width, height) => mark(x, y, width, height, clear)));
writeFileSync(resolve(root, "splash.png"), png(1284, 2778, (x, y, width, height) => {
  const size = 420;
  const left = (width - size) / 2;
  const top = (height - size) / 2;
  if (x < left || y < top || x >= left + size || y >= top + size) return blue;
  return mark(x - left, y - top, size, size, blue);
}));
