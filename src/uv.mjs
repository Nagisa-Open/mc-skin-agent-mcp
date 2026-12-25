/**
 * Minecraft 64x64 Skin UV layout (base + overlay) for both classic (4px arm) and slim (3px arm) models.
 * Follows the official Minecraft 1.8+ skin texture specification.
 */

export function getBaseUV(model = "classic", format = "modern") {
  const isLegacy = format === "legacy";
  const armW = !isLegacy && model === "slim" ? 3 : 4;
  const parts = {
    // Head (8x8x8)
    head_top:    [8, 0, 8, 8],
    head_bottom: [16, 0, 8, 8],
    head_right:  [0, 8, 8, 8],
    head_front:  [8, 8, 8, 8],
    head_left:   [16, 8, 8, 8],
    head_back:   [24, 8, 8, 8],

    // Body (8x12x4)
    body_top:    [20, 16, 8, 4],
    body_bottom: [28, 16, 8, 4],
    body_right:  [16, 20, 4, 12],
    body_front:  [20, 20, 8, 12],
    body_left:   [28, 20, 4, 12],
    body_back:   [32, 20, 8, 12],

    // Right Arm (armW x 12 x 4)
    right_arm_top:    [44, 16, armW, 4],
    right_arm_bottom: [44 + armW, 16, armW, 4],
    right_arm_right:  [40, 20, 4, 12],
    right_arm_front:  [44, 20, armW, 12],
    right_arm_left:   [44 + armW, 20, 4, 12],
    right_arm_back:   [48 + armW, 20, armW, 12],

    // Right Leg (4x12x4)
    right_leg_top:    [4, 16, 4, 4],
    right_leg_bottom: [8, 16, 4, 4],
    right_leg_right:  [0, 20, 4, 12],
    right_leg_front:  [4, 20, 4, 12],
    right_leg_left:   [8, 20, 4, 12],
    right_leg_back:   [12, 20, 4, 12],
  };

  if (!isLegacy) {
    // Left Arm (armW x 12 x 4)
    parts.left_arm_top    = [36, 48, armW, 4];
    parts.left_arm_bottom = [36 + armW, 48, armW, 4];
    parts.left_arm_right  = [32, 52, 4, 12];
    parts.left_arm_front  = [36, 52, armW, 12];
    parts.left_arm_left   = [36 + armW, 52, 4, 12];
    parts.left_arm_back   = [40 + armW, 52, armW, 12];

    // Left Leg (4x12x4)
    parts.left_leg_top    = [20, 48, 4, 4];
    parts.left_leg_bottom = [24, 48, 4, 4];
    parts.left_leg_right  = [16, 52, 4, 12];
    parts.left_leg_front  = [20, 52, 4, 12];
    parts.left_leg_left   = [24, 52, 4, 12];
    parts.left_leg_back   = [28, 52, 4, 12];
  }

  return parts;
}

