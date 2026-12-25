import { deflateSync, inflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

/**
 * Encode an RGBA Uint8Array (width * height * 4) into a PNG Buffer.
 */
export function encodePng(width, height, rgba) {
  if (rgba.length !== width * height * 4) {
    throw new Error(`Invalid RGBA buffer length: expected ${width * height * 4}, got ${rgba.length}`);
  }
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0 (None)
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

const COLOR_MODES = {
  0: { channels: 1, depths: [1, 2, 4, 8, 16] },
  2: { channels: 3, depths: [8, 16] },
  3: { channels: 1, depths: [1, 2, 4, 8] },
  4: { channels: 2, depths: [8, 16] },
  6: { channels: 4, depths: [8, 16] },
};

// Each pass describes its first column and row, then its column and row spacing.
const ADAM7 = [
  [0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4],
  [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2],
];

function readChunks(b, maxWidth, maxHeight) {
  let header;
  let palette;
  let transparency;
  let ended = false;
  const compressed = [];
  for (let offset = 8; offset < b.length;) {
    if (offset + 12 > b.length) throw new Error("Truncated PNG chunk header");
    const length = b.readUInt32BE(offset);
    const end = offset + 8 + length;
    if (end + 4 > b.length) throw new Error("Truncated PNG chunk data");
    const type = b.toString("latin1", offset + 4, offset + 8);
    if (crc32(b.subarray(offset + 4, end)) !== b.readUInt32BE(end)) {
      throw new Error(`Invalid ${type} chunk CRC`);
    }
    const data = b.subarray(offset + 8, end);
    if (!header && type !== "IHDR") throw new Error("Missing first IHDR chunk");
    offset = end + 4;
    switch (type) {
      case "IHDR": {
        if (header || length !== 13) throw new Error("Invalid IHDR chunk");
        const width = data.readUInt32BE(0);
        const height = data.readUInt32BE(4);
        const [depth, color, compression, filter, interlace] = data.subarray(8);
        if (!width || !height || width > maxWidth || height > maxHeight) {
          throw new Error(`Invalid PNG dimensions: ${width}x${height} (max ${maxWidth}x${maxHeight})`);
        }
        if (!COLOR_MODES[color]?.depths.includes(depth)) throw new Error("Unsupported PNG color type or bit depth");
        if (compression !== 0 || filter !== 0 || interlace > 1) throw new Error("Unsupported PNG header method");
        header = { width, height, depth, color, interlace };
        break;
      }
      case "PLTE":
        if (palette || compressed.length || transparency || length === 0 || length % 3 ||
            length > 768 || (header.color === 3 && length / 3 > 2 ** header.depth)) {
          throw new Error("Invalid PLTE chunk");
        }
        palette = data;
        break;
      case "tRNS":
        if (transparency || compressed.length ||
            (header.color === 3 && (!palette || length === 0 || length > palette.length / 3)) ||
            (header.color === 0 && length !== 2) || (header.color === 2 && length !== 6) ||
            header.color === 4 || header.color === 6) {
          throw new Error("Invalid tRNS chunk");
        }
        transparency = data;
        break;
      case "IDAT":
        compressed.push(data);
        break;
      case "IEND":
        if (length || offset !== b.length) throw new Error("Invalid IEND chunk");
        ended = true;
        break;
      default:
        if (!(type.charCodeAt(0) & 32)) throw new Error(`Unsupported critical PNG chunk: ${type}`);
    }
  }
  if (!header || !ended || !compressed.length) throw new Error("Missing IHDR, IDAT, or IEND chunk");
  if (header.color === 3 && !palette) throw new Error("Missing PLTE chunk for indexed PNG");
  return { ...header, palette, transparency, compressed };
}

function unfilter(row, prior, bpp, filter) {
  if (filter > 4) throw new Error(`Unknown PNG filter type: ${filter}`);
  if (filter === 0) return;
  for (let i = 0; i < row.length; i++) {
    const left = i < bpp ? 0 : row[i - bpp];
    const up = prior[i];
    const upperLeft = i < bpp ? 0 : prior[i - bpp];
    switch (filter) {
      case 1: row[i] += left; break;
      case 2: row[i] += up; break;
      case 3: row[i] += (left + up) >>> 1; break;
      case 4: row[i] += paethPredictor(left, up, upperLeft); break;
    }
  }
}

function sampleAt(row, index, depth, mask) {
  if (depth === 8) return row[index];
  if (depth === 16) return row.readUInt16BE(index * 2);
  const shift = index * depth;
  return (row[shift >>> 3] >>> (8 - depth - (shift & 7))) & mask;
}

/** Decode PNG samples to RGBA8, including indexed colors and Adam7 interlacing. */
export function decodePng(buf, { maxWidth = 1024, maxHeight = 1024 } = {}) {
  if (!(buf instanceof Uint8Array)) throw new Error("Invalid PNG input: expected Buffer or Uint8Array");
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (!b.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error("Invalid PNG signature");
  const { width, height, depth, color, interlace, palette, transparency, compressed } =
    readChunks(b, maxWidth, maxHeight);
  const { channels } = COLOR_MODES[color];
  const passes = (interlace ? ADAM7 : [[0, 0, 1, 1]]).map(([x, y, dx, dy]) => {
    const columns = Math.ceil((width - x) / dx);
    const rows = Math.ceil((height - y) / dy);
    return { x, y, dx, dy, columns, rows, stride: Math.ceil(columns * channels * depth / 8) };
  }).filter(({ columns, rows }) => columns > 0 && rows > 0);
  const expected = passes.reduce((total, { stride, rows }) => total + rows * (stride + 1), 0);
  const inflated = inflateSync(Buffer.concat(compressed), { maxOutputLength: expected });
  if (inflated.length !== expected) throw new Error("Invalid inflated PNG data length");

  const rgba = new Uint8Array(width * height * 4);
  const bytesPerPixel = Math.ceil(channels * depth / 8);
  const mask = 2 ** depth - 1;
  const scale = (sample) => depth === 8 ? sample : Math.round(sample * 255 / mask);
  const transparentColor = transparency && color !== 3
    ? Array.from({ length: channels }, (_, c) => transparency.readUInt16BE(c * 2)) : [];
  let offset = 0;
  for (const { x, y, dx, dy, columns, rows, stride } of passes) {
    let prior = Buffer.alloc(stride);
    for (let py = 0; py < rows; py++) {
      const filter = inflated[offset++];
      const row = inflated.subarray(offset, offset + stride);
      offset += stride;
      unfilter(row, prior, bytesPerPixel, filter);
      prior = row;
      for (let px = 0; px < columns; px++) {
        const dst = ((y + py * dy) * width + x + px * dx) * 4;
        const i = px * channels;
        const first = sampleAt(row, i, depth, mask);
        if (color === 3) {
          if (first * 3 >= palette.length) throw new Error("PNG palette index out of range");
          rgba[dst] = palette[first * 3];
          rgba[dst + 1] = palette[first * 3 + 1];
          rgba[dst + 2] = palette[first * 3 + 2];
          rgba[dst + 3] = transparency?.[first] ?? 255;
        } else if (color === 0 || color === 4) {
          rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = scale(first);
          rgba[dst + 3] = color === 4 ? scale(sampleAt(row, i + 1, depth, mask)) :
            (first === transparentColor[0] ? 0 : 255);
        } else {
          const green = sampleAt(row, i + 1, depth, mask);
          const blue = sampleAt(row, i + 2, depth, mask);
          rgba[dst] = scale(first);
          rgba[dst + 1] = scale(green);
          rgba[dst + 2] = scale(blue);
          rgba[dst + 3] = color === 6 ? scale(sampleAt(row, i + 3, depth, mask)) :
            (first === transparentColor[0] && green === transparentColor[1] && blue === transparentColor[2] ? 0 : 255);
        }
      }
    }
  }
  return { width, height, rgba };
}

/**
 * Nearest-neighbor upscale helper for UV texture sheets.
 */
export function upscaleNearest(width, height, rgba, factor) {
  const nw = width * factor;
  const nh = height * factor;
  const out = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy = Math.floor(y / factor);
    for (let x = 0; x < nw; x++) {
      const sx = Math.floor(x / factor);
      const src = (sy * width + sx) * 4;
      const dst = (y * nw + x) * 4;
      out[dst] = rgba[src];
      out[dst + 1] = rgba[src + 1];
      out[dst + 2] = rgba[src + 2];
      out[dst + 3] = rgba[src + 3];
    }
  }
  return { width: nw, height: nh, rgba: out };
}
