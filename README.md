# NAVIAN GAME PARK

ナビアンたちと遊びながら、見つける・おぼえる・考える・動かす・切り替える・音を聴くゲームに挑戦できる、ブラウザー向けのゲームパークです。

## 開発・ビルド

このリポジトリは、TypeScript のソースを `src/` に分け、公開画面では `dist/bundle.js` を読み込みます。

必要環境は Node.js 20 以上です。

1. `npm ci` でロックファイルどおりにビルド用ツールを準備します。
2. `npm run check:registry` で35本のゲーム定義と起動処理の対応・重複を確認します。
3. `npm run build` で `src/main.ts` から `dist/bundle.js` を生成します。
3. `index.html` をブラウザーで開き、動作を確認します。

Phaser は `assets/vendor/phaser.min.js` を読み込む方式です。ビルド時は `build/phaser-global-shim.js` を通して既存のグローバル参照へ接続します。公開時に外部 CDN や実行時 API は必要ありません。

## ゲーム品質の確認

35本のゲームを、ルールの分かりやすさ・問題の成立・難易度の段階性・誤答時の学び・タブレットでの操作性という観点で継続的に点検します。最初の監査結果と改修方針は [docs/GAME-QUALITY-AUDIT.md](docs/GAME-QUALITY-AUDIT.md) にまとめています。

## ディレクトリ

- `src/games/`：各ミニゲーム
- `src/data/games.ts`：ゲーム一覧・説明・難易度説明
- `src/data/monsters.ts`：ナビアンの定義データ
- `src/scenes/`：パーク画面
- `src/ui/`：画面表示と操作
- `src/systems/`：セーブ・進行管理
- `assets/`：画像・音声・フォント・Phaser 本体
- `scripts/verify-game-registry.mjs`：ゲーム定義と起動処理の対応チェック
- `dist/bundle.js`：公開画面が読み込む生成ファイル
