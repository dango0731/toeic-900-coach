# TOEIC 900 Coach

> TOEIC L&Rで750〜800点台から900点を目指す人向けに、実力診断・Part別演習・本番形式の採点解説・弱点分析・復習(間隔反復)までを1つにまとめた、個人用の学習コーチWebアプリ。

---

## 1. プロジェクト概要

**TOEIC 900 Coach** は、TOEIC Listening & Reading で900点を目標とする学習者のために、「診断 → 今日のプラン → 演習 → 採点・解説 → 弱点分析 → 類題演習 → 再評価」という学習サイクルを1つのダッシュボードに統合した学習コーチアプリです。

スマートフォン・PCのブラウザで開くだけで動作し、サーバーやアカウント登録を必要としない、単一ページのクライアントサイドWebアプリとして実装しています。リスニング問題の音声は、このリポジトリに同梱した事前生成済みの音声ファイルで再生されるため、オフラインでも学習を続けられます。

## 2. 背景・解決したい課題

TOEIC対策でよくある悩みとして、以下のようなものがあります。

- 市販の問題集だけでは「今、自分がどのPartで何点くらいか」「どの分野が弱いか」を定量的に把握しにくい
- 間違えた問題をそのままにしてしまい、同じタイプのミスを繰り返す
- 試験日までの残り日数から逆算して「今日どれだけ・何をやるべきか」を毎回自分で考え直す必要がある
- リスニング音声付きの学習教材は、オフライン再生や通勤時間での利用がしづらいことがある

本アプリは、Part 1〜7の模擬形式の問題バンクと採点ロジックを持ち、解答データから推定スコア・Part別正答率・苦手分野を自動算出し、間違えた問題を間隔を空けて再出題する復習キューと、類題による弱点克服までを一気通貫でサポートすることで、「次に何をやればいいか」を考える負荷を減らすことを目的にしています。

【要確認:実際に使ってみての体感(推定スコアの精度、復習キューの効果等の具体的な感想)があれば、ここに追記すると説得力が増します】

### 想定ユーザー

現状は開発者本人の実運用を主目的としていますが、TOEIC L&Rで900点前後を目指す学習者であれば、問題バンクを自分の学習範囲に差し替えることで同様の構成を流用できる設計にしています。

## 3. 主な機能

- **実力診断**: Part 1〜7から抜粋した約30問の模擬セットを複数パターン(A・B・C)用意し、何度でも受験可能。Part別の推定スコア・苦手分野を判定。
- **今日のプラン**: 診断結果と試験日までの残り日数から、毎日の学習配分(Listening/Reading・目標時間)を自動生成。
- **演習(本番形式)**: Part 1〜7の演習セッションを、選択肢クリックまたはキーボード操作(A〜D / 1〜4、Enter、Space=音声再生)で解答。解答中は正解を出さず、セッション終了後にまとめて採点・解説を表示する「本番に近い」出題形式。
- **公式問題集モード**: 市販の公式問題集などを使って学習した内容を、Part・正誤・時間などの記録として手動登録できる機能。
- **採点・解説**: Part別正答率、各選択肢ごとの正誤理由・ミスの原因(語彙/文法/設問パターン誤読など)を表示。
- **復習(間隔反復)**: 間違えた問題を翌日以降、間隔を空けて再出題。類題でも同じ分野を間違えた場合は重点項目として優先的に再出題される。
- **弱点分析**: Part別・分野別の正答率ランキング、直近7日間の学習時間推移をグラフ表示。
- **問題登録**: 自分で見つけた問題・間違えた問題を手動で追加し、独自の復習キューに組み込める。
- **学習履歴**: 累計学習時間・解答数・推定スコア推移などをカレンダー形式/グラフで振り返り。
- **3段階の音声エンジン**: ①事前生成済み音声(後述のKokoro TTSによるmp3、推奨)②ブラウザ標準のWeb Speech API(追加ファイル不要、どの環境でも動作)③Claude Artifactのプラットフォーム音声(オプション)、の3段階フォールバックで、どの環境で開いても音声なしにはならない設計。
- **設定**: 音声エンジンの手動切り替え、再生速度調整、目標スコア・試験日・1日の学習時間の変更。

## 4. デモ

screenshots / GIF をここに追加してください(置き場所: [`docs/screenshots/`](./docs/screenshots/)。推奨ファイル名は同フォルダの README を参照)。

```markdown
![ホーム画面](docs/screenshots/home.png)
![演習画面](docs/screenshots/practice.png)
```

