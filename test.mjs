import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { decodePng } from "./src/png.mjs";

const serverPath = resolve("src/server.mjs");
const testOut = resolve("test_out");
rmSync(testOut, { recursive: true, force: true });

const proc = spawn(process.execPath, [serverPath], {
  stdio: ["pipe", "pipe", "inherit"],
});

let nextId = 1;
const pending = new Map();
let buf = "";

proc.stdout.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let idx;
  while ((idx = buf.indexOf("\n")) !== -1) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});

function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((res) => {
    pending.set(id, res);
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

try {
  // 1. initialize
  const init = await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1.0" } });
  assert.equal(init.result.serverInfo.name, "t3-mc-skin");

  // 2. tools/list
  const list = await rpc("tools/list");
  const names = list.result.tools.map((t) => t.name);
  assert.deepEqual(names, ["get_skin_spec", "create_skin", "edit_skin", "render_skin_preview"]);

  // 3. get_skin_spec (slim)
  const specResp = await rpc("tools/call", { name: "get_skin_spec", arguments: { model: "slim" } });
  const spec = JSON.parse(specResp.result.content[0].text);
  assert.equal(spec.arm_width, 3);
  assert.equal(spec.base_parts.right_arm_front.width, 3);
  assert.equal(spec.base_parts.right_arm_front.height, 12);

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
  assert.ok(existsSync(created.skin_path));
  assert.ok(existsSync(created.preview_path));
  assert.ok(existsSync(created.uv_sheet_path));

  const decoded = decodePng(readFileSync(created.skin_path));
  assert.equal(decoded.width, 64);
  assert.equal(decoded.height, 64);
  // Check mirrored left_leg_front pixel (20, 52) matches right_leg_front (4, 20) -> D (#46525F)
  const llIdx = (52 * 64 + 20) * 4;
  assert.deepEqual([...decoded.rgba.subarray(llIdx, llIdx + 4)], [0x46, 0x52, 0x5f, 0xff]);

  // 5. edit_skin
  const editResp = await rpc("tools/call", {
    name: "edit_skin",
    arguments: {
      input_path: skinPath,
      palette: { R: "#FF0000" },
      overlay: {
        jacket_front: [
          "........",
          "...RR...",
          "...RR...",
          "........",
          "........",
          "........",
          "........",
          "........",
          "........",
          "........",
          "........",
          "........",
        ],
      },
    },
  });
  assert.ok(!editResp.result.isError, editResp.result.content[0].text);
  const edited = JSON.parse(editResp.result.content[0].text);

  // 6. render_skin_preview
  const prevOut = resolve(testOut, "only_preview.png");
  const prevResp = await rpc("tools/call", {
    name: "render_skin_preview",
    arguments: { input_path: skinPath, output_path: prevOut },
  });
  assert.ok(!prevResp.result.isError, prevResp.result.content[0].text);
  assert.ok(existsSync(prevOut));

  // 7. legacy 64x32 format (get_skin_spec + create_skin + edit_skin + render_skin_preview)
  const legSpecResp = await rpc("tools/call", { name: "get_skin_spec", arguments: { format: "legacy", model: "slim" } });
  const legSpec = JSON.parse(legSpecResp.result.content[0].text);
  assert.deepEqual(legSpec.texture_size, [64, 32]);
  assert.equal(legSpec.model, "classic");
  assert.ok(!("left_arm_front" in legSpec.base_parts));
  assert.ok(!("body_front" in legSpec.overlay_parts));
  assert.ok("head_front" in legSpec.overlay_parts);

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
  const legDecoded = decodePng(readFileSync(legPath));
  assert.equal(legDecoded.width, 64);
  assert.equal(legDecoded.height, 32);

  const legEditResp = await rpc("tools/call", {
    name: "edit_skin",
    arguments: { input_path: legPath, palette: { B: "#0000FF" }, base: { head_top: "B" } },
  });
  assert.ok(!legEditResp.result.isError, legEditResp.result.content[0].text);

  console.log("ALL TESTS PASSED", {
    create_ms: created.elapsed_ms,
    edit_ms: edited.elapsed_ms,
    preview_path: created.preview_path,
    uv_sheet_path: created.uv_sheet_path,
  });
} finally {
  proc.kill();
}
