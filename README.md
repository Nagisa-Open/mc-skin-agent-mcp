# mc-skin-agent-mcp

[English](README.md) | [日本語](README.ja.md)

A zero-dependency (Node.js built-ins only) Minecraft 64×64 skin generator MCP server built for AI agents and T3 Code.

Instead of passing verbose 8×8 RGBA arrays in multiple calls (like [`mc-ai-skin-mcp`](https://github.com/xgd16/mc-ai-skin-mcp)), this server supports **palette + character grids, sparse row patches (`{"row": "..."}`), single-call generation, compact `get_skin_spec` responses, overlay layers, `classic`/`slim` models, legacy 64×32 format (`format: "legacy"`), and automatic 4-view 3D preview generation**.

## Creating a skin from a reference

The agent can call `get_skin_creation_guide` with a `character_type` of `human`, `animal`, `robot`, `monster`, `object` or `custom`. Each guide provides questions, search terms, and preview checks appropriate to the subject. With `auto` (the default), the agent picks a guide based on the reference. The server works with pixel grids, so the agent interprets reference images. Tell the agent to choose if you prefer to skip the questions.

When pixel styling is unclear, agents with web access are encouraged to study one or two examples on [NameMC](https://namemc.com/minecraft-skins) or Planet Minecraft using visual traits as search terms. Questions and browsing depend on the client and model.

`create_skin` lists fully transparent base faces in `empty_base_faces` and single-color vertical base faces in `solid_base_faces` when present. These can include deliberate flat colors or areas covered by overlays. Check the four-view preview and patch only the relevant faces with `edit_skin`.

## Tools

Pass `face_template: {"style":"human_standard"}` to `create_skin` to paint a human eye layout. Optional `white`, `iris_upper`, `iris_lower` and `eyelash` colors control the result. Eyes are painted over the base face and beneath the overlay. Set `character_type` on creation to record the subject type and protect nonhuman designs from accidental use of the human eye template. All subjects use Minecraft's Classic or Slim player shape.

| Tool | Description |
|---|---|
| `get_skin_creation_guide` | Returns questions, search terms and preview checks for the selected subject |
| `get_skin_spec` | Returns compact part dimensions and input rules for `modern` (64×64) or `legacy` (64×32); set `include_uv: true` for raw UV coordinates |
| `create_skin` | Generates a 64×64 (`modern`) or 64×32 (`legacy`) PNG and a 4-view 3D preview PNG in a single call |
| `edit_skin` | Replaces specific parts (or sparse rows) of an existing 64×64 or 64×32 PNG and regenerates the preview (auto-detects format) |
| `render_skin_preview` | Generates a 4-view 3D preview PNG from any 64×64 or 64×32 PNG (auto-mirrors limbs for legacy) |
| `convert_skin_model` | Converts any 64×64 or 64×32 PNG between `classic` (4px arms) and `slim` (3px arms) with auto-detection, `center`/`blend`/`edge` resampling strategies, and automatic 3D preview generation (expands `legacy` 64×32 to 64×64 for `slim`) |
| `inspect_skin` | Reads selected base or overlay faces as a palette and pixel grids for targeted edits |

### Working with existing skins

Use a 64×64 or 64×32 PNG on the machine running the MCP server. The decoder supports grayscale, RGB, indexed and alpha PNGs, including packed samples, color-key transparency and Adam7 interlacing. Samples above 8 bits are reduced to 8 bits per channel.

Editing, previewing, inspecting and converting use the alpha channel to infer arm width. For a known model, pass `model: "slim"` or `model: "classic"`, or use `source_model` when converting. Set it explicitly if a modern texture has opaque pixels in unused areas or transparent pixels on the Classic arm edges. Legacy 64×32 skins always use Classic geometry. When editing, an explicit `format` must match the PNG dimensions.

Each PNG is staged in its destination directory before it is published. Use a filesystem that supports hard links. Files at output paths are protected by default. Use `overwrite: true` to replace existing outputs, including a preview from an earlier call. `edit_skin` edits the input in place when `output_path` is omitted or points to the same file by its original path. Pass a different `output_path` to save a copy. Preview and conversion tools reject destinations that point to the input skin.

| `preview_quality` | Output |
|---|---|
| `off` | Skip the preview |
| `fast` | Two angled views, 440×340 |
| `standard` (default) | Four views with 2× supersampling, 880×340 |
| `high` | Four views with 2× supersampling, 1760×680 |

Existing calls with `preview: false` still skip the preview.

### Inspecting a face

```json
{
  "input_path": "examples/sample-skin.png",
  "parts": ["head_front", "right_arm_front"]
}
```

The response includes the detected model, the requested grids and their shared palette. Copy those grids and the palette into `edit_skin` to edit selected pixels. Use `layer: "overlay"` for hats, sleeves and other overlay faces. When the selection has more than 62 distinct colors, `inspect_skin` returns zero-based palette indices so it can preserve every color.

### Slim to Classic example

| Slim (3 px arms) | Classic (4 px arms, `center`) |
|---|---|
| ![Slim sample preview](examples/slim.png) | ![Classic conversion preview](examples/classic.png) |

Run `convert_skin_model` with `{"input_path":"examples/sample-skin.png","target_model":"classic","preview_quality":"fast"}` to recreate the conversion.

## Requirements

- Node.js >= 18

## Setup

Clone the repository:

```bash
git clone https://github.com/Nagisa-Open/mc-skin-agent-mcp.git
cd mc-skin-agent-mcp
```

Run tests:

```bash
npm test
```

### MCP Client Configuration

```json
{
  "mcpServers": {
    "mc-skin-agent-mcp": {
      "command": "node",
      "args": ["/path/to/mc-skin-agent-mcp/src/server.mjs"]
    }
  }
}
```

## Example Input (`create_skin`)

```json
{
  "model": "classic",
  "mirror_limbs": true,
  "palette": {
    "S": "#C0CAD4",
    "D": "#5B6876",
    "V": "#10141A",
    "N": "#2F3D52",
    "B": "#5A3E2B"
  },
  "base": {
    "head_front": [
      "DDSSSSDD",
      "DSSSSSSD",
      "DVVVVVVD",
      "DSSVVSDS",
      "DSSVVSSD",
      "DSSVVSSD",
      "DDDVDDDD",
      "DDDDDDDD"
    ],
    "head_top": "S",
    "head_back": "S",
    "head_right": "S",
    "head_left": "S",
    "head_bottom": "D",
    "body_front": "N",
    "body_back": "B",
    "body_right": "N",
    "body_left": "N",
    "right_arm_front": "N",
    "right_arm_back": "N",
    "right_arm_right": "N",
    "right_arm_left": "N",
    "right_arm_top": "S",
    "right_arm_bottom": "D",
    "right_leg_front": "D",
    "right_leg_back": "D",
    "right_leg_right": "D",
    "right_leg_left": "D",
    "right_leg_top": "D",
    "right_leg_bottom": "V"
  }
}
```

## Inspiration

This project was inspired by [xgd16/mc-ai-skin-mcp](https://github.com/xgd16/mc-ai-skin-mcp). Thanks for the great idea!