【要確認:実機・実ブラウザで撮影したスクリーンショットをここに差し込んでください】

## 5. システム構成

バックエンドを持たない、完全クライアントサイドの単一ページアプリです。データはブラウザの `localStorage`、またはホスト環境(Claude Artifact)が提供する簡易データストアに保存されます。

```mermaid
flowchart TB
    subgraph Browser["ブラウザ (クライアントのみ)"]
        UI["index.html\n(UIマークアップ)"]
        CSS["assets/css/style.css\nデザインシステム(CSSカスタムプロパティ)"]
        BANK["assets/js/question-bank.js\n問題データ(Part1〜7・配点ロジック)"]
        APP["assets/js/app.js\n状態管理 + 採点ロジック + 画面描画"]
        STATE["state (アプリ内メモリ)\nprofile / 診断結果 / 解答履歴 / 復習キュー"]
    end

    subgraph Audio["3段階の音声フォールバック"]
        MP3["audio/k/*.mp3\n(同梱・Kokoro TTSで事前生成済み)"]
        TTS1["Web Speech API\n(speechSynthesis、ブラウザ標準)"]
        TTS2["window.claude.use('tts')\n(Claude Artifact上で動かす場合のみ)"]
    end

    subgraph Persist["データ永続化(二重実装)"]
        LS["localStorage\n(このリポジトリ版・単体起動時)"]
        DB["window.claude.use('db') + use('user')\n(Claude Artifact上で動かす場合:\n端末をまたいだ同期)"]
    end

    subgraph AI["AIサンプル生成(オプション)"]
        SAMPLE["window.claude.use('sample')\n(Claude Artifact上で動かす場合のみ)"]
    end

    CDN["CDN: Google Fonts\n(IBM Plex Mono / IBM Plex Sans JP / Source Serif 4)"]

    UI --> APP
    CSS --> UI
    BANK --> APP
    APP <--> STATE
    STATE <--> LS
    STATE -. 利用可能な場合のみ .-> DB
    APP --> MP3
    APP -. MP3が無い/選択時 .-> TTS1
    APP -. 利用可能な場合のみ .-> TTS2
    APP -. 利用可能な場合のみ .-> SAMPLE
    UI --> CDN
```

