import { getBaseUV, getOverlayUV, legacyToModernRgba } from "./uv.mjs";

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function getBoxes(model = "classic") {
  const armW = model === "slim" ? 3 : 4;
  return [
    ["head",       -4, 4,         24, 32, -4, 4, 0.5],
    ["body",       -4, 4,         12, 24, -2, 2, 0.25],
    ["right_arm",  -4 - armW, -4, 12, 24, -2, 2, 0.25],
    ["left_arm",    4, 4 + armW,  12, 24, -2, 2, 0.25],
    ["right_leg",  -4, 0,          0, 12, -2, 2, 0.25],
    ["left_leg",    0, 4,          0, 12, -2, 2, 0.25],
  ];
}

function faceQuads(x0, x1, y0, y1, z0, z1) {
  return {
    front:  [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]],
    back:   [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]],
    right:  [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]],
    left:   [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]],
    top:    [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
    bottom: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]],
  };
}

/**
 * Render a single orthographic 3D view of a 64x64 (modern) or 64x32 (legacy) Minecraft skin texture.
 */
export function renderView(texRgba, {
  model = "classic",
  format = "modern",
  yaw = 28,
  pitch = 10,
  width = 240,
  height = 360,
  scale = 9.0,
  bg = [24, 26, 32, 255],
  ss = 2,
} = {}) {
  const isLegacy = format === "legacy" || texRgba.length === 64 * 32 * 4;
  const effectiveModel = isLegacy ? "classic" : model;
  const renderTex = isLegacy ? legacyToModernRgba(texRgba) : texRgba;
  const baseUV = getBaseUV(effectiveModel, "modern");
  const overUV = isLegacy ? getOverlayUV("classic", "legacy") : getOverlayUV(effectiveModel, "modern");
  const boxes = getBoxes(effectiveModel);

  const ys = (yaw * Math.PI) / 180;
  const ps = (pitch * Math.PI) / 180;
  const camDir = [Math.sin(ys) * Math.cos(ps), Math.sin(ps), Math.cos(ys) * Math.cos(ps)];
  const up = [0, 1, 0];
  const rAxis = norm(cross(up, camDir));
  const uAxis = cross(camDir, rAxis);
  const light = norm([-0.35, 0.72, 0.60]);

  const W = width * ss;
  const H = height * ss;
  const buf = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    buf[i * 4] = bg[0];
    buf[i * 4 + 1] = bg[1];
    buf[i * 4 + 2] = bg[2];
    buf[i * 4 + 3] = bg[3];
  }

  const cx = W / 2;
  const cy = H / 2;
  const target = [0, 16, 0];

  const project = (p) => {
    const q = sub(p, target);
    return [cx + dot(q, rAxis) * scale * ss, cy - dot(q, uAxis) * scale * ss];
  };

  // Sort body parts back-to-front by center depth; draw base then overlay for each box.
  const items = [];
  for (const [name, x0, x1, y0, y1, z0, z1, inf] of boxes) {
    for (let layer = 0; layer <= 1; layer++) {
      const g = layer === 1 ? inf : 0;
      const bx = [x0 - g, x1 + g, y0 - g, y1 + g, z0 - g, z1 + g];
      const center = [(bx[0] + bx[1]) / 2, (bx[2] + bx[3]) / 2, (bx[4] + bx[5]) / 2];
      items.push({ depth: dot(center, camDir), layer, name, bx });
    }
  }
  items.sort((a, b) => (a.depth - b.depth) || (a.layer - b.layer));

  for (const { layer, name, bx } of items) {
    const quads = faceQuads(...bx);
    for (const [fname, quad] of Object.entries(quads)) {
      const [p00, p10, , p01] = quad;
      const n = norm(cross(sub(p01, p00), sub(p10, p00)));
      if (dot(n, camDir) <= 1e-6) continue;

      const uv = (layer === 0 ? baseUV : overUV)[`${name}_${fname}`];
      if (!uv) continue;
      const [ux, uy, uw, uh] = uv;

      const s00 = project(p00);
      const s10 = project(p10);
      const s01 = project(p01);
      const A = [s10[0] - s00[0], s10[1] - s00[1]];
      const B = [s01[0] - s00[0], s01[1] - s00[1]];
      const det = A[0] * B[1] - A[1] * B[0];
      if (Math.abs(det) < 1e-9) continue;

      const s11 = project(quad[2]);
      const minX = Math.max(0, Math.floor(Math.min(s00[0], s10[0], s11[0], s01[0])));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(s00[0], s10[0], s11[0], s01[0])));
      const minY = Math.max(0, Math.floor(Math.min(s00[1], s10[1], s11[1], s01[1])));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(s00[1], s10[1], s11[1], s01[1])));
      const shade = 0.85 + 0.22 * Math.max(0, dot(n, light));

      for (let py = minY; py <= maxY; py++) {
        const dy = py + 0.5 - s00[1];
        for (let px = minX; px <= maxX; px++) {
          const dx = px + 0.5 - s00[0];
          const uu = (dx * B[1] - dy * B[0]) / det;
          const vv = (A[0] * dy - A[1] * dx) / det;
          if (uu < -0.01 || uu > 1.01 || vv < -0.01 || vv > 1.01) continue;

          const tx = Math.min(uw - 1, Math.max(0, Math.floor(uu * uw))) + ux;
          const ty = Math.min(uh - 1, Math.max(0, Math.floor(vv * uh))) + uy;
          const tIdx = (ty * 64 + tx) * 4;
          const a = renderTex[tIdx + 3] / 255;
          if (a <= 0.001) continue;

          const r = Math.min(255, renderTex[tIdx] * shade);
          const g = Math.min(255, renderTex[tIdx + 1] * shade);
          const b = Math.min(255, renderTex[tIdx + 2] * shade);

          const pIdx = (py * W + px) * 4;
          const inv = 1 - a;
          buf[pIdx] = buf[pIdx] * inv + r * a;
          buf[pIdx + 1] = buf[pIdx + 1] * inv + g * a;
          buf[pIdx + 2] = buf[pIdx + 2] * inv + b * a;
          buf[pIdx + 3] = 255;
        }
      }
    }
  }

  // Box-filter downsample ss x ss -> width x height
  const out = new Uint8Array(width * height * 4);
  const invCount = 1 / (ss * ss);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const i = ((y * ss + sy) * W + (x * ss + sx)) * 4;
          r += buf[i];
          g += buf[i + 1];
          b += buf[i + 2];
          a += buf[i + 3];
        }
      }
      const o = (y * width + x) * 4;
      out[o] = Math.round(r * invCount);
      out[o + 1] = Math.round(g * invCount);
      out[o + 2] = Math.round(b * invCount);
      out[o + 3] = Math.round(a * invCount);
    }
  }
  return { width, height, rgba: out };
}