export function getOverlayUV(model = "classic", format = "modern") {
  const isLegacy = format === "legacy";
  const armW = !isLegacy && model === "slim" ? 3 : 4;
  const parts = {
    // Hat (head overlay)
    head_top:    [40, 0, 8, 8],
    head_bottom: [48, 0, 8, 8],
    head_right:  [32, 8, 8, 8],
    head_front:  [40, 8, 8, 8],
    head_left:   [48, 8, 8, 8],
    head_back:   [56, 8, 8, 8],
  };

  if (isLegacy) {
    return parts;
  }

  return {
    ...parts,
    // Jacket (body overlay)
    body_top:    [20, 32, 8, 4],
    body_bottom: [28, 32, 8, 4],
    body_right:  [16, 36, 4, 12],
    body_front:  [20, 36, 8, 12],
    body_left:   [28, 36, 4, 12],
    body_back:   [32, 36, 8, 12],

    // Right Sleeve
    right_arm_top:    [44, 32, armW, 4],
    right_arm_bottom: [44 + armW, 32, armW, 4],
    right_arm_right:  [40, 36, 4, 12],
    right_arm_front:  [44, 36, armW, 12],
    right_arm_left:   [44 + armW, 36, 4, 12],
    right_arm_back:   [48 + armW, 36, armW, 12],

    // Left Sleeve
    left_arm_top:    [52, 48, armW, 4],
    left_arm_bottom: [52 + armW, 48, armW, 4],
    left_arm_right:  [48, 52, 4, 12],
    left_arm_front:  [52, 52, armW, 12],
    left_arm_left:   [52 + armW, 52, 4, 12],
    left_arm_back:   [56 + armW, 52, armW, 12],

    // Right Pants
    right_leg_top:    [4, 32, 4, 4],
    right_leg_bottom: [8, 32, 4, 4],
    right_leg_right:  [0, 36, 4, 12],
    right_leg_front:  [4, 36, 4, 12],
    right_leg_left:   [8, 36, 4, 12],
    right_leg_back:   [12, 36, 4, 12],

    // Left Pants
    left_leg_top:    [4, 48, 4, 4],
    left_leg_bottom: [8, 48, 4, 4],
    left_leg_right:  [0, 52, 4, 12],
    left_leg_front:  [4, 52, 4, 12],
    left_leg_left:   [8, 52, 4, 12],
    left_leg_back:   [12, 52, 4, 12],
  };
}

// Friendly aliases for overlay part names
const OVERLAY_ALIASES = {
  hat_top: "head_top", hat_bottom: "head_bottom", hat_right: "head_right",
  hat_front: "head_front", hat_left: "head_left", hat_back: "head_back",
  jacket_top: "body_top", jacket_bottom: "body_bottom", jacket_right: "body_right",
  jacket_front: "body_front", jacket_left: "body_left", jacket_back: "body_back",
  right_sleeve_top: "right_arm_top", right_sleeve_bottom: "right_arm_bottom",
  right_sleeve_right: "right_arm_right", right_sleeve_front: "right_arm_front",
  right_sleeve_left: "right_arm_left", right_sleeve_back: "right_arm_back",
  left_sleeve_top: "left_arm_top", left_sleeve_bottom: "left_arm_bottom",
  left_sleeve_right: "left_arm_right", left_sleeve_front: "left_arm_front",
  left_sleeve_left: "left_arm_left", left_sleeve_back: "left_arm_back",
  right_pants_top: "right_leg_top", right_pants_bottom: "right_leg_bottom",
  right_pants_right: "right_leg_right", right_pants_front: "right_leg_front",
  right_pants_left: "right_leg_left", right_pants_back: "right_leg_back",
  left_pants_top: "left_leg_top", left_pants_bottom: "left_leg_bottom",
  left_pants_right: "left_leg_right", left_pants_front: "left_leg_front",
  left_pants_left: "left_leg_left", left_pants_back: "left_leg_back",
  right_arm_outer: "right_arm_right", left_arm_outer: "left_arm_left",
  right_leg_outer: "right_leg_right", left_leg_outer: "left_leg_left",
};

/**
 * Parse a color value into [R, G, B, A] (0-255).
 * Supports "#RGB", "#RGBA", "#RRGGBB", "#RRGGBBAA", "transparent", or [r,g,b] / [r,g,b,a].
 */
