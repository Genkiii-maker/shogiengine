'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const logEl = $('engine-log');
  let engine = null;
  let engineReady = false;
  let currentVariant = '';
  let scriptPromise = null;
  let searching = false;
  const logLines = [];

  function setPill(id, text, kind = 'muted') {
    const el = $(id);
    el.textContent = text;
    el.className = `pill ${kind}`;
  }

  function log(line) {
    logLines.push(String(line));
    if (logLines.length > 220) logLines.splice(0, logLines.length - 220);
    logEl.textContent = logLines.join('\n');
    logEl.scrollTop = logEl.scrollHeight;
  }

  function wasmSimdSupported() {
    if (typeof WebAssembly === 'undefined' || typeof WebAssembly.validate !== 'function') return false;
    // A minimal module whose function type returns v128. Validation fails without SIMD support.
    const bytes = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123]);
    try { return WebAssembly.validate(bytes); } catch (_) { return false; }
  }

  function updateEnvironment() {
    const secure = window.isSecureContext;
    const isolated = window.crossOriginIsolated === true;
    const sab = typeof SharedArrayBuffer !== 'undefined';
    const simd = wasmSimdSupported();
    $('secure-state').textContent = secure ? 'OK' : 'NG';
    $('isolation-state').textContent = isolated ? 'OK' : '未有効';
    $('sab-state').textContent = sab ? '利用可能' : '利用不可';
    $('simd-state').textContent = simd ? '対応' : '非対応';
    setPill('environment-state', secure && isolated && sab ? '起動条件OK' : '確認が必要', secure && isolated && sab ? 'good' : 'warn');
  }

  function waitFor(prefix, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      if (!engine) return reject(new Error('エンジンが起動していません。'));
      const listener = (line) => {
        if (String(line).startsWith(prefix)) {
          engine.removeMessageListener(listener);
          clearTimeout(timer);
          resolve(String(line));
        }
      };
      const timer = setTimeout(() => {
        engine.removeMessageListener(listener);
        reject(new Error(`応答待ちタイムアウト: ${prefix}`));
      }, timeoutMs);
      engine.addMessageListener(listener);
    });
  }

  function sendAndWait(command, expected, timeoutMs) {
    const response = waitFor(expected, timeoutMs);
    engine.postMessage(command);
    log(`> ${command}`);
    return response;
  }

  function loadEngineScript(variant) {
    if (scriptPromise && currentVariant === variant) return scriptPromise;
    if (scriptPromise) return Promise.reject(new Error('別のエンジンを読み込み中です。ページを再読み込みしてください。'));
    currentVariant = variant;
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `./engine/${variant}/yaneuraou.js`;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`エンジンJSを読み込めません: ${script.src}`));
      document.head.appendChild(script);
    });
    return scriptPromise;
  }

  function handleEngineLine(line) {
    const text = String(line);
    log(`< ${text}`);
    if (text.startsWith('info ')) {
      const depth = text.match(/\bdepth (\d+)/)?.[1];
      const score = text.match(/\bscore (cp|mate) (-?\d+)/);
      const nodes = text.match(/\bnodes (\d+)/)?.[1];
      const time = text.match(/\btime (\d+)/)?.[1];
      const pv = text.match(/\bpv (.+)$/)?.[1];
      const scoreText = score ? (score[1] === 'mate' ? `詰み ${score[2]}` : `評価値 ${score[2]}`) : '評価値 —';
      $('latest-info').textContent = [depth ? `深さ ${depth}` : '', scoreText, nodes ? `${Number(nodes).toLocaleString()} nodes` : '', time ? `${time} ms` : '', pv ? `読み筋: ${pv}` : ''].filter(Boolean).join(' · ');
    }
    if (text.startsWith('bestmove ')) {
      searching = false;
      setPill('search-state', '解析完了', 'good');
      $('stop').disabled = true;
      $('analyze').disabled = !engineReady;
      const move = text.split(/\s+/)[1] || '—';
      $('bestmove').textContent = move;
      if (move === '(none)') $('latest-info').textContent = 'この局面には指し手がありません。';
    }
  }

  async function startEngine() {
    if (engineReady) return;
    if (engine) throw new Error('エンジンの起動処理が途中です。ページを再読み込みしてください。');
    updateEnvironment();
    if (!window.isSecureContext) throw new Error('HTTPSで開いてください。GitHub PagesのURLなら通常はHTTPSです。');
    if (window.crossOriginIsolated !== true || typeof SharedArrayBuffer === 'undefined') {
      throw new Error('Cross-Origin Isolationがまだ有効ではありません。ページを一度再読み込みし、アドレスがHTTPSであることを確認してください。');
    }

    const variant = wasmSimdSupported() ? 'sse42' : 'nosimd';
    const globalName = `YaneuraOu_${variant}`;
    setPill('engine-state', `${variant}版を読み込み中`, 'warn');
    await loadEngineScript(variant);
    const factory = window[globalName];
    if (typeof factory !== 'function') throw new Error(`${globalName} が見つかりません。エンジンファイル一式を確認してください。`);

    log(`エンジン初期化: ${variant}`);
    engine = await factory();
    engine.addMessageListener(handleEngineLine);

    await sendAndWait('usi', 'usiok');
    const hash = Number($('hash-size').value);
    const threads = Number($('threads').value);
    engine.postMessage(`setoption name USI_Hash value ${hash}`);
    engine.postMessage(`setoption name Threads value ${threads}`);
    engine.postMessage('setoption name USI_Ponder value false');
    engine.postMessage('setoption name PvInterval value 250');
    log(`> setoption name USI_Hash value ${hash}`);
    log(`> setoption name Threads value ${threads}`);
    log('> setoption name USI_Ponder value false');
    log('> setoption name PvInterval value 250');
    await sendAndWait('isready', 'readyok', 60000);

    engineReady = true;
    setPill('engine-state', '起動完了', 'good');
    $('analyze').disabled = false;
    $('start-engine').disabled = true;
    $('start-engine').textContent = '起動済み';
    $('latest-info').textContent = `やねうら王を起動しました（${variant} / Hash ${hash}MB / Threads ${threads}）。`;
  }

  async function analyzePosition() {
    if (!engineReady || searching) return;
    const position = $('position-command').value.trim();
    if (!/^position\s+(startpos|sfen)\b/.test(position) || /[\r\n]/.test(position)) {
      throw new Error('局面コマンドは1行で「position startpos ...」または「position sfen ...」の形にしてください。');
    }
    const movetime = Number($('think-time').value);
    $('bestmove').textContent = '思考中…';
    $('latest-info').textContent = '探索中';
    setPill('search-state', '思考中', 'warn');
    $('analyze').disabled = true;
    $('stop').disabled = false;
    searching = true;
    engine.postMessage(position);
    log(`> ${position}`);
    engine.postMessage(`go movetime ${movetime}`);
    log(`> go movetime ${movetime}`);
  }

  $('start-engine').addEventListener('click', async () => {
    $('start-engine').disabled = true;
    try {
      await startEngine();
    } catch (error) {
      setPill('engine-state', '起動失敗', 'bad');
      log(`ERROR: ${error.message || error}`);
      $('start-engine').disabled = false;
      $('latest-info').textContent = error.message || String(error);
    }
  });

  $('analyze').addEventListener('click', async () => {
    try { await analyzePosition(); }
    catch (error) { log(`ERROR: ${error.message || error}`); $('latest-info').textContent = error.message || String(error); }
  });

  $('stop').addEventListener('click', () => {
    if (!engine || !searching) return;
    engine.postMessage('stop');
    log('> stop');
    setPill('search-state', '停止要求中', 'warn');
    $('stop').disabled = true;
  });

  $('clear-log').addEventListener('click', () => { logLines.length = 0; logEl.textContent = 'ログを消去しました。'; });
  window.addEventListener('pagehide', () => { try { if (engine) engine.terminate(); } catch (_) {} });
  updateEnvironment();
  window.addEventListener('pageshow', updateEnvironment);
  log('準備完了。まず動作環境を確認して「エンジンを起動」を押してください。');
})();
