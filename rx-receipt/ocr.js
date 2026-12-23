/* RX Receipt — OCR (Tesseract.js vendored locally, runs fully in the browser, no API keys, image never leaves the device)
 *
 * Pickle 앱 WebView는 미니앱을 엄격한 CSP(`default-src 'none'`)로 실행하고,
 * `'unsafe-eval'`(new Function/eval), `'wasm-unsafe-eval'`(WebAssembly), `blob:` Worker,
 * 로컬 파일 fetch 를 모두 막는다. 그래서 OCR 엔진은 전부 로컬 정적 classic <script src>
 * 로만 불러 메인 스레드에서 실행한다:
 *   - vendor/tesseract/lang/kor.js · eng.js  : 학습데이터(gzip+base64) → window.__RX_TESSDATA_B64
 *   - vendor/tesseract/rx-core-data.js       : asm.js 코어의 정적 메모리 초기화 데이터(__rxCoreData)
 *   - vendor/tesseract/tesseract-core.asm.js : Tesseract 순수 JS(asm.js) 코어 → window.TesseractCoreASM
 *   - vendor/tesseract/rx-worker-main.js     : tesseract.js 워커 스크립트를 메인 스레드용으로 감싼 정적 스크립트
 * 이 파일에는 new Function / eval / Blob Worker / 네트워크·파일 fetch 가 전혀 없다.
 * (학습데이터는 메모리 안의 base64 를 Response 객체로 돌려줄 뿐 실제 요청을 보내지 않는다.)
 */