export function parseColor(value, keyLabel = "") {
  if (Array.isArray(value)) {
    if (value.length !== 3 && value.length !== 4) {
      throw new Error(`Invalid RGBA array for palette key "${keyLabel}": ${JSON.stringify(value)}`);
    }
    const channels = value.length === 3 ? [value[0], value[1], value[2], 255] : value;
    for (const c of channels) {
      if (typeof c !== "number" || !Number.isInteger(c) || c < 0 || c > 255) {
        throw new Error(`RGBA channel out of range (0..255 integer) for palette key "${keyLabel}": ${JSON.stringify(value)}`);
      }
    }
    return [channels[0], channels[1], channels[2], channels[3]];
  }
  if (typeof value === "string") {
    const s = value.trim().toLowerCase();
    if (s === "transparent" || s === "none" || s === ".") return [0, 0, 0, 0];
    if (/^#[0-9a-f]+$/.test(s)) {
      const hex = s.slice(1);
      if (hex.length === 3) {
        return [
          parseInt(hex[0] + hex[0], 16),
          parseInt(hex[1] + hex[1], 16),
          parseInt(hex[2] + hex[2], 16),
          255,
        ];
      }
      if (hex.length === 4) {
        return [
          parseInt(hex[0] + hex[0], 16),
          parseInt(hex[1] + hex[1], 16),
          parseInt(hex[2] + hex[2], 16),
          parseInt(hex[3] + hex[3], 16),
        ];
      }
      if (hex.length === 6) {
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16),
          255,
        ];
      }
      if (hex.length === 8) {
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16),
          parseInt(hex.slice(6, 8), 16),
        ];
      }
    }
  }
  throw new Error(`Invalid color for palette key "${keyLabel}": ${JSON.stringify(value)}`);
}

// Paint just the eyes, leaving skin, hair and all other face pixels intact.
export function applyHumanEyes(rgba, options = {}) {
  if (!options || typeof options !== "object" || Array.isArray(options)) throw new Error("face_template must be an object");
  const allowed = ["style", "white", "iris_upper", "iris_lower", "eyelash"];
  for (const key of Object.keys(options)) {
    if (!allowed.includes(key)) throw new Error(`Unknown face_template option: ${key}`);
  }
  if (options.style !== "human_standard") throw new Error('face_template.style must be "human_standard"');
  const colors = {
    white: parseColor(options.white ?? "#fafafa", "white"),
    upper: parseColor(options.iris_upper ?? "#57516d", "iris_upper"),
    lower: parseColor(options.iris_lower ?? "#8f89bb", "iris_lower"),
    lash: parseColor(options.eyelash ?? "#514958", "eyelash"),
  };
  const positions = [
    [1, 4, "lash"], [2, 4, "lash"], [5, 4, "lash"], [6, 4, "lash"],
    [1, 5, "white"], [6, 5, "white"], [2, 5, "upper"], [5, 5, "upper"],
    [1, 6, "white"], [6, 6, "white"], [2, 6, "lower"], [5, 6, "lower"],
  ];
  for (const [x, y, color] of positions) {
    rgba.set(colors[color], ((8 + y) * 64 + 8 + x) * 4);
  }
}

export function buildPaletteMap(palette = {}) {
  const map = new Map();
  // Default transparent chars
  map.set(".", [0, 0, 0, 0]);
  map.set("_", [0, 0, 0, 0]);
  for (const [k, v] of Object.entries(palette)) {
    if (k.length !== 1) {
      throw new Error(`Palette key must be a single character, got "${k}"`);
    }
    map.set(k, parseColor(v, k));
  }
  return map;
}

/**
 * Paint a grid (array of strings OR single color char/"#RRGGBB" OR sparse row map { "0": "...", ... }) into a 64xH RGBA buffer.
 * For sparse row maps, only specified rows are written and '.' / '_' cells leave existing pixels untouched.
 */
