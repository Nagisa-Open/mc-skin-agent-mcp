import {
  closeSync, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readSync,
  realpathSync, renameSync, unlinkSync, writeFileSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { basename, dirname, join, resolve } from "node:path";
import { decodePng } from "./png.mjs";

const MAX_SKIN_FILE_SIZE = 8 * 1024 * 1024;

export function loadSkin(path) {
  const inputPath = realpathSync.native(resolve(path));
  const fd = openSync(inputPath, "r");
  let buffer;
  let info;
  try {
    info = fstatSync(fd, { bigint: true });
    if (!info.isFile() || info.size > MAX_SKIN_FILE_SIZE) {
      throw new Error("Expected a regular skin PNG file no larger than 8 MiB");
    }
    buffer = Buffer.alloc(Number(info.size));
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (count === 0) throw new Error("Skin file changed while reading it");
      offset += count;
    }
  } finally {
    closeSync(fd);
  }
  const decoded = decodePng(buffer, { maxWidth: 64, maxHeight: 64 });
  if (decoded.width !== 64 || (decoded.height !== 32 && decoded.height !== 64)) {
    throw new Error(`Expected 64x64 or 64x32 skin PNG, got ${decoded.width}x${decoded.height}`);
  }
  return { ...decoded, path: inputPath, info, format: decoded.height === 32 ? "legacy" : "modern" };
}

export function siblingPath(path, suffix) {
  return path.replace(/(?:\.png)?$/i, `${suffix}.png`);
}

function sameFile(a, b) {
  return a && b && a.dev === b.dev && a.ino === b.ino;
}

export function saveImages(images, { input, overwrite = false, editInPlace = false } = {}) {
  const outputs = [];
  for (const image of images) {
    const dir = dirname(image.path);
    mkdirSync(dir, { recursive: true });
    const existing = lstatSync(image.path, { throwIfNoEntry: false, bigint: true });
    if (existing && !existing.isFile()) throw new Error(`Output must be a regular file: ${image.path}`);
    const canonical = existing ? realpathSync.native(image.path) :
      join(realpathSync.native(dir), basename(image.path));
    const inPlace = editInPlace && image.primary && input.path === canonical;
    if (inPlace && (!sameFile(input.info, existing) || input.info.ctimeNs !== existing.ctimeNs)) {
      throw new Error(`Input changed before saving: ${image.path}`);
    }
    if (input && (input.path === canonical || sameFile(input.info, existing)) && !inPlace) {
      throw new Error(`Output would overwrite the input skin: ${image.path}`);
    }
    if (existing && !inPlace && !overwrite) {
      throw new Error(`Output already exists: ${image.path}. Choose a new path or set overwrite:true.`);
    }
    if (outputs.some((other) => other.path === canonical || sameFile(other.existing, existing))) {
      throw new Error(`Output paths must be distinct: ${image.path}`);
    }
    outputs.push({ path: canonical, buffer: image.buffer, existing });
  }

  const staged = [];
  try {
    // Stage every image before publishing. Callers put the primary skin last.
    for (const output of outputs) {
      const temp = join(dirname(output.path), `.mc-skin-${randomBytes(8).toString("hex")}.tmp`);
      const fd = openSync(temp, "wx", output.existing ? Number(output.existing.mode & 0o777n) : 0o666);
      staged.push({ ...output, temp });
      try {
        writeFileSync(fd, output.buffer);
      } finally {
        closeSync(fd);
      }
    }
    for (const output of staged) {
      if (output.existing) {
        const current = lstatSync(output.path, { throwIfNoEntry: false, bigint: true });
        if (!sameFile(output.existing, current) || output.existing.ctimeNs !== current.ctimeNs) {
          throw new Error(`Output changed while saving: ${output.path}`);
        }
        renameSync(output.temp, output.path);
        output.temp = null;
      } else {
        // Publishing via a hard link fails if another process has created the path.
        linkSync(output.temp, output.path);
      }
    }
  } finally {
    for (const { temp } of staged) {
      if (temp) unlinkSync(temp);
    }
  }
}
