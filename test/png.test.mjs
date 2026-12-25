import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";
import { decodePng, encodePng } from "../src/png.mjs";

function chunk(type, bytes) {
  const contents = Buffer.concat([Buffer.from(type), Buffer.from(bytes)]);
  let crc = -1;
  for (const byte of contents) {
    crc ^= byte;
    for (let shift = 0; shift < 8; shift++) crc = (crc >>> 1) ^ ((crc & 1) && 0xedb88320);
  }
  const length = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(~crc >>> 0);
  return Buffer.concat([length, contents, checksum]);
}

function png({ width, height = 1, depth = 8, color, interlace = 0, palette, alpha, raw }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([depth, color, 0, 0, interlace], 8);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    ...(palette ? [chunk("PLTE", palette)] : []),
    ...(alpha ? [chunk("tRNS", alpha)] : []),
    chunk("IDAT", deflateSync(Buffer.from(raw))),
    chunk("IEND", []),
  ]);
}

test("decodes packed 1-, 2- and 4-bit palettes and their alpha values", () => {
  for (const [depth, packed] of [[1, 0b01000000], [2, 0b00010000], [4, 0b00000001]]) {
    const decoded = decodePng(png({
      width: 2, depth, color: 3, palette: [7, 8, 9, 10, 11, 12], alpha: [0, 127],
      raw: [0, packed],
    }));
    assert.deepEqual([...decoded.rgba], [7, 8, 9, 0, 10, 11, 12, 127]);
  }
});

test("applies grayscale and RGB color keys before scaling", () => {
  const gray = png({ width: 3, color: 0, depth: 2, raw: [0, 0b00011100], alpha: [0, 1] });
  assert.deepEqual([...decodePng(gray).rgba], [0, 0, 0, 255, 85, 85, 85, 0, 255, 255, 255, 255]);
  const rgb = png({ width: 2, color: 2, raw: [0, 12, 34, 56, 12, 34, 57], alpha: [0, 12, 0, 34, 0, 56] });
  assert.deepEqual([...decodePng(rgb).rgba], [12, 34, 56, 0, 12, 34, 57, 255]);
  const rgb16 = png({
    width: 2, depth: 16, color: 2,
    raw: [0, 1, 0, 128, 0, 255, 255, 1, 1, 128, 0, 255, 255], alpha: [1, 0, 128, 0, 255, 255],
  });
  assert.deepEqual([...decodePng(rgb16).rgba], [1, 128, 255, 0, 1, 128, 255, 255]);
});

test("reassembles all seven Adam7 passes and resets scanline filters for each pass", () => {
  // 5x5 grayscale with row-major values 1 through 25. Passes 4 and 7 use Up.
  const raw = [
    0, 1,
    0, 5,
    0, 21, 25,
    2, 3, 2, 20, // pass 4 has two rows
    0, 11, 13, 15,
    1, 2, 2, 1, 12, 2, 1, 22, 2,
    2, 6, 7, 8, 9, 10, 2, 10, 10, 10, 10, 10,
  ];
  const { rgba } = decodePng(png({ width: 5, height: 5, color: 0, interlace: 1, raw }));
  assert.deepEqual([...rgba], Array.from({ length: 25 }, (_, i) => [i + 1, i + 1, i + 1, 255]).flat());
});

test("rejects corrupt checksums, missing chunks, and oversized image dimensions", () => {
  const valid = encodePng(1, 1, Uint8Array.of(1, 2, 3, 4));
  assert.throws(() => decodePng(valid.subarray(0, -12)), /Missing.*IEND/);
  const corrupt = Buffer.from(valid);
  corrupt[29] ^= 1;
  assert.throws(() => decodePng(corrupt), /CRC/);
  assert.throws(() => decodePng(valid, { maxWidth: 0 }), /Invalid PNG dimensions/);
});