function paintGrid(rgba, rect, spec, paletteMap, label) {
  const [ux, uy, uw, uh] = rect;

  // Shorthand: fill entire face with a single palette key or hex color
  if (typeof spec === "string") {
    let color;
    if (spec.length === 1 && paletteMap.has(spec)) {
      color = paletteMap.get(spec);
    } else {
      color = parseColor(spec, label);
    }
    for (let dy = 0; dy < uh; dy++) {
      for (let dx = 0; dx < uw; dx++) {
        const idx = ((uy + dy) * 64 + (ux + dx)) * 4;
        rgba[idx] = color[0];
        rgba[idx + 1] = color[1];
        rgba[idx + 2] = color[2];
        rgba[idx + 3] = color[3];
      }
    }
    return uw * uh;
  }

  // Sparse row map: { "rowIndex": "rowString" } (leaves unspecified rows and '.'/'_' pixels untouched)
  if (spec && typeof spec === "object" && !Array.isArray(spec)) {
    let painted = 0;
    for (const [rowKey, rawRow] of Object.entries(spec)) {
      const dy = /^(0|[1-9][0-9]*)$/.test(rowKey) ? Number(rowKey) : NaN;
      if (!Number.isInteger(dy) || dy < 0 || dy >= uh) {
        throw new Error(`Part "${label}" sparse row index "${rowKey}" out of range (0..${uh - 1})`);
      }
      if (typeof rawRow !== "string") throw new Error(`Part "${label}" row ${dy} must be a string`);
      const row = rawRow.replace(/\s+/g, "");
      if (row.length !== uw) {
        throw new Error(`Part "${label}" row ${dy} expected width ${uw} (for ${uw}x${uh}), got ${row.length} ("${row}")`);
      }
      for (let dx = 0; dx < uw; dx++) {
        const ch = row[dx];
        if (ch === "." || ch === "_") continue;
        const color = paletteMap.get(ch);
        if (!color) {
          throw new Error(`Unknown palette key "${ch}" in part "${label}" at (${dx}, ${dy})`);
        }
        const idx = ((uy + dy) * 64 + (ux + dx)) * 4;
        rgba[idx] = color[0];
        rgba[idx + 1] = color[1];
        rgba[idx + 2] = color[2];
        rgba[idx + 3] = color[3];
        painted++;
      }
    }
    return painted;
  }

  if (!Array.isArray(spec)) {
    throw new Error(`Part "${label}" must be an array of row strings, a sparse row map, or a single color string`);
  }
  if (spec.length !== uh) {
    throw new Error(`Part "${label}" expected ${uh} rows (for ${uw}x${uh}), got ${spec.length}`);
  }

  let painted = 0;
  for (let dy = 0; dy < uh; dy++) {
    if (typeof spec[dy] !== "string") throw new Error(`Part "${label}" row ${dy} must be a string`);
    const row = spec[dy].replace(/\s+/g, "");
    if (row.length !== uw) {
      throw new Error(`Part "${label}" row ${dy} expected width ${uw} (for ${uw}x${uh}), got ${row.length} ("${row}")`);
    }
    for (let dx = 0; dx < uw; dx++) {
      const ch = row[dx];
      const color = paletteMap.get(ch);
      if (!color) {
        throw new Error(`Unknown palette key "${ch}" in part "${label}" at (${dx}, ${dy})`);
      }
      const idx = ((uy + dy) * 64 + (ux + dx)) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
      painted++;
    }
  }
  return painted;
}

function mirrorPart(rgba, srcRect, dstRect) {
  const [sx, sy, sw, sh] = srcRect;
  const [dx, dy] = dstRect;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const srcIdx = ((sy + y) * 64 + (sx + sw - 1 - x)) * 4;
      const dstIdx = ((dy + y) * 64 + (dx + x)) * 4;
      rgba[dstIdx] = rgba[srcIdx];
      rgba[dstIdx + 1] = rgba[srcIdx + 1];
      rgba[dstIdx + 2] = rgba[srcIdx + 2];
      rgba[dstIdx + 3] = rgba[srcIdx + 3];
    }
  }
}

/**
 * Expand a 64x32 legacy skin RGBA buffer into a 64x64 modern buffer by mirroring right arm/leg to left.
 */
export function legacyToModernRgba(legacyRgba) {
  const out = new Uint8Array(64 * 64 * 4);
  out.set(legacyRgba.subarray(0, 64 * 32 * 4), 0);
  const modernBase = getBaseUV("classic", "modern");
  const facePairs = [
    ["front", "front"],
    ["back", "back"],
    ["top", "top"],
    ["bottom", "bottom"],
    ["right", "left"],
    ["left", "right"],
  ];
  for (const limb of ["arm", "leg"]) {
    for (const [rf, lf] of facePairs) {
      mirrorPart(out, modernBase[`right_${limb}_${rf}`], modernBase[`left_${limb}_${lf}`]);
    }
  }
  return out;
}

