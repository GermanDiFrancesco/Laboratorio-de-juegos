import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

// Ícono pixel-art 16x16: gamepad retro sobre fondo azul oscuro
const ICON_GRID = [
  'BBBBBBBBBBBBBBBB',
  'BDDDDDDDDDDDDDDB',
  'BDCCCCCCCCCCCCDB',
  'BDCCCCCCCCCCCCDB',
  'BDCWWWWWWWWWWCDB',
  'BDWKKKKKKKKKKWDB',
  'BDWKYYKKKKGGKWDB',
  'BDWYYYKKKKGBKWDB',
  'BDWKYYKKKKRKKWDB',
  'BDWKKKKKKKKKKWDB',
  'BDWKKKKKKKKKKWDB',
  'BDCWWWWWWWWWWCDB',
  'BDCCCCCCCCCCCCDB',
  'BDCCCCCCCCCCCCDB',
  'BDDDDDDDDDDDDDDB',
  'BBBBBBBBBBBBBBBB',
];

const COLORS = {
  B: [24, 20, 37, 255],
  D: [38, 43, 68, 255],
  C: [18, 78, 137, 255],
  W: [44, 232, 245, 255],
  K: [20, 23, 40, 255],
  Y: [254, 231, 97, 255],
  G: [99, 199, 77, 255],
  R: [228, 59, 68, 255],
};

function makeIconBuffer(targetSize) {
  const rgba = Buffer.alloc(targetSize * targetSize * 4);
  for (let y = 0; y < targetSize; y++) {
    const sy = Math.floor((y * 16) / targetSize);
    const row = ICON_GRID[sy];
    for (let x = 0; x < targetSize; x++) {
      const sx = Math.floor((x * 16) / targetSize);
      const [r, g, b, a] = COLORS[row[sx]] ?? COLORS.B;
      const o = (y * targetSize + x) * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = a;
    }
  }
  return encodePngRgba(targetSize, targetSize, rgba);
}

const resDir = path.resolve('android', 'app', 'src', 'main', 'res');
const targets = [
  { dir: 'mipmap-mdpi', size: 48 },
  { dir: 'mipmap-hdpi', size: 72 },
  { dir: 'mipmap-xhdpi', size: 96 },
  { dir: 'mipmap-xxhdpi', size: 144 },
  { dir: 'mipmap-xxxhdpi', size: 192 },
];

for (const t of targets) {
  const outDir = path.join(resDir, t.dir);
  if (!fs.existsSync(outDir)) continue;
  const png = makeIconBuffer(t.size);
  fs.writeFileSync(path.join(outDir, 'ic_launcher.png'), png);
  fs.writeFileSync(path.join(outDir, 'ic_launcher_round.png'), png);
  const fgPng = makeIconBuffer(Math.round(t.size * 2.25));
  if (fs.existsSync(path.join(outDir, 'ic_launcher_foreground.png'))) {
    fs.writeFileSync(path.join(outDir, 'ic_launcher_foreground.png'), fgPng);
  }
}

console.log('Íconos pixel-art generados en android/app/src/main/res/mipmap-*');