/**
 * Render a 4-view horizontal preview sheet: Front, 3/4 Front-Left, Back, 3/4 Back-Right.
 */
export function renderPreviewSheet(texRgba, { model = "classic", format = "modern", bg = [24, 26, 32, 255], quality = "standard" } = {}) {
  const allAngles = [
    { yaw: 0, pitch: 4 },
    { yaw: 34, pitch: 12 },
    { yaw: 180, pitch: 4 },
    { yaw: -146, pitch: 12 },
  ];
  const angles = quality === "fast" ? [allAngles[1], allAngles[3]] : allAngles;
  const resolution = quality === "high" ? 2 : 1;
  const vw = 220 * resolution;
  const vh = 340 * resolution;
  const renderTex = format === "legacy" || texRgba.length === 64 * 32 * 4
    ? legacyToModernRgba(texRgba) : texRgba;
  const totalW = vw * angles.length;
  const sheet = new Uint8Array(totalW * vh * 4);
  for (const [i, angle] of angles.entries()) {
    const { rgba } = renderView(renderTex, {
      model: renderTex === texRgba ? model : "classic",
      ...angle, width: vw, height: vh, scale: 8.6 * resolution, bg,
      ss: quality === "fast" ? 1 : 2,
    });
    const xOff = i * vw;
    for (let y = 0; y < vh; y++) {
      const srcStart = y * vw * 4;
      const dstStart = (y * totalW + xOff) * 4;
      sheet.set(rgba.subarray(srcStart, srcStart + vw * 4), dstStart);
    }
  }
  return { width: totalW, height: vh, rgba: sheet };
}
