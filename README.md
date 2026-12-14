# SHOGI LAB — やねうら王 WASM モバイル実験ページ

これは、既存のSHOGI LAB本体に変更を加えず、スマートフォンのブラウザ上でやねうら王を起動できるか試すための独立したテストページです。

## 1. エンジン本体を配置する

このZIPにはテストページと接続コードのみを含めています。エンジン本体（JavaScript / WASM / Worker）は、配布元から取得して配置してください。

1. [yaneuraou-suisho-petite の配布元](https://github.com/usumerican/yaneuraou-suisho-petite) を開き、**Code → Download ZIP** でZIPを取得します。
2. 展開したフォルダー内の `dist/sse42/` にある次の3ファイルを、この実験ページの `engine/sse42/` にコピーします。
   - `yaneuraou.js`
   - `yaneuraou.wasm`
   - `yaneuraou.worker.js`
3. 同じく `dist/nosimd/` にある同名の3ファイルを、この実験ページの `engine/nosimd/` にコピーします。
4. フォルダー構成が次のようになっていることを確認します。

```text
(yaneuraou-wasm-mobile-test)/
├── index.html
├── style.css
├── engine-adapter.js
├── coi-serviceworker.js
└── engine/
    ├── sse42/
    │   ├── yaneuraou.js
    │   ├── yaneuraou.wasm
    │   └── yaneuraou.worker.js
    └── nosimd/
        ├── yaneuraou.js
        ├── yaneuraou.wasm
        └── yaneuraou.worker.js
```

## 2. GitHub Pagesで試す

1. このフォルダーを、既存リポジトリの中の独立したフォルダー（例：`wasm-test/`）として手動で追加します。既存の `index.html` や `app.js` は置き換えません。
2. GitHub Pagesで公開されるのを待ち、HTTPSのURLで `wasm-test/` を開きます。
3. 初回はCOOP/COEP用Service Workerが登録され、ページが自動更新される場合があります。更新後に「動作環境」のIsolationとSharedArrayBufferがOKになるか確認します。
4. 「エンジンを起動」を押します。初回のメモリ確保・評価関数初期化には時間がかかることがあります。
5. 起動後、「この局面を解析」を押します。最初は0.3〜0.8秒、Hash 16〜32MB、1スレッドで試してください。

## 3. 対応状況と注意

- `sse42` / `nosimd` はブラウザのWebAssembly SIMD対応状況に応じて自動選択します。
- このビルドは `yaneuraou-suisho-petite` が公開しているものです。README上ではクロスオリジン分離が必要とされています。
- この配布物は2023年7月のリポジトリ状態に基づき、ビルドスクリプトではYaneuraOu v7.6.3ベースの配布元アーカイブを使用しています。最新のやねうら王そのものと同一ではありません。まずはスマホ上での起動・USI通信確認用として使います。
- このテストで動作が確認できても、SHOGI LAB本体への統合はまだ行いません。次は既存コードのSFEN/USI変換と、エンジン返却手の取り込みを別途設計します。
- 長時間探索は端末の発熱・電池消費につながる場合があります。スマホでは短い思考時間から試してください。
- GitHub PagesはHTTPSなのでService Workerを使えますが、ブラウザの設定・プライベートモード・端末の実装によってはSharedArrayBufferが有効にならない場合があります。

## 4. ライセンスと出典

- やねうら王 / 水匠Petite WASM：GPL-3.0。エンジン本体を再配布・改変して公開するときは、対応するソースコードの提供などGPLの条件を確認してください。
- COI Service Worker：MIT。元の著作権表示とライセンスを `LICENSE-coi-serviceworker.txt` に同梱しています。
- エンジン配布元：https://github.com/usumerican/yaneuraou-suisho-petite
- COI Service Worker：https://github.com/gzuidhof/coi-serviceworker

このZIPにはエンジン本体のバイナリは含めていません。配布元から取得したファイルを自分で配置する方式です。
