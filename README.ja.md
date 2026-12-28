# mc-skin-agent-mcp

[English](README.md) | [日本語](README.ja.md)

T3 Code・AIエージェント向けのゼロ依存（Node.js 標準モジュールのみ）Minecraft 64×64 スキン生成 MCP サーバーです。

[`mc-ai-skin-mcp`](https://github.com/xgd16/mc-ai-skin-mcp) のアイデアをもとにしつつ、遅さ・作りにくさのボトルネックだった「8×8 RGBA 配列の分割送信」を廃止し、**パレット＋文字グリッド・疎パッチ指定（`{"行番号": "..."}`）・1回一括生成・省トークン `get_skin_spec`・オーバーレイ層・`classic`/`slim`対応・旧形式 64×32 対応（`format: "legacy"`）・4視点3Dプレビュー自動生成** を備えています。

## 画像からスキンを作るとき

AI は `get_skin_creation_guide` の `character_type` に `human`、`animal`、`robot`、`monster`、`object`、`custom` を指定して、モチーフに合った質問、検索語、プレビューの確認項目を取得できます。既定の `auto` では AI が参考画像を見て種類を選びます。「おまかせ」と伝えると、質問への回答やデザインの選択も AI に任せられます。

ドット絵の作風に迷う場合、検索できる AI には [NameMC](https://namemc.com/minecraft-skins) などの作例を 1〜2 件見て、目の位置や髪の重ね方を参考にするよう案内します。検索には見た目の特徴だけを使います。質問や検索の実行はクライアントとモデルに依存します。

`create_skin` は全透明のベース面を `empty_base_faces`、単色の前後左右のベース面を `solid_base_faces` に列挙します。意図した単色や上着で隠れる部分も含むため、4 視点で確認し、必要な面だけを `edit_skin` で調整してください。

## ツール一覧

`create_skin` に `face_template: {"style":"human_standard"}` を指定すると、人間型の顔の白目・瞳・まつ毛を配置します。 `white`、`iris_upper`、`iris_lower`、`eyelash` に色を指定できます。ベースの顔を描いた後に目を配置し、その上に髪のオーバーレイを重ねます。動物などの種類を明示すると、人間用の目テンプレートを誤って指定した場合にエラーになります。どの種類も Minecraft の Classic または Slim の形状に描画します。

| ツール | 役割 |
|---|---|
| `get_skin_creation_guide` | モチーフ別に生成前の質問、参考検索語とプレビューの確認項目を返す |
| `get_skin_spec` | `modern`（64×64）または `legacy`（64×32）の部位サイズと入力ルールを省トークンで返す（`include_uv: true` で UV 座標も取得可） |
| `create_skin` | 1回の呼び出しで 64×64（`modern`）または 64×32（`legacy`）PNG と4視点3DプレビューPNGを生成 |
| `edit_skin` | 既存 64×64 / 64×32 PNG の一部（行単位の疎パッチ含む）だけ差し替えて再プレビュー（サイズは自動判定） |
| `render_skin_preview` | 任意の 64×64 / 64×32 PNG から4視点3DプレビューPNGを生成（旧形式は左右反転を自動反映） |
| `convert_skin_model` | 既存の 64×64 / 64×32 PNG を `classic`（腕幅4px）⇄ `slim`（腕幅3px）に相互変換。自動判定・補完/縮小戦略（`center` / `blend` / `edge`）・4視点3Dプレビュー生成に対応（`legacy` 64×32 → `slim` は自動で 64×64 に展開） |
| `inspect_skin` | 指定したベース面やオーバーレイ面をパレットとピクセルグリッドで読み取り、部分編集に使える形で返す |

### 既存スキンの取り扱い

MCP サーバーが動くマシン上に 64×64 または 64×32 PNG を置いてください。低ビット深度のインデックスカラーやグレースケール、透過色付き RGB、Adam7 インターレースを読み込めます。8 ビットを超えるサンプルは、チャンネルごとに 8 ビットに変換します。

編集・プレビュー・読み取り・変換では、画像の透明度から腕幅を推定します。未使用部分が不透明、または Classic の腕の端が透明な場合は、分かっているモデルを `model`（変換時は `source_model`）で指定してください。旧形式 64×32 の腕幅は Classic 固定です。編集で `format` を指定する場合は PNG の寸法に合わせてください。

各 PNG は出力先と同じフォルダーの一時ファイルを経由して保存します。ハードリンクに対応したファイルシステムを使用してください。既存の出力を差し替える場合は、前回のプレビューも含めて `overwrite: true` を指定してください。 `edit_skin` は `output_path` を省略するか入力と同じパスを指定すると元画像を更新します。別名で保存する場合は異なる `output_path` を指定してください。プレビューや変換では元画像への上書きを拒否します。

| `preview_quality` | 出力 |
|---|---|
| `off` | プレビューを省略 |
| `fast` | 斜め2視点、440×340 |
| `standard`（既定） | 2倍スーパーサンプリングの4視点、880×340 |
| `high` | 2倍スーパーサンプリングの4視点、1760×680 |

従来どおり `preview: false` でもプレビューを省略できます。

### 顔や腕を読み取る例

```json
{
  "input_path": "examples/sample-skin.png",
  "parts": ["head_front", "right_arm_front"]
}
```

画像のモデル、指定した面のグリッドと共通パレットが返ります。グリッドとパレットを `edit_skin` に渡すと、必要なピクセルだけ編集できます。帽子や袖のオーバーレイを調べる場合は `layer: "overlay"` を指定してください。色が 62 種類を超える場合は、すべての色を保持するために 0 始まりのパレット番号で返します。

### Slim から Classic への変換例

| Slim（腕幅 3px） | Classic（腕幅 4px、`center`） |
|---|---|
| ![Slim のプレビュー](examples/slim.png) | ![Classic 変換後のプレビュー](examples/classic.png) |

`convert_skin_model` に `{"input_path":"examples/sample-skin.png","target_model":"classic","preview_quality":"fast"}` を渡すと再現できます。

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