/**
 * Apply base and overlay part maps onto a 64x64 (modern) or 64x32 (legacy) RGBA Uint8Array (mutates in place).
 */
export function applySkinParts(rgba, { palette = {}, base = {}, overlay = {}, model = "classic", format = "modern", mirrorLimbs = false } = {}) {
  const isLegacy = format === "legacy";
  if (rgba.length !== 64 * (isLegacy ? 32 : 64) * 4) {
    throw new Error(`RGBA buffer does not match ${format} skin dimensions`);
  }
  const paletteMap = buildPaletteMap(palette);
  const baseUV = getBaseUV(model, format);
  const overUV = getOverlayUV(model, format);

  const baseApplied = [];
  const overlayApplied = [];
  let pixelsPainted = 0;

  for (const [part, spec] of Object.entries(base)) {
    const rect = baseUV[part];
    if (!Object.hasOwn(baseUV, part)) {
      throw new Error(`Unknown base part "${part}" for format "${format}". Use get_skin_spec to list valid part names.`);
    }
    pixelsPainted += paintGrid(rgba, rect, spec, paletteMap, `base.${part}`);
    baseApplied.push(part);
  }

  for (const [rawPart, spec] of Object.entries(overlay)) {
    const part = Object.hasOwn(OVERLAY_ALIASES, rawPart) ? OVERLAY_ALIASES[rawPart] : rawPart;
    const rect = overUV[part];
    if (!Object.hasOwn(overUV, part)) {
      throw new Error(`Unknown overlay part "${rawPart}" for format "${format}". Use get_skin_spec to list valid part names.`);
    }
    pixelsPainted += paintGrid(rgba, rect, spec, paletteMap, `overlay.${rawPart}`);
    overlayApplied.push(part);
  }

  if (mirrorLimbs && !isLegacy) {
    const facePairs = [
      ["front", "front"],
      ["back", "back"],
      ["top", "top"],
      ["bottom", "bottom"],
      ["right", "left"],
      ["left", "right"],
    ];
    for (const limb of ["arm", "leg"]) {
      for (const [rf, lf] of facePairs) {
        const rKey = `right_${limb}_${rf}`;
        const lKey = `left_${limb}_${lf}`;
        if (!baseApplied.includes(lKey) && baseApplied.includes(rKey)) {
          mirrorPart(rgba, baseUV[rKey], baseUV[lKey]);
          baseApplied.push(lKey);
        }
        if (!overlayApplied.includes(lKey) && overlayApplied.includes(rKey)) {
          mirrorPart(rgba, overUV[rKey], overUV[lKey]);
          overlayApplied.push(lKey);
        }
      }
    }
  }

  return { baseApplied, overlayApplied, pixelsPainted };
}

const INSPECTION_KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function inspectSkin(rgba, { model, format, layer, parts, includePalette }) {
  const uv = layer === "overlay" ? getOverlayUV(model, format) : getBaseUV(model, format);
  const colors = new Map();
  const grids = {};
  for (const name of parts) {
    const part = layer === "overlay" && Object.hasOwn(OVERLAY_ALIASES, name) ? OVERLAY_ALIASES[name] : name;
    if (!Object.hasOwn(uv, part)) throw new Error(`Unknown ${layer} part "${name}" for format "${format}"`);
    const [x, y, width, height] = uv[part];
    grids[name] = Array.from({ length: height }, (_, dy) =>
      Array.from({ length: width }, (_, dx) => {
        const i = ((y + dy) * 64 + x + dx) * 4;
        const end = i + (rgba[i + 3] === 255 ? 3 : 4);
        const hex = "#" + Buffer.from(rgba.subarray(i, end)).toString("hex");
        if (!colors.has(hex)) colors.set(hex, colors.size);
        return colors.get(hex);
      })
    );
  }
  const indexed = colors.size > INSPECTION_KEYS.length;
  const result = { model, format, layer, encoding: indexed ? "indexed" : "grid", parts: grids };
  if (!indexed) {
    for (const name of Object.keys(grids)) {
      grids[name] = grids[name].map((row) => row.map((i) => INSPECTION_KEYS[i]).join(""));
    }
  }
  if (includePalette) {
    result.palette = indexed ? [...colors.keys()] :
      Object.fromEntries([...colors].map(([hex, i]) => [INSPECTION_KEYS[i], hex]));
  }
  return result;
}

