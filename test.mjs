import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, linkSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { decodePng, encodePng } from "./src/png.mjs";
import { applyHumanEyes, detectSkinModel, parseColor } from "./src/uv.mjs";

const serverPath = resolve("src/server.mjs");
const testOut = mkdtempSync(resolve("test_out-"));

const proc = spawn(process.execPath, [serverPath], {
  stdio: ["pipe", "pipe", "inherit"],
});

let nextId = 1;
const pending = new Map();
let buf = "";
proc.on("exit", () => {
  for (const { reject } of pending.values()) reject(new Error("MCP server exited"));
  pending.clear();
});

proc.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) !== -1) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id).resolve(msg);
      pending.delete(msg.id);
    }
  }
});

function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

async function tool(name, args, error) {
  const { result } = await rpc("tools/call", { name, arguments: args });
  const value = result.content[0].text;
  if (error) {
    assert.equal(result.isError, true, value);
    assert.match(value, error);
    return;
  }
  assert.ok(!result.isError, value);
  return JSON.parse(value);
}

try {
  const facePixels = new Uint8Array(64 * 64 * 4).fill(123);
  applyHumanEyes(facePixels, { style: "human_standard", white: "#ffffff", iris_upper: "#112233", iris_lower: "#445566", eyelash: "#000000" });
  const facePixel = (x, y) => [...facePixels.slice(((8 + y) * 64 + 8 + x) * 4, ((8 + y) * 64 + 8 + x) * 4 + 4)];
  assert.deepEqual(facePixel(1, 5), [255, 255, 255, 255]);
  assert.deepEqual(facePixel(2, 5), [17, 34, 51, 255]);
  assert.deepEqual(facePixel(5, 6), [68, 85, 102, 255]);
  assert.deepEqual(facePixel(3, 5), [123, 123, 123, 123]);
  assert.throws(() => applyHumanEyes(facePixels, { style: "animal" }), /human_standard/);
  // 1. initialize
  const init = await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1.0" } });
  const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
  assert.deepEqual(init.result.serverInfo, { name: pkg.name, version: pkg.version });
  assert.match(init.result.instructions, /NameMC/);

  // 2. tools/list
  const list = await rpc("tools/list");
  const names = list.result.tools.map((t) => t.name);
  assert.deepEqual(names, ["get_skin_creation_guide", "get_skin_spec", "create_skin", "edit_skin", "render_skin_preview", "convert_skin_model", "inspect_skin"]);

  const autoGuide = await tool("get_skin_creation_guide", {});
  assert.deepEqual(autoGuide.available_types, ["human", "animal", "robot", "monster", "object", "custom"]);
  for (const character_type of autoGuide.available_types) {
    const guide = await tool("get_skin_creation_guide", { character_type });
    assert.equal(guide.character_type, character_type);
    assert.deepEqual(guide.face_templates, character_type === "human" ? ["human_standard"] : []);
    assert.ok(guide.questions.length && guide.search_terms.length && guide.review.length);
  }
  const animalArgs = {
    character_type: "animal", base: { head_front: "#ea792c" }, palette: {}, preview: false,
    output_path: resolve(testOut, "animal.png"),
  };
  await tool("create_skin", {
    ...animalArgs, face_template: { style: "human_standard" },
  }, /only available for human/);
  assert.ok(!existsSync(animalArgs.output_path));
  const animal = await tool("create_skin", animalArgs);
  assert.equal(animal.character_type, "animal");
  const { palette, parts } = await tool("inspect_skin", { input_path: animal.skin_path, parts: ["head_front"] });
  assert.deepEqual(new Set(parts.head_front.join("")), new Set(Object.keys(palette)));
  assert.deepEqual(Object.values(palette), ["#ea792c"]);

  // 3. get_skin_spec (slim, compact default + include_uv)
  const specResp = await rpc("tools/call", { name: "get_skin_spec", arguments: { model: "slim" } });
  const specText = specResp.result.content[0].text;
  const spec = JSON.parse(specText);
  assert.equal(spec.arm_w, 3);
  assert.ok(spec.dims.right_arm.startsWith("3x12"));
  assert.ok(!("base" in spec));
  assert.ok(specText.length < 1000, `Expected compact spec < 1000 chars, got ${specText.length}`);

  const specUvResp = await rpc("tools/call", { name: "get_skin_spec", arguments: { model: "slim", include_uv: true } });
  const specUv = JSON.parse(specUvResp.result.content[0].text);
  assert.deepEqual(specUv.base.right_arm_front, [44, 20, 3, 12]);

  // 4. create_skin (classic, mirror_limbs, overlay, uv_sheet)
  const skinPath = resolve(testOut, "mando_test.png");
  const createResp = await rpc("tools/call", {
    name: "create_skin",
    arguments: {
      model: "classic",
      mirror_limbs: true,
      output_path: skinPath,
      preview: true,
      uv_sheet: true,
      palette: {
        A: "#E4EAF0",
        B: "#B6C2CE",
        C: "#7D8C9B",
        D: "#46525F",
        V: "#0B0F14",
        N: "#2E3A4C",
        K: "#9A6C42",
        G: "#D6A952",
      },
      base: {
        head_top: "B",
        head_bottom: "D",
        head_back: "B",
        head_right: "B",
        head_left: "B",
        head_front: [
          "AABBBBAA",
          "ABBBBBBA",
          "BVVVVVVB",
          "BBBVVBBB",
          "BCCVVCCB",
          "BCCVVCCB",
          "CDDVVDDC",
          "DDDDDDDD",
        ],
        body_top: "N",
        body_bottom: "N",
        body_front: [
          "AAABBBAA",
          "ABCCCCBA",
          "ABCCCCBA",
          "ABCCCCBA",
          "NKBKKBKN",
          "NKKKKKKN",
          "NKGGGGKN",
          "NNNNNNNN",
        ].concat(["NNNNNNNN", "KKKKKKKK", "KKGKKGKK", "NNNNNNNN"]),
        body_back: "D",
        body_right: "N",
        body_left: "N",
        right_arm_top: "A",
        right_arm_bottom: "D",
        right_arm_front: "N",
        right_arm_back: "N",
        right_arm_right: "C",
        right_arm_left: "N",
        right_leg_top: "N",
        right_leg_bottom: "V",
        right_leg_front: "D",
        right_leg_back: "D",
        right_leg_right: "K",
        right_leg_left: "D",
      },
      overlay: {
        hat_front: [
          "..AAAA..",
          ".A....A.",
          "........",
          "........",
          "........",
          "........",
          "........",
          "........",
        ],
        right_sleeve_top: "A",
      },
    },
  });
  assert.ok(!createResp.result.isError, createResp.result.content[0].text);
  const created = JSON.parse(createResp.result.content[0].text);
  assert.ok(!created.empty_base_faces);
  assert.ok(created.solid_base_faces.includes("left_arm_front"));
  assert.ok(!created.solid_base_faces.includes("head_front"));
  assert.ok(existsSync(created.skin_path));
  assert.ok(existsSync(created.preview_path));
  assert.ok(existsSync(created.uv_sheet_path));

  const decoded = decodePng(readFileSync(created.skin_path));
  assert.equal(decoded.width, 64);
  assert.equal(decoded.height, 64);
  // Check mirrored left_leg_front pixel (20, 52) matches right_leg_front (4, 20) -> D (#46525F)
  const llIdx = (52 * 64 + 20) * 4;
  assert.deepEqual([...decoded.rgba.subarray(llIdx, llIdx + 4)], [0x46, 0x52, 0x5f, 0xff]);

  // 5. edit_skin (using compact sparse row map)
  const editResp = await rpc("tools/call", {
    name: "edit_skin",
    arguments: {
      input_path: skinPath,
      overwrite: true,
      palette: { R: "#FF0000" },
      overlay: {
        jacket_front: {
          1: "...RR...",
          2: "...RR...",
        },
      },
    },
  });
  assert.ok(!editResp.result.isError, editResp.result.content[0].text);
  const edited = JSON.parse(editResp.result.content[0].text);
  const editedDecoded = decodePng(readFileSync(skinPath));
  // jacket_front UV is (20, 36); pixel (23, 37) should be red
  const rIdx = (37 * 64 + 23) * 4;
  assert.deepEqual([...editedDecoded.rgba.subarray(rIdx, rIdx + 4)], [0xff, 0x00, 0x00, 0xff]);

  // 6. render_skin_preview
  const prevOut = resolve(testOut, "only_preview.png");
  const prevResp = await rpc("tools/call", {
    name: "render_skin_preview",
    arguments: { input_path: skinPath, output_path: prevOut },
  });
  assert.ok(!prevResp.result.isError, prevResp.result.content[0].text);
  assert.ok(existsSync(prevOut));

  // 7. legacy 64x32 format (get_skin_spec + create_skin + edit_skin + render_skin_preview)
  const legSpecResp = await rpc("tools/call", { name: "get_skin_spec", arguments: { format: "legacy", model: "slim", include_uv: true } });
  const legSpec = JSON.parse(legSpecResp.result.content[0].text);
  assert.deepEqual(legSpec.size, [64, 32]);
  assert.equal(legSpec.model, "classic");
  assert.ok(!("left_arm_front" in legSpec.base));
  assert.ok(!("body_front" in legSpec.overlay));
  assert.ok("head_front" in legSpec.overlay);

  const legPath = resolve(testOut, "legacy_test.png");
  const legCreateResp = await rpc("tools/call", {
    name: "create_skin",
    arguments: {
      format: "legacy",
      output_path: legPath,
      palette: { S: "#C0CAD4", D: "#46525F", H: "#FFCC00" },
      base: {
        head_front: "S",
        body_front: "D",
        right_arm_front: "S",
        right_leg_front: "D",
      },
      overlay: { hat_front: "H" },
    },
  });
  assert.ok(!legCreateResp.result.isError, legCreateResp.result.content[0].text);
  const legacyCoverage = JSON.parse(legCreateResp.result.content[0].text);
  assert.ok(legacyCoverage.empty_base_faces.includes("head_back"));
  assert.ok(!legacyCoverage.empty_base_faces.includes("left_arm_front"));
  const legDecoded = decodePng(readFileSync(legPath));
  assert.equal(legDecoded.width, 64);
  assert.equal(legDecoded.height, 32);

  const legEditResp = await rpc("tools/call", {
    name: "edit_skin",
    arguments: { input_path: legPath, palette: { B: "#0000FF" }, base: { head_top: "B" }, preview: false },
  });
  assert.ok(!legEditResp.result.isError, legEditResp.result.content[0].text);

  // 8. Validation tests: parseColor range & decodePng guards
  assert.throws(() => parseColor([256, 0, 0], "bad"), /out of range/);
  assert.throws(() => parseColor([-1, 0, 0, 255], "bad"), /out of range/);
  assert.throws(() => parseColor([1.5, 0, 0], "bad"), /out of range/);
  assert.deepEqual(parseColor([10, 20, 30], "ok"), [10, 20, 30, 255]);
  assert.throws(() => decodePng(Buffer.from("not a png")), /Invalid PNG signature/);
  const truncated = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
  assert.throws(() => decodePng(truncated), /Truncated PNG/);

  // 9. mirror_limbs preserves explicit left face and mirrors right_arm/right_leg sides + overlay
  const mirrorPath = resolve(testOut, "mirror_test.png");
  const mirrorResp = await rpc("tools/call", {
    name: "create_skin",
    arguments: {
      model: "slim",
      mirror_limbs: true,
      output_path: mirrorPath,
      preview: false,
      palette: { R: "#FF0000", G: "#00FF00", B: "#0000FF", Y: "#FFFF00" },
      base: {
        right_arm_right: "R",
        right_arm_left: "G",
        left_arm_front: "B", // explicit left face must NOT be overwritten
      },
      overlay: {
        right_sleeve_front: "Y",
      },
    },
  });
  assert.ok(!mirrorResp.result.isError, mirrorResp.result.content[0].text);
  const mirrorDec = decodePng(readFileSync(mirrorPath));
  const px = (x, y) => [...mirrorDec.rgba.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  // left_arm_left (39, 52) mirrors right_arm_right (R)
  assert.deepEqual(px(39, 52), [0xff, 0x00, 0x00, 0xff]);
  // left_arm_right (32, 52) mirrors right_arm_left (G)
  assert.deepEqual(px(32, 52), [0x00, 0xff, 0x00, 0xff]);
  // explicit left_arm_front (36, 52) stays B
  assert.deepEqual(px(36, 52), [0x00, 0x00, 0xff, 0xff]);
  // mirrored left_sleeve_front (52, 52) gets Y
  assert.deepEqual(px(52, 52), [0xff, 0xff, 0x00, 0xff]);

  // 10. Unsupported protocolVersion falls back to default
  const protoResp = await rpc("initialize", { protocolVersion: "1999-01-01", capabilities: {}, clientInfo: { name: "test", version: "1.0" } });
  assert.equal(protoResp.result.protocolVersion, "2025-03-26");

  // 11. Invalid JSON-RPC request returns -32600 (not -32700)
  const badReqResp = await new Promise((res) => {
    const onData = (chunk) => {
      const text = chunk.toString("utf8");
      if (text.includes("-32600")) {
        proc.stdout.off("data", onData);
        res(JSON.parse(text.trim()));
      }
    };
    proc.stdout.on("data", onData);
    proc.stdin.write(JSON.stringify({ id: 999 }) + "\n");
  });
  assert.equal(badReqResp.error.code, -32600);

  // 12. convert_skin_model: slim -> classic (center / blend / edge), classic -> slim, and legacy -> slim
  const slimConvSrc = resolve(testOut, "conv_slim.png");
  const slimCreate = await rpc("tools/call", {
    name: "create_skin",
    arguments: {
      model: "slim",
      mirror_limbs: true,
      output_path: slimConvSrc,
      preview: false,
      palette: { R: "#FF0000", G: "#00FF00", B: "#0000FF", W: "#FFFFFF" },
      base: {
        right_arm_front: Array(12).fill("RGB"),
        right_arm_back: Array(12).fill("BGR"),
        right_arm_top: Array(4).fill("RGB"),
        right_arm_bottom: Array(4).fill("RGB"),
        right_arm_right: "W",
        right_arm_left: "R",
      },
      overlay: {
        right_sleeve_front: Array(12).fill("RGB"),
      },
    },
  });
  assert.ok(!slimCreate.result.isError, slimCreate.result.content[0].text);
  assert.equal(detectSkinModel(decodePng(readFileSync(slimConvSrc)).rgba, "modern"), "slim");

  // slim -> classic (center)
  const clsCenterPath = resolve(testOut, "conv_classic_center.png");
  const s2cCenter = await rpc("tools/call", {
    name: "convert_skin_model",
    arguments: { input_path: slimConvSrc, output_path: clsCenterPath, target_model: "classic", strategy: "center" },
  });
  assert.ok(!s2cCenter.result.isError, s2cCenter.result.content[0].text);
  const s2cCenterData = JSON.parse(s2cCenter.result.content[0].text);
  assert.equal(s2cCenterData.source_model, "slim");
  assert.equal(s2cCenterData.target_model, "classic");
  assert.equal(s2cCenterData.converted, true);
  assert.ok(existsSync(s2cCenterData.preview_path));
  const cDec = decodePng(readFileSync(clsCenterPath));
  const cpx = (x, y) => [...cDec.rgba.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  assert.equal(detectSkinModel(cDec.rgba, "modern"), "classic");
  // right_arm_front (44,20..47,20): [R, G, G, B]
  assert.deepEqual(cpx(44, 20), [255, 0, 0, 255]);
  assert.deepEqual(cpx(45, 20), [0, 255, 0, 255]);
  assert.deepEqual(cpx(46, 20), [0, 255, 0, 255]);
  assert.deepEqual(cpx(47, 20), [0, 0, 255, 255]);
  // right_arm_left shifted from x=47 -> x=48
  assert.deepEqual(cpx(48, 20), [255, 0, 0, 255]);

  // slim -> classic (blend)
  const clsBlendPath = resolve(testOut, "conv_classic_blend.png");
  const s2cBlend = await rpc("tools/call", {
    name: "convert_skin_model",
    arguments: { input_path: slimConvSrc, output_path: clsBlendPath, target_model: "classic", strategy: "blend", preview: false },
  });
  assert.ok(!s2cBlend.result.isError, s2cBlend.result.content[0].text);
  const bDec = decodePng(readFileSync(clsBlendPath));
  const bpx = (x, y) => [...bDec.rgba.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  // col 2 is blend(G, B) = [0, 128, 128, 255]
  assert.deepEqual(bpx(46, 20), [0, 128, 128, 255]);

  // slim -> classic (edge)
  const clsEdgePath = resolve(testOut, "conv_classic_edge.png");
  const s2cEdge = await rpc("tools/call", {
    name: "convert_skin_model",
    arguments: { input_path: slimConvSrc, output_path: clsEdgePath, target_model: "classic", strategy: "edge", preview: false },
  });
  assert.ok(!s2cEdge.result.isError, s2cEdge.result.content[0].text);
  const eDec = decodePng(readFileSync(clsEdgePath));
  const epx = (x, y) => [...eDec.rgba.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  // right_arm_front outer is left (x=0), so [R, R, G, B]
  assert.deepEqual(epx(44, 20), [255, 0, 0, 255]);
  assert.deepEqual(epx(45, 20), [255, 0, 0, 255]);
  assert.deepEqual(epx(46, 20), [0, 255, 0, 255]);
  assert.deepEqual(epx(47, 20), [0, 0, 255, 255]);

  // classic -> slim (auto-detect + clears classic tail columns)
  const backToSlimPath = resolve(testOut, "conv_back_to_slim.png");
  const c2s = await rpc("tools/call", {
    name: "convert_skin_model",
    arguments: { input_path: clsCenterPath, output_path: backToSlimPath, target_model: "slim", preview: false },
  });
  assert.ok(!c2s.result.isError, c2s.result.content[0].text);
  const c2sData = JSON.parse(c2s.result.content[0].text);
  assert.equal(c2sData.source_model, "classic");
  assert.equal(c2sData.target_model, "slim");
  assert.equal(c2sData.converted, true);
  const sDec = decodePng(readFileSync(backToSlimPath));
  const spx = (x, y) => [...sDec.rgba.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)];
  assert.equal(detectSkinModel(sDec.rgba, "modern"), "slim");
  assert.deepEqual(sDec.rgba, decodePng(readFileSync(slimConvSrc)).rgba);
  // classic-only tail column (x=54, y=20) must be cleared to transparent
  assert.deepEqual(spx(54, 20), [0, 0, 0, 0]);
  assert.deepEqual(spx(47, 20), [255, 0, 0, 255]); // right_arm_left shifted back to x=47

  // legacy 64x32 -> slim (auto-expands to 64x64)
  const legToSlimPath = resolve(testOut, "conv_leg_to_slim.png");
  const l2s = await rpc("tools/call", {
    name: "convert_skin_model",
    arguments: { input_path: legPath, output_path: legToSlimPath, target_model: "slim", preview: false },
  });
  assert.ok(!l2s.result.isError, l2s.result.content[0].text);
  const l2sData = JSON.parse(l2s.result.content[0].text);
  assert.equal(l2sData.format, "modern");
  assert.equal(l2sData.source_model, "classic");
  assert.equal(l2sData.converted, true);
  assert.deepEqual(l2sData.texture_size, [64, 64]);
  const l2sDec = decodePng(readFileSync(legToSlimPath));
  assert.equal(l2sDec.height, 64);
  assert.equal(detectSkinModel(l2sDec.rgba, "modern"), "slim");

  const legacyBefore = readFileSync(legPath);
  await tool("edit_skin", {
    input_path: legPath, palette: {}, base: { left_arm_front: "#fff" }, format: "modern",
  }, /does not match/);
  assert.deepEqual(readFileSync(legPath), legacyBefore);
  await tool("render_skin_preview", {
    input_path: legPath, output_path: legPath, overwrite: true,
  }, /overwrite the input/);
  const hardLink = resolve(testOut, "hardlink.png");
  linkSync(legPath, hardLink);
  await tool("render_skin_preview", {
    input_path: legPath, output_path: hardLink, overwrite: true,
  }, /overwrite the input/);
  assert.deepEqual(readFileSync(legPath), legacyBefore);
  await tool("create_skin", { palette: {}, base: {}, output_path: legPath }, /already exists/);
  assert.deepEqual(readFileSync(legPath), legacyBefore);
  const blocked = resolve(testOut, "blocked.png");
  writeFileSync(resolve(testOut, "blocked_preview.png"), legacyBefore);
  await tool("create_skin", { palette: {}, base: {}, output_path: blocked }, /already exists/);
  assert.ok(!existsSync(blocked));
  await tool("create_skin", { base: {} }, /Missing required argument: palette/);
  await tool("create_skin", { palette: {}, base: [], preview: false }, /base must be of type object/);
  await tool("edit_skin", { input_path: legPath, palette: {}, preview: "false" }, /preview must be of type boolean/);
  await tool("get_skin_spec", { model: "narrow" }, /model must be one of/);
  assert.throws(() => parseColor("#nope"), /Invalid color/);

  const inspected = await tool("inspect_skin", { input_path: slimConvSrc, parts: ["right_arm_front"] });
  assert.equal(inspected.model, "slim");
  assert.equal(inspected.encoding, "grid");
  assert.deepEqual(inspected.parts.right_arm_front, Array(12).fill("ABC"));
  assert.deepEqual(inspected.palette, { A: "#ff0000", B: "#00ff00", C: "#0000ff" });
  const overlayInspect = await tool("inspect_skin", {
    input_path: slimConvSrc, parts: ["right_sleeve_front"], layer: "overlay", include_palette: false,
  });
  assert.equal(overlayInspect.parts.right_sleeve_front[0], "ABC");
  assert.ok(!("palette" in overlayInspect));
  const manyColorPath = resolve(testOut, "many-colors.png");
  const manyColors = new Uint8Array(64 * 64 * 4);
  for (let y = 8; y < 16; y++) {
    for (let x = 8; x < 16; x++) manyColors.set([x, y, 17, 128], (y * 64 + x) * 4);
  }
  writeFileSync(manyColorPath, encodePng(64, 64, manyColors));
  const indexed = await tool("inspect_skin", { input_path: manyColorPath, parts: ["head_front"] });
  assert.equal(indexed.encoding, "indexed");
  assert.equal(indexed.palette[indexed.parts.head_front[7][7]], "#0f0f1180");

  const slimEditedPath = resolve(testOut, "slim_edited.png");
  const slimEdit = await tool("edit_skin", {
    input_path: slimConvSrc, output_path: slimEditedPath, palette: { A: "#A12" },
    overlay: { right_sleeve_front: { 0: "A.." } }, preview_quality: "off",
  });
  assert.equal(slimEdit.model, "slim");
  assert.ok(!("preview_path" in slimEdit));
  const slimPreview = await tool("render_skin_preview", { input_path: slimEditedPath, preview_quality: "fast" });
  assert.equal(slimPreview.model, "slim");
  assert.equal(decodePng(readFileSync(slimPreview.preview_path)).width, 440);
  const highPreview = await tool("render_skin_preview", {
    input_path: slimEditedPath, output_path: resolve(testOut, "high.png"), preview_quality: "high",
  });
  assert.equal(decodePng(readFileSync(highPreview.preview_path), { maxWidth: 1760 }).width, 1760);

  console.log("ALL TESTS PASSED", {
    create_ms: created.elapsed_ms,
    edit_ms: edited.elapsed_ms,
  });
} finally {
  proc.kill();
  rmSync(testOut, { recursive: true, force: true });
}