**ポイント**: `window.claude` はClaude Artifact(このアプリが元々ホストされていた環境)が提供するランタイムAPIで、独自のバックエンドAPIキーではありません。このGitHubリポジトリ単体(素のブラウザ)で開いた場合、`window.claude` は存在しないため、データ保存は自動的に `localStorage` にフォールバックし、音声は同梱mp3またはブラウザ標準のWeb Speech APIで再生されます(=リスニング学習機能自体はこのリポジトリ単体でも完全に動作します)。この仕様は [9. セットアップと実行方法](#9-セットアップと実行方法) にも明記しています。

## 6. 使用技術とその選定理由

| 技術 | 用途 | 選定理由 |
|---|---|---|
| **Vanilla JavaScript(フレームワーク不使用)** | 画面全体のロジック・状態管理・採点ロジック | ビルドステップなしで即座に動かせること、1人のユーザーが使うスコープの小さいアプリであることから、React等の学習・導入コストに見合わないと判断。 |
| **CSS Custom Properties(CSS変数)によるデザインシステム** | カラー・余白・角丸などのトークン管理、ライト/ダークテーマ対応 | `prefers-color-scheme` と `data-theme` 属性の両方に対応したテーマ切り替えを、追加のCSSフレームワーク無しで実現するため。 |
| **Kokoro(無料・オープンソースのニューラル音声合成)** | リスニング問題の音声(事前生成・同梱) | 商用TTS APIキーをリポジトリに含めずに、高品質な英語音声(男性:michael/george、女性:heart/emma)を同梱・配布できるため。生成済みmp3を再生するだけで、実行時に追加のAPI呼び出しは発生しない。 |
| **Web Speech API(`speechSynthesis`)** | 音声エンジンの標準フォールバック | 追加ファイル・APIキー無しで、あらゆるモダンブラウザで動作する音声読み上げ経路として採用。 |
| **インラインSVGによる手続き的生成画像** | Part 1(写真描写問題)のイラスト | 実際の写真素材を使わずに著作権上のリスクなく図解できるよう、シーンごとにSVGを直接記述(生成補助に自作の`build_svg.js`ツールを使用)。 |
| **Claude Artifact のランタイム機能(`db` / `user` / `sample` / `tts` / `downloads`)** | データ同期・AIサンプル生成・プラットフォーム音声・エクスポート | 独自バックエンドを構築せずに「複数端末での同期」「問題サンプルの補助生成」を実現するため。このリポジトリ単体ではこれらは利用できず、`localStorage`とmp3/Web Speech APIのフォールバックで動作します。 |
| **jsdom(開発依存)** | 自動テスト | ブラウザを起動せずにDOM操作を含むロジックを検証できるため、CIや手元での高速な回帰テストに利用。 |

## 7. 工夫した点・技術的な課題とその解決

- **3段階の音声フォールバック設計**: リスニング問題の音声を「①同梱の事前生成mp3(Kokoro TTS、高品質)②ブラウザ標準Web Speech API(環境を選ばない)③Claude Artifactのプラットフォーム音声(オプション)」の優先順位で自動選択する`AUD`オブジェクトを実装。`hasPiper(u)`で対象の問題に事前生成音声があるかを判定し、ユーザーが設定画面でエンジンを手動固定することも可能にしています。これにより、音声ファイルを含まない/再生できない環境でも、リスニング学習機能自体が完全に失われることがない設計になっています。
- **公開リポジトリへの音声ファイル同梱の判断**: このアプリはClaude Artifact上で204個のmp3ファイルを公開していましたが、実際にコード(`PIPER_AUDIO`マッピング)から参照されているのは102個のみで、残り102個は過去の生成作業で残った未参照の重複ファイルでした。リポジトリ化にあたり、実際に使われている102個のみを`audio/k/`以下に同梱し、不要な未参照ファイルは含めていません。音声自体は実在する人物の声を録音したものではなく、オープンソースのニューラル音声合成モデルKokoroによる合成音声です。
- **間隔反復(スペースドリピティション)の復習キュー**: 間違えた問題を即座に再出題するのではなく、翌日以降に間隔を空けて再出題する仕組みを実装。類題を解いても同じ分野で間違いが続く場合は、優先度の高い復習項目として扱われるようにしています。
- **チャンク分割によるデータ同期**: Claude Artifactの`db`機能に保存できる1ドキュメントあたりのサイズ制限(256KB)に対応するため、学習記録をUTF-8の実バイト数ベースで複数チャンクに分割して保存する`splitChunks`関数と、ハッシュ値(FNV)による差分検知・復元処理を実装しています。
- **デュアル永続化(Artifact DB / localStorageフォールバック)**: 同じコードベースが「Claude Artifactとして複数端末同期ありで動く」場合と「単体の静的サイトとしてlocalStorageのみで動く」場合の両方に対応できるよう、永続化層を抽象化しました。

## 8. 検証・評価

自動テストのフレームワークとしては [jsdom](https://github.com/jsdom/jsdom) を使い、ヘッドレスでDOMを再現した上で実際のアプリコードを実行する形の回帰テストを行っています(`tests/smoke.test.js`、`npm test` で実行可能)。具体的には以下を自動検証しています。

- アプリ初期化時(オンボーディングモーダル表示を含む)にJavaScript例外が発生しないこと
- 全10画面(ホーム/今日のプラン/実力診断/演習/公式問題集/復習/弱点分析/問題登録/学習履歴/設定)を切り替えてもJavaScript例外が発生しないこと
- 公開前に除去した個人情報(開発時のニックネーム)がコードに再混入していないこと(回帰防止)

このテストでは、`window.claude`(Claude Artifactランタイム)を定義しない状態で実行することで、「プラットフォーム機能が無い環境でもアプリが例外を投げずにフォールバック経路へ正しく委ねられるか」も合わせて検証しています。

開発中は、これに加えて Playwright による実ブラウザ(`file://`での読み込み)での視覚的な確認・コンソールエラー/未捕捉例外の検出も行いました。

【要確認:このリポジトリにはスモークテスト1本のみを同梱しています。開発時に使っていたテストスイート一式(採点ロジック・復習キューの間隔計算・同期のチャンク分割等、個別機能ごとの詳細なテスト)を追加で含めるかはご判断ください】

## 9. セットアップと実行方法

依存パッケージを使うのは「ローカルサーバーの起動」と「テストの実行」だけで、アプリ本体はビルド不要の素のHTML/CSS/JSです。

```bash
# 1. リポジトリを取得してVS Codeで開く
git clone <このリポジトリのURL>
cd toeic-900-coach
code .

# 2. (任意)依存パッケージをインストール
#    - ローカルサーバー起動用の `serve`
#    - テスト実行用の `jsdom`
npm install

# 3a. 最も手軽な方法: index.html をブラウザで直接開く
#     (VS Codeなら index.html を右クリック→「Reveal in Finder/Explorer」→ダブルクリック、
#      または拡張機能「Live Server」の "Open with Live Server" が簡単です)

# 3b. ローカルサーバー経由で開く場合
npm start
# -> http://localhost:5500 をブラウザで開く

# 4. 自動テストの実行
npm test
```

**動作環境についての注意**:

- 本アプリはPC・スマートフォンどちらでも使える幅可変レイアウトですが、サイドバー付きのデスクトップ的な画面構成を基準にデザインされています。
- このリポジトリ単体(Claude Artifact環境の外)で開いた場合、データ保存はブラウザの `localStorage` に自動的にフォールバックします(=この端末にしか保存されず、他の端末とは同期されません)。
- リスニング音声は、同梱の事前生成済みmp3(`audio/k/`配下)、またはブラウザ標準のWeb Speech API(音声合成)で再生されるため、**このリポジトリ単体でも音声付きの学習機能がそのまま使えます**。設定画面で音声エンジンを「自動/ブラウザ標準/プラットフォーム」から切り替え可能です。
- AIサンプル生成機能は、Claude Artifactのランタイム機能に依存しているため、このリポジトリ単体では応答を生成しません。この機能を使わない前提でも、問題バンクに含まれる演習・診断・採点・復習機能はすべて利用できます。

## 10. 今後の改善点

- 複数端末同期を、Claude Artifact環境に依存しない形(独自の軽量バックエンド)でも使えるように拡張する。
- 開発時に使っていた詳細なテストスイート(採点ロジック・間隔反復計算の単体テスト等)をリポジトリに整理して追加する。
- PWA化(マニフェスト・Service Worker)して、オフラインでも安定して使える&ホーム画面に追加できるようにする。
- 問題バンクを増強し、Part 1〜7それぞれの出題パターン・難易度バリエーションを拡充する。
- 単一の `app.js`(約2,100行)を機能単位のモジュールに分割し、保守性を高める。

## ライセンスについて

このリポジトリにはまだライセンスファイルを含めていません。公開にあたっては、以下のような選択肢からご判断ください。

- **MIT License**: 改変・再配布・商用利用を広く許可する、最も一般的なオープンソースライセンス。
- **Apache License 2.0**: MITに近いが、特許に関する明示的な条項を含む。
- **All rights reserved(ライセンスファイルなし)**: ポートフォリオとして「コードを見てもらう」ことが目的で、第三者による再利用を想定しない場合。

同梱の音声ファイル(`audio/k/*.mp3`)はKokoro(オープンソースのニューラル音声合成モデル)による合成音声です。再配布・利用条件についてはKokoro本体のライセンスも併せてご確認ください。

---

## English Summary

**TOEIC 900 Coach** is a personal, client-side learning coach web app for TOEIC Listening & Reading test-takers aiming for a 900 score, unifying diagnostic testing, Part-by-Part practice, exam-style scoring with explanations, spaced-repetition review, and weak-point analysis into a single dashboard. Built as a dependency-free, client-side single-page app (vanilla JavaScript, no framework, no build step), it was originally hosted as a Claude Artifact and uses that platform's runtime capabilities for optional cross-device data sync and AI-assisted sample generation, with a `localStorage` fallback so the same codebase also runs as a fully static site with no backend. A notable design point is the three-tier audio engine: pre-rendered listening-passage audio (synthesized once with the open-source neural TTS model Kokoro and shipped in the repo), a browser-native Web Speech API fallback that works in any modern browser with zero dependencies, and an optional platform-provided TTS path — so listening practice remains fully functional even outside the Claude Artifact runtime. Other engineering highlights include a spaced-repetition review queue for missed questions, byte-accurate chunked data sync to respect a 256KB per-document storage limit, and procedurally generated inline-SVG illustrations for Part 1 photo-description questions (no external image assets). Of the 204 audio files originally published alongside this artifact, only the 102 actually referenced by the question bank are included here; the remainder were unreferenced leftovers from an earlier generation pass. The repository includes a jsdom-based smoke test (`npm test`) that boots the app with no `window.claude` runtime present (exercising every fallback path) and cycles through all ten screens, asserting zero JS errors and guarding against reintroducing personal data into the published code. Setup requires no build step: clone, optionally `npm install` for a local dev server and test runner, and open `index.html` directly in a browser — listening audio works out of the box via the bundled mp3 files or the browser's built-in speech synthesis.