/**
 * Detect whether a 64x64 modern skin RGBA buffer uses "slim" (3px arm) or "classic" (4px arm).
 * Checks the columns that are only used by classic arms (transparent on slim skins).
 */
export function detectSkinModel(rgba, format = "modern") {
  if (format === "legacy" || rgba.length === 64 * 32 * 4) {
    return "classic";
  }
  const hasOpaque = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (rgba[(y * 64 + x) * 4 + 3] > 0) return true;
      }
    }
    return false;
  };
  // On classic skins, arm back faces end at x+4 (columns x+2..x+3 occupy the slim-unused 2px strip).
  // right_arm_back: slim [51,20,3,12], classic [52,20,4,12] -> x=54..55
  // left_arm_back:  slim [43,52,3,12], classic [44,52,4,12] -> x=46..47
  // overlays follow the same +2 strip offset.
  if (
    hasOpaque(54, 20, 2, 12) || // right_arm_back classic tail
    hasOpaque(46, 52, 2, 12) || // left_arm_back classic tail
    hasOpaque(54, 36, 2, 12) || // right_sleeve_back classic tail
    hasOpaque(62, 52, 2, 12) || // left_sleeve_back classic tail
    hasOpaque(50, 16, 2, 4) ||  // right_arm_bottom classic tail
    hasOpaque(42, 48, 2, 4) ||  // left_arm_bottom classic tail
    hasOpaque(50, 32, 2, 4) ||  // right_sleeve_bottom classic tail
    hasOpaque(58, 48, 2, 4)     // left_sleeve_bottom classic tail
  ) {
    return "classic";
  }
  return "slim";
}

function readPixel(rgba, x, y) {
  const i = (y * 64 + x) * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
}

function writePixel(rgba, x, y, c) {
  const i = (y * 64 + x) * 4;
  rgba[i] = c[0];
  rgba[i + 1] = c[1];
  rgba[i + 2] = c[2];
  rgba[i + 3] = c[3];
}

function blendTwoPixels(a, b) {
  const aa = a[3];
  const ba = b[3];
  const outA = Math.round((aa + ba) / 2);
  if (outA === 0) return [0, 0, 0, 0];
  const weightSum = aa + ba;
  return [
    Math.round((a[0] * aa + b[0] * ba) / weightSum),
    Math.round((a[1] * aa + b[1] * ba) / weightSum),
    Math.round((a[2] * aa + b[2] * ba) / weightSum),
    outA,
  ];
}

function copyRect(src, srcRect, dst, dstRect) {
  const [sx, sy, sw, sh] = srcRect;
  const [dx, dy] = dstRect;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      writePixel(dst, dx + x, dy + y, readPixel(src, sx + x, sy + y));
    }
  }
}

function clearRect(rgba, rect) {
  const [rx, ry, rw, rh] = rect;
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      writePixel(rgba, x, y, [0, 0, 0, 0]);
    }
  }
}

/**
 * Resample a face row from 3px->4px (slim->classic) or 4px->3px (classic->slim).
 */
