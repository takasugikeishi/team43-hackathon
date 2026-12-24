# チーム43『めっちゃ大吉』

技育CAMP2026 ハッカソン Vol.8（第2部・即席チーム43）の作品リポジトリです。

写真の中から富士山のような形を見つけて「大吉」にする、新年・お正月向けのエンタメ系 Web アプリを作ります。スマホのブラウザで動く想定です。

## リンク集

- 日程共有（TimeTree）
  - 全体: https://timetr.ee/s/3BPa9tYYM62HcjHgscWPKJS7Kh_iXyte
  - フロント: https://timetr.ee/s/V3GhPexaxU04Q9OnadwjKjgSb70nMaPJ
  - バック: https://timetr.ee/s/urPYN1my4TW6w2xYitPt9qRVR4IZMjJV
- FigJam（細かいアイディア・調整用）: https://www.figma.com/board/ysz7eScWAyKQRs4uPPrdZM/
- 共有事項（Slack キャンバス）: チャンネル #301_チーム43_即席_ のキャンバス「共有事項（チーム全体）」

## 分担の呼び方

- フロント … UI デザイン（画面・演出）
- バック … 内部処理（輪郭検出・富士山マッチの判定など）
- どちらもアプリ内で完結させ、`frontend/` に置く。`backend/` はバック担当の作業場所ではない

## フォルダ構成

- `frontend/` … アプリ本体。フロント（UI）とバック（内部処理）の両方を置く
- `backend/` … サーバー側が必要になったら使う置き場（当面は空）
- `docs/` … 資料置き場

## 動かし方（アプリ）

```
cd frontend
npm install
npm run dev
```

## スケジュール

詳しい期限は `docs/plan.md` を参照。

- 12/28 全体打ち合わせ（見通し共有）
- 1/6 機能フリーズ
- 1/8 15:00 スライド投影リハーサル
- 1/8 21:00 コードフリーズ
- 1/9 10:00 スライド提出締切 ／ 発表
