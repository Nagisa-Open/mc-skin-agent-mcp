#!/usr/bin/env node
/**
 * t3-mc-skin-mcp: Zero-dependency Minecraft 64x64 Skin MCP server for T3 Code.
 * Uses compact palette + ASCII grid input, single-call generation, full overlay + slim/classic support,
 * and built-in orthographic 3D preview rendering.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
import { decodePng, encodePng, upscaleNearest } from "./png.mjs";
import { applySkinParts, convertSkinModel, getSkinSpec } from "./uv.mjs";
import { renderPreviewSheet } from "./preview.mjs";

const SERVER_NAME = "t3-mc-skin";
const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL = "2025-03-26";
const SUPPORTED_PROTOCOLS = new Set(["2025-03-26", "2024-11-05"]);

const TOOLS = [
  {
    name: "get_skin_spec",
    description:
      "Return compact skin part dimensions and input rules for modern 64x64 (classic/slim) or legacy 64x32 (Java 1.7-). Set include_uv:true only if raw [x,y,w,h] UV coordinates are needed.",
    inputSchema: {
      type: "object",
      properties: {
        model: {
          type: "string",
          enum: ["classic", "slim"],
          default: "classic",
        },
        format: {
          type: "string",
          enum: ["modern", "legacy"],
          default: "modern",
        },
        include_uv: {
          type: "boolean",
          default: false,
          description: "Include raw [x,y,w,h] UV coordinates (increases output tokens).",
        },
      },
    },
  },
  {
    name: "create_skin",
    description:
      "Generate a complete 64x64 Minecraft skin PNG in a single call using a compact palette + ASCII grid format. Supports base layer, overlay layer (hat/jacket/sleeves/pants), classic or slim arms, optional limb mirroring, and automatic 4-angle 3D preview PNG generation.",
    inputSchema: {
      type: "object",
      required: ["palette", "base"],
      properties: {
        palette: {
          type: "object",
          description:
            "Map of single-char keys to colors (#RGB, #RRGGBB, #RRGGBBAA, 'transparent', or [r,g,b,a]). '.' and '_' default to transparent.",
          additionalProperties: true,
        },
        base: {
          type: "object",
          description:
            "Part map -> row string array, single color key/hex (solid fill), or sparse row map {'rowIdx':'rowStr'} ('.'/'_' keeps existing pixel).",
          additionalProperties: true,
        },
        overlay: {
          type: "object",
          description:
            "Optional overlay map (same formats as base; sparse row map recommended for small details). Aliases: hat_*, jacket_*, right/left_sleeve_*, right/left_pants_*.",
          additionalProperties: true,
        },
        model: {
          type: "string",
          enum: ["classic", "slim"],
          default: "classic",
        },
        format: {
          type: "string",
          enum: ["modern", "legacy"],
          default: "modern",
          description: "Skin format: modern (64x64, Java 1.8+) or legacy (64x32, Java 1.7 and earlier).",
        },
        mirror_limbs: {
          type: "boolean",
          default: false,
          description: "Mirror right_arm/right_leg to any unspecified left_arm/left_leg faces.",
        },
        output_path: {
          type: "string",
          description: "Optional output PNG path. Defaults to ./output/skin_<id>.png.",
        },
        preview: {
          type: "boolean",
          default: true,
          description: "Also write a 4-angle orthographic 3D preview PNG next to the skin.",
        },
        uv_sheet: {
          type: "boolean",
          default: false,
          description: "Also write an upscaled 512x512 nearest-neighbor UV texture sheet.",
        },
      },
    },
  },
  {
    name: "edit_skin",
    description:
      "Patch specific base or overlay parts on an existing 64x64 Minecraft skin PNG using the same compact palette + ASCII grid format, and optionally re-render the 3D preview.",
    inputSchema: {
      type: "object",
      required: ["input_path", "palette"],
      properties: {
        input_path: { type: "string", description: "Path to an existing 64x64 PNG skin." },
        output_path: { type: "string", description: "Optional output PNG path. Defaults to overwriting input_path." },
        palette: { type: "object", additionalProperties: true },
        base: { type: "object", additionalProperties: true },
        overlay: { type: "object", additionalProperties: true },
        model: { type: "string", enum: ["classic", "slim"], default: "classic" },
        format: { type: "string", enum: ["modern", "legacy"], description: "Optional override; auto-detected from PNG height (32=legacy, 64=modern)." },
        mirror_limbs: { type: "boolean", default: false },
        preview: { type: "boolean", default: true },
      },
    },
  },
  {
    name: "render_skin_preview",
    description:
      "Render a 4-angle orthographic 3D preview PNG (front, 3/4 front, back, 3/4 back) for any existing 64x64 Minecraft skin PNG.",
    inputSchema: {
      type: "object",
      required: ["input_path"],
      properties: {
        input_path: { type: "string", description: "Path to an existing 64x64 PNG skin." },
        output_path: { type: "string", description: "Optional preview PNG path." },
        model: { type: "string", enum: ["classic", "slim"], default: "classic" },
      },
    },
  },
  {
    name: "convert_skin_model",
    description:
      "Convert an existing Minecraft skin PNG between classic (4px arms) and slim (3px arms), including auto-detection and optional column interpolation/duplication. Legacy 64x32 skins are expanded to 64x64 when converting to slim.",
    inputSchema: {
      type: "object",
      required: ["input_path", "target_model"],
      properties: {
        input_path: { type: "string", description: "Path to an existing 64x64 or 64x32 PNG skin." },
        output_path: { type: "string", description: "Optional output PNG path. Defaults to <input>_<target_model>.png." },
        target_model: { type: "string", enum: ["classic", "slim"], description: "Target arm model." },
        source_model: { type: "string", enum: ["auto", "classic", "slim"], default: "auto", description: "Source arm model (auto detects from classic-only UV tail columns)." },
        strategy: {
          type: "string",
          enum: ["auto", "center", "blend", "edge"],
          default: "auto",
          description: "Resampling strategy: center (keeps both borders), blend (averages middle pixels with premultiplied alpha), edge (duplicates/drops outer column).",
        },
        preview: { type: "boolean", default: true, description: "Also write a 4-angle orthographic 3D preview PNG next to the converted skin." },
      },
    },
  },
];

function ensureParentDir(filePath) {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function defaultSkinPath() {
  const id = randomBytes(4).toString("hex");
  return resolve(process.cwd(), "output", `skin_${id}.png`);
}

function siblingPath(pngPath, suffix) {
  if (pngPath.toLowerCase().endsWith(".png")) {
    return pngPath.slice(0, -4) + suffix + ".png";
  }
  return pngPath + suffix + ".png";
}

function handleToolCall(name, args = {}) {
  const t0 = performance.now();

  if (name === "get_skin_spec") {
    const format = args.format === "legacy" ? "legacy" : "modern";
    const model = args.model === "slim" ? "slim" : "classic";
    return getSkinSpec(model, format, { includeUv: Boolean(args.include_uv) });
  }

  if (name === "create_skin") {
    const format = args.format === "legacy" ? "legacy" : "modern";
    const isLegacy = format === "legacy";
    const texH = isLegacy ? 32 : 64;
    const model = !isLegacy && args.model === "slim" ? "slim" : "classic";
    const mirrorLimbs = Boolean(args.mirror_limbs);
    const outPath = args.output_path ? resolve(args.output_path) : defaultSkinPath();
    const rgba = new Uint8Array(64 * texH * 4);

    const stats = applySkinParts(rgba, {
      palette: args.palette ?? {},
      base: args.base ?? {},
      overlay: args.overlay ?? {},
      model,
      format,
      mirrorLimbs,
    });

    ensureParentDir(outPath);
    writeFileSync(outPath, encodePng(64, texH, rgba));

    const result = {
      skin_path: outPath,
      model,
      format,
      texture_size: [64, texH],
      base_parts_count: stats.baseApplied.length,
      overlay_parts_count: stats.overlayApplied.length,
      pixels_painted: stats.pixelsPainted,
    };

    if (args.preview !== false) {
      const previewPath = siblingPath(outPath, "_preview");
      const sheet = renderPreviewSheet(rgba, { model, format });
      writeFileSync(previewPath, encodePng(sheet.width, sheet.height, sheet.rgba));
      result.preview_path = previewPath;
    }

    if (args.uv_sheet === true) {
      const uvPath = siblingPath(outPath, "_uv");
      const up = upscaleNearest(64, texH, rgba, 8);
      writeFileSync(uvPath, encodePng(up.width, up.height, up.rgba));
      result.uv_sheet_path = uvPath;
    }

    result.elapsed_ms = Math.round((performance.now() - t0) * 100) / 100;
    return result;
  }

  if (name === "edit_skin") {
    const inputPath = resolve(args.input_path);
    const outPath = args.output_path ? resolve(args.output_path) : inputPath;
    const decoded = decodePng(readFileSync(inputPath));
    if (decoded.width !== 64 || (decoded.height !== 64 && decoded.height !== 32)) {
      throw new Error(`Expected 64x64 or 64x32 skin PNG, got ${decoded.width}x${decoded.height}`);
    }
    const format = args.format === "legacy" || args.format === "modern"
      ? args.format
      : decoded.height === 32 ? "legacy" : "modern";
    const isLegacy = format === "legacy";
    const model = !isLegacy && args.model === "slim" ? "slim" : "classic";

    const stats = applySkinParts(decoded.rgba, {
      palette: args.palette ?? {},
      base: args.base ?? {},
      overlay: args.overlay ?? {},
      model,
      format,
      mirrorLimbs: Boolean(args.mirror_limbs),
    });

    ensureParentDir(outPath);
    writeFileSync(outPath, encodePng(decoded.width, decoded.height, decoded.rgba));

    const result = {
      skin_path: outPath,
      model,
      format,
      texture_size: [decoded.width, decoded.height],
      base_parts_updated: stats.baseApplied,
      overlay_parts_updated: stats.overlayApplied,
      pixels_painted: stats.pixelsPainted,
    };

    if (args.preview !== false) {
      const previewPath = siblingPath(outPath, "_preview");
      const sheet = renderPreviewSheet(decoded.rgba, { model, format });
      writeFileSync(previewPath, encodePng(sheet.width, sheet.height, sheet.rgba));
      result.preview_path = previewPath;
    }

    result.elapsed_ms = Math.round((performance.now() - t0) * 100) / 100;
    return result;
  }

  if (name === "render_skin_preview") {
    const inputPath = resolve(args.input_path);
    const outPath = args.output_path ? resolve(args.output_path) : siblingPath(inputPath, "_preview");
    const decoded = decodePng(readFileSync(inputPath));
    if (decoded.width !== 64 || (decoded.height !== 64 && decoded.height !== 32)) {
      throw new Error(`Expected 64x64 or 64x32 skin PNG, got ${decoded.width}x${decoded.height}`);
    }
    const format = decoded.height === 32 ? "legacy" : "modern";
    const model = format === "legacy" ? "classic" : (args.model === "slim" ? "slim" : "classic");
    const sheet = renderPreviewSheet(decoded.rgba, { model, format });
    ensureParentDir(outPath);
    writeFileSync(outPath, encodePng(sheet.width, sheet.height, sheet.rgba));
    return {
      skin_path: inputPath,
      preview_path: outPath,
      model,
      format,
      elapsed_ms: Math.round((performance.now() - t0) * 100) / 100,
    };
  }

  if (name === "convert_skin_model") {
    const inputPath = resolve(args.input_path);
    const targetModel = args.target_model;
    const sourceModel = args.source_model ?? "auto";
    const strategy = args.strategy ?? "auto";
    const decoded = decodePng(readFileSync(inputPath));
    if (decoded.width !== 64 || (decoded.height !== 64 && decoded.height !== 32)) {
      throw new Error(`Expected 64x64 or 64x32 skin PNG, got ${decoded.width}x${decoded.height}`);
    }
    const inFormat = decoded.height === 32 ? "legacy" : "modern";
    const conv = convertSkinModel(decoded.rgba, {
      sourceModel,
      targetModel,
      format: inFormat,
      strategy,
    });
    const outPath = args.output_path ? resolve(args.output_path) : siblingPath(inputPath, `_${targetModel}`);
    const outH = conv.format === "legacy" ? 32 : 64;
    ensureParentDir(outPath);
    writeFileSync(outPath, encodePng(64, outH, conv.rgba));

    const result = {
      skin_path: outPath,
      source_model: conv.sourceModel,
      target_model: conv.targetModel,
      format: conv.format,
      texture_size: [64, outH],
      strategy: conv.strategy,
      converted: conv.converted,
    };

    if (args.preview !== false) {
      const previewPath = siblingPath(outPath, "_preview");
      const sheet = renderPreviewSheet(conv.rgba, { model: conv.targetModel, format: conv.format });
      writeFileSync(previewPath, encodePng(sheet.width, sheet.height, sheet.rgba));
      result.preview_path = previewPath;
    }

    result.elapsed_ms = Math.round((performance.now() - t0) * 100) / 100;
    return result;
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function handleMessage(msg) {
  const { id, method, params } = msg;

  // Notifications have no id
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === "initialize") {
      const requested = params?.protocolVersion;
      const protocolVersion =
        typeof requested === "string" && SUPPORTED_PROTOCOLS.has(requested)
          ? requested
          : DEFAULT_PROTOCOL;
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        },
      });
      return;
    }

    if (method === "ping") {
      send({ jsonrpc: "2.0", id, result: {} });
      return;
    }

    if (method === "tools/list") {
      send({
        jsonrpc: "2.0",
        id,
        result: { tools: TOOLS },
      });
      return;
    }

    if (method === "tools/call") {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};
      if (typeof toolName !== "string" || !toolArgs || typeof toolArgs !== "object" || Array.isArray(toolArgs)) {
        send({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Invalid params: expected { name: string, arguments?: object }" },
        });
        return;
      }
      try {
        const data = handleToolCall(toolName, toolArgs);
        send({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(data) }],
          },
        });
      } catch (err) {
        send({
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: err?.message || String(err) }],
          },
        });
      }
      return;
    }

    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: err?.message || String(err) },
    });
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: `Parse error: ${err?.message || String(err)}` },
    });
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || typeof parsed.method !== "string") {
    send({
      jsonrpc: "2.0",
      id: parsed && typeof parsed === "object" && "id" in parsed ? parsed.id : null,
      error: { code: -32600, message: "Invalid Request" },
    });
    return;
  }
  handleMessage(parsed);
});
