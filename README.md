# mc-skin-agent-mcp

[English](README.md) | [日本語](README.ja.md)

A zero-dependency (Node.js built-ins only) Minecraft 64×64 skin generator MCP server built for AI agents and T3 Code.

Instead of passing verbose 8×8 RGBA arrays in multiple calls (like `mc-ai-skin-mcp`), this server supports **palette + character grids, single-call generation, exact UV mapping, overlay layers, `classic`/`slim` models, and automatic 4-view 3D preview generation**.

## Tools

| Tool | Description |
|---|---|
| `get_skin_spec` | Returns all part names, exact dimensions, and input rules for `classic` / `slim` |
| `create_skin` | Generates a 64×64 PNG (base + overlay layers) and a 4-view 3D preview PNG in a single call |
| `edit_skin` | Replaces specific parts of an existing 64×64 PNG and regenerates the preview |
| `render_skin_preview` | Generates a 4-view 3D preview PNG from any 64×64 PNG |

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
