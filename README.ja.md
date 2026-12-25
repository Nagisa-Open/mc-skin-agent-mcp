# mc-skin-agent-mcp

[English](README.md) | [日本語](README.ja.md)

T3 Code・AIエージェント向けのゼロ依存（Node.js 標準モジュールのみ）Minecraft 64×64 スキン生成 MCP サーバーです。

`mc-ai-skin-mcp` の遅さ・作りにくさのボトルネックだった「8×8 RGBA 配列の分割送信」を廃止し、**パレット＋文字グリッド・1回一括生成・実寸UV・オーバーレイ層・`classic`/`slim`対応・4視点3Dプレビュー自動生成** を備えています。

## ツール一覧

| ツール | 役割 |
|---|---|
| `get_skin_spec` | `classic` / `slim` の全部位名・実寸サイズ・入力ルールを返す |
| `create_skin` | 1回の呼び出しで64×64 PNG（ベース層＋オーバーレイ層）と4視点3DプレビューPNGを生成 |
| `edit_skin` | 既存64×64 PNGの一部だけ差し替えて再プレビュー |
| `render_skin_preview` | 任意の64×64 PNGから4視点3DプレビューPNGを生成 |

## 動作要件

- Node.js >= 18

## セットアップ

```bash
git clone https://github.com/Nagisa-Open/mc-skin-agent-mcp.git
cd mc-skin-agent-mcp
```

テスト実行：

```bash
npm test
```

### MCP クライアント設定例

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

## 入力例（`create_skin`）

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
