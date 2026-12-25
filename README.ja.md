# mc-skin-agent-mcp

[English](README.md) | [日本語](README.ja.md)

T3 Code・AIエージェント向けのゼロ依存（Node.js 標準モジュールのみ）Minecraft 64×64 スキン生成 MCP サーバーです。

[`mc-ai-skin-mcp`](https://github.com/xgd16/mc-ai-skin-mcp) のアイデアをもとにしつつ、遅さ・作りにくさのボトルネックだった「8×8 RGBA 配列の分割送信」を廃止し、**パレット＋文字グリッド・疎パッチ指定（`{"行番号": "..."}`）・1回一括生成・省トークン `get_skin_spec`・オーバーレイ層・`classic`/`slim`対応・旧形式 64×32 対応（`format: "legacy"`）・4視点3Dプレビュー自動生成** を備えています。

## ツール一覧

| ツール | 役割 |
|---|---|
| `get_skin_spec` | `modern`（64×64）または `legacy`（64×32）の部位サイズと入力ルールを省トークンで返す（`include_uv: true` で UV 座標も取得可） |
| `create_skin` | 1回の呼び出しで 64×64（`modern`）または 64×32（`legacy`）PNG と4視点3DプレビューPNGを生成 |
| `edit_skin` | 既存 64×64 / 64×32 PNG の一部（行単位の疎パッチ含む）だけ差し替えて再プレビュー（サイズは自動判定） |
| `render_skin_preview` | 任意の 64×64 / 64×32 PNG から4視点3DプレビューPNGを生成（旧形式は左右反転を自動反映） |
| `convert_skin_model` | 既存の 64×64 / 64×32 PNG を `classic`（腕幅4px）⇄ `slim`（腕幅3px）に相互変換。自動判定・補完/縮小戦略（`center` / `blend` / `edge`）・4視点3Dプレビュー生成に対応（`legacy` 64×32 → `slim` は自動で 64×64 に展開） |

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

## インスピレーション

このプロジェクトは [xgd16/mc-ai-skin-mcp](https://github.com/xgd16/mc-ai-skin-mcp) のアイデアを参考に作成しました。素晴らしいアイデアに感謝します！
