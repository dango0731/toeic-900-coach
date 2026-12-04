/**
 * スモークテスト(簡易の自動回帰テスト)
 * ------------------------------------------------------------
 * このアプリはビルドツールやフレームワークを使わない素のHTML/CSS/JSなので、
 * ユニットテストフレームワークの代わりに jsdom で実際のDOMを再現し、
 * 「主要な画面が例外無く描画できるか」を機械的に確認する最小限のテストです。
 *
 * このアプリは起動時に音声エンジン(Web Speech API / Audio要素)と
 * Claude Artifactランタイム(window.claude、同期・AIサンプル生成)の
 * 有無を自動判定するため、jsdomにはそれらのAPIが無いことによる初期化時の
 * 例外を避けるための最小限のスタブを用意しています(= 「未対応環境では
 * 何もしない」フォールバック経路が正しく働くかどうかの確認でもあります)。
 *
 * 実行方法:  npm test   (内部で `node tests/smoke.test.js` を呼びます)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
const bank = fs.readFileSync(path.join(ROOT, 'assets/js/question-bank.js'), 'utf-8');
const js = fs.readFileSync(path.join(ROOT, 'assets/js/app.js'), 'utf-8');

// 試験日からの残り日数などの表示を決定的にテストするため、Dateを固定日時に差し替える。
class MockDate extends Date {
  constructor(...args) { if (args.length === 0) super(2026, 10, 18, 12, 0, 0); else super(...args); }
  static now() { return new MockDate().getTime(); }
}

let failed = false;
const errors = [];

const dom = new JSDOM(html, {
  runScripts: 'outside-only',
  url: 'https://example.com/',
  pretendToBeVisual: true,
  beforeParse(window) {
    window.Date = MockDate;
    window.onerror = (msg, _src, _line, _col, err) => { errors.push({ msg, stack: err && err.stack }); };

    // jsdomは scrollTo を実装していない(ルート遷移のたびに呼ばれる)のでスタブする
    window.scrollTo = () => {};

    // jsdomのwindowグローバルには TextEncoder が無い(同期機能のハッシュ計算で使用)
    window.TextEncoder = TextEncoder;

    // Web Speech API(ブラウザ標準TTSフォールバック)はjsdomに存在しないため、
    // 「使えない」状態を模した最小スタブを用意する(= speechSynthesisフォールバックが
    // 使えない環境でもアプリが例外を投げず、Kokoro音声/他経路に委ねることの確認)。
    window.speechSynthesis = {
      getVoices: () => [],
      cancel: () => {},
      speak: () => {},
      onvoiceschanged: null,
    };
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };

    // 事前生成済みmp3(Kokoro音声)の再生用。jsdomはメディア再生をサポートしないため、
    // 「再生開始してもすぐ終わる」ダミー実装にする(onended/onerrorを呼ばない=自動再生しない)。
    window.Audio = function () {
      return {
        play: () => Promise.resolve(),
        pause: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        set src(_v) {},
        set playbackRate(_v) {},
      };
    };

    // window.claude (Claude Artifactランタイム)は存在しない前提=
    // 同期・AIサンプル生成・プラットフォームTTS・ダウンロードはすべて
    // 「オフライン/このブラウザのみ」側のフォールバック経路を通ることを確認する。
    // (= window.claude を定義しないことが、ここでの意図的なテスト条件)
  }
});
const { window } = dom;

try {
  window.eval(bank);
} catch (e) {
  console.error('[FAIL] question-bank.js の読み込み自体が例外を投げました:', e.message);
  process.exit(1);
}

try {
  window.eval(js);
} catch (e) {
  console.error('[FAIL] app.js の読み込み自体が例外を投げました:', e.message);
  console.error(e.stack);
  process.exit(1);
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

function check(label, condition) {
  if (condition) {
    console.log(`[PASS] ${label}`);
  } else {
    console.log(`[FAIL] ${label}`);
    failed = true;
  }
}

(async () => {
  await wait(500);
  check('初期描画(オンボーディングモーダル表示)でJSエラーが発生しない', errors.length === 0);
  if (errors.length) console.log(JSON.stringify(errors.slice(-3), null, 2));
  errors.length = 0;

  const navLinks = Array.from(window.document.querySelectorAll('#nav a')).map((a) => a.textContent);
  check('ナビゲーションに想定タブ数(10個)が描画される', navLinks.length === 10);

  for (const route of ['home', 'plan', 'diagnostic', 'practice', 'mock', 'review', 'analysis', 'register', 'history', 'prefs']) {
    window.location.hash = `#${route}`;
    window.dispatchEvent(new window.Event('hashchange'));
    await wait(30);
  }
  check('全画面(10タブ)を切り替えてもJSエラーが発生しない', errors.length === 0);
  if (errors.length) console.log(JSON.stringify(errors.slice(-3), null, 2));

  // 公開版のコードに、置き換え忘れの個人名(開発時のニックネーム)が残っていないことを確認する。
  // これは「安全確認」ステップで行った個人情報除去が今後も維持されることを保証するための回帰テスト。
  const leaked = /(?<![A-Za-z])kei(?![A-Za-z])/.test(js) || /(?<![A-Za-z])kei(?![A-Za-z])/.test(bank);
  check('個人名(開発時ニックネーム)がコードに残っていない', !leaked);

  check('ALL DONE', true);
  process.exit(failed ? 1 : 0);
})();