function resampleArmRow(row, srcW, dstW, strategy, isOuterLeft) {
  const mode = strategy === "auto" ? "center" : strategy;

  if (srcW === 3 && dstW === 4) {
    if (mode === "blend") {
      return [row[0], row[1], blendTwoPixels(row[1], row[2]), row[2]];
    }
    if (mode === "edge") {
      // Duplicate the outer edge pixel so the inner seam stays flush with the torso
      return isOuterLeft
        ? [row[0], row[0], row[1], row[2]]
        : [row[0], row[1], row[2], row[2]];
    }
    // center (default): duplicate middle column to preserve both outer and inner outlines
    return [row[0], row[1], row[1], row[2]];
  }

  if (srcW === 4 && dstW === 3) {
    if (mode === "blend") {
      return [row[0], blendTwoPixels(row[1], row[2]), row[3]];
    }
    if (mode === "edge") {
      // Drop the outer edge pixel so the inner seam stays flush with the torso
      return isOuterLeft
        ? [row[1], row[2], row[3]]
        : [row[0], row[1], row[2]];
    }
    // center (default): drop the inner-side middle column to keep both borders aligned front/back
    return isOuterLeft
      ? [row[0], row[1], row[3]]
      : [row[0], row[2], row[3]];
  }

  return row;
}

/**
 * Convert a Minecraft skin RGBA buffer between classic (4px arms) and slim (3px arms).
 * Automatically expands legacy 64x32 skins to modern 64x64 when converting to slim.
 */
export function convertSkinModel(srcRgba, {
  sourceModel = "auto",
  targetModel,
  format = "modern",
  strategy = "auto",
} = {}) {
  if (targetModel !== "classic" && targetModel !== "slim") {
    throw new Error(`Invalid target_model "${targetModel}": expected "classic" or "slim"`);
  }
  if (!["auto", "center", "blend", "edge"].includes(strategy)) {
    throw new Error(`Invalid strategy "${strategy}": expected "auto", "center", "blend", or "edge"`);
  }

  let effectiveFormat = format;
  let working = srcRgba;

  const isLegacy = format === "legacy" || srcRgba.length === 64 * 32 * 4;
  if (!["auto", "classic", "slim"].includes(sourceModel)) {
    throw new Error(`Invalid source_model "${sourceModel}": expected "auto", "classic", or "slim"`);
  }
  if (isLegacy) {
    if (sourceModel === "slim") throw new Error("A 64x32 legacy skin always uses the classic model");
    if (targetModel === "classic") {
      return {
        rgba: new Uint8Array(srcRgba),
        sourceModel: "classic",
        targetModel: "classic",
        format: "legacy",
        strategy,
        converted: false,
      };
    }
    // Slim only exists in 64x64 modern format; expand legacy first.
    working = legacyToModernRgba(srcRgba);
    effectiveFormat = "modern";
  }

  const detected = isLegacy ? "classic" :
    sourceModel === "auto" ? detectSkinModel(srcRgba, format) : sourceModel;

  if (detected === targetModel) {
    return {
      rgba: new Uint8Array(working),
      sourceModel: detected,
      targetModel,
      format: effectiveFormat,
      strategy,
      converted: false,
    };
  }

  const srcBase = getBaseUV(detected, "modern");
  const dstBase = getBaseUV(targetModel, "modern");
  const srcOver = getOverlayUV(detected, "modern");
  const dstOver = getOverlayUV(targetModel, "modern");
  const out = new Uint8Array(working);

  // Clear the full 16x16 classic bounding box area for each arm group so no stale tail pixels remain.
  const armGroups = [
    { prefix: "right_arm", srcMap: srcBase, dstMap: dstBase, box: [40, 16, 16, 16] },
    { prefix: "left_arm",  srcMap: srcBase, dstMap: dstBase, box: [32, 48, 16, 16] },
    { prefix: "right_arm", srcMap: srcOver, dstMap: dstOver, box: [40, 32, 16, 16] },
    { prefix: "left_arm",  srcMap: srcOver, dstMap: dstOver, box: [48, 48, 16, 16] },
  ];

  // Outer side in UV x=0 depends on limb and face orientation.
  const outerLeftMap = {
    right_arm_front: true,
    right_arm_back: false,
    right_arm_top: true,
    right_arm_bottom: true,
    left_arm_front: false,
    left_arm_back: true,
    left_arm_top: false,
    left_arm_bottom: false,
  };

  for (const { prefix, srcMap, dstMap, box } of armGroups) {
    clearRect(out, box);

    // Side faces have width 4 in both classic and slim; copy directly to updated UV coordinates.
    for (const face of ["right", "left"]) {
      const key = `${prefix}_${face}`;
      copyRect(working, srcMap[key], out, dstMap[key]);
    }

    // Front/back/top/bottom change width between 3px and 4px.
    for (const face of ["front", "back", "top", "bottom"]) {
      const key = `${prefix}_${face}`;
      const [sx, sy, sw, sh] = srcMap[key];
      const [dx, dy, dw] = dstMap[key];
      const isOuterLeft = outerLeftMap[key];
      for (let y = 0; y < sh; y++) {
        const row = [];
        for (let x = 0; x < sw; x++) {
          row.push(readPixel(working, sx + x, sy + y));
        }
        const resampled = resampleArmRow(row, sw, dw, strategy, isOuterLeft);
        for (let x = 0; x < dw; x++) {
          writePixel(out, dx + x, dy + y, resampled[x]);
        }
      }
    }
  }

  return {
    rgba: out,
    sourceModel: detected,
    targetModel,
    format: effectiveFormat,
    strategy,
    converted: true,
  };
}

