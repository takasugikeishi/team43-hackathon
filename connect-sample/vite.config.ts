import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // 検出処理を ../detect-sample から直接読み込むので、開発サーバーに1つ上の階層まで許可する
    fs: { allow: [".."] },
  },
});
