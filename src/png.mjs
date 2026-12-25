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

/**
 * Decode a non-interlaced 8-bit PNG Buffer (RGB, RGBA, Grayscale, GrayAlpha, or Indexed) to RGBA.
 */
export function decodePng(buf, { maxWidth = 1024, maxHeight = 1024 } = {}) {
  if (!Buffer.isBuffer(buf) && !(buf instanceof Uint8Array)) {
    throw new Error("Invalid PNG input: expected Buffer or Uint8Array");
  }
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (b.length < 8 || !b.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature");
  }
  let offset = 8;
  let hasIhdr = false;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset < b.length) {
    if (offset + 12 > b.length) {
      throw new Error("Truncated PNG chunk header");
    }
    const len = b.readUInt32BE(offset);
    if (offset + 12 + len > b.length) {
      throw new Error("Truncated PNG chunk data");
    }
    const type = b.subarray(offset + 4, offset + 8).toString("ascii");
    const data = b.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === "IHDR") {
      if (len !== 13) {
        throw new Error(`Invalid IHDR length: expected 13, got ${len}`);
      }
      hasIhdr = true;
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
      if (width === 0 || height === 0 || width > maxWidth || height > maxHeight) {
        throw new Error(`Invalid PNG dimensions: ${width}x${height} (max ${maxWidth}x${maxHeight})`);
      }
      if (bitDepth !== 8) {
        throw new Error(`Unsupported PNG bit depth: ${bitDepth} (only 8-bit is supported)`);
      }
      if (interlace !== 0) {
        throw new Error("Interlaced PNG is not supported");
      }
    } else if (type === "PLTE") {
      if (len % 3 !== 0 || len === 0 || len > 768) {
        throw new Error(`Invalid PLTE length: ${len}`);
      }
      palette = data;
    } else if (type === "tRNS") {
      trns = data;
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  if (!hasIhdr) {
    throw new Error("Missing IHDR chunk");
  }
  if (idatChunks.length === 0) {
    throw new Error("Missing IDAT chunk");
  }

  const bppMap = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = bppMap[colorType];
  if (!bpp) {
    throw new Error(`Unsupported PNG color type: ${colorType}`);
  }
  if (colorType === 3 && !palette) {
    throw new Error("Missing PLTE chunk for indexed PNG");
  }

  const stride = width * bpp;
  const expectedLength = height * (stride + 1);
  const inflated = inflateSync(Buffer.concat(idatChunks), { maxOutputLength: expectedLength });
  if (inflated.length !== expectedLength) {
    throw new Error(`Invalid inflated PNG data length: expected ${expectedLength}, got ${inflated.length}`);
  }
  const raw = new Uint8Array(height * stride);

  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = inflated[pos++];
    const rowOff = y * stride;
    const prevOff = (y - 1) * stride;
    for (let i = 0; i < stride; i++) {
      const x = inflated[pos++];
      const a = i >= bpp ? raw[rowOff + i - bpp] : 0;
      const b = y > 0 ? raw[prevOff + i] : 0;
      const c = (y > 0 && i >= bpp) ? raw[prevOff + i - bpp] : 0;
      let val;
      switch (filter) {
        case 0: val = x; break;
        case 1: val = (x + a) & 0xff; break;
        case 2: val = (x + b) & 0xff; break;
        case 3: val = (x + ((a + b) >>> 1)) & 0xff; break;
        case 4: val = (x + paethPredictor(a, b, c)) & 0xff; break;
        default: throw new Error(`Unknown PNG filter type: ${filter}`);
      }
      raw[rowOff + i] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      const src = (y * width + x) * bpp;
      if (colorType === 6) {
        rgba[dst] = raw[src];
        rgba[dst + 1] = raw[src + 1];
        rgba[dst + 2] = raw[src + 2];
        rgba[dst + 3] = raw[src + 3];
      } else if (colorType === 2) {
        rgba[dst] = raw[src];
        rgba[dst + 1] = raw[src + 1];
        rgba[dst + 2] = raw[src + 2];
        rgba[dst + 3] = 255;
      } else if (colorType === 0) {
        rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = raw[src];
        rgba[dst + 3] = 255;
      } else if (colorType === 4) {
        rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = raw[src];
        rgba[dst + 3] = raw[src + 1];
      } else if (colorType === 3 && palette) {
        const idx = raw[src];
        rgba[dst] = palette[idx * 3] ?? 0;
        rgba[dst + 1] = palette[idx * 3 + 1] ?? 0;
        rgba[dst + 2] = palette[idx * 3 + 2] ?? 0;
        rgba[dst + 3] = trns && idx < trns.length ? trns[idx] : 255;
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