export function getSkinSpec(model = "classic", format = "modern", { includeUv = false } = {}) {
  const isLegacy = format === "legacy";
  const effectiveModel = isLegacy ? "classic" : model;
  const armW = effectiveModel === "slim" ? 3 : 4;
  const baseUV = getBaseUV(effectiveModel, format);
  const overUV = getOverlayUV(effectiveModel, format);

  const notes = [
    "palette: 1-char key -> #RRGGBB/#RRGGBBAA/[r,g,b,a]. '.'/'_' = transparent.",
    "part value: row string array | single key/hex (solid fill) | sparse row map {'rowIdx':'rowStr'} ('.'/'_' keeps existing pixel).",
  ];
  if (isLegacy) {
    notes.push("legacy 64x32: classic 4px arms; left limbs auto-mirrored by game; overlay = hat(head_*) only.");
  } else {
    notes.push("mirror_limbs:true mirrors right_arm/leg to unspecified left faces. overlay aliases: hat_*, jacket_*, right/left_sleeve_*, right/left_pants_*.");
  }

  if (includeUv) {
    const formatDims = (map) => {
      const out = {};
      for (const [k, [x, y, w, h]] of Object.entries(map)) {
        out[k] = [x, y, w, h];
      }
      return out;
    };
    return {
      model: effectiveModel,
      format,
      size: isLegacy ? [64, 32] : [64, 64],
      arm_w: armW,
      notes,
      uv_format: "[x,y,w,h]",
      base: formatDims(baseUV),
      overlay: formatDims(overUV),
    };
  }

  // Compact grouped dimensions (omits internal UV coords to save tokens)
  const armFaces = `${armW}x12(front/back) 4x12(left/right) ${armW}x4(top/bottom)`;
  const legFaces = "4x12(front/back/left/right) 4x4(top/bottom)";
  const headFaces = "8x8(top/bottom/front/back/left/right)";
  const bodyFaces = "8x12(front/back) 4x12(left/right) 8x4(top/bottom)";

  const dims = isLegacy
    ? { head: headFaces, body: bodyFaces, right_arm: armFaces, right_leg: legFaces }
    : { head: headFaces, body: bodyFaces, right_arm: armFaces, left_arm: armFaces, right_leg: legFaces, left_leg: legFaces };

  return {
    model: effectiveModel,
    format,
    size: isLegacy ? [64, 32] : [64, 64],
    arm_w: armW,
    dims,
    overlay_groups: isLegacy ? ["hat(head_*)"] : ["hat(head_*)", "jacket(body_*)", "right_sleeve(right_arm_*)", "left_sleeve(left_arm_*)", "right_pants(right_leg_*)", "left_pants(left_leg_*)"],
    notes,
  };
}