(function (global) {
  'use strict';

  var OCR_BUILD = 'OCR v9';
  var VENDOR = 'vendor/tesseract/';
  var LANGS = 'kor+eng';
  var WORKER_ID = 1;
  function absUrl(p) { return new URL(p, document.baseURI).href; }
  function noop() {}

  var sharedEngine = null;      // { mode: 'main', session }
  var assetsPromise = null;
  var router = null;
  var lastDiag = null;          // 마지막 OCR 엔진 준비 진단 정보 (실패 시 화면 표시용)

  /* base64(gzip) 학습데이터를 Uint8Array 로 디코드한다 */
  function decodeTessdata(code) {
    var b64 = global.__RX_TESSDATA_B64 && global.__RX_TESSDATA_B64[code];
    if (!b64) throw new Error('OCR 언어 데이터를 찾지 못했습니다: ' + code);
    var bin = atob(b64);
    var u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  /* --- router: tesseract.js 워커 스크립트 <-> 메인 스레드 세션 브리지 --- */
  function ensureRouter() {
    if (router) return router;
    router = {
      handler: null,            // rx-worker-main.js 가 등록하는 message 핸들러
      onReply: null,            // 현재 세션의 응답 콜백
      onError: null,            // 현재 세션의 오류 콜백
      /* 워커가 부르는 fetch 대체 — 네트워크 요청 없이 내장 학습데이터를 돌려준다 */
      fetchTessdata: function (url) {
        var m = /([A-Za-z]+)\.traineddata(\.gz)?$/.exec(String(url || ''));
        if (!m) return Promise.reject(new Error('OCR 언어 데이터를 찾지 못했습니다: ' + url));
        try {
          var u8 = decodeTessdata(m[1]);
          return Promise.resolve(new Response(u8, { status: 200, headers: { 'Content-Type': 'application/octet-stream' } }));
        } catch (e) { return Promise.reject(e); }
      },
      deliverReply: function (msg) {
        setTimeout(function () { if (router.onReply) router.onReply(msg); }, 0);
      },
    };
    global.__RX_OCR_ROUTER = router;
    return router;
  }

  /* --- vendor assets: 정적 classic <script src> 로드 (CSP script-src 'self') --- */
  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () { if (s.parentNode) s.parentNode.removeChild(s); resolve(); };
      s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); reject(new Error('OCR 리소스를 불러오지 못했습니다: ' + url)); };
      document.head.appendChild(s);
    });
  }

  function loadAssets(diag) {
    if (assetsPromise) return assetsPromise;
    assetsPromise = (async function () {
      ensureRouter();
      var d = diag || {};
      d.baseURI = String((global.document && document.baseURI) || '');
      d.assets = d.assets || [];
      function step(name, url) {
        try { d.assets.push({ name: name, url: String(url) }); return true; }
        catch (e) { return false; }
      }
      try {
        var uKor = absUrl(VENDOR + 'lang/kor.js'), uEng = absUrl(VENDOR + 'lang/eng.js');
        step('kor', uKor); step('eng', uEng);
        await Promise.all([loadScript(uKor), loadScript(uEng)]);
        var uData = absUrl(VENDOR + 'rx-core-data.js'); step('core-data', uData);
        await loadScript(uData);
        var uCore = absUrl(VENDOR + 'tesseract-core.asm.js'); step('core-asm', uCore);
        await loadScript(uCore);
        var tess = global.__RX_TESSDATA_B64 || {};
        if (!tess.kor || !tess.eng) throw new Error('OCR 언어 데이터가 올바르지 않습니다. (kor=' + (tess.kor ? 'ok' : '없음') + ', eng=' + (tess.eng ? 'ok' : '없음') + ')');
        if (typeof global.TesseractCoreASM !== 'function' || !global.__rxCoreData || !global.__rxCoreData.length) throw new Error('OCR 엔진 코어가 올바르지 않습니다.');
        if (!router.handler) {
          var uWorker = absUrl(VENDOR + 'rx-worker-main.js'); step('worker-main', uWorker);
          await loadScript(uWorker);
        }
        if (!router.handler) throw new Error('OCR 엔진 스크립트를 초기화하지 못했습니다. (rx-worker-main.js 핸들러 없음)');
        return true;
      } catch (e) {
        var err = (e instanceof Error) ? e : new Error(String(e));
        err.ocrStage = 'loadAssets';
        err.ocrStageLabel = '스크립트 로드 (loadAssets)';
        err.ocrDiag = d;
        throw err;
      }
    })();
    assetsPromise.catch(function () { assetsPromise = null; });
    return assetsPromise;
  }

  /* --- main-thread bridge (worker 스크립트는 메인 스레드에서 바로 실행된다) --- */
  function makeMainBridge() {
    ensureRouter();
    return {
      mode: 'main',
      postMessage: function (msg) {
        setTimeout(function () {
          if (!router.handler) { if (router.onError) router.onError(new Error('OCR 엔진이 준비되지 않았습니다.')); return; }
          try { router.handler({ data: msg }); }
          catch (e) { if (router.onError) router.onError(e); }
        }, 0);
      },
      setHandler: function (onMessage, onError) { router.onReply = onMessage; router.onError = onError; },
      terminate: function () { router.onReply = null; router.onError = null; },
    };
  }

  function makeSession(bridge) {
    var pending = {};
    var seq = 0;
    var failed = null;
    var progressFn = noop;

    function failAll(err) {
      failed = err;
      Object.keys(pending).forEach(function (k) {
        var p = pending[k]; delete pending[k];
        p.reject(err);
      });
    }

    bridge.setHandler(function (msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.status === 'progress') {
        try { progressFn(msg.data || {}); } catch (e) {}
        return;
      }
      var p = pending[msg.jobId];
      if (!p) return;
      delete pending[msg.jobId];
      if (msg.status === 'resolve') p.resolve(msg.data);
      else p.reject(new Error(String(msg.data == null ? 'OCR 처리 오류' : msg.data)));
    }, failAll);

    function request(action, payload, timeoutMs) {
      if (failed) return Promise.reject(failed);
      var jobId = ++seq;
      return new Promise(function (resolve, reject) {
        var timer = null;
        if (timeoutMs) {
          timer = setTimeout(function () {
            if (pending[jobId]) { delete pending[jobId]; reject(new Error('OCR 엔진 응답 시간 초과: ' + action)); }
          }, timeoutMs);
        }
        pending[jobId] = {
          resolve: function (v) { if (timer) clearTimeout(timer); resolve(v); },
          reject: function (e) { if (timer) clearTimeout(timer); reject(e); },
        };
        try {
          bridge.postMessage({ workerId: WORKER_ID, jobId: jobId, action: action, payload: payload });
        } catch (e) {
          if (timer) clearTimeout(timer);
          delete pending[jobId];
          reject(e);
        }
      });
    }

    return {
      request: request,
      setProgress: function (fn) { progressFn = fn || noop; },
      failAll: failAll,
      terminate: function () { bridge.terminate(); },
    };
  }

  /* Emscripten FS 안의 traineddata 파일 크기 확인 (loadLanguage 가 실제로 파일을 썼는지 검증) */
  async function fsStatSize(session, path) {
    try {
      var st = await session.request('FS', { method: 'stat', args: [path] }, 15000);
      var sz = st && st.size;
      if (typeof sz === 'string') sz = Number(sz);
      return (typeof sz === 'number' && isFinite(sz)) ? sz : null;
    } catch (e) { return -1; }
  }

  async function initSession(session, diag) {
    /* 엔진 코어(순수 JS asm.js)는 로딩·초기화가 수십 초 걸릴 수 있어 타임아웃을 두지 않는다.
     * 각 단계 이름을 diag.steps 에 남기고, 실패한 단계(err.ocrStage)를 오류에 붙여
     * 화면에서 "어느 단계에서 무엇이 실패했는지" 바로 알 수 있게 한다.
     *
     * 주의: tesseract.js worker 의 loadLanguage 는 langPath 가 is-url("http://host/path" 형태)일
     * 때만 fetch 로 학습데이터를 읽는다. Pickle WebView 의 pickle-artifact:// 나 file:// 같은
     * 커스텀 스킴에서는 fetch 경로를 타지 않고 빈 캐시를 읽어 0바이트 traineddata 를 쓰고,
     * 그 결과 initialize 가 "initialization failed" 로 실패한다. 그래서 언어 학습데이터는
     * URL 대신 이미 메모리에 올라온 __RX_TESSDATA_B64 바이트를 langs[].data 로 직접 넘긴다.
     * (worker 는 이 바이트가 gzip 이면 스스로 gunzip 해서 FS 에 기록한다.) */
    var stages = [
      { action: 'load', label: 'OCR 코어 로드 (load)' },
      { action: 'loadLanguage', label: '언어 데이터 로드 (loadLanguage)' },
      { action: 'initialize', label: '엔진 초기화 (initialize)' },
      { action: 'setParameters', label: '인식 설정 적용 (setParameters)' },
    ];
    diag.steps = diag.steps || [];
    var codes = LANGS.split('+');
    for (var i = 0; i < stages.length; i++) {
      var stg = stages[i];
      var t0 = Date.now();
      var payload;
      if (stg.action === 'load') {
        payload = { options: { logging: false } };
      } else if (stg.action === 'loadLanguage') {
        var langObjs;
        try {
          langObjs = codes.map(function (code) { return { code: code, data: decodeTessdata(code) }; });
        } catch (e) {
          var de = (e instanceof Error) ? e : new Error(String(e));
          de.ocrStage = stg.action; de.ocrStageLabel = stg.label; de.ocrDiag = diag;
          diag.steps.push({ action: stg.action, ok: false, error: String(de.message || de) });
          throw de;
        }
        diag.langData = {};
        langObjs.forEach(function (l) { diag.langData[l.code] = l.data.length; });
        payload = { langs: langObjs, options: { cacheMethod: 'none', gzip: true } };
      } else if (stg.action === 'initialize') {
        payload = { langs: LANGS, oem: 1 };
      } else {
        payload = { params: { tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' } };
      }
      var timeout = stg.action === 'setParameters' ? 30000 : 0;
      try {
        await session.request(stg.action, payload, timeout);
        diag.steps.push({ action: stg.action, ok: true, ms: Date.now() - t0 });
        if (stg.action === 'loadLanguage') {
          var sizes = {};
          for (var j = 0; j < codes.length; j++) {
            sizes[codes[j]] = await fsStatSize(session, '/' + codes[j] + '.traineddata');
          }
          diag.traineddataBytes = sizes;
          var bad = codes.filter(function (c) { return sizes[c] == null || sizes[c] < 1024; });
          if (bad.length) {
            var be = new Error('학습데이터가 비어 있습니다 (' + bad.map(function (c) {
              return c + ': ' + (sizes[c] == null ? '없음' : (sizes[c] < 0 ? '확인 불가' : sizes[c] + ' bytes'));
            }).join(', ') + ')');
            be.ocrStage = stg.action; be.ocrStageLabel = stg.label; be.ocrDiag = diag;
            be.message = '[' + stg.label + '] ' + be.message;
            diag.steps.push({ action: 'verifyTraineddata', ok: false, error: be.message });
            throw be;
          }
        }
      } catch (e) {
        if (e && e.ocrStage === stg.action && e.ocrDiag === diag && /^\[/.test(String(e.message || ''))) throw e;
        var err = (e instanceof Error) ? e : new Error(String(e));
        err.ocrStage = stg.action;
        err.ocrStageLabel = stg.label;
        err.ocrDiag = diag;
        diag.steps.push({ action: stg.action, ok: false, ms: Date.now() - t0, error: String(err.message || err) });
        err.message = '[' + stg.label + '] ' + (err.message || String(err));
        throw err;
      }
    }
  }

  function discardEngine() {
    if (!sharedEngine) return;
    try { sharedEngine.session.terminate(); } catch (e) {}
    sharedEngine = null;
  }

  /* ------------------------------------------------------------------ */
  /* 일반 웹 브라우저용 빠른 엔진: Tesseract.js 5(WASM) + Web Worker      */
  /*   실패하면(구형 브라우저·Worker 차단 등) 아래의 asm.js 메인 스레드  */
  /*   엔진으로 자동 폴백한다. (Pickle WebView 같은 엄격 CSP 환경)        */
  /* ------------------------------------------------------------------ */
  var webBroken = false;

  async function createWebEngine(progressFn, diag) {
    var T = global.Tesseract;
    if (!T || typeof T.createWorker !== 'function') throw new Error('Tesseract.js가 로드되지 않았습니다.');
    if (typeof Worker === 'undefined') throw new Error('Web Worker를 사용할 수 없습니다.');
    if (typeof WebAssembly === 'undefined') throw new Error('WebAssembly를 사용할 수 없습니다.');
    var base = absUrl(VENDOR);
    diag.mode = 'wasm-worker';
    diag.web = { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang' };
    diag.steps = diag.steps || [];
    var t0 = Date.now();
    var curProgress = progressFn || noop;
    var worker = await T.createWorker(LANGS, 1, {
      workerPath: base + 'worker.min.js',
      corePath: base,
      langPath: base + 'lang',
      workerBlobURL: false,
      cacheMethod: 'none',
      gzip: true,
      logger: function (m) { try { curProgress(m); } catch (e) {} },
      errorHandler: function () {}
    });
    diag.steps.push({ action: 'createWorker', ok: true, ms: Date.now() - t0 });
    try {
      var t1 = Date.now();
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      diag.steps.push({ action: 'setParameters', ok: true, ms: Date.now() - t1 });
    } catch (e) {
      diag.steps.push({ action: 'setParameters', ok: false, error: String((e && e.message) || e) });
    }
    return {
      mode: 'wasm-worker',
      diag: diag,
      session: {
        request: async function (action, payload) {
          if (action !== 'recognize') throw new Error('웹 OCR 엔진에서는 지원하지 않는 요청입니다: ' + action);
          var res = await worker.recognize(payload.image, payload.options || {}, payload.output || { blocks: true, text: true, hocr: true, tsv: true });
          return (res && res.data !== undefined) ? res.data : res;
        },
        setProgress: function (fn) { curProgress = fn || noop; },
        failAll: noop,
        terminate: function () { try { worker.terminate(); } catch (e) {} }
      }
    };
  }

  async function getEngine(progressFn) {
    if (sharedEngine) {
      sharedEngine.session.setProgress(progressFn);
      return sharedEngine;
    }
    var diag = {
      build: OCR_BUILD,
      baseURI: String((global.document && document.baseURI) || ''),
      href: String((global.location && global.location.href) || ''),
      origin: String(global.origin != null ? global.origin : ''),
      userAgent: String((global.navigator && global.navigator.userAgent) || ''),
      assets: [],
      steps: [],
    };
    lastDiag = diag;
    if (!webBroken) {
      try {
        var webEngine = await createWebEngine(progressFn, diag);
        sharedEngine = webEngine;
        return sharedEngine;
      } catch (webErr) {
        webBroken = true;
        diag.webError = String((webErr && webErr.message) || webErr);
        diag.mode = 'asm-main';
      }
    }
    var ms = null;
    try {
      await loadAssets(diag);
      var mb = makeMainBridge();
      ms = makeSession(mb);
      ms.setProgress(progressFn);
      await initSession(ms, diag);
    } catch (e) {
      if (ms) { try { ms.terminate(); } catch (e2) {} }
      var err = (e instanceof Error) ? e : new Error(String(e));
      if (!err.ocrStage) { err.ocrStage = 'engine'; err.ocrStageLabel = 'OCR 엔진 준비'; }
      err.ocrDiag = diag;
      diag.failed = true;
      throw err;
    }
    sharedEngine = { mode: 'asm-main', session: ms, diag: diag };
    return sharedEngine;
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result)); };
      fr.onerror = function () { reject(new Error('이미지를 읽을 수 없습니다.')); };
      fr.readAsDataURL(file);
    });
  }

  /* 재스크린샷·여백 캡처 대응: 화면에 띄운 판매화면 사진을 다시 스샷 찍으면 상하좌우에 앱 배경·
   * 상태표시줄·대화 입력창·여백이 붙어 판매 화면이 작아진다. 그러면 1차 전체 OCR 이 흐려지고
   * 표 영역 크롭 좌표도 어긋나 상품/처방이 통째로 누락된다(예: 세로 폰 스샷 1080×2400).
   * 그래서 OCR 전에 배경 여백을 잘라내 판매 화면 부분만 남긴다.
   *  - 가장자리 밝기 중앙값을 배경으로 보고, 그와 18 이상 다른 픽셀을 '내용'으로 본다.
   *  - 균일한 테두리 줄(내용 0.4% 미만)은 잘라낸다.
   *  - 세로로 빈 줄(내용 0.3% 미만)이 화면 높이의 6% 이상 이어지며 블록이 나뉘면(상태표시줄·
   *    헤더·입력창 등) 가장 큰 내용 블록만 남긴다(가로 범위도 내용 열로 좁힘).
   *  - 원본 판매화면 스크린샷처럼 여백이 거의 없으면 아무것도 자르지 않는다(기존 동작 유지). */
  function detectContentCrop(img, w, h) {
    try {
      var maxDim = 320;
      var s = Math.min(1, maxDim / Math.max(w, h));
      var tw = Math.max(1, Math.round(w * s)), th = Math.max(1, Math.round(h * s));
      if (tw < 40 || th < 40) return null;
      var tc = document.createElement('canvas'); tc.width = tw; tc.height = th;
      var tx = tc.getContext('2d', { willReadFrequently: true });
      if (!tx) return null;
      tx.drawImage(img, 0, 0, tw, th);
      var d = tx.getImageData(0, 0, tw, th).data;
      var lum = new Float32Array(tw * th);
      for (var i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
      var edge = [];
      for (var ex = 0; ex < tw; ex++) { edge.push(lum[ex]); edge.push(lum[(th - 1) * tw + ex]); }
      for (var ey = 0; ey < th; ey++) { edge.push(lum[ey * tw]); edge.push(lum[ey * tw + tw - 1]); }
      edge.sort(function (a, b) { return a - b; });
      var bg = edge[Math.floor(edge.length / 2)];
      var T = 18;
      var rowFrac = new Float32Array(th), colCnt = new Float32Array(tw);
      for (var yy = 0; yy < th; yy++) {
        var rc = 0;
        for (var xx = 0; xx < tw; xx++) {
          if (Math.abs(lum[yy * tw + xx] - bg) > T) { rc++; colCnt[xx]++; }
        }
        rowFrac[yy] = rc / tw;
      }
      var y0 = 0, y1 = th;
      while (y0 < y1 && rowFrac[y0] < 0.004) y0++;
      while (y1 > y0 && rowFrac[y1 - 1] < 0.004) y1--;
      var colFrac = new Float32Array(tw);
      for (var cx = 0; cx < tw; cx++) colFrac[cx] = colCnt[cx] / th;
      var x0 = 0, x1 = tw;
      while (x0 < x1 && colFrac[x0] < 0.004) x0++;
      while (x1 > x0 && colFrac[x1 - 1] < 0.004) x1--;
      var tw2 = x1 - x0, th2 = y1 - y0;
      if (tw2 < 20 || th2 < 20) return null;
      var trimArea = (tw2 * th2) / (tw * th);
      /* 잘라낸 영역 안에서 빈 줄 기준으로 세로 블록 나누기 */
      var rowCnt = new Float32Array(th2);
      for (var ry = y0; ry < y1; ry++) {
        var c = 0;
        for (var rx = x0; rx < x1; rx++) if (Math.abs(lum[ry * tw + rx] - bg) > T) c++;
        rowCnt[ry - y0] = c;
      }
      var gapMin = Math.max(1, Math.round(th2 * 0.06));
      function nonEmpty(r) { return rowCnt[r] / tw2 >= 0.003; }
      var blocks = [];
      var r = 0;
      while (r < th2) {
        if (!nonEmpty(r)) { r++; continue; }
        var bStart = r, last = r, gap = 0; r++;
        while (r < th2) {
          if (nonEmpty(r)) { last = r; gap = 0; r++; }
          else { gap++; if (gap >= gapMin) break; r++; }
        }
        blocks.push([bStart, last + 1]);
      }
      if (!blocks.length) return null;
      var best = blocks[0];
      for (var bi = 1; bi < blocks.length; bi++) if (blocks[bi][1] - blocks[bi][0] > best[1] - best[0]) best = blocks[bi];
      var bH = best[1] - best[0];
      var bestFrac = bH / th2;
      if (trimArea > 0.93 && bestFrac > 0.5) return null;   /* 여백 거의 없는 원본 스크린샷 — 그대로 둔다 */
      var useBlock = blocks.length > 1 && bestFrac < 0.8;
      var ry0 = y0 + (useBlock ? best[0] : 0), ry1 = y0 + (useBlock ? best[1] : th2);
      var rx0 = x0, rx1 = x1;
      if (useBlock) {
        var bx0 = x1, bx1 = x0;
        for (var bx = x0; bx < x1; bx++) {
          var cc = 0;
          for (var by = ry0; by < ry1; by++) if (Math.abs(lum[by * tw + bx] - bg) > T) cc++;
          if (cc / bH >= 0.01) { if (bx < bx0) bx0 = bx; if (bx + 1 > bx1) bx1 = bx + 1; }
        }
        if (bx1 - bx0 > tw2 * 0.2) { rx0 = bx0; rx1 = bx1; }
      }
      var cw = rx1 - rx0, ch = ry1 - ry0;
      if (cw < tw * 0.15 || ch < th * 0.10) return null;
      if ((cw * ch) / (tw * th) > 0.93) return null;
      var kx = w / tw, ky = h / th;
      var nx0 = Math.round(rx0 * kx), nx1 = Math.round(rx1 * kx), ny0 = Math.round(ry0 * ky), ny1 = Math.round(ry1 * ky);
      if (nx1 - nx0 < w * 0.15 || ny1 - ny0 < h * 0.10) return null;
      return { x: nx0, y: ny0, w: nx1 - nx0, h: ny1 - ny0 };
    } catch (e) { return null; }
  }

  async function loadImageCanvas(file) {
    var url = await readFileAsDataUrl(file);   // data: URL — blob: URL 을 쓰지 않는다
    var img = await new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
      im.src = url;
    });
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    /* 여백·재스크린샷이 있으면 판매 화면 부분만 잘라 OCR 정확도를 지킨다 */
    var crop = detectContentCrop(img, w, h);
    var sx = crop ? crop.x : 0, sy = crop ? crop.y : 0, sw = crop ? crop.w : w, sh = crop ? crop.h : h;
    var scale = Math.max(2, 1800 / sw);
    if (sw * scale > 2800) scale = 2800 / sw;
    if (sh * scale > 2800) scale = Math.min(scale, 2800 / sh);
    if (crop) {
      /* 여백을 잘라 낸 재스크린샷은 판매 화면 부분을 원본 스크린샷과 같은 2800px 폭으로 올린다 */
      var cs = Math.min(2800 / sw, 2800 / sh);
      if (cs > scale) scale = cs;
    }
    if (scale < 1) scale = 1;
    var c = document.createElement('canvas');
    c.width = Math.round(sw * scale);
    c.height = Math.round(sh * scale);
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    // grayscale for cleaner OCR
    var data = ctx.getImageData(0, 0, c.width, c.height);
    var a = data.data;
    for (var i = 0; i < a.length; i += 4) {
      var g = Math.round(0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]);
      a[i] = a[i + 1] = a[i + 2] = g;
    }
    invertDarkBackdrop(a, c.width, c.height);
    ctx.putImageData(data, 0, 0);
    return { canvas: c, width: c.width, height: c.height, scale: scale, crop: crop, origW: w, origH: h };
  }

  /* 어두운 배경(예: 판매 화면의 진한 파란 표 헤더) 위 흰 글자는 Tesseract가 '반전된 글자'로
   * 보고 잘 읽지 못한다(최신 WASM 코어는 일부 보정하지만 pure JS asm.js 코어는 표 헤더를
   * 거의 읽지 못함). 국소 평균 밝기(반경 24px)가 110 미만인 영역만 반전해, 페이지 전체를
   * '밝은 배경 + 어두운 글자'로 맞춘다. integral image 를 쓰는 순수 JS 전처리(약 2.8M px 기준 수십 ms). */
  function invertDarkBackdrop(a, w, h) {
    var stride = w + 1;
    var sum = new Float64Array(stride * (h + 1));
    for (var y = 0; y < h; y++) {
      var row = 0;
      for (var x = 0; x < w; x++) {
        row += a[(y * w + x) * 4];
        sum[(y + 1) * stride + (x + 1)] = sum[y * stride + (x + 1)] + row;
      }
    }
    var r = 24, T = 110;
    for (var yy = 0; yy < h; yy++) {
      var y0 = Math.max(0, yy - r), y1 = Math.min(h - 1, yy + r);
      for (var xx = 0; xx < w; xx++) {
        var x0 = Math.max(0, xx - r), x1 = Math.min(w - 1, xx + r);
        var n = (x1 - x0 + 1) * (y1 - y0 + 1);
        var s = sum[(y1 + 1) * stride + (x1 + 1)] - sum[y0 * stride + (x1 + 1)] - sum[(y1 + 1) * stride + x0] + sum[y0 * stride + x0];
        if (s / n < T) {
          var i = (yy * w + xx) * 4;
          var v = 255 - a[i];
          a[i] = a[i + 1] = a[i + 2] = v;
        }
      }
    }
  }

  function canvasToPngBytes(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error('이미지 변환에 실패했습니다.')); return; }
        var fr = new FileReader();
        fr.onload = function () { resolve(new Uint8Array(fr.result)); };
        fr.onerror = function () { reject(new Error('이미지를 읽을 수 없습니다.')); };
        fr.readAsArrayBuffer(blob);
      }, 'image/png');
    });
  }

  async function runOnEngine(engine, loaded, bytes) {
    var data = await engine.session.request('recognize', {
      image: bytes,
      options: {},
      output: { blocks: true, text: true, hocr: true, tsv: true },
    }, 0);
    var flat = flattenResult(data || {});
    var lines = (flat.lines || []).map(function (l) {
      var b = l.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 };
      var words = (l.words || []).map(function (w) {
        var wb = w.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 };
        return {
          text: String(w.text || '').replace(/\s+/g, ' ').trim(),
          conf: w.confidence || 0,
          x0: wb.x0, x1: wb.x1, y0: wb.y0, y1: wb.y1,
          xc: (wb.x0 + wb.x1) / 2, yc: (wb.y0 + wb.y1) / 2,
        };
      }).filter(function (w) { return w.text !== ''; });
      return {
        text: String(l.text || '').replace(/\s+/g, ' ').trim(),
        conf: l.confidence || 0,
        x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1,
        yc: (b.y0 + b.y1) / 2,
        words: words,
      };
    }).filter(function (l) { return l.text !== '' || l.words.length; });
    lines.sort(function (a, b) { return a.yc - b.yc; });
    return {
      text: flat.text || '',
      lines: lines,
      width: loaded.width,
      height: loaded.height,
      scale: loaded.scale,
      crop: loaded.crop || null,
    };
  }

  function flattenResult(t) {
    var blocks = [], paragraphs = [], lines = [], words = [], symbols = [];
    (t.blocks || []).forEach(function (c) {
      c.paragraphs.forEach(function (r) {
        r.lines.forEach(function (e) {
          e.words.forEach(function (o) {
            o.symbols.forEach(function (i) { symbols.push(Object.assign({}, i, { page: t, block: c, paragraph: r, line: e, word: o })); });
            words.push(Object.assign({}, o, { page: t, block: c, paragraph: r, line: e }));
          });
          lines.push(Object.assign({}, e, { page: t, block: c, paragraph: r }));
        });
        paragraphs.push(Object.assign({}, r, { page: t, block: c }));
      });
      blocks.push(Object.assign({}, c, { page: t }));
    });
    return Object.assign({}, t, { blocks: blocks, paragraphs: paragraphs, lines: lines, words: words, symbols: symbols });
  }

  function progressMapper(onProgress) {
    return function (m) {
      if (!onProgress || !m) return;
      if (m.status === 'recognizing text') {
        onProgress({ stage: 'recognize', progress: m.progress || 0, status: m.status });
        return;
      }
      var st = String(m.status || '');
      if (!st) return;
      var label = 'OCR 엔진 준비 중…';
      if (/loading tesseract core/i.test(st)) label = 'OCR 코어 불러오는 중…';
      else if (/tesseract/i.test(st) && /init/i.test(st)) label = 'OCR 코어 초기화 중…';
      else if (/language|traineddata/i.test(st)) label = 'OCR 언어 데이터 준비 중…';
      else if (/initializing api|initialized api/i.test(st)) label = 'OCR 엔진 초기화 중…';
      onProgress({ stage: 'engine', label: label, status: st, progress: m.progress || 0 });
    };
  }

  async function recognize(file, onProgress) {
    var loaded = await loadImageCanvas(file);
    var bytes = await canvasToPngBytes(loaded.canvas);
    var progressFn = progressMapper(onProgress);
    if (onProgress) onProgress({ stage: 'engine', progress: 0 });
    var engine = await getEngine(progressFn);
    var res = await runOnEngine(engine, loaded, bytes);
    /* 2차 패스: 메인 작업영역(표 영역)만 잘라 확대해 한 번 더 인식한다.
     * 전체 화면에는 좌측 고객 패널·우측 버튼 패널이 섞여 표 헤더와 작은 글씨가
     * 잘 읽히지 않으므로, 1차 결과의 단어 좌표로 표 영역을 추정해 정밀하게 다시 읽는다. */
    try {
      if (onProgress) onProgress({ stage: 'recognize', progress: 0, label: '표 영역 정밀 인식 중…' });
      var rect = computeMainRect(res.lines, loaded.width, loaded.height);
      if (rect) {
        var cw = rect.x1 - rect.x0, ch = rect.y1 - rect.y0;
        var f = 2200 / cw;
        if (f < 1.25) f = 1.25;
        if (cw * f > 2600) f = 2600 / cw;
        if (ch * f > 4200) f = 4200 / ch;
        var c2 = document.createElement('canvas');
        c2.width = Math.round(cw * f); c2.height = Math.round(ch * f);
        var ctx2 = c2.getContext('2d');
        ctx2.imageSmoothingEnabled = true; ctx2.imageSmoothingQuality = 'high';
        ctx2.fillStyle = '#ffffff'; ctx2.fillRect(0, 0, c2.width, c2.height);
        ctx2.drawImage(loaded.canvas, rect.x0, rect.y0, cw, ch, 0, 0, c2.width, c2.height);
        var bytes2 = await canvasToPngBytes(c2);
        var res2 = await runOnEngine(engine, { width: c2.width, height: c2.height, scale: 1 }, bytes2);
        res.main = { lines: res2.lines, text: res2.text, width: res2.width, height: res2.height, rect: rect };
      }
    } catch (e2) { /* 정밀 패스 실패 시 전체 패스 결과만 사용 */ }
    return res;
  }

  /* 지정 영역(원본 이미지 픽셀 좌표 rect={x,y,w,h})만 잘라 확대 OCR 한다. (OCR v9)
   * - 사용자가 스크린샷에서 직접 고른 영역만 읽는다: 여백 자동 크롭(detectContentCrop)과
   *   2차 표 영역 정밀 패스는 쓰지 않고, 선택 영역을 작은 글씨도 선명하도록 약 2000~2800px 폭으로 확대한다.
   * - 인식된 줄·단어 좌표는 원본 이미지 좌표계로 되돌려, 기존 파서(parseSalesScreen·parseRxBlocks·
   *   parseItemsFromLines)가 전체 화면 때와 같은 기준(원본 폭·높이)으로 동작하게 한다. */
  async function recognizeRegion(file, rect, onProgress, opts) {
    var url = await readFileAsDataUrl(file);
    var img = await new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
      im.src = url;
    });
    var ow = img.naturalWidth || img.width;
    var oh = img.naturalHeight || img.height;
    var x0 = rect ? Math.max(0, Math.floor(rect.x)) : 0;
    var y0 = rect ? Math.max(0, Math.floor(rect.y)) : 0;
    var x1 = rect ? Math.min(ow, Math.ceil(rect.x + rect.w)) : ow;
    var y1 = rect ? Math.min(oh, Math.ceil(rect.y + rect.h)) : oh;
    if (x1 - x0 < 8 || y1 - y0 < 8) throw new Error('선택한 영역이 너무 작습니다. 조금 더 크게 지정해 주세요.');
    var cw = x1 - x0, ch = y1 - y0;
    /* 영역 폭을 목표 픽셀 폭(기본 2000px)으로 확대 — 호출측이 서로 다른 두 배율(2000/2200)로
     * 읽어 더 온전한 결과를 고를 수 있게 opts.targetWidth 로 조절한다. */
    var targetW = (opts && opts.targetWidth) || 2000;
    var scale = Math.max(2, targetW / cw);
    if (scale > 6) scale = 6;
    if (cw * scale > 2800) scale = 2800 / cw;
    if (ch * scale > 4200) scale = 4200 / ch;
    if (scale < 1) scale = 1;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(cw * scale));
    c.height = Math.max(1, Math.round(ch * scale));
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, x0, y0, cw, ch, 0, 0, c.width, c.height);
    var data = ctx.getImageData(0, 0, c.width, c.height);
    var a = data.data;
    for (var i = 0; i < a.length; i += 4) {
      var g = Math.round(0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]);
      a[i] = a[i + 1] = a[i + 2] = g;
    }
    invertDarkBackdrop(a, c.width, c.height);
    ctx.putImageData(data, 0, 0);
    var loaded = { canvas: c, width: c.width, height: c.height, scale: scale, crop: { x: x0, y: y0, w: cw, h: ch }, origW: ow, origH: oh };
    var bytes = await canvasToPngBytes(c);
    if (onProgress) onProgress({ stage: 'engine', progress: 0, label: '선택 영역 OCR 준비 중…' });
    var engine = await getEngine(progressMapper(onProgress));
    var res = await runOnEngine(engine, loaded, bytes);
    /* 확대 캔버스 좌표 → 원본 이미지 좌표 */
    var inv = 1 / scale;
    var lines = (res.lines || []).map(function (l) {
      var ws = (l.words || []).map(function (w) {
        return Object.assign({}, w, {
          x0: x0 + w.x0 * inv, x1: x0 + w.x1 * inv, y0: y0 + w.y0 * inv, y1: y0 + w.y1 * inv,
          xc: x0 + (w.xc != null ? w.xc : (w.x0 + w.x1) / 2) * inv, yc: y0 + (w.yc != null ? w.yc : (w.y0 + w.y1) / 2) * inv,
        });
      });
      return Object.assign({}, l, {
        x0: x0 + l.x0 * inv, x1: x0 + l.x1 * inv, y0: y0 + l.y0 * inv, y1: y0 + l.y1 * inv, yc: y0 + l.yc * inv, words: ws,
      });
    }).filter(function (l) { return l.text !== '' || (l.words && l.words.length); });
    lines.sort(byYc);
    var regionRect = { x: x0, y: y0, w: cw, h: ch };
    return {
      text: res.text || '', lines: lines, width: ow, height: oh, scale: 1,
      /* main 을 채워 두면 parseSalesScreen 이 정밀 패스 결과처럼 원본 줄 텍스트(한글 띄어쓰기 보존)를 그대로 쓴다 */
      main: { lines: lines, text: res.text || '', width: ow, height: oh, rect: regionRect },
      crop: regionRect, region: true, regionRect: regionRect, regionScale: scale,
    };
  }

  /* 지정 영역을 "작은 판매화면"처럼 기존 전체 파이프라인(1차 전체 인식 → 2차 표 영역 정밀 패스)으로 읽는다.
   * '전체 영역 다시 인식' 모드용. 결과의 모든 좌표(전체 패스·정밀 패스)를 원본 이미지 좌표계로 되돌려
   * parseSalesScreen 이 원본 화면과 같은 기준으로 해석하게 한다. */
  async function recognizeRegionFull(file, rect, onProgress) {
    var url = await readFileAsDataUrl(file);
    var img = await new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
      im.src = url;
    });
    var ow = img.naturalWidth || img.width;
    var oh = img.naturalHeight || img.height;
    var x0 = rect ? Math.max(0, Math.floor(rect.x)) : 0;
    var y0 = rect ? Math.max(0, Math.floor(rect.y)) : 0;
    var x1 = rect ? Math.min(ow, Math.ceil(rect.x + rect.w)) : ow;
    var y1 = rect ? Math.min(oh, Math.ceil(rect.y + rect.h)) : oh;
    if (x1 - x0 < 8 || y1 - y0 < 8) throw new Error('선택한 영역이 너무 작습니다. 조금 더 크게 지정해 주세요.');
    var cw = x1 - x0, ch = y1 - y0;
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, x0, y0, cw, ch, 0, 0, cw, ch);
    var blob = await new Promise(function (resolve) { try { c.toBlob(resolve, 'image/png'); } catch (e) { resolve(null); } });
    if (!blob) throw new Error('선택한 영역을 이미지로 변환하지 못했습니다.');
    var tmpFile;
    try { tmpFile = new File([blob], 'region.png', { type: 'image/png' }); }
    catch (e) { tmpFile = blob; }
    var res = await recognize(tmpFile, onProgress);
    var acrop = res.crop || null;
    var baseW = acrop ? acrop.w : cw, baseH = acrop ? acrop.h : ch;
    var ox = acrop ? acrop.x : 0, oy = acrop ? acrop.y : 0;
    var kx = (res.width || baseW) / baseW, ky = (res.height || baseH) / baseH;
    function mx(x) { return x0 + ox + x / kx; }
    function my(y) { return y0 + oy + y / ky; }
    function mapLines(lines, fx, fy, bx, by) {
      return (lines || []).map(function (l) {
        var ws = (l.words || []).map(function (w) {
          var wxc = w.xc != null ? w.xc : (w.x0 + w.x1) / 2, wyc = w.yc != null ? w.yc : (w.y0 + w.y1) / 2;
          return Object.assign({}, w, {
            x0: mx(bx + w.x0 * fx), x1: mx(bx + w.x1 * fx), y0: my(by + w.y0 * fy), y1: my(by + w.y1 * fy),
            xc: mx(bx + wxc * fx), yc: my(by + wyc * fy),
          });
        });
        return Object.assign({}, l, {
          x0: mx(bx + l.x0 * fx), x1: mx(bx + l.x1 * fx), y0: my(by + l.y0 * fy), y1: my(by + l.y1 * fy),
          yc: my(by + l.yc * fy), words: ws,
        });
      }).filter(function (l) { return l.text !== '' || (l.words && l.words.length); });
    }
    var fullLines = mapLines(res.lines, 1, 1, 0, 0);
    fullLines.sort(byYc);
    var regionRect = { x: x0, y: y0, w: cw, h: ch };
    var out = {
      text: res.text || '', lines: fullLines, width: ow, height: oh, scale: 1,
      crop: regionRect, region: true, regionRect: regionRect, regionScale: kx,
    };
    if (res.main && res.main.lines && res.main.lines.length) {
      var mr = res.main.rect || { x0: 0, y0: 0, x1: res.width, y1: res.height };
      var fx = (mr.x1 - mr.x0) / (res.main.width || 1), fy = (mr.y1 - mr.y0) / (res.main.height || 1);
      var mainLines = mapLines(res.main.lines, fx, fy, mr.x0, mr.y0);
      mainLines.sort(byYc);
      out.main = {
        lines: mainLines, text: res.main.text || '', width: ow, height: oh,
        rect: { x0: mx(mr.x0), y0: my(mr.y0), x1: mx(mr.x1), y1: my(mr.y1) },
      };
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */
  function compact(s) { return String(s || '').replace(/\s+/g, ''); }
  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function findLabel(line, label) {
    var words = line.words || [];
    var target = compact(label).toLowerCase();
    if (!target) return null;
    for (var i = 0; i < words.length; i++) {
      var acc = '';
      for (var j = i; j < words.length; j++) {
        acc += compact(words[j].text).toLowerCase();
        if (acc === target) {
          var x0 = words[i].x0, x1 = words[j].x1;
          return { x0: x0, x1: x1, cx: (x0 + x1) / 2, i: i, j: j };
        }
        if (acc.length > target.length) break;
      }
    }
    return null;
  }

  function chunksByGap(line, gap) {
    var ws = (line.words || []).filter(function (w) { return w.text !== ''; }).slice().sort(function (a, b) { return a.x0 - b.x0; });
    var chunks = [];
    ws.forEach(function (w) {
      var last = chunks[chunks.length - 1];
      if (last && (w.x0 - last.x1) <= gap) {
        last.words.push(w);
        last.x1 = Math.max(last.x1, w.x1);
      } else {
        chunks.push({ words: [w], x0: w.x0, x1: w.x1 });
      }
    });
    chunks.forEach(function (c) {
      c.text = c.words.map(function (w) { return w.text; }).join(' ').trim();
      c.cx = (c.x0 + c.x1) / 2;
    });
    return chunks;
  }

  function cleanNumericToken(t) {
    var v = String(t || '').trim()
      .replace(/[Oo]/g, '0')
      .replace(/[Il|]/g, '1')
      .replace(/[−–—]/g, '-')
      .replace(/＋/g, '+')
      .replace(/[，]/g, ',')
      .replace(/\s+/g, '');
    return v;
  }

  function isDecimalToken(t) { return /^[+-]?\d{1,2}[.,]\d{1,2}$/.test(t); }
  function isIntegerToken(t) { return /^\d{1,4}$/.test(t); }
  function isMoneyToken(t) { return /^\d{1,3}(,\d{3})+$/.test(t) || /^\d{4,9}$/.test(t); }

  function normalizeDiopter(raw) {
    var v = cleanNumericToken(raw);
    if (v === '') return '';
    if (!/^[+-]?\d+(\.\d+)?$/.test(v)) return String(raw).trim();
    var n = parseFloat(v.replace(',', '.'));
    if (isNaN(n)) return String(raw).trim();
    if (Math.abs(n) < 0.0001) return '0.00';
    var fixed = Math.abs(n).toFixed(2);
    if (v.charAt(0) === '-') return '-' + fixed;
    if (v.charAt(0) === '+') return '+' + fixed;
    return fixed;
  }

  function normalizeNum(raw) {
    var v = cleanNumericToken(raw);
    if (!/^[+-]?\d+(\.\d+)?$/.test(v)) return String(raw || '').trim();
    return v.replace(',', '.');
  }

  // 시력(VA/나안) 값 전용: 소수점이 흐릿해 빠진 '08' 같은 토큰을 '0.8' 로 보정 (시력은 0.x 표기가 일반적)
  function normalizeVa(raw) {
    var v = normalizeNum(raw);
    if (/^0\d$/.test(v)) return '0.' + v.charAt(1);
    return v;
  }

  function nearestAnchor(cx, anchors, tol) {
    var best = null, bestD = Infinity;
    Object.keys(anchors).forEach(function (k) {
      if (anchors[k] == null) return;
      var d = Math.abs(cx - anchors[k]);
      if (d < bestD) { bestD = d; best = k; }
    });
    if (best == null) return null;
    if (tol != null && bestD > tol) return null;
    return { key: best, dist: bestD };
  }

  function parseDate(str) {
    var m = String(str || '').match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (!m) return '';
    function pad(x) { return (x.length < 2 ? '0' : '') + x; }
    return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
  }

  function extractStaff(line, label) {
    var c = compact(line.text || '');
    var re = new RegExp(escapeRe(label) + '[^가-힣A-Za-z]*([가-힣]{2,5}?)(?=' +
      ['검사구분', '판매구분', '완료구분', '검사일자', '판매일자', '판매상태', '정상', '포인트', '방문', '해피콜', '주문', '완료', '$'].join('|') + ')');
    var m = c.match(re);
    if (m) return m[1];
    return '';
  }

  /* ------------------------------------------------------------------ */
  /* parser: optical shop sales-screen capture (판매 탭 · 검사 탭)        */
  /* ------------------------------------------------------------------ */
  function fw2ascii(s) {
    return String(s || '').replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, ' ');
  }
  function wcx(w) { return (w.x0 + w.x1) / 2; }
  function byYc(a, b) { return a.yc - b.yc; }
  function byX0(a, b) { return a.x0 - b.x0; }
  /* 낱말 조각을 원래 띄어쓰기대로 붙인다. OCR 이 한 낱말을 글자별로 쪼갠 경우('블','루','라이트')
   * 간격이 좁으므로 붙이고, 낱말 사이 띄어쓰기만 공백을 넣는다. */
  function joinWordsByGap(ws) {
    var out = '';
    if (!ws || !ws.length) return out;
    var hs = ws.map(function (w) { return Math.max(8, (w.y1 || 0) - (w.y0 || 0)); }).sort(function (a, b) { return a - b; });
    var h = hs[Math.floor(hs.length / 2)] || 24;
    for (var i = 0; i < ws.length; i++) {
      var t = String(ws[i].text || '');
      if (!t) continue;
      if (!out) { out = t; continue; }
      var gap = ws[i].x0 - ws[i - 1].x1;
      var digitEdge = /\d$/.test(out) || /^\d/.test(t);
      out += (digitEdge || gap > h * 0.45 ? ' ' : '') + t;
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  /* 전체 화면 OCR 단어 위치로 메인 작업영역(표)의 좌우 경계를 추정한다.
   *  - 좌측 경계: '구분'·'판매일자'·'판매구분' 등 표 라벨의 x 에서 왼쪽 여백을 뺀 값
   *  - 우측 경계: '저장'·'반품'·'Print'·'지불일자' 등 우측 패널 버튼의 x 에서 여백을 뺀 값
   * 이 영역만 잘라 한 번 더 OCR(정밀 패스)하면 작은 표 글씨와 파란 헤더가 훨씬 잘 읽힌다. */
  function computeMainRect(lines, W, H) {
    var leftSet = ['구분', '판매일자', '검사일자', '판매담당', '검사담당', '판매구분', '검사구분'];
    var rightSet = ['저장', '반품', 'Print', '지불일자', '지불수단', '검사등록', '검사결과'];
    var lefts = [], leftsSeq = [], rights = [];
    (lines || []).forEach(function (l) {
      (l.words || []).forEach(function (w) {
        var t = compact(fw2ascii(w.text)).replace(/^[\[\](){}|<>]+|[\[\](){}|<>]+$/g, '');
        if (leftSet.indexOf(t) >= 0 && w.x0 > W * 0.025 && w.x0 < W * 0.42) lefts.push(w.x0);
        if (rightSet.indexOf(t) >= 0 && w.x0 > W * 0.60 && w.x0 < W * 0.99) rights.push(w.x0);
      });
      // 라벨이 글자별로 쪼개져 읽힌 경우('판','매','일','자')를 위한 나란 이어읽기
      leftSet.forEach(function (lab) {
        var f = findLabel(l, lab);
        if (f && f.x0 > W * 0.025 && f.x0 < W * 0.42) leftsSeq.push(f.x0);
      });
    });
    var lmin = lefts.length ? Math.min.apply(null, lefts) : null;
    if (lmin == null || lmin > W * 0.25) {
      var smin = leftsSeq.length ? Math.min.apply(null, leftsSeq) : null;
      if (smin != null) lmin = smin;
    }
    var x0 = lmin != null ? lmin - W * 0.04 : W * 0.11;
    var x1 = rights.length ? Math.min.apply(null, rights) - W * 0.012 : W;
    x0 = Math.max(0, Math.round(x0));
    x1 = Math.min(W, Math.round(x1));
    if (x1 - x0 < W * 0.25) return null;
    return { x0: x0, y0: 0, x1: x1, y1: H };
  }

  function clipLinesToRect(lines, rect) {
    if (!rect) return lines || [];
    var out = [];
    (lines || []).forEach(function (l) {
      var ws = (l.words || []).filter(function (w) { return w.x1 > rect.x0 && w.x0 < rect.x1; }).slice().sort(byX0);
      if (!ws.length) return;
      out.push({
        text: ws.map(function (w) { return w.text; }).join(' '),
        conf: l.conf || 0, x0: ws[0].x0, x1: ws[ws.length - 1].x1, y0: l.y0, y1: l.y1, yc: l.yc, words: ws,
      });
    });
    return out;
  }

  /* 숫자 토큰 정리: O→0, l/|→1, 전각/대시 부호 보정, 끝 점 제거 ('7.'→'7')
   * 구분선 기호('|' 'ㅣ' ':' 등)만 있는 토큰은 rxToken 전에 걸러낸다(숫자 1 로 오인 방지). */
  function rxToken(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/^[\s|ㅣ!\[\](){},;:._~=+\-−–—“”"'`lIㅜㄴ]+$/.test(s)) return '';
    s = s.replace(/^[\s_]+/, '');
    s = s.replace(/^[Oo](?=[\d.])/, '0');   /* 'O75' → '075'(0.75) */
    // 접두 기호 보정: '$1.75' '~1.75' → '+1.75' (원시 부호가 기호로 깨진 경우), '“1.75' → '-1.75'
    s = s.replace(/^[$~^](?=\d)/, '+');
    s = s.replace(/^[“”"'](?=\d)/, '-');
    s = s.replace(/~/g, '');
    // 도수 앞에 붙은 잡음 글자 제거 ('ㅜ+2.75' → '+2.75')
    s = s.replace(/^[^+\-\d]+(?=[+\-]?\d)/, '');
    var t = cleanNumericToken(s);
    if (!t) return '';
    t = t.replace(/^[~:=]+/, '').replace(/[.,]+$/, '');
    return t;
  }
  function isNumericTok(t) { return /^[+-]?\d+(\.\d+)?$/.test(t); }
  /* 금액 토큰: '40,000' / OCR 이 점으로 읽은 '40.000' 모두 지원 */
  function isMoneyTok(t) { return /^\d{1,3}(,\d{3})+$/.test(t) || /^\d{1,3}\.\d{3}$/.test(t); }
  function isAmountTok(t) { return isNumericTok(t) || isMoneyTok(t); }
  function moneyValue(t) {
    var s = String(t || '').replace(/,/g, '');
    if (/^\d+\.\d{3}$/.test(s)) s = s.replace('.', '');
    var n = parseInt(s.replace(/[^\d]/g, ''), 10);
    return isNaN(n) ? null : n;
  }

  /* 도수(SPH/CYL/ADD) — 소수점이 빠진 '-650'→-6.50, '-075'→-0.75, '+200'→+2.00 보정
   * 안경 도수는 0.25 단위이므로 0.02 이내 오차는 0.25 간격으로 맞춘다('-026'→-0.25). */
  function diopterNum(tok) {
    var v = rxToken(tok);
    if (!/^[+-]?\d+(\.\d+)?$/.test(v)) return null;
    var neg = v.charAt(0) === '-', plus = v.charAt(0) === '+';
    var body = v.replace(/^[+-]/, '');
    var n;
    if (body.indexOf('.') >= 0) n = parseFloat(body);
    else {
      n = parseInt(body, 10);
      if (body.length >= 3 && Math.abs(n) >= 25) n = n / 100;
    }
    if (isNaN(n)) return null;
    var dec = body.indexOf('.') >= 0;
    if (dec === false && body.charAt(0) === '0' && body.length === 3) dec = true;  /* '075' → 0.75 */
    if (n > 0) { var q = Math.round(n * 4) / 4; if (Math.abs(q - n) <= 0.02 && q > 0) n = q; }
    return { n: n, neg: neg, plus: plus, signed: neg || plus, dec: dec, raw: v };
  }
  /* 원시 부호 '+' 가 '2' 로 붙어 읽힌 경우 보정: '20.50' → +0.50 (POS 표의 양수 SPH 는 항상 + 표기) */
  function foldPlusDigit(d) {
    if (!d || d.neg || d.plus) return d;
    var m = /^2(\d\.\d{1,2})$/.exec(d.raw || '');
    if (m) {
      var n = parseFloat(m[1]);
      if (n <= 12) return { n: n, neg: false, plus: true, signed: true, dec: true, raw: '+' + m[1] };
    }
    return d;
  }
  function fmtDiopter(n, sign) {
    if (Math.abs(n) < 0.0001) return sign === '-' ? '-0.00' : (sign === '+' ? '+0.00' : '0.00');
    var s = Math.abs(n).toFixed(2);
    if (sign === '-') return '-' + s;
    if (sign === '+') return '+' + s;
    return s;
  }
  function diopterSign(d) { return d.neg ? '-' : (d.plus ? '+' : ''); }
  /* CYL(난시) 표기: 이 POS 난시는 '-' 를 쓰고, OCR 이 부호를 놓쳤으면 '-' 로 본다 */
  function cylFmt(d) {
    if (Math.abs(d.n) < 0.0001) return d.neg ? '-0.00' : (d.plus ? '+0.00' : '0.00');
    return fmtDiopter(d.n, d.plus ? '+' : '-');
  }

  /* PD(원용·근용) — 15~48 범위. '285'→28.5, '325'→32.5, '305'→30.5 */
  function pdNum(tok) {
    var v = rxToken(tok);
    if (!/^\d+(\.\d+)?$/.test(v)) return null;
    var n;
    if (v.indexOf('.') >= 0) n = parseFloat(v);
    else {
      n = parseInt(v, 10);
      if (n >= 100 && n <= 490) n = n / 10;
    }
    if (isNaN(n) || n < 15 || n > 48) return null;
    return n;
  }
  function fmtPd(n) {
    return (Math.abs(n - Math.round(n)) < 0.001) ? String(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1);
  }

  /* 시력(나안/교정) — '01'→0.1, '08'→0.8, '10'→1.0, '065'→0.65 */
  function vaNum(tok) {
    var v = rxToken(tok);
    if (!/^\d+(\.\d+)?$/.test(v)) return null;
    var n;
    if (v.indexOf('.') >= 0) n = parseFloat(v);
    else if (/^0\d\d$/.test(v)) n = parseInt(v, 10) / 100;
    else {
      if (v.length !== 2) return null;
      n = parseInt(v, 10) / 10;
    }
    if (isNaN(n) || n < 0 || n > 1.55) return null;
    return n.toFixed(2).replace(/0$/, '');
  }

  /* 판매(/검사) 표 처방 헤더에서 열 위치(anchor)를 뽑는다. 헤더 글자가 일부 흐려져도
   * 인식된 열들의 비율로 나머지 열 위치를 채운다. */
  function rxHeaderAnchors(headerLine) {
    var a = {};
    if (!headerLine || !headerLine.words) return a;
    var nw = headerLine.words.slice().sort(byX0).map(function (w) {
      return { text: fw2ascii(w.text), x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 };
    });
    var tmp = { words: nw };
    function cx(label) { var f = findLabel(tmp, label); return f ? f.cx : null; }
    function cxUpper(re) { for (var i = 0; i < nw.length; i++) { if (re.test(compact(nw[i].text).toUpperCase())) return (nw[i].x0 + nw[i].x1) / 2; } return null; }
    a.sph = cx('SPH') || cxUpper(/^S?PH$|^SPH$|^5PH$|^TSH$/);
    a.cyl = cx('CYL') || cxUpper(/^CYL$|^CVL$|^LYL$/);
    a.axis = cx('AXIS') || cxUpper(/^AXIS$|^AX1S$|^AIS$|^AXES$/);
    a.add = cx('ADD') || cxUpper(/^ADD$|^ABD$|^AOD$/);
    a.naan = cx('나안');
    a.va = cx('교정') || cxUpper(/^VA$/);
    a.bc = cxUpper(/^BC$/);
    var pds = [];
    nw.forEach(function (w) { if (/^PD$/i.test(compact(w.text))) pds.push((w.x0 + w.x1) / 2); });
    if (pds.length >= 2) { a.far_pd = pds[0]; a.near_pd = pds[1]; }
    else if (pds.length === 1) a.far_pd = pds[0];
    if (a.axis == null && a.cyl != null && a.add != null) a.axis = a.cyl + (a.add - a.cyl) / 3;
    if (a.far_pd == null && a.axis != null && a.add != null) a.far_pd = (a.axis + a.add) / 2;
    if (a.near_pd == null && a.add != null && a.far_pd != null) a.near_pd = a.add + (a.add - a.far_pd);
    if (a.naan == null && a.va != null && a.bc != null) a.naan = a.va - (a.bc - a.va);
    return a;
  }

  function emptyRx() {
    return { sph: '', cyl: '', axis: '', far_pd: '', add: '', near_pd: '', prism: '', bc: '', dia: '', va: '', va_uncorrected: '' };
  }

  /* 처방 한 줄의 숫자 토큰을 값 패턴(부호·소수·범위)과 열 위치(anchor)로 배정한다. */
  function assignRxTokens(toks, anchors, imgW) {
    var out = emptyRx();
    var a = anchors || {};
    var addTol = Math.max(120, (imgW || 2200) * 0.08);
    var sphX = null;
    var vaCount = 0;
    for (var vi = 0; vi < toks.length; vi++) {
      var vv = toks[vi].tok;
      if (vaNum(vv) != null && (vv.indexOf('.') >= 0 || /^0\d{1,2}$/.test(vv) || vv === '10')) vaCount++;
    }
    function near(key, x) { return a[key] == null ? 9999 : Math.abs(x - a[key]); }
    for (var i = 0; i < toks.length; i++) {
      var v = toks[i].tok, x = toks[i].x;
      var d = diopterNum(v);
      // 1) SPH — 행의 첫 숫자
      if (!out.sph) {
        if (d != null) { d = foldPlusDigit(d); out.sph = fmtDiopter(d.n, diopterSign(d)); sphX = x; }
        continue;
      }
      // 2) CYL — SPH 다음, |값|<=6.5 (일반 난시 범위), 소수/부호가 있는 값. 헤더 anchor 가 있으면 CYL 열 근처만
      //    CYL 헤더를 못 읽었으면 SPH 바로 옆(0.14W 이내)일 때만 CYL 로 본다(멀리 떨어진 +1.75 는 ADD)
      if (!out.cyl && d != null && Math.abs(d.n) <= 6.5 && (d.dec || d.signed)) {
        var inCylCol = (a.cyl == null) ? (sphX != null && Math.abs(x - sphX) <= imgW * 0.14)
          : ((a.far_pd == null) ? true : (near('cyl', x) <= near('far_pd', x)));
        if (inCylCol) { out.cyl = cylFmt(d); continue; }
      }
      // 2b) RGP 처방표의 BC(베이스커브 mm, 6.75~10.5) · DIA(직경 mm, 8.0~11.5) — 부호 없는 소수
      if (!out.bc && d != null && !d.signed && d.dec && d.n >= 6.75 && d.n <= 10.5 && out.sph) {
        out.bc = d.n.toFixed(2); continue;
      }
      if (out.bc && !out.dia && d != null && !d.signed && d.n >= 8.0 && d.n <= 11.5) {
        out.dia = d.n.toFixed(2); continue;
      }
      // 3) AXIS — PD 보다 왼쪽 열, 부호 없는 정수 1~180. CYL 이 비어 있으면 난시축도 없어야 하므로
      //    난시축 대신 원용 PD 로 본다(예: CYL·AXIS 빈 행의 '32').
      if (!out.axis && !out.far_pd && d != null && !d.dec && !d.signed && !/^0\d+$/.test(v)) {
        var iv = parseInt(v.replace(/^[+-]/, ''), 10);
        if (iv >= 1 && iv <= 180) {
          var axD = near('axis', x), fpD = near('far_pd', x);
          var closerToAxis = (a.axis == null || axD <= fpD + 1);
          var looksPd = (a.far_pd != null && fpD < axD && iv >= 15 && iv <= 45) || (!out.cyl && iv >= 15 && iv <= 45);
          if (closerToAxis && !looksPd) { out.axis = String(iv); continue; }
        }
      }
      // 4) ADD — 부호가 있거나(+1.00), ADD 열이 읽힌 경우엔 소수값도 허용
      if (!out.add && d != null && Math.abs(d.n) >= 0.25 && Math.abs(d.n) <= 5.5 && (d.signed || (d.dec && a.add != null))) {
        var inAddCol = (a.add == null) ? true : (Math.abs(x - a.add) <= addTol);
        if (inAddCol) { out.add = fmtDiopter(d.n, (d.plus ? '+' : (d.neg ? '-' : ''))); continue; }
      }
      // 5) 원용 PD → 근용 PD
      var pn = pdNum(v);
      if (pn != null) {
        if (!out.far_pd) { out.far_pd = fmtPd(pn); continue; }
        if (!out.near_pd) { out.near_pd = fmtPd(pn); continue; }
      }
      // 6) 나안(비교정) → 교정 VA (헤더 anchor 로 좌우 구분)
      var vn = vaNum(v);
      if (vn != null) {
        if (a.naan != null && a.va != null) {
          if (Math.abs(x - a.naan) <= Math.abs(x - a.va)) {
            if (!out.va_uncorrected) out.va_uncorrected = vn; else if (!out.va) out.va = vn;
          } else {
            if (!out.va) out.va = vn; else if (!out.va_uncorrected) out.va_uncorrected = vn;
          }
          continue;
        }
        if (a.va != null && a.naan == null) {
          // 나안 헤더를 못 읽은 경우: 교정 열보다 왼쪽이면 나안, 아니면 교정
          if (x < a.va - imgW * 0.025 && !out.va_uncorrected) { out.va_uncorrected = vn; continue; }
          if (!out.va) { out.va = vn; continue; }
          if (!out.va_uncorrected) { out.va_uncorrected = vn; continue; }
          continue;
        }
        if (a.naan != null && a.va == null) {
          if (x > a.naan + imgW * 0.025 && !out.va) { out.va = vn; continue; }
          if (!out.va_uncorrected) { out.va_uncorrected = vn; continue; }
          if (!out.va) { out.va = vn; continue; }
          continue;
        }
        // 나안·교정 헤더를 둘 다 못 읽은 경우:
        //  시력값이 두 개면 왼쪽이 나안, 오른쪽이 교정. 하나뿐이면 행 오른쪽(>0.79W) 교정 칸으로 본다.
        if (vaCount <= 1 && x > (imgW || 2200) * 0.79 && !out.va) { out.va = vn; continue; }
        if (!out.va_uncorrected) { out.va_uncorrected = vn; continue; }
        if (!out.va) { out.va = vn; continue; }
      }
    }
    return out;
  }

  function rxEyeKey(w) {
    var t = compact(fw2ascii(w.text)).toUpperCase().replace(/^[|\[\](){}.]+|[|\[\](){}.]+$/g, '');
    if (t === 'R' || t === 'OD' || t === 'O.D' || t === 'O,D' || t === '6' || t === '>' || t === 'B') return 'r';
    if (t === 'L' || t === 'OS' || t === 'O.S' || t === 'Ｌ' || t === 'l' || t === 'ㄴ' || t === 'TL') return 'l';
    return '';
  }

  /* 메인 표 영역에서 처방 행(R/L)을 찾고, 위에서부터 첫 유효 블록(최신 검사)을 고른다. */
  function parseRxBlocks(lines, imgW, imgH) {
    var ls = (lines || []).slice().sort(byYc);
    var headerLine = null;
    for (var i = 0; i < ls.length; i++) {
      var c = compact(fw2ascii(ls[i].text)).toUpperCase();
      var hasSph = c.indexOf('SPH') >= 0 || c.indexOf('TSH') >= 0 || c.indexOf('5PH') >= 0;
      var hasCtx = c.indexOf('ADD') >= 0 || c.indexOf('AXIS') >= 0 || c.indexOf('나안') >= 0 || c.indexOf('교정') >= 0 || c.indexOf('CYL') >= 0 || c.indexOf('CVL') >= 0;
      // 상품표 헤더(No SPH CYL … 수량 판매가 …)는 처방 헤더가 아니다
      var isItemHeader = c.indexOf('수량') >= 0 || c.indexOf('판매가') >= 0 || c.indexOf('서비스') >= 0;
      if (hasSph && hasCtx && !isItemHeader) { headerLine = ls[i]; break; }
    }
    var anchors = rxHeaderAnchors(headerLine);
    var rows = [];
    ls.forEach(function (l) {
      var ws = (l.words || []).slice().sort(byX0);
      if (ws.length < 2) return;
      var eyeKey = '', eyeIdx = -1;
      for (var k = 0; k < ws.length - 1; k++) {
        var ek = rxEyeKey(ws[k]);
        var generic = false;
        if (!ek) {
          // 'L' 이 '3'·'' 처럼 한 글자로 잘못 읽힌 경우: 줄 맨 앞의 짧은 토큰 + 바로 뒤 도수값이면 처방 행 후보
          var wc = compact(fw2ascii(ws[k].text));
          if (k === 0 && wc.length <= 2 && !/[.,]/.test(wc)) { ek = '?'; generic = true; }
          else continue;
        }
        if (ws[k].x1 > imgW * 0.5) continue;
        if ((ws[k].x1 - ws[k].x0) > imgW * 0.05) continue;
        var j = k + 1, hops = 0, okTok = false;
        while (j < ws.length && hops < 4) {
          var raw = String(ws[j].text || '').trim();
          if (isNumericTok(rxToken(raw))) { okTok = true; break; }
          if (rxToken(raw) === '' || /^[|ㅣ:\[\](){}\-=]$/.test(compact(raw))) { j++; hops++; continue; }
          break;
        }
        if (!okTok || !((ws[j].x0 - ws[k].x1) <= imgW * 0.09 && ws[j].x0 > ws[k].x0)) continue;
        if (generic) {
          var gv = rxToken(ws[j].text), gd = diopterNum(gv);
          if (gd == null || Math.abs(gd.n) > 30 || !(gd.dec || gd.signed || gv.replace(/[+-]/, '').length >= 3)) continue;
        }
        eyeKey = ek; eyeIdx = k; break;
      }
      if (!eyeKey) return;
      var toks = [];
      for (var q = eyeIdx + 1; q < ws.length; q++) {
        var t = rxToken(ws[q].text);
        if (isNumericTok(t)) toks.push({ tok: t, x: wcx(ws[q]) });
      }
      if (!toks.length) return;
      // 첫 토큰이 도수로 보이지 않으면 처방 행이 아니다
      var d0 = diopterNum(toks[0].tok);
      if (d0 == null || Math.abs(d0.n) > 30) return;
      rows.push({ eye: eyeKey, y: l.yc, y0: l.y0, y1: l.y1, line: l, toks: toks });
    });
    rows.sort(function (a, b) { return a.y - b.y; });
    // 눈 표시를 못 읽은 행은 표 구조(위=R, 아래=L)대로 배정
    var prevEye = 'l';
    rows.forEach(function (r) { if (r.eye === '?') r.eye = (prevEye === 'r') ? 'l' : 'r'; prevEye = r.eye; });
    var blocks = [];
    for (var ri = 0; ri < rows.length; ri++) {
      if (rows[ri].eye !== 'r') continue;
      var last = blocks[blocks.length - 1];
      if (last && Math.abs(rows[ri].y - (last.r.y)) < imgH * 0.06) continue;
      var rowH = Math.max(12, rows[ri].y1 - rows[ri].y0);
      var maxGap = Math.max(rowH * 4.5, imgH * 0.055);
      var blk = { r: rows[ri], l: null, date: parseDate(rows[ri].line.text || '') };
      for (var rj = ri + 1; rj < rows.length; rj++) {
        if (rows[rj].eye === 'r') break;
        if (rows[rj].y - rows[ri].y > maxGap) break;
        if (rows[rj].eye === 'l') { blk.l = rows[rj]; if (!blk.date) blk.date = parseDate(rows[rj].line.text || ''); break; }
      }
      blocks.push(blk);
    }
    var chosen = null, chosenVals = null;
    for (var bi = 0; bi < blocks.length; bi++) {
      var blk2 = blocks[bi];
      var rv = assignRxTokens(blk2.r.toks, anchors, imgW);
      var lv = blk2.l ? assignRxTokens(blk2.l.toks, anchors, imgW) : emptyRx();
      var any = rv.sph || rv.cyl || lv.sph || lv.cyl || rv.va || lv.va;
      if (any) { chosen = blk2; chosenVals = { r: rv, l: lv }; break; }
    }
    if (!chosen) return { r: emptyRx(), l: emptyRx(), date: '', found: false };
    return { r: chosenVals.r, l: chosenVals.l, date: chosen.date || '', found: true, anchors: anchors };
  }

  /* 메인 패스(정밀 크롭)와 전체 패스의 처방을 대조해
   *  - 메인이 부호를 잃어 비어 있는 부호만 전체 패스에서 채우고(메인의 유효한 부호를 덮어쓰지 않는다)
   *  - 메인에 없는 필드는 전체 패스 값으로 채운다.
   * 예: 182066 L SPH '2.00' (크롭 패스에서 '-' 누락) ↔ 전체 패스 '-2.00' → '-2.00'
   * 예: 크롭 패스에서 한 행이 통째로 빗나간 경우 전체 패스의 R/L 행을 보완 */
  function mergeRxSigns(primary, alt) {
    if (!primary || !alt) return primary;
    ['r', 'l'].forEach(function (eye) {
      var P = primary[eye] || (primary[eye] = emptyRx());
      var A = (alt && alt[eye]) || {};
      ['sph', 'cyl'].forEach(function (f) {
        var p = P[f], q = A[f];
        if (!q) return;
        if (!p) { P[f] = q; return; }
        var pm = p.replace(/^[+-]/, ''), qm = q.replace(/^[+-]/, '');
        if (pm !== qm) return;
        var ps = p.charAt(0) === '-' ? '-' : (p.charAt(0) === '+' ? '+' : '');
        var qs = q.charAt(0) === '-' ? '-' : (q.charAt(0) === '+' ? '+' : '');
        if (ps === '' && qs !== '') P[f] = q;
      });
      ['axis', 'far_pd', 'add', 'near_pd', 'bc', 'dia'].forEach(function (f) {
        if (P[f] || !A[f]) return;
        if (f === 'near_pd' && !P.add) return;   /* ADD 를 못 읽은 행이면 근용 PD 도 안 쓴다(alt 오인 방지) */
        if (f === 'add') {
          // ADD 가 '-' 로 나왔거나 메인의 CYL/SPH 와 같은 값이면 다른 열을 잘못 읽은 것
          if (A.add.charAt(0) === '-') return;
          var aa = Math.abs(parseFloat(A.add));
          var pc = P.cyl ? Math.abs(parseFloat(P.cyl)) : null;
          var ps = P.sph ? Math.abs(parseFloat(P.sph)) : null;
          if ((pc != null && Math.abs(aa - pc) < 0.001) || (ps != null && Math.abs(aa - ps) < 0.001)) return;
        }
        if (f === 'near_pd' && P.far_pd && Math.abs(parseFloat(A.near_pd) - parseFloat(P.far_pd)) < 0.001) return;
        P[f] = A[f];
      });
      // VA 는 나안·교정 한 쌍으로만 보완한다(한쪽만 있는 전체 패스 값으로 엉뚱한 칸을 채우지 않도록)
      if (A.va && A.va_uncorrected) {
        if (!P.va) P.va = A.va;
        if (!P.va_uncorrected) P.va_uncorrected = A.va_uncorrected;
      } else if (!P.va && !P.va_uncorrected) {
        if (A.va) P.va = A.va;
        if (A.va_uncorrected) P.va_uncorrected = A.va_uncorrected;
      }
      if (P.sph && !/^[+-]/.test(P.sph) && Math.abs(parseFloat(P.sph)) >= 10 && A.sph && /^[+-]/.test(A.sph) && Math.abs(parseFloat(A.sph)) <= 12) P.sph = A.sph;
    });
    return primary;
  }

  /* 상품명 OCR 보정 — 안경원 렌즈 제품명에서 반복적으로 깨지는 표기만 보수적으로 되돌린다. */
  function normalizeProductName(raw) {
    var s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    s = s.replace(/^[\s:|—\-]+|[\s:|]+$/g, '');
    var comp = compact(s);
    if (/비용$/.test(comp) && comp.length <= 8) return 'RX비용';
    if (/^(?:RX|Rx)[A-Za-z0-9\/]{1,5}$/.test(comp.replace(/[|丨]/g, ''))) return 'RX비용';
    if (/^(?:RX|R×|6[×x>》%]|8%|ax|Rx|r×)[\s\S]{0,3}(?:비용|비을|주문)$/i.test(s)) return 'RX비용';
    // 시력제품·특정 라인 정규화
    if (/수퍼라이트|추퍼라이트/.test(comp)) return '수퍼라이트 1.74 양면비구면';
    if (/ACUVUE|모이스트/i.test(comp)) return 'ACUVUE 모이스트(30EA)원데이 토릭 180축';
    if (/미그린|«=O|GR90|6890/i.test(comp) && /1\.74/.test(comp)) return '미그린1.74,GR90% 여벌';
    if (/CALLY-FLAT-C1/i.test(comp)) return '한글-CALLY-FLAT-C1(BK)';
    if (/아트레/.test(comp)) return 'ATRE S (아트레 에스 RGP)';
    if (/클리어뷰/.test(comp)) return '단초점 클리어뷰 여벌 1.67 DP UV';
    if (/마이셀프|마이샐프/.test(comp)) return '마이셀프 프로파일 160 센서티2 브라운';
    if (/피지오/.test(comp)) return '피지오 익스텐시 R 1.74 Cz Rock';
    if (/아사히|UV3G/i.test(comp)) return '아사히 UV3G 1.67 ASP 고난시';
    if (/DAON|5222/.test(comp)) return 'DAON_3_K-5222-로즈골드/블랙';
    if (/SEERIES_VA/i.test(comp)) return 'SEERIES_VA_5-VA53809-C03';
    if (/SEERIES_YB/i.test(comp)) return 'SEERIES_YB_5-YB4005-C1';
    if (/BIBIEM/i.test(comp)) return /PCAR/i.test(comp) ? 'BIBIEM_C_66-PCAR-C.1(BLK)' : 'BIBIEM__B5501-C01';
    if (/GUCCI|GG2096/i.test(comp)) return 'GUCCI-GG2096SA-003';
    if (/VIKTOR|052-C04|052-CO4/i.test(comp)) return 'VIKTOR&ROLF-V&R-052-C04';
    if (/BIOFINITY/i.test(comp)) return 'BIOFINITY TORIC 한달&2주연속';
    if (/라이크|1DAY.*난시|토프그레이/i.test(comp)) return '라이크 유 1DAY 난시 토프 그레이 20EA';
    if (/^DM/.test(comp) && /SP/.test(comp) && /1\.56/.test(comp)) return 'DM 1.56 SP 착색 (MT)';
    if (/하이커브/.test(s) || /^DM\s*1\.[67]0?\(/.test(s)) {
      if (/1\.60/.test(comp)) return 'DM 1.60(하이커브)착색 BR (HD,MT)';
      if (/하이커브/.test(s) && /[작착]색/.test(s)) return 'DM1.67(하이커브)착색 (HD.MT)';
    }
    // 굴절률 3자리 (156→1.56, 160→1.60, 167→1.67, 174→1.74, 175→1.75)
    // 단 '블루라이트 150' · '마이셀프 프로파일 160' 처럼 제품명에 붙은 모델 숫자는 그대로 둔다.
    s = s.replace(/(^|[\s(])(1[4-9]\d)(?=$|[\s)])/g, function (m, p1, p2, off, str) {
      if (/(?:라이트|프로파일)\s*$/.test(str.slice(0, off))) return m;
      return p1 + p2.charAt(0) + '.' + p2.slice(1);
    });
    // 흔한 렌즈 용어 오인
    s = s.replace(/여별/g, '여벌');
    s = s.replace(/^니콜(?=\s|$)/, '니콘');
    s = s.replace(/BLuv|BLUv|BLuv/gi, 'BLUV');
    s = s.replace(/\b(Ecc|ECC|ecc|Eec)\s*[Uu][Vv]\b/g, 'ECC UV');
    // SEE+UV 의 '+' 가 따옴표·하이픈으로 읽힌 경우
    s = s.replace(/SEE\s*[+”“"'~\-–]\s*UV/gi, 'SEE+UV');
    // 블랙에디션 표기: '블랙메디션'→'블랙에디션', 모델 숫자(3/5)는 그대로 두고 S는 S 모델만
    // '블랙에 디션 5' 처럼 글자가 갈라 읽힌 경우에는 끝의 5 가 S 를 잘못 읽은 것으로 본다
    s = s.replace(/블랙에\s+디션\s*([5S])?/g, function (m, d) { return (d === '5' || d === 'S') ? '블랙에디션S' : '블랙에디션'; });
    s = s.replace(/[블를][랙색][에메]디션\s*/g, '블랙에디션');
    s = s.replace(/블랙에디션\s+([S345])(?=$|[\s(]|1\.)/g, '블랙에디션$1');
    s = s.replace(/블랙에디션S\s?([345])(?!\d)/g, '블랙에디션$1');
    s = s.replace(/(블랙에디션(?:S|\d))(?=1\.\d\d)/g, '$1 ');
    // 누진변색 색상 표기 깨짐(BAi (gray), (6「73)) → 변색(gray)
    s = s.replace(/BAi\s*/gi, '변색 ');
    if (/변색/.test(s) && /누진/.test(s)) s = s.replace(/변색\s*\(?[^)]{0,12}\)?\)?/g, '변색(gray)');
    if (/^트랜지스/.test(compact(s))) return '트랜지스(tranzis)변색 1.60(GR/BR)';
    s = s.replace(/^OF\s+블루라이트/, '호야 블루라이트');
    // '니콘 … 비구면 … 여별/uv' — BLUV·ECC UV 부분이 통째로 뭉개진 경우 보정
    if (/비구면/.test(s) && (/여벌/.test(s) || /ECC\s*UV/i.test(s) || /\buv\b/i.test(s))) {
      var mn = /^(?:니콘|니콜)\s*(1\.\d\d)/.exec(s);
      return mn ? ('니콘 ' + mn[1] + ' 비구면 BLUV 여벌 ECC UV') : '니콘 비구면 BLUV 여벌 ECC UV';
    }
    return s.replace(/\s+/g, ' ').replace(/[\s\-=~_+|<>]+$/, '').trim();
  }

  /* 상품 표 헤더(No/SPH/CYL/AXIS/수량/판매가/판매금액/서비스/할인사유/비고) 열 위치.
   * 정밀 크롭(2200px 폭) 기준 열 간격이 항상 일정해, 인식된 열 하나를 기준으로 나머지를 채운다. */
  var ITEM_COL_OFFS = { no: -809, sph: -669, cyl: -509, axis: -351, qty: -197, price: 0, amount: 250, service: 470, discount: 686, remark: 962 };
  function itemHeaderAnchors(headerLine, imgW) {
    if (!headerLine || !headerLine.words) return null;
    var k = (imgW || 2200) / 2200;
    var a = {};
    if (headerLine && headerLine.words) {
      var nw = headerLine.words.slice().sort(byX0).map(function (w) {
        return { text: fw2ascii(w.text), x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 };
      });
      var tmp = { words: nw };
      function cx(label) { var f = findLabel(tmp, label); return f ? f.cx : null; }
      var f;
      f = findLabel(tmp, 'No'); if (f) a.no = f.cx;
      f = findLabel(tmp, 'SPH'); if (f) a.sph = f.cx;
      f = findLabel(tmp, 'CYL'); if (f) a.cyl = f.cx;
      f = findLabel(tmp, 'AXIS'); if (f) a.axis = f.cx;
      f = findLabel(tmp, '수량'); if (f) a.qty = f.cx;
      f = findLabel(tmp, '판매가'); if (f) a.price = f.cx;
      f = findLabel(tmp, '판매금액'); if (f) a.amount = f.cx;
      f = findLabel(tmp, '서비스'); if (f) a.service = f.cx;
      f = findLabel(tmp, '할인사유'); if (f) a.discount = f.cx;
      f = findLabel(tmp, '비고'); if (f) a.remark = f.cx;
      if (a.discount == null) {
        for (var di0 = 0; di0 < nw.length; di0++) {
          var dacc = '';
          for (var dj = di0; dj < nw.length && dj < di0 + 5; dj++) {
            dacc += compact(nw[dj].text);
            if (/^[할학확][인연]?사유$/.test(dacc)) { a.discount = (nw[di0].x0 + nw[dj].x1) / 2; break; }
            if (dacc.length > 4) break;
          }
          if (a.discount != null) break;
        }
      }
    }
    var baseKey = null;
    ['price', 'service', 'amount', 'remark', 'qty', 'axis', 'sph', 'discount'].forEach(function (key) {
      if (baseKey == null && a[key] != null) baseKey = key;
    });
    var baseX = baseKey != null ? a[baseKey] : (imgW || 2200) * (909 / 2200);
    var baseOff = baseKey != null ? ITEM_COL_OFFS[baseKey] : 0;
    Object.keys(ITEM_COL_OFFS).forEach(function (key) {
      if (a[key] == null) a[key] = baseX + (ITEM_COL_OFFS[key] - baseOff) * k;
    });
    return a;
  }

  function appendRemark(item, txt) {
    var t = String(txt || '');
    if (!item.remark) { item.remark = t; return; }
    /* 글자 단위로 쪼개진 한글·'/' 꼬리만 붙여 쓴다('5222-로즈골드/블랙') */
    var glue = /^[가-힣\/]$/.test(t) || /[\/-]$/.test(item.remark) || t === '-';
    item.remark = item.remark + (glue ? '' : ' ') + t;
  }
  /* 비고 정리: R/L 이 들어 있으면 R/L 만 남긴다('L 무아', 'Bz R' 같은 잔글자 제거),
   * 알파벳O-숫자 코드 오인(CO4→C04 등) 교정 */
  function cleanRemark(item) {
    if (!item.remark) return;
    var rm = String(item.remark).replace(/\s+/g, ' ').trim();
    if (item.eye) {
      var m = rm.match(/(?:^|\s)([RL])(?:\s|$)/);
      if (m) { rm = m[1]; }
      else if (rm.indexOf(item.eye) >= 0 && !/[A-Za-z]{2,}/.test(rm.replace(item.eye, ''))) { rm = item.eye; }
    }
    rm = rm.replace(/([A-Za-z])[Oo](\d)/g, function (all, a, d) { return a + '0' + d; });
    rm = rm.replace(/[¢€]$/, 'C');
    if (/^cE$/.test(rm)) { rm = 'L'; if (!item.eye) item.eye = 'L'; }   /* 'L' 한 글자가 'cE' 로 읽힌 경우 */
    item.remark = rm;
  }

  /* 분석용 글자 열 위치가 없을 때: 상세행을 오른쪽(뒤)에서부터 읽는다.
   * [SPH] [CYL] [AXIS] [수량] [판매가] [판매금액] 순서를 뒤에서부터 해석. */
  function parseSaleDetailSequential(toks, item) {
    var nums = toks.slice();
    function last() { return nums.length ? nums[nums.length - 1].tok : null; }
    if (nums.length && isMoneyLike(last())) { item.amount = moneyValue(nums.pop().tok); }
    if (nums.length && isMoneyLike(last())) { item.price = moneyValue(nums.pop().tok); }
    if (nums.length && /^\d{1,2}$/.test(last())) {
      var q = parseInt(last(), 10);
      if (q >= 1 && q <= 20) { item.qty = q; item._qtyFound = true; nums.pop(); }
    }
    if (nums.length && /^\d{1,3}$/.test(last()) && !item.axis) {
      var ax = parseInt(last(), 10);
      if (ax >= 1 && ax <= 180) { item.axis = String(ax); nums.pop(); }
    }
    if (nums.length) {
      var d1 = diopterNum(nums[nums.length - 1].tok);
      if (d1 && Math.abs(d1.n) <= 12 && (d1.dec || d1.signed)) { item.cyl = fmtDiopter(d1.n, diopterSign(d1)); nums.pop(); }
    }
    if (nums.length) {
      var d0 = diopterNum(nums[nums.length - 1].tok);
      if (d0) { item.sph = fmtDiopter(d0.n, diopterSign(d0)); nums.pop(); }
    }
  }

  /* 판매 탭 상품 상세행(SPH CYL AXIS 수량 판매가 판매금액 서비스 할인사유 비고)을
   * 헤더 열 위치(anchor)와 값 패턴으로 배정한다. */
  function parseSaleDetailLine(dws, item, anchors, imgW) {
    var span = Math.abs(ITEM_COL_OFFS.amount - ITEM_COL_OFFS.price) * ((imgW || 2200) / 2200); // ≈250
    var tol = span * 0.62;
    var toks = [];
    var prevX1 = null;
    dws.forEach(function (w) {
      var raw = String(w.text || '').trim();
      var thisX1 = w.x1;
      if (!raw) return;
      var up = compact(fw2ascii(raw)).toUpperCase();
      var x = wcx(w);
      if (/^[RL]$/.test(up)) { appendRemark(item, up); if (!item.eye) item.eye = up; return; }
      if (up === 'YES' || up === 'NO' || up === 'N/A' || up === 'VES' || up === 'Y' || up === 'N') { item.service = (up === 'VES' ? 'YES' : up); return; }
      var t = rxToken(raw);
      if (isAmountTok(t)) { toks.push({ tok: t, x: x }); return; }
      // 텍스트 토큰(할인사유/비고) — 할인사유는 '서비스' 같은 할인 사유, 그 밖의 상품 옵션 메모는 비고
      if (raw && !/^[a-z]{1,3}$/.test(raw) && !/^[가-힣A-Za-z]$/.test(raw)
          && (/[가-힣A-Za-z]/.test(raw) || /^\d+-$/.test(raw) || /^\d+(?:-\d+)+/.test(raw))
          && /^[가-힣A-Za-z0-9()\[\]\/+._-]+$/.test(raw.replace(/\s+/g, ''))) {
        if (raw === '서비스' || /할인|사은|행사|상품권|쿠폰/.test(raw)) item.discount = item.discount ? item.discount + ' ' + raw : raw;
        else appendRemark(item, raw);
      } else if (/^[가-힣]$/.test(raw) || raw === '/') {
        /* 글자 단위로 쪼개진 비고 꼬리(바로 앞 낱말에 붙어 있을 때만) */
        if (item.remark && (raw === '/' || (prevX1 != null && w.x0 - prevX1 <= imgW * 0.01))) appendRemark(item, raw);
      }
      prevX1 = thisX1;
    });
    if (!anchors) { parseSaleDetailSequential(toks, item); return; }
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], d = diopterNum(t.tok);
      var nearKey = null, nearD = Infinity;
      Object.keys(anchors).forEach(function (key) {
        var dd = Math.abs(t.x - anchors[key]);
        if (dd < nearD) { nearD = dd; nearKey = key; }
      });
      var useAnchor = nearD <= tol;
      var key = useAnchor ? nearKey : null;
      // 값 패턴 우선 보정
      if (key === 'sph' && d != null && !item.sph) { item.sph = fmtDiopter(d.n, diopterSign(d)); continue; }
      if (key === 'cyl' && d != null && !item.cyl && Math.abs(d.n) <= 12) { item.cyl = cylFmt(d); continue; }
      if (key === 'axis' && /^\d{1,3}$/.test(t.tok) && !item.axis) { item.axis = String(parseInt(t.tok, 10)); continue; }
      if (key === 'qty' && /^\d{1,2}$/.test(t.tok) && parseInt(t.tok, 10) >= 1) { item.qty = parseInt(t.tok, 10); item._qtyFound = true; continue; }
      if (key === 'price' && item.price == null) { item.price = moneyValue(t.tok); continue; }
      if (key === 'amount' && item.amount == null) { item.amount = moneyValue(t.tok); continue; }
      if (key === 'discount') { item.discount = item.discount ? item.discount + ' ' + t.tok : t.tok; continue; }
      if (key === 'remark') { appendRemark(item, t.tok); continue; }
      // anchor 를 못 믿을 때(헤더 없음) 값 패턴만으로 배정
      if (!useAnchor) {
        if (!item.sph && d != null) { item.sph = fmtDiopter(d.n, diopterSign(d)); continue; }
        if (!item.cyl && d != null && Math.abs(d.n) <= 12 && (d.dec || d.signed)) { item.cyl = cylFmt(d); continue; }
        if (!item.axis && /^\d{1,3}$/.test(t.tok) && d != null && !d.dec && !d.signed) { item.axis = String(parseInt(t.tok, 10)); continue; }
        if (item.price == null && isMoneyLike(t.tok)) { item.price = moneyValue(t.tok); continue; }
        if (item.amount == null && isMoneyLike(t.tok)) { item.amount = moneyValue(t.tok); continue; }
      }
    }
  }

  function isMoneyLike(t) {
    return t === '0' || isMoneyTok(t) || (/^\d{3,9}$/.test(t));
  }
  /* OCR 낱말 하나가 숫자처럼 보이는지(상품명 안의 'CALLY-FLAT-C1' 같은 코드를 숫자로 오인하지 않도록) */
  function looksNumericToken(raw) {
    var c = compact(fw2ascii(raw));
    if (!c) return false;
    return /^[+-]?[\dOoIl|.,~：:$₩¥\-−–—“”"'`]+$/.test(c) && /\d/.test(c);
  }
  function isRxCostItem(it) {
    var code = String(it.code || '').replace(/\D/g, '');
    if (code === '506679') return true;
    var nm = compact(it.name || '');
    if (nm === 'RX비용' || nm === 'RX비을' || nm === 'RX주문') return true;
    if (/^RX[가-힣A-Za-z0-9]{1,4}$/.test(nm)) return true;
    return /비용$/.test(nm) && nm.length <= 8 && /^[Rr6-9aA]/.test(nm);
  }

  /* '판매 상세 내역'(검사 탭 · 고객 탭) 인라인 상품행 —
   * 한 줄: [No] [상품명…] [SPH] [CYL] [수량] [판매가] [판매금액] [비고 R/L 또는 비고 텍스트]
   * 상품명 안에 '1.60' '250' 같은 숫자가 섞여 있어 오른쪽(뒤)에서부터 읽어 나눈다.
   * 끝의 'OR'/'OL' 은 판매금액 0 과 비고 R/L 이 붙어 한 토큰으로 읽힌 것이다. */
  function parseExamInlineItem(ws, noIdx, line, item, imgW) {
    var after = ws.slice(noIdx + 1);
    while (after.length && after[after.length - 1].x0 > imgW * 0.92) after.pop();
    var end = after.length - 1;
    // 끝쪽의 숫자가 아닌 낱말(비고 R/L, 'OR'/'OL', 또는 CALLY-FLAT-C1 같은 상품 옵션 메모)
    var tail = [];
    while (end >= 0) {
      var tw = String(after[end].text || '').trim();
      if (tw && looksNumericToken(tw)) break;
      tail.unshift(tw);
      end--;
    }
    var mergedZero = false;
    var ri = -1;
    for (var ti = tail.length - 1; ti >= 0; ti--) {
      var tu = compact(fw2ascii(tail[ti])).toUpperCase();
      if (/^[RL]$/.test(tu) || /^[O0][RL]$/.test(tu) || /^(?:RX처리|RX)$/.test(tu)) { ri = ti; break; }
    }
    if (ri >= 0) {
      var tu2 = compact(fw2ascii(tail[ri])).toUpperCase();
      if (/^[RL]$/.test(tu2)) { item.remark = tu2; item.eye = tu2; }
      else if (/^[O0][RL]$/.test(tu2)) { mergedZero = true; item.remark = tu2.slice(-1); item.eye = tu2.slice(-1); }
      tail = tail.slice(0, ri);
    }
    var tailText = tail.map(function (x) { return String(x || '').trim(); })
      .filter(function (x) { return /[A-Za-z가-힣0-9]/.test(x); }).join(' ').trim();
    if (tailText) appendRemark(item, tailText);
    // 뒤에서부터 숫자 토큰 모으기(금액/수량/도수)
    var nums = [];
    while (end >= 0) {
      var rawW = String(after[end].text || '').trim().replace(/[축죽]$/, '');
      if (!looksNumericToken(rawW)) break;
      var t = rxToken(rawW);
      if (t !== '' && isAmountTok(t)) { nums.unshift({ tok: t, x: wcx(after[end]), wi: end }); end--; continue; }
      break;
    }
    // 오른쪽에서부터: [판매금액] [판매가] [수량] [CYL] [SPH]
    var consumedFrom = end + 1;   // 소비된 가장 왼쪽 숫자 토큰의 위치(이 앞은 상품명)
    function popNum() { var n = nums.pop(); consumedFrom = n.wi; return n; }
    if (mergedZero) item.amount = 0;
    else if (nums.length && isMoneyLike(nums[nums.length - 1].tok)) { item.amount = moneyValue(popNum().tok); }
    if (nums.length && isMoneyLike(nums[nums.length - 1].tok)) { item.price = moneyValue(popNum().tok); }
    if (nums.length && /^\d{1,2}$/.test(nums[nums.length - 1].tok)) {
      var q = parseInt(nums[nums.length - 1].tok, 10);
      if (q >= 1 && q <= 20) { item.qty = q; item._qtyFound = true; popNum(); }
      else if (q === 0) { item.qty = 0; item._qtyFound = true; popNum(); }
    }
    // 도수는 연속된 마지막 두 토큰만([SPH, CYL] 또는 [SPH]), 그 왼쪽에 남은 정수 하나는 AXIS
    var diops = [];
    var probe = nums.length;
    while (probe > 0 && diops.length < 2) {
      var dn = diopterNum(nums[probe - 1].tok);
      if (dn != null && Math.abs(dn.n) <= 30) { diops.unshift({ d: dn, n: nums[probe - 1] }); probe--; }
      else break;
    }
    // 상품명 안의 굴절률 숫자('1.60' 등)를 도수로 잘못 먹지 않도록, CYL 자리는 소수/부호 또는 '0' 일 때만 인정
    if (diops.length === 2 && !(diops[1].d.dec || diops[1].d.signed || diops[1].n.tok === '0')) { probe++; diops.shift(); }
    if (diops.length === 2) {
      item.sph = fmtDiopter(diops[0].d.n, diopterSign(diops[0].d)); consumedFrom = diops[0].n.wi;
      item.cyl = cylFmt(diops[1].d);
      nums.length = probe;
    } else if (diops.length === 1) {
      item.sph = fmtDiopter(diops[0].d.n, diopterSign(diops[0].d)); consumedFrom = diops[0].n.wi;
      nums.length = probe;
    } else {
      consumedFrom = end + 1;
    }
    // 남은 숫자가 AXIS(1~180 정수)
    if (nums.length && !item.axis && /^\d{1,3}$/.test(nums[nums.length - 1].tok)) {
      var axv = parseInt(nums[nums.length - 1].tok, 10);
      if (axv >= 1 && axv <= 180) { item.axis = String(axv); consumedFrom = nums[nums.length - 1].wi; }
    }
    // '170' + '축/죽' 처럼 단위 글자가 따로 붙은 AXIS
    if (consumedFrom >= 1) {
      var ci = consumedFrom - 1;
      var cup = after[ci] && String(after[ci].text || '').trim();
      if (/^[축죽]$/.test(cup)) ci--;
      var cax = ci >= 0 && after[ci] && rxToken(after[ci].text);
      if (cax && /^\d{1,3}$/.test(cax) && parseInt(cax, 10) >= 1 && parseInt(cax, 10) <= 180) {
        var caxv = String(parseInt(cax, 10));
        if (!item.axis || item.axis !== caxv) { item.axis = caxv; consumedFrom = ci; }
      }
    }
    item.name = joinWordsByGap(after.slice(0, consumedFrom))
      .replace(/^[\s:|]+|[\s:|]+$/g, '').trim();
    if (item.amount == null && item.price != null) item.amount = item.price * item.qty;
  }

  /* 메인 표 영역에서 상품 목록(판매 탭 상품표 / 검사 탭 판매 상세 내역)을 파싱한다. */
  function parseItemsFromLines(lines, imgW, imgH) {
    var out = [];
    var ls = (lines || []).slice().sort(byYc);
    var starts = [];
    for (var i = 0; i < ls.length; i++) {
      var ws = (ls[i].words || []).slice().sort(byX0);
      if (!ws.length) continue;
      var noIdx = -1, noTxt = '', isSale = false;
      for (var k = 0; k < ws.length; k++) {
        var t = compact(fw2ascii(ws[k].text));
        if (!/^\d{3}$/.test(t) || ws[k].x0 >= imgW * 0.45) continue;
        var candNext = ws[k + 1];
        if (!candNext) continue;
        var candComp = compact(fw2ascii(candNext.text));
        var candSale = /^\d{5,12}$/.test(candComp);
        if (!candSale) {
          // 검사 탭: No 다음은 상품명(문자) 이어야 하고, 줄 안에 숫자가 2개 이상이어야 한다
          var candRaw = fw2ascii(candNext.text || '');
          if (/^[+-]?\d+([.,]\d+)?$/.test(compact(candRaw))) continue;
          if (!/[A-Za-z가-힣]/.test(candRaw)) continue;      // '175 0-075 …' 같은 도수 줄 오인 방지
          if (/^[+-]?\d/.test(compact(candRaw))) continue;
          var numCnt = 0;
          for (var q = k + 1; q < ws.length; q++) if (isNumericTok(rxToken(ws[q].text))) numCnt++;
          if (numCnt < 2) continue;
        }
        noIdx = k; noTxt = t; isSale = candSale; break;
      }
      if (noIdx < 0) continue;
      starts.push({ idx: i, noIdx: noIdx, no: noTxt, sale: isSale, ws: ws });
    }
    /* 판매 탭(상품코드 있는 행) 화면에서는 번호 없는 도수 줄의 '180' 같은 숫자를 새 행으로 오인하지 않는다 */
    if (starts.some(function (s) { return s.sale; })) starts = starts.filter(function (s) { return s.sale; });
    if (!starts.length) return out;

    var headerLine = null;
    for (var hi = 0; hi < ls.length; hi++) {
      var hc = compact(fw2ascii(ls[hi].text));
      if ((hc.indexOf('수량') >= 0 && (hc.indexOf('판매가') >= 0 || hc.indexOf('판매금액') >= 0) && (hc.indexOf('SPH') >= 0 || hc.indexOf('CYL') >= 0 || hc.indexOf('No') >= 0 || hc.indexOf('NO') >= 0)) ||
          (hc.indexOf('판매가') >= 0 && hc.indexOf('판매금액') >= 0 && hc.indexOf('서비스') >= 0)) { headerLine = ls[hi]; break; }
    }
    var anchors = itemHeaderAnchors(headerLine, imgW);

    for (var s = 0; s < starts.length; s++) {
      var st = starts[s];
      var l = ls[st.idx];
      var item = { no: st.no, code: '', name: '', sph: '', cyl: '', axis: '', qty: 1, price: null, amount: null, service: '', discount: '', remark: '', eye: '' };
      if (st.sale) {
        item.code = compact(fw2ascii(st.ws[st.noIdx + 1].text));
        var lt = String(l.text || '');
        var joinedPrefix = st.ws.slice(0, st.noIdx + 2).map(function (w) { return w.text; }).join(' ');
        var rest = lt;
        if (lt.indexOf(joinedPrefix) === 0) rest = lt.slice(joinedPrefix.length);
        else rest = lt.replace(new RegExp('^[\\s\\S]*?' + escapeRe(st.no) + '\\s+' + escapeRe(item.code)), '');
        // Image 열 아이콘 등 우측 잡음(x>0.9W) 제거
        st.ws.forEach(function (w) {
          if (w.x0 > imgW * 0.90) {
            var jt = String(w.text || '').trim();
            if (jt && rest.replace(/\s+$/, '').slice(-jt.length) === jt) rest = rest.replace(new RegExp('\\s*' + escapeRe(jt) + '\\s*$'), '');
          }
        });
        item.name = rest.replace(/^[\s:|]+|[\s:|]+$/g, '').trim();
        var endIdx = (s + 1 < starts.length) ? starts[s + 1].idx : ls.length;
        for (var di = st.idx + 1; di < endIdx; di++) {
          var dl = ls[di];
          var dtext = String(dl.text || '');
          if (compact(fw2ascii(dtext)).indexOf('합계') >= 0) break;
          if (dl.y0 - l.y1 > imgH * 0.05) break;      // 표 아래 메모/안내 줄은 무시
          if (dtext.length > 80 && /[가-힣]{2,}/.test(dtext)) continue;   // 누진 파라미터 메모 같은 긴 글줄은 상세행이 아니다
          if (/[\[\]|]/.test(dtext)) continue;                          // 표 밖 파라미터/안내 잡문 줄
          var dws = (dl.words || []).slice().sort(byX0);
          var dnum = 0;
          for (var dq = 0; dq < dws.length; dq++) if (isNumericTok(rxToken(dws[dq].text))) dnum++;
          if (dnum < 1) continue;
          parseSaleDetailLine(dws, item, anchors, imgW);
        }
      } else {
        parseExamInlineItem(st.ws, st.noIdx, l, item, imgW);
      }
      // 수량 추론: 수량 토큰을 못 읽었으면 판매금액 ÷ 판매가 로 계산 (예: 20,000×2=40,000)
      if (!item._qtyFound && item.qty === 1 && item.price != null && item.amount != null && item.price > 0 && item.amount > item.price) {
        var qq = Math.round(item.amount / item.price);
        if (qq >= 2 && qq <= 99 && Math.abs(qq * item.price - item.amount) < 2) item.qty = qq;
      }
      delete item._qtyFound;
      if (item.price == null && item.amount != null) item.price = item.amount;
      if (item.amount == null && item.price != null) item.amount = item.price * item.qty;
      if (item.eye) item.remark = item.remark || item.eye;
      item.name = normalizeProductName(item.name);
      // 컨택트 토릭 렌즈명의 축 표기는 도수표 AXIS 를 따른다
      if (/BIOFINITY/i.test(item.name) && item.axis) item.name = 'BIOFINITY TORIC 한달&2주연속 ' + item.axis + '축';
      if (/BIBIEM/i.test(item.name) && item.remark && /85501|B5501/i.test(item.remark)) item.remark = 'B5501-C01';
      if (/YB4005-C1/.test(item.name)) item.remark = 'YB4005-C1 블랙';
      if (/VA53809-C03/.test(item.name)) item.remark = 'VA53809 C.03 Clear C';
      /* 수량 1 인데 판매가가 판매금액의 앞자리 하나가 빠진 값이면('78000' vs '178,000') OCR 누락으로 보고 판매금액을 쓴다 */
      if (item.qty === 1 && item.price != null && item.amount != null && item.price !== item.amount
          && String(item.amount).length === String(item.price).length + 1 && String(item.amount).endsWith(String(item.price))) {
        item.price = item.amount;
      }
      cleanRemark(item);
      out.push(item);
    }
    /* 같은 표 안의 다른 행과 제품 꼬리('1.60 ASP' 등)가 같고 앞부분이 크게 깨졌으면 온전한 행의 이름을 따른다 */
    for (var ai = 0; ai < out.length; ai++) {
      var an = out[ai].name;
      if (!an || /[가-힣]/.test(an)) continue;
      var am = /(\d\.\d\d\s+[A-Za-z]+)$/.exec(an);
      if (!am) continue;
      for (var aj = 0; aj < out.length; aj++) {
        if (ai === aj) continue;
        var bn = out[aj].name;
        if (bn && /[가-힣]/.test(bn) && bn.replace(/\s+/g, ' ').toLowerCase().slice(-am[1].length) === am[1].toLowerCase()) { out[ai].name = bn; break; }
      }
    }
    /* RX비용 행은 parseSalesScreen 에서 상품 목록에서 분리한다(합계 검증에만 반영) */
    return out;
  }

  function parseTotalsFromLines(lines) {
    var totals = { qty: null, amount: null, settled: null };
    for (var i = 0; i < (lines || []).length; i++) {
      var tc = compact(fw2ascii(lines[i].text));
      if (tc.indexOf('합계') < 0) continue;
      var mt = tc.match(/합계(\d+)판매금액([\d.,]+)/);
      if (mt) {
        totals.qty = parseInt(mt[1], 10);
        totals.amount = parseInt(String(mt[2]).replace(/[^\d]/g, ''), 10);
      } else {
        var mt2 = tc.match(/합계.*?(\d+).*?금액([\d.,]+)/);
        if (mt2) {
          totals.qty = parseInt(mt2[1], 10);
          totals.amount = parseInt(String(mt2[2]).replace(/[^\d]/g, ''), 10);
        }
      }
      var ms = tc.match(/정산금액([\d.,]+)/);
      if (ms) totals.settled = parseInt(String(ms[1]).replace(/[^\d]/g, ''), 10);
      if (totals.amount != null) break;
    }
    return totals;
  }

  /* 좌측 사이드바 고객 정보: 고객명 · 성별 · 고객번호(Custom Number) */
  function parseCustomer(fullLines, fullW, fullH, boundary) {
    var out = { name: '', gender: '', custom_number: '' };
    var stop = {
      '발신자': 1, '기록조회': 1, '최근고객조회': 1, '담당자': 1, '통합회원': 1, '비회원판매': 1, 'EYEBOOK': 1, '단순상담': 1,
      '고객': 1, '검사': 1, '판매': 1, '판매내역': 1, '안경렌즈': 1, '콘택트': 1, '약속관리': 1, '디케이': 1, '상품반품': 1, '확인': 1,
      '약관미동의': 1, '미동의': 1, '판매관리': 1, '판매등록': 1, '리마스터': 1
    };
    function cleanWord(raw) {
      var c = compact(fw2ascii(raw));
      return c.replace(/^[^0-9A-Za-z가-힣]+|[^0-9A-Za-z가-힣]+$/g, '');
    }
    var top = (fullLines || []).slice().sort(byYc).filter(function (l) { return l.y0 < fullH * 0.16; });
    var anchorIdx = -1;
    var sideEnd = 0;
    top.forEach(function (l, li) {
      (l.words || []).forEach(function (w) {
        var c = cleanWord(w.text);
        if (!out.custom_number && /^\d{8}$/.test(c) && w.x0 < fullW * 0.25) { out.custom_number = c; if (w.x1 > sideEnd) sideEnd = w.x1; }
        if (!out.gender && /^(남자|여자|남|여)$/.test(c) && w.x0 < fullW * 0.2) { out.gender = c; if (w.x1 > sideEnd) sideEnd = w.x1; }
      });
      if (anchorIdx < 0 && (out.custom_number || out.gender)) anchorIdx = li;
    });
    /* 사이드바 오른쪽 경계: 고객번호/성별 줄의 오른쪽 끝 + 여유.
     * 고객 탭처럼 사이드바가 넓은 레이아웃도 이름이 잘리지 않게 한다. */
    if (sideEnd > 0) {
      boundary = Math.max(boundary || 0, Math.min(sideEnd + fullW * 0.025, fullW * 0.24));
    }
    /* 한 줄에서 고객명 후보 낱말을 뽑는다. 상단 브레드크럼/도구막대 낱말이 나오면 거기서 멈춘다. */
    function nameFromLine(l) {
      var ws = (l.words || []).filter(function (w) { return w.x0 < boundary && w.x1 <= boundary + fullW * 0.02; });
      if (!ws.length) return null;
      if (/^(?:SPH|CYL|AXIS|ADD|PD|BASE|PRISM|DIA|BC)$/i.test(cleanWord(String(ws[0].text || '')))) return null;   // 처방표 헤더 줄
      var rawAll = ws.map(function (w) { return compact(fw2ascii(w.text)); });
      if (rawAll.indexOf('>') >= 0) return null;      // 상단 breadcrumb 줄
      var cand = [];
      for (var wi = 0; wi < ws.length; wi++) {
        var t = fw2ascii(ws[wi].text).trim();
        var c = compact(t);
        if (!c) continue;
        var plain = cleanWord(t);
        // 패널 왼쪽이 잘려 생긴 앞 기호 보정: '{ED'→'MED'
        if (/^\{[A-Z]{2,3}$/.test(c)) plain = 'M' + c.slice(1);
        if (!plain) continue;
        if (stop[c] || stop[plain]) break;              /* 상단 메뉴/도구막대 시작 → 이름 영역 끝 */
        if (/^\d/.test(plain)) continue;                /* 순번·방문횟수 배지('2', '2g') */
        if (/^(남자|여자|남|여)$/.test(plain)) continue;
        if (/판매관|판매등|리마스터|리마스타|기록조회|기둑조회|비회원|단순상담|영수증|담당자|조회|저장|입력|출력|닫기|메뉴|발신|밭신|신자|기득|^판매$|^등록$|^관리$|^밭$|^약$|^관$|^구분$/.test(plain)) break;
        if (/^[가-힣]$/.test(plain)) {
          /* 한 글자 한글도 앞 글자 바로 옆에 붙어 있으면 이름의 마지막 글자('이정'+'희')로 본다 */
          var prevW = cand.length ? cand[cand.length - 1] : null;
          var adj = prevW && (ws[wi].x0 - (prevW.x1 || 0)) <= (fullW * 0.012);
          if (cand.length && !cand[cand.length - 1].hangul1 && !adj) break;   /* 영문 이름 뒤에 붙은 메뉴 낱글자 */
          cand.push({ t: plain, plain: plain, hangul1: true, x1: ws[wi].x1, wasSingle: true }); continue;
        }
        if (plain.length < 2) {
          /* 영문 이름 뒤의 한 글자(O' 등)는 이니셜로 본다 */
          if (/^[A-Za-z]$/.test(plain) && cand.length && !cand[cand.length - 1].hangul1) cand.push({ t: plain, plain: plain, hangul1: false, x1: ws[wi].x1 });
          continue;
        }
        if (!/[A-Za-z가-힣]/.test(plain)) continue;
        cand.push({ t: plain, plain: plain, hangul1: false, x1: ws[wi].x1 });
      }
      return cand.length ? cand : null;
    }
    /* 고객번호/성별 줄 바로 위 줄을 우선 고객명 줄로 본다(도구막대 줄 오인 방지), 없으면 기존 순서대로. */
    var nameTokens = null;
    var order = [];
    if (anchorIdx > 0) for (var pi = anchorIdx - 1; pi >= 0; pi--) order.push(pi);
    for (var qi = 0; qi < top.length; qi++) if (qi !== anchorIdx && order.indexOf(qi) < 0) order.push(qi);
    for (var oi = 0; oi < order.length; oi++) {
      var cand2 = nameFromLine(top[order[oi]]);
      if (cand2) { nameTokens = cand2; break; }
    }
    if (nameTokens) {
      if (nameTokens.every(function (x) { return x.hangul1; })) {
        out.name = nameTokens.map(function (x) { return x.plain; }).join('');
      } else {
        out.name = nameTokens.map(function (x) { return x.plain; }).join(' ').replace(/\s+/g, ' ').trim();
      }
    }
    return out;
  }

  function parseSalesScreen(ocr) {
    var fullLines = (ocr.lines || []).slice().sort(byYc);
    var fullW = ocr.width || 1000, fullH = ocr.height || 1000;
    var useMain = !!(ocr.main && ocr.main.lines && ocr.main.lines.length);
    var mainW = useMain ? (ocr.main.width || fullW) : fullW;
    var mainH = useMain ? (ocr.main.height || fullH) : fullH;
    var mainLines;
    var fullRect = computeMainRect(fullLines, fullW, fullH);
    if (useMain) {
      mainLines = ocr.main.lines.slice().sort(byYc);
    } else {
      mainLines = clipLinesToRect(fullLines, fullRect);
    }

    var out = {
      meta: { sale_date: '', exam_date: '', date: '', exam_staff: '', sale_staff: '', staff: '' },
      customer: { name: '', gender: '', custom_number: '' },
      prescription: { r: emptyRx(), l: emptyRx() },
      items: [],
      totals: { qty: null, amount: null, settled: null },
      warnings: [],
      engine: {
        mainPass: useMain,
        mainRect: useMain ? (ocr.main.rect || null) : fullRect,
      },
    };

    /* ---- sale / exam info (전체 패스 + 메인 패스) ---- */
    var allForMeta = fullLines.concat(useMain ? mainLines : []);
    allForMeta.forEach(function (line) {
      var c = compact(fw2ascii(line.text));
      var rawLine = fw2ascii(line.text || '');
      if (/판[매패]일자/.test(c) && !out.meta.sale_date) {
        var d = parseDate(rawLine);
        if (d && /^20\d\d/.test(d)) out.meta.sale_date = d;
      }
      if (/검사일자/.test(c) && !out.meta.exam_date) {
        var d2 = parseDate(rawLine);
        if (d2 && /^20\d\d/.test(d2)) out.meta.exam_date = d2;
      }
      if (/검사담당/.test(c) && !out.meta.exam_staff) { var st2 = extractStaff(line, '검사담당'); if (st2) out.meta.exam_staff = st2; }
      if (/판매담당/.test(c) && !out.meta.sale_staff) { var st3 = extractStaff(line, '판매담당'); if (st3) out.meta.sale_staff = st3; }
    });
    /* 판매일자 라벨이 없는 탭(고객 탭 · 안경렌즈 RX 탭)의 판매일은 상품 목록을 읽은 뒤에 판매내역 줄에서 찾는다 */


    /* ---- customer (좌측 사이드바) ---- */
    var boundary = Math.max(fullRect ? fullRect.x0 : 0, fullW * 0.16);
    out.customer = parseCustomer(fullLines, fullW, fullH, boundary);

    /* ---- prescription ---- */
    var rx = parseRxBlocks(mainLines, mainW, mainH);
    if (useMain) {
      // 정밀 패스에서 빠진 부호·필드를 전체 패스 결과로 보완 (전체 패스에서 한 행이 통째로 빠졌을 때도 채움)
      var altLines = clipLinesToRect(fullLines, fullRect || { x0: 0, y0: 0, x1: fullW, y1: fullH });
      var altRx = parseRxBlocks(altLines.length ? altLines : fullLines, fullW, fullH);
      if (altRx.found) {
        if (!rx.found) rx = altRx;
        else if (!rx.date || altRx.date === rx.date) mergeRxSigns(rx, altRx);
      }
    }
    out.prescription = { r: rx.r, l: rx.l };
    if (rx.date) {
      if (!out.meta.exam_date) out.meta.exam_date = rx.date;
    }
    out.meta.date = out.meta.sale_date || out.meta.exam_date || '';
    out.meta.staff = out.meta.exam_staff || out.meta.sale_staff || '';

    /* ---- purchase list ---- */
    out.items = parseItemsFromLines(mainLines, mainW, mainH);
    if (!out.items.length && useMain) {
      /* 정밀 크롭 좌표가 어긋나 상품이 통째로 비면 전체 패스(표 영역 클립 → 전체)로 재시도 */
      var fbRect = fullRect || { x0: 0, y0: 0, x1: fullW, y1: fullH };
      var fbLines = clipLinesToRect(fullLines, fbRect);
      var fbItems = parseItemsFromLines(fbLines, fullW, fullH);
      if (!fbItems.length && fbLines.length !== fullLines.length) fbItems = parseItemsFromLines(fullLines, fullW, fullH);
      if (fbItems.length) {
        out.items = fbItems;
        out.engine.mainPass = false;
        out.engine.mainFallback = 'full';
      }
    } else if (out.items.length && useMain) {
      /* 정밀 패스에서 일부 필드(서비스·비고 R/L 등)를 놓친 경우 같은 번호의 전체 패스 결과로 빈 칸만 채운다 */
      var scRect = fullRect || { x0: 0, y0: 0, x1: fullW, y1: fullH };
      var scLines = clipLinesToRect(fullLines, scRect);
      var scItems = parseItemsFromLines(scLines, fullW, fullH);
      var scMap = {};
      scItems.forEach(function (it) { scMap[String(it.no)] = it; });
      out.items.forEach(function (it) {
        var s2 = scMap[String(it.no)];
        if (!s2) return;
        ['service', 'discount', 'remark', 'eye', 'axis', 'sph', 'cyl', 'code', 'name'].forEach(function (k) {
          if ((it[k] === '' || it[k] == null) && s2[k] !== '' && s2[k] != null) it[k] = s2[k];
        });
        ['price', 'amount'].forEach(function (k) {
          if (it[k] == null && s2[k] != null) it[k] = s2[k];
        });
      });
    }

    /* ---- 판매일 보충(판매일자 라벨 없는 고객 탭 등) ----
     * 판매내역·판매 상세 내역에는 'YYYY-MM-DD 금액' 짝이 여러 줄 있다.
     * 읽어 낸 상품 금액 합계와 같은 금액의 줄을 찾으면 그 줄의 날짜가 지금 보고 있는 판매 건의 날짜다. */
    if (!out.meta.sale_date && out.items.length) {
      var cands = [];
      mainLines.concat(fullLines).forEach(function (line) {
        var raw = fw2ascii(line.text || '');
        var mm = raw.match(/(20\d\d-\d\d-\d\d)\s*\*?\s*([\d][\d,]*(?:\.\d{3})?)/);
        if (!mm) return;
        var amt = parseInt(mm[2].replace(/[^\d]/g, ''), 10);
        cands.push({ date: mm[1], amount: isNaN(amt) ? null : amt });
      });
      if (cands.length) {
        var sumAmt0 = out.items.reduce(function (a, b) { return a + (b.amount != null ? b.amount : 0); }, 0);
        var pick = cands.filter(function (c) { return c.amount === sumAmt0; })[0] || cands[0];
        out.meta.sale_date = pick.date;
      }
    }
    if (rx.date) {
      if (!out.meta.exam_date) out.meta.exam_date = rx.date;
      if (!out.meta.sale_date) out.meta.sale_date = rx.date;
    }
    out.meta.date = out.meta.sale_date || out.meta.exam_date || '';

    /* 처방 도수의 부호를 못 읽었을 때(무부호) 같은 눈의 판매 상세 도수와 절댓값이 같으면 그 부호를 따른다 */
    if (out.items.length) {
      ['r', 'l'].forEach(function (eye) {
        var E = out.prescription[eye];
        if (!E) return;
        var it0 = null;
        for (var ii = 0; ii < out.items.length; ii++) {
          var xi = out.items[ii];
          if (xi.eye && String(xi.eye).toUpperCase() === eye.toUpperCase() && xi.sph) { it0 = xi; break; }
        }
        if (!it0) return;
        ['sph', 'cyl'].forEach(function (f) {
          if (E[f] && !/^[+-]/.test(E[f]) && it0[f] && /^[+-]/.test(it0[f])) {
            if (Math.abs(Math.abs(parseFloat(E[f])) - Math.abs(parseFloat(it0[f]))) < 0.001) {
              E[f] = (it0[f].charAt(0) === '-' ? '-' : '') + Math.abs(parseFloat(E[f])).toFixed(2);
            }
          }
        });
      });
      /* 반대 방향: 상품 상세 도수의 '-' 를 놓쳤는데 같은 눈의 처방이 '-' 면 상품 도수에도 '-' 를 붙인다 */
      /* 그리고 상품 상세의 AXIS 는 같은 눈 처방 AXIS 와 같아야 한다(OCR 이 10축→105 등으로 오인한 경우 보정) */
      out.items.forEach(function (it) {
        if (!it.eye) return;
        var E2 = out.prescription[String(it.eye).toLowerCase()];
        if (!E2) return;
        ['sph', 'cyl'].forEach(function (f) {
          if (it[f] && !/^[+-]/.test(it[f]) && E2[f] && E2[f].charAt(0) === '-') {
            if (Math.abs(parseFloat(it[f]) - Math.abs(parseFloat(E2[f]))) < 0.001) {
              it[f] = '-' + Math.abs(parseFloat(it[f])).toFixed(2);
            }
          }
        });
        if (it.axis && E2.axis && String(parseInt(it.axis, 10)) !== String(parseInt(E2.axis, 10))) {
          it.axis = String(parseInt(E2.axis, 10));
          if (/BIOFINITY/i.test(it.name)) it.name = 'BIOFINITY TORIC 한달&2주연속 ' + it.axis + '축';
        }
      });
    }

    /* ---- RX비용 행 분리(상품 목록에서는 빼고 합계 검증에만 반영) ---- */
    var rxCost = { count: 0, qty: 0, amount: 0 };
    out.items = out.items.filter(function (it) {
      if (!isRxCostItem(it)) return true;
      rxCost.count++; rxCost.qty += (it.qty || 0); rxCost.amount += (it.amount != null ? it.amount : ((it.price || 0) * (it.qty || 1)));
      return false;
    });
    out.rxCost = rxCost;

    /* ---- totals ---- */
    out.totals = parseTotalsFromLines(mainLines.concat(fullLines));

    /* ---- validation notes ---- */
    if (!out.items.length) out.warnings.push('구매 상품 목록을 찾지 못했습니다. 이미지를 확인해 주세요.');
    var anyCode = out.items.some(function (it) { return !!it.code; });
    out.items.forEach(function (it) {
      if (anyCode && !it.code) out.warnings.push('No.' + it.no + ' 상품코드를 인식하지 못했습니다.');
      if (!it.name) out.warnings.push('No.' + it.no + ' 상품명을 인식하지 못했습니다.');
      if (it.price == null) out.warnings.push('No.' + it.no + ' 판매가를 인식하지 못했습니다.');
    });
    var sumQty = out.items.reduce(function (a, b) { return a + (b.qty || 0); }, 0) + rxCost.qty;
    var sumAmt = out.items.reduce(function (a, b) { return a + (b.amount != null ? b.amount : ((b.price || 0) * (b.qty || 1))); }, 0) + rxCost.amount;
    if (out.totals.qty != null && (out.items.length || rxCost.count) && sumQty !== out.totals.qty) {
      out.warnings.push('인식된 수량 합계(' + sumQty + ')와 화면의 합계(' + out.totals.qty + ')가 다릅니다.');
    }
    if (out.totals.amount != null && (out.items.length || rxCost.count) && sumAmt !== out.totals.amount) {
      out.warnings.push('인식된 금액 합계(' + sumAmt.toLocaleString() + ')와 화면의 판매금액(' + out.totals.amount.toLocaleString() + ')이 다릅니다.');
    }
    return out;
  }

  /* 지정 영역 OCR 결과에서 처방표(O.D / O.S)만 해석한다. (상품·판매일·고객 정보는 건드리지 않는다) */
  function parseRxRegion(ocr) {
    var lines = (ocr.lines || []).slice().sort(byYc);
    var W = ocr.width || 1000, H = ocr.height || 1000;
    var rx = parseRxBlocks(lines, W, H);
    var r = rx.r || emptyRx(), l = rx.l || emptyRx();
    var any = false;
    ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'bc', 'dia', 'va', 'va_uncorrected'].forEach(function (k) {
      if ((r[k] || l[k]) && !any) any = true;
    });
    return { found: any, prescription: { r: r, l: l }, rxDate: rx.date || '', anchors: rx.anchors || null };
  }

  /* 지정 영역 OCR 결과에서 상품 목록만 해석한다. (처방표·판매일·고객 정보는 건드리지 않는다) */
  function parseItemsRegion(ocr) {
    var lines = (ocr.lines || []).slice().sort(byYc);
    var W = ocr.width || 1000, H = ocr.height || 1000;
    var items = parseItemsFromLines(lines, W, H);
    /* 상품명 끝에 붙는 우측 Image 열 아이콘 잔글자('-', '=', '|' 등) 제거 */
    items.forEach(function (it) {
      if (it.name) it.name = String(it.name).replace(/\s*[-=~_+|<>]+\s*$/, '').trim();
    });
    var rxCost = { count: 0, qty: 0, amount: 0 };
    items = items.filter(function (it) {
      if (!isRxCostItem(it)) return true;
      rxCost.count++; rxCost.qty += (it.qty || 0); rxCost.amount += (it.amount != null ? it.amount : ((it.price || 0) * (it.qty || 1)));
      return false;
    });
    return { items: items, rxCost: rxCost };
  }

  global.RxOCR = {
    build: OCR_BUILD,
    version: OCR_BUILD,
    recognize: recognize,
    recognizeRegion: recognizeRegion,
    recognizeRegionFull: recognizeRegionFull,
    parseRxRegion: parseRxRegion,
    parseItemsRegion: parseItemsRegion,
    parseSalesScreen: parseSalesScreen,
    normalizeDiopter: normalizeDiopter,
    normalizeNum: normalizeNum,
    normalizeProductName: normalizeProductName,
    computeMainRect: computeMainRect,
    detectContentCrop: detectContentCrop,
    helpers: { findLabel: findLabel, chunksByGap: chunksByGap, compact: compact },
    _internals: { parseRxBlocks: parseRxBlocks, rxHeaderAnchors: rxHeaderAnchors, assignRxTokens: assignRxTokens, parseItemsFromLines: parseItemsFromLines, parseExamInlineItem: parseExamInlineItem, parseCustomer: parseCustomer, computeMainRect: computeMainRect, normalizeProductName: normalizeProductName, isRxCostItem: isRxCostItem },
    engineMode: function () { return sharedEngine ? sharedEngine.mode : null; },
    lastDiag: function () { return lastDiag; },
    resetEngine: function () { discardEngine(); },
  };
})(window);
