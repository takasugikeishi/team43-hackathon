# 画像検出サンプル

以下のコマンドで起動できるはずです

```sh
cd detect-sample
npm install
npm run dev
```

- AIがReactとか使わずに無理やり`index.html`と`main.ts`でフロントを作っているのでコードがだいぶ雑ですが、バックの挙動確認はできると思います。
- 現状、SVGで作った星型を検出するようにしています。`detect/index.ts`の`const SHAPE: Shape = star;`の部分を変更することで、検出する形状を変えることができます。
