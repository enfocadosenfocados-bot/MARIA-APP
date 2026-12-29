import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedRectDist(x, y, rx, ry, rw, rh, rad) {
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const dx = Math.max(Math.abs(x - cx) - (rw / 2 - rad), 0);
  const dy = Math.max(Math.abs(y - cy) - (rh / 2 - rad), 0);
  return Math.hypot(dx, dy) - rad;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy || 1;
  let t = (wx * vx + wy * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function blend(buf, idx, r, g, b, a) {
  if (a <= 0) return;
  const srcA = Math.min(1, a);
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function generateIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 192;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / s;
      const ny = y / s;

      // Background rounded square (full bleed if maskable/apple-touch-icon)
      const bgAlpha = maskable
        ? 1
        : Math.max(0, Math.min(1, 0.5 - roundedRectDist(nx, ny, 0, 0, 192, 192, 42)));

      if (bgAlpha > 0) {
        const t = Math.max(0, Math.min(1, (nx + ny) / 384));
        const r = Math.round(52 + (0 - 52) * t);
        const g = Math.round(188 + (122 - 188) * t);
        const b = Math.round(244 + (255 - 244) * t);
        blend(buf, idx, r, g, b, bgAlpha);
      }

      // Soft shadow under notebook card
      const shadowDist = roundedRectDist(nx, ny - 5, 38, 34, 116, 124, 22);
      if (shadowDist < 12) {
        const sa = Math.max(0, (1 - Math.max(0, shadowDist) / 12) * 0.22) * bgAlpha;
        blend(buf, idx, 10, 35, 75, sa);
      }

      // White paper sheet
      const paperAlpha = Math.max(
        0,
        Math.min(1, 0.5 - roundedRectDist(nx, ny, 38, 34, 116, 124, 22))
      );
      if (paperAlpha > 0) {
        const pt = (ny - 34) / 124;
        blend(
          buf,
          idx,
          Math.round(255 - 10 * pt),
          Math.round(255 - 6 * pt),
          255,
          paperAlpha * bgAlpha
        );
      }

      // Accent top bar + ruled lines
      const l1 = roundedRectDist(nx, ny, 56, 58, 48, 8, 4);
      blend(buf, idx, 42, 175, 240, Math.max(0, Math.min(1, 0.5 - l1)) * 0.78);
      const l2 = roundedRectDist(nx, ny, 56, 78, 78, 8, 4);
      blend(buf, idx, 203, 213, 225, Math.max(0, Math.min(1, 0.5 - l2)));
      const l3 = roundedRectDist(nx, ny, 56, 98, 62, 8, 4);
      blend(buf, idx, 203, 213, 225, Math.max(0, Math.min(1, 0.5 - l3)));

      // Handwritten wave signature / M-like ink flourish
      const wavePts = [
        [56, 134],
        [68, 118],
        [80, 132],
        [94, 116],
        [108, 132],
        [124, 120],
        [134, 126],
      ];
      let minWave = 999;
      for (let i = 0; i < wavePts.length - 1; i++) {
        minWave = Math.min(
          minWave,
          distToSegment(nx, ny, wavePts[i][0], wavePts[i][1], wavePts[i + 1][0], wavePts[i + 1][1])
        );
      }
      const waveAlpha = Math.max(0, Math.min(1, 3.8 - minWave));
      blend(buf, idx, 0, 122, 255, waveAlpha);

      // Stylized Apple Pencil / Nib angled across top-right
      const cx = 128;
      const cy = 62;
      const ang = -0.58;
      const rx = (nx - cx) * Math.cos(ang) - (ny - cy) * Math.sin(ang);
      const ry = (nx - cx) * Math.sin(ang) + (ny - cy) * Math.cos(ang);

      // Pencil body
      const bodyDist = roundedRectDist(rx, ry, -8.5, -36, 17, 60, 5);
      const bodyAlpha = Math.max(0, Math.min(1, 0.5 - bodyDist));
      if (bodyAlpha > 0) {
        if (ry < -22) {
          blend(buf, idx, 56, 189, 248, bodyAlpha); // sky cap
        } else {
          const shade = Math.max(0, Math.min(1, (rx + 8.5) / 17));
          blend(
            buf,
            idx,
            Math.round(25 + shade * 30),
            Math.round(35 + shade * 32),
            Math.round(52 + shade * 35),
            bodyAlpha
          );
        }
      }

      // Pencil tip cone
      if (ry >= 24 && ry <= 42) {
        const halfW = (1 - (ry - 24) / 18) * 8.5;
        const tipDist = Math.abs(rx) - halfW;
        const tipAlpha = Math.max(0, Math.min(1, 0.5 - tipDist));
        if (tipAlpha > 0) {
          if (ry > 36) {
            blend(buf, idx, 15, 23, 42, tipAlpha);
          } else {
            blend(buf, idx, 253, 224, 138, tipAlpha);
          }
        }
      }
    }
  }

  return encodePNG(size, size, buf);
}

fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), generateIcon(180, true));
fs.writeFileSync(path.join(outDir, 'icon-192.png'), generateIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), generateIcon(512, false));
console.log('Generated PNG icons in', outDir);
