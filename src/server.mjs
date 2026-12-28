#!/usr/bin/env node
/**
 * Zero-dependency Minecraft skin MCP server.
 * Uses compact palette + ASCII grid input, single-call generation, full overlay + slim/classic support,
 * and built-in orthographic 3D preview rendering.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
import { encodePng, upscaleNearest } from "./png.mjs";
import { applyHumanEyes, applySkinParts, convertSkinModel, detectSkinModel, getBaseUV, getSkinSpec, inspectSkin } from "./uv.mjs";
import { renderPreviewSheet } from "./preview.mjs";
import { loadSkin, saveImages, siblingPath } from "./skin-files.mjs";
import { CHARACTER_TYPES, getCreationGuide } from "./creation-guide.mjs";

const { name: SERVER_NAME, version: SERVER_VERSION } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const DEFAULT_PROTOCOL = "2025-03-26";
const SUPPORTED_PROTOCOLS = new Set(["2025-03-26", "2024-11-05"]);

const CREATION_GUIDE = [
  "For new skins, read the user's references and choose the subject type. Call get_skin_creation_guide with that type before drawing. Ask once in the user's language about unresolved choices, with concrete options, and wait unless they delegated the choice.",
  "When pixel styling is unclear and web access is allowed, use the guide's visual search terms to view 1–2 relevant skins on NameMC or Planet Minecraft. Never upload user images. Learn techniques without copying textures.",
  "Plan the subject's distinctive features across front, sides and back. Use overlays for depth and mirror only matching limbs. Use human eye templates only for human faces.",
  "Check the four-view preview before delivery. Use inspect_skin on specific faces and sparse edit_skin patches for corrections.",
].join(" ");

const inputPathSchema = { type: "string", description: "Path to a 64x64 or 64x32 PNG skin." };
const characterTypeSchema = {
  type: "string", enum: CHARACTER_TYPES, default: "auto",
  description: "Subject type. For auto, the client interprets the reference and selects a type.",
};
const autoModelSchema = {
  type: "string", enum: ["auto", "classic", "slim"], default: "auto",
  description: "Infer arm width from the PNG alpha channel, or specify the known model.",
};
const outputOptions = {
  overwrite: { type: "boolean", default: false, description: "Allow replacing existing output files." },
  preview_quality: {
    type: "string", enum: ["off", "fast", "standard", "high"], default: "standard",
    description: "Off, two views at 1x sampling, four views at 2x sampling, or four views at double resolution.",
  },
};

const TOOLS = [
  {
    name: "get_skin_creation_guide",
    description: "Get subject-specific questions, reference search terms and preview checks before designing a skin.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: { character_type: characterTypeSchema },
    },
  },
  {
    name: "get_skin_spec",
    description:
      "Return compact skin part dimensions and input rules for modern 64x64 (classic/slim) or legacy 64x32 (Java 1.7-). Set include_uv:true only if raw [x,y,w,h] UV coordinates are needed.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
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
      "Create a skin PNG from palette + grids. Use get_skin_creation_guide for the subject type before drawing.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["palette", "base"],
      properties: {
        ...outputOptions,
        character_type: characterTypeSchema,
        face_template: {
          type: "object",
          description: 'Optional human eye layout. Set style to "human_standard". Colors white, iris_upper, iris_lower and eyelash are optional. Paints eyes over base.head_front before the overlay.',
          required: ["style"],
          properties: {
            style: { type: "string", enum: ["human_standard"] },
            white: { type: "string" }, iris_upper: { type: "string" },
            iris_lower: { type: "string" }, eyelash: { type: "string" },
          },
          additionalProperties: false,
        },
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
      "Patch specific base or overlay parts on an existing 64x64 or 64x32 Minecraft skin PNG using the same compact palette + ASCII grid format, and optionally re-render the 3D preview.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["input_path", "palette"],
      properties: {
        ...outputOptions,
        input_path: inputPathSchema,
        output_path: { type: "string", description: "Optional output PNG path. Omit to edit the input file in place." },
        palette: { type: "object", additionalProperties: true },
        base: { type: "object", additionalProperties: true },
        overlay: { type: "object", additionalProperties: true },
        model: autoModelSchema,
        format: { type: "string", enum: ["modern", "legacy"], description: "Optional assertion that must match the PNG height (32=legacy, 64=modern)." },
        mirror_limbs: { type: "boolean", default: false },
        preview: { type: "boolean", default: true },
      },
    },
  },
  {
    name: "render_skin_preview",
    description:
      "Render a 4-angle orthographic 3D preview PNG (front, 3/4 front, back, 3/4 back) for any existing 64x64 or 64x32 Minecraft skin PNG.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["input_path"],
      properties: {
        ...outputOptions,
        input_path: inputPathSchema,
        output_path: { type: "string", description: "Optional preview PNG path." },
        model: autoModelSchema,
      },
    },
  },
  {
    name: "convert_skin_model",
    description:
      "Convert an existing Minecraft skin PNG between classic (4px arms) and slim (3px arms), including auto-detection and optional column interpolation/duplication. Legacy 64x32 skins are expanded to 64x64 when converting to slim.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["input_path", "target_model"],
      properties: {
        ...outputOptions,
        input_path: inputPathSchema,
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
  {
    name: "inspect_skin",
    description: "Read selected faces of an existing skin as a compact palette and pixel grids. Use canonical face names or overlay aliases.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["input_path", "parts"],
      properties: {
        input_path: inputPathSchema,
        model: autoModelSchema,
        layer: { type: "string", enum: ["base", "overlay"], default: "base" },
        parts: { type: "array", minItems: 1, maxItems: 36, uniqueItems: true, items: { type: "string" } },
        include_palette: { type: "boolean", default: true },
      },
    },
  },
];

function validType(value, type) {
  if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "array") return Array.isArray(value);
  return typeof value === type;
}

function validateToolArgs(name, args) {
  const tool = TOOLS.find((entry) => entry.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  const { required = [], properties } = tool.inputSchema;
  for (const key of required) {
    if (!Object.hasOwn(args, key)) throw new Error(`Missing required argument: ${key}`);
  }
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key)) throw new Error(`Unknown argument: ${key}`);
    const rule = properties[key];
    if (!validType(value, rule.type)) throw new Error(`${key} must be of type ${rule.type}`);
    if (rule.enum && !rule.enum.includes(value)) throw new Error(`${key} must be one of: ${rule.enum.join(", ")}`);
    if ((key === "input_path" || key === "output_path") && !value.trim()) {
      throw new Error(`${key} must be a nonempty path`);
    }
    if (rule.type === "array" && (
      value.length < rule.minItems || value.length > rule.maxItems ||
      new Set(value).size !== value.length || !value.every((item) => validType(item, rule.items.type))
    )) {
      throw new Error(`${key} must contain ${rule.minItems} to ${rule.maxItems} distinct ${rule.items.type} values`);
    }
  }
}

function inputModel(skin, model = "auto") {
  if (skin.format === "legacy") return "classic";
  return model === "auto" ? detectSkinModel(skin.rgba, skin.format) : model;
}

function addPreview(images, result, path, rgba, args) {
  const quality = args.preview_quality ?? "standard";
  if (args.preview === false || quality === "off") return;
  const { width, height, rgba: pixels } = renderPreviewSheet(rgba, {
    format: result.format,
    model: result.target_model ?? result.model,
    quality,
  });
  images.push({ path, buffer: encodePng(width, height, pixels) });
  result.preview_path = path;
}

function checkCoverage(rgba, model, format) {
  const pixels = new Uint32Array(rgba.buffer, rgba.byteOffset, rgba.byteLength / 4);
  const missing = [];
  const flat = [];
  for (const [part, [x, y, width, height]] of Object.entries(getBaseUV(model, format))) {
    const first = pixels[y * 64 + x];
    let visible = false;
    let uniform = true;
    for (let row = y; row < y + height; row++) {
      for (let col = x; col < x + width; col++) {
        const i = row * 64 + col;
        if (rgba[i * 4 + 3]) visible = true;
        if (pixels[i] !== first) uniform = false;
      }
    }
    if (!visible) missing.push(part);
    else if (uniform && !/_(top|bottom)$/.test(part)) flat.push(part);
  }
  return { missing, flat };
}

function handleToolCall(name, args) {
  validateToolArgs(name, args);
  const t0 = performance.now();
  if (name === "get_skin_spec") return getSkinSpec(args.model, args.format, { includeUv: args.include_uv });
  if (name === "get_skin_creation_guide") return getCreationGuide(args.character_type);
  if (args.face_template && args.character_type && !["auto", "human"].includes(args.character_type)) {
    throw new Error("The human eye template is only available for human skins");
  }

  const input = name === "create_skin" ? undefined : loadSkin(args.input_path);
  const format = input?.format ?? args.format ?? "modern";
  const height = format === "legacy" ? 32 : 64;
  const model = input && name !== "convert_skin_model"
    ? inputModel(input, args.model)
    : format === "legacy" ? "classic" : (args.model ?? "classic");
  const rgba = input?.rgba ?? new Uint8Array(64 * height * 4);

  if (name === "inspect_skin") {
    return inspectSkin(rgba, {
      model, format, layer: args.layer ?? "base", parts: args.parts,
      includePalette: args.include_palette ?? true,
    });
  }

  const images = [];
  const path = args.output_path === undefined ? undefined : resolve(args.output_path);
  let result;
  if (name === "render_skin_preview") {
    result = { skin_path: resolve(args.input_path), model, format };
    addPreview(images, result, path ?? siblingPath(result.skin_path, "_preview"), rgba, args);
  } else {
    let pixels = rgba;
    if (name === "convert_skin_model") {
      const conversion = convertSkinModel(rgba, {
        sourceModel: args.source_model, targetModel: args.target_model, format, strategy: args.strategy,
      });
      pixels = conversion.rgba;
      result = {
        skin_path: path ?? siblingPath(resolve(args.input_path), `_${conversion.targetModel}`),
        source_model: conversion.sourceModel,
        target_model: conversion.targetModel,
        format: conversion.format,
        texture_size: [64, conversion.format === "legacy" ? 32 : 64],
        strategy: conversion.strategy,
        converted: conversion.converted,
      };
    } else {
      if (args.format && args.format !== format) {
        throw new Error(`format "${args.format}" does not match the ${format} 64x${height} PNG`);
      }
      const stats = applySkinParts(pixels, {
        palette: args.palette, base: args.base, overlay: args.overlay,
        model, format, mirrorLimbs: args.mirror_limbs,
      });
      if (args.face_template) applyHumanEyes(pixels, args.face_template);
      result = {
        skin_path: path ?? input?.path ?? resolve("output", `skin_${randomBytes(4).toString("hex")}.png`),
        model, format, texture_size: [64, height], pixels_painted: stats.pixelsPainted,
      };
      if (name === "create_skin") {
        if (args.character_type) result.character_type = args.character_type;
        result.base_parts_count = stats.baseApplied.length;
        result.overlay_parts_count = stats.overlayApplied.length;
        const { missing, flat } = checkCoverage(pixels, model, format);
        if (missing.length) result.empty_base_faces = missing;
        if (flat.length) result.solid_base_faces = flat;
      } else {
        result.base_parts_updated = stats.baseApplied;
        result.overlay_parts_updated = stats.overlayApplied;
      }
    }
    addPreview(images, result, siblingPath(result.skin_path, "_preview"), pixels, args);
    const [width, rows] = result.texture_size;
    if (args.uv_sheet === true) {
      const uv = upscaleNearest(width, rows, pixels, 8);
      result.uv_sheet_path = siblingPath(result.skin_path, "_uv");
      images.push({ path: result.uv_sheet_path, buffer: encodePng(uv.width, uv.height, uv.rgba) });
    }
    images.push({ path: result.skin_path, buffer: encodePng(width, rows, pixels), primary: true });
  }
  saveImages(images, { input, overwrite: args.overwrite, editInPlace: name === "edit_skin" });
  result.elapsed_ms = Math.round((performance.now() - t0) * 100) / 100;
  return result;
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

function handleMessage(msg) {
  const { id, method, params } = msg;

  // Notifications have no id.
  if (id === undefined) {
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
          instructions: CREATION_GUIDE,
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
      const toolArgs = params?.arguments === undefined ? {} : params.arguments;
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
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
      parsed.jsonrpc !== "2.0" || typeof parsed.method !== "string" ||
      (Object.hasOwn(parsed, "id") && !["string", "number"].includes(typeof parsed.id))) {
    send({
      jsonrpc: "2.0",
      id: parsed && ["string", "number"].includes(typeof parsed.id) ? parsed.id : null,
      error: { code: -32600, message: "Invalid Request" },
    });
    return;
  }
  handleMessage(parsed);
});
