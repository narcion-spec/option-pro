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

  var OCR_BUILD = 'OCR v5';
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
    var scale = Math.max(2, 1800 / w);
    if (w * scale > 2800) scale = 2800 / w;
    if (h * scale > 2800) scale = Math.min(scale, 2800 / h);
    if (scale < 1) scale = 1;
    var c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    // grayscale for cleaner OCR
    var data = ctx.getImageData(0, 0, c.width, c.height);
    var a = data.data;
    for (var i = 0; i < a.length; i += 4) {
      var g = Math.round(0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]);
      a[i] = a[i + 1] = a[i + 2] = g;
    }
    invertDarkBackdrop(a, c.width, c.height);
    ctx.putImageData(data, 0, 0);
    return { canvas: c, width: c.width, height: c.height, scale: scale };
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

  async function recognize(file, onProgress) {
    var loaded = await loadImageCanvas(file);
    var bytes = await canvasToPngBytes(loaded.canvas);
    var progressFn = function (m) {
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
    if (onProgress) onProgress({ stage: 'engine', progress: 0 });
    var engine = await getEngine(progressFn);
    return await runOnEngine(engine, loaded, bytes);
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
  /* parser: optical shop sales-screen capture                           */
  /* ------------------------------------------------------------------ */
  function parseSalesScreen(ocr) {
    var lines = (ocr.lines || []).slice().sort(function (a, b) { return a.yc - b.yc; });
    var imgW = ocr.width || 1000;
    var gap = Math.max(22, imgW * 0.022);
    var out = {
      meta: { sale_date: '', exam_date: '', date: '', exam_staff: '', sale_staff: '', staff: '' },
      prescription: {
        r: { sph: '', cyl: '', axis: '', far_pd: '', add: '', near_pd: '', prism: '', va: '', va_uncorrected: '' },
        l: { sph: '', cyl: '', axis: '', far_pd: '', add: '', near_pd: '', prism: '', va: '', va_uncorrected: '' },
      },
      items: [],
      totals: { qty: null, amount: null, settled: null },
      warnings: [],
    };

    /* ---- sale / exam info ---- */
    lines.forEach(function (line) {
      var c = compact(line.text);
      if (/판매일자/.test(c)) {
        var d = parseDate(c.replace(/판매일자/, ''));
        if (d) out.meta.sale_date = d;
        var st = extractStaff(line, '판매담당');
        if (st) out.meta.sale_staff = st;
      }
      if (/검사일자/.test(c)) {
        var d2 = parseDate(c.replace(/검사일자/, ''));
        if (d2) out.meta.exam_date = d2;
      }
      if (/검사담당/.test(c)) {
        var st2 = extractStaff(line, '검사담당');
        if (st2) out.meta.exam_staff = st2;
      }
      if (/판매담당/.test(c) && !out.meta.sale_staff) {
        var st3 = extractStaff(line, '판매담당');
        if (st3) out.meta.sale_staff = st3;
      }
    });
    out.meta.date = out.meta.sale_date || out.meta.exam_date || '';
    out.meta.staff = out.meta.exam_staff || out.meta.sale_staff || '';

    /* ---- prescription table ---- */
    var headerLine = null;
    for (var i = 0; i < lines.length; i++) {
      var c = compact(lines[i].text).toUpperCase();
      if (c.indexOf('SPH') >= 0 && c.indexOf('CYL') >= 0 && (c.indexOf('AXIS') >= 0 || c.indexOf('AX1S') >= 0) &&
          (c.indexOf('ADD') >= 0 || c.indexOf('교정') >= 0 || c.indexOf('나안') >= 0)) {
        headerLine = lines[i];
        break;
      }
    }
    if (headerLine) {
      var anchors = {};
      var wSph = findLabel(headerLine, 'SPH');
      var wCyl = findLabel(headerLine, 'CYL');
      var wAxis = findLabel(headerLine, 'AXIS');
      var wAdd = findLabel(headerLine, 'ADD');
      var wNaan = findLabel(headerLine, '나안');
      var wGyo = findLabel(headerLine, '교정') || findLabel(headerLine, 'VA');
      anchors.sph = wSph ? wSph.cx : null;
      anchors.cyl = wCyl ? wCyl.cx : null;
      anchors.axis = wAxis ? wAxis.cx : (anchors.sph != null && anchors.cyl != null ? anchors.sph + (anchors.cyl - anchors.sph) * 2 : null);
      anchors.add = wAdd ? wAdd.cx : null;
      if (anchors.axis != null && anchors.add != null) {
        anchors.far_pd = (anchors.axis + anchors.add) / 2;
        anchors.near_pd = anchors.add + (anchors.add - anchors.far_pd);
      }
      anchors.naan = wNaan ? wNaan.cx : null;
      anchors.gyo = wGyo ? wGyo.cx : (anchors.naan != null ? anchors.naan + (anchors.add != null && anchors.axis != null ? (anchors.add - anchors.axis) * 1.0 : imgW * 0.06) : null);
      // prism columns (BASE ... PRISM / U-D PRISM)
      var prismWords = [];
      headerLine.words.forEach(function (w) {
        if (compact(w.text).toUpperCase() === 'PRISM') prismWords.push(w);
      });
      if (prismWords.length) anchors.prism = prismWords[0].xc;

      var colTol = (anchors.cyl != null && anchors.sph != null) ? Math.abs(anchors.cyl - anchors.sph) * 0.72 : imgW * 0.045;
      // stop boundary: sales info line below
      var stopY = null;
      for (var k = 0; k < lines.length; k++) {
        if (lines[k].yc > headerLine.yc && /판매일자|판매담당|상품코드/.test(compact(lines[k].text))) { stopY = lines[k].yc; break; }
      }
      if (stopY == null) stopY = headerLine.yc + (ocr.height || imgW) * 0.3;

      lines.forEach(function (line) {
        if (line.yc <= headerLine.yc + 2 || line.yc >= stopY) return;
        var chunks = chunksByGap(line, gap);
        if (!chunks.length) return;
        var first = chunks[0];
        var eyeTxt = compact(first.text).toUpperCase();
        if (!/^(R|L|O\.?D|O\.?S)$/.test(eyeTxt)) return;
        if (anchors.sph != null && first.cx > anchors.sph - (anchors.sph - (anchors.sph - colTol)) ) {
          // first token must sit left of the SPH column
          if (first.cx >= anchors.sph - colTol * 0.5) return;
        }
        var eye = (eyeTxt === 'R' || eyeTxt === 'OD' || eyeTxt === 'O.D') ? 'r' : 'l';
        var target = out.prescription[eye];
        for (var ci = 1; ci < chunks.length; ci++) {
          var ch = chunks[ci];
          var tok = cleanNumericToken(ch.text);
          if (!/^[+-]?\d+(\.\d+)?$/.test(tok)) continue;
          var hit = nearestAnchor(ch.cx, anchors, colTol);
          if (!hit) continue;
          if (hit.key === 'sph' && !target.sph) target.sph = normalizeDiopter(tok);
          else if (hit.key === 'cyl' && !target.cyl) target.cyl = normalizeDiopter(tok);
          else if (hit.key === 'axis' && !target.axis) target.axis = String(parseInt(tok, 10));
          else if (hit.key === 'far_pd' && !target.far_pd) target.far_pd = normalizeNum(tok);
          else if (hit.key === 'add' && !target.add) target.add = normalizeDiopter(tok);
          else if (hit.key === 'near_pd' && !target.near_pd) target.near_pd = normalizeNum(tok);
          else if (hit.key === 'naan' && !target.va_uncorrected) target.va_uncorrected = normalizeVa(tok);
          else if (hit.key === 'gyo' && !target.va) target.va = normalizeVa(tok);
          else if (hit.key === 'prism' && !target.prism) target.prism = String(ch.text).trim();
        }
      });
    }

    /* ---- purchase list ---- */
    var itemHeader = null;
    for (var j = 0; j < lines.length; j++) {
      var cc = compact(lines[j].text);
      if ((cc.indexOf('수량') >= 0 && (cc.indexOf('판매가') >= 0 || cc.indexOf('판매금') >= 0)) &&
          (cc.indexOf('SPH') >= 0 || cc.indexOf('CYL') >= 0)) {
        itemHeader = lines[j];
        break;
      }
    }
    if (itemHeader) {
      var chunks = chunksByGap(itemHeader, gap);
      var order = ['no', 'sph', 'cyl', 'axis', 'qty', 'price', 'amount', 'service', 'discount', 'remark'];
      var names = [];
      chunks.forEach(function (ch) {
        var t = compact(ch.text).toUpperCase();
        var nm = null;
        if (/^NO$|^N0$/.test(t)) nm = 'no';
        else if (t.indexOf('SPH') >= 0) nm = 'sph';
        else if (t.indexOf('CYL') >= 0) nm = 'cyl';
        else if (/^AX|AX1S|AXS/.test(t)) nm = 'axis';
        else if (t.indexOf('수량') >= 0) nm = 'qty';
        else if (t.indexOf('판매가') >= 0 && t.indexOf('금액') < 0) nm = 'price';
        else if (t.indexOf('금액') >= 0) nm = 'amount';
        else if (t.indexOf('서비스') >= 0) nm = 'service';
        else if (t.indexOf('할인') >= 0) nm = 'discount';
        else if (t.indexOf('비고') >= 0) nm = 'remark';
        names.push(nm);
      });
      // fill unrecognized chunks in order with the remaining standard names
      var remaining = order.filter(function (n) { return names.indexOf(n) < 0; });
      for (var q = 0; q < names.length; q++) {
        if (names[q] == null) names[q] = remaining.shift() || ('col' + q);
      }
      var anchors2 = {};
      chunks.forEach(function (ch, idx) { if (anchors2[names[idx]] == null) anchors2[names[idx]] = ch.cx; });

      var bodyLines = lines.filter(function (l) { return l.yc > itemHeader.yc + 4; });
      var itemStarts = [];
      var totalLine = null;
      bodyLines.forEach(function (l, idx) {
        var cs = chunksByGap(l, gap);
        if (!cs.length) return;
        var firstT = compact(cs[0].text);
        var isNo = /^\d{2,3}$/.test(firstT) && (anchors2.no == null || Math.abs(cs[0].cx - anchors2.no) < Math.max(60, (anchors2.sph != null ? anchors2.sph - anchors2.no : 120) * 0.9));
        if (isNo) {
          itemStarts.push({ idx: idx, line: l, chunks: cs, no: firstT });
        }
        if (compact(l.text).indexOf('합계') >= 0 && totalLine == null) totalLine = l;
      });

      for (var s = 0; s < itemStarts.length; s++) {
        var st = itemStarts[s];
        var nextIdx = (s + 1 < itemStarts.length) ? itemStarts[s + 1].idx : (totalLine ? bodyLines.indexOf(totalLine) : bodyLines.length);
        if (nextIdx < 0) nextIdx = bodyLines.length;
        var l = st.line;
        // code chunk
        var code = '';
        for (var ci2 = 1; ci2 < st.chunks.length; ci2++) {
          var ct = compact(st.chunks[ci2].text);
          if (/^\d{5,12}$/.test(ct)) { code = ct; break; }
        }
        var nameText = l.text || '';
        nameText = nameText.replace(/^\s*\d{2,3}\s*/, '');
        if (code) nameText = nameText.replace(code, '');
        nameText = nameText.replace(/\s+/g, ' ').replace(/^[\s\-:|]+|[\s\-:|]+$/g, '').trim();
        var item = {
          no: st.no, code: code, name: nameText,
          sph: '', cyl: '', axis: '', qty: 1, price: null, amount: null,
          service: '', discount: '', remark: '', eye: '',
        };
        // detail lines until the next item
        for (var di = st.idx + 1; di < nextIdx && di < bodyLines.length; di++) {
          var dl = bodyLines[di];
          if (compact(dl.text).indexOf('합계') >= 0) break;
          var dchunks = chunksByGap(dl, gap);
          dchunks.forEach(function (ch) {
            var raw = String(ch.text || '').trim();
            if (!raw) return;
            var up = raw.toUpperCase().replace(/\s+/g, '');
            if (/^[RL]$/.test(up)) { item.remark = (item.remark ? item.remark + ' ' : '') + up; return; }
            if (up === 'NO' || up === 'YES' || up === 'N/A' || up === 'Y' || up === 'N') { item.service = up; return; }
            if (!/^[+\-±]?[A-Za-z0-9가-힣]/.test(raw)) return; // ignore bracket / icon junk
            var tok = cleanNumericToken(raw);
            var hit = nearestAnchor(ch.cx, anchors2, null);
            var key = hit ? hit.key : null;
            if (key === 'service' && /^[A-Za-z]{2,4}$/.test(up)) { item.service = up; return; }
            if (key === 'qty' && isIntegerToken(tok) && item.qty === 1) { item.qty = parseInt(tok, 10) || 1; return; }
            if (key === 'price' && isMoneyToken(tok) && item.price == null) { item.price = parseInt(tok.replace(/,/g, ''), 10); return; }
            if (key === 'amount' && isMoneyToken(tok) && item.amount == null) { item.amount = parseInt(tok.replace(/,/g, ''), 10); return; }
            if (key === 'sph' && isDecimalToken(tok) && !item.sph) { item.sph = normalizeDiopter(tok); return; }
            if (key === 'cyl' && isDecimalToken(tok) && !item.cyl) { item.cyl = normalizeDiopter(tok); return; }
            if (key === 'axis' && isIntegerToken(tok) && !item.axis) { item.axis = tok; return; }
            if (key === 'discount' && raw.length > 1) { item.discount = (item.discount ? item.discount + ' ' : '') + raw; return; }
            if (key === 'remark' && raw.length > 1) { item.remark = (item.remark ? item.remark + ' ' : '') + raw; return; }
            // fallback: unclassified text token (ignore pure numbers / symbols)
            if (!/^[\d,.\-+]+$/.test(raw) && /^[A-Za-z0-9가-힣][A-Za-z0-9가-힣\-_./ ]*$/.test(raw) && raw.length > 1) {
              item.remark = (item.remark ? item.remark + ' ' : '') + raw;
            }
          });
        }
        if (item.price == null && item.amount != null) item.price = item.amount;
        if (item.amount == null && item.price != null) item.amount = item.price * item.qty;
        if (/^[RL]$/.test(item.remark)) item.eye = item.remark;
        out.items.push(item);
      }
    }

    /* ---- totals ---- */
    if (!totalLine) {
      for (var t = 0; t < lines.length; t++) {
        if (compact(lines[t].text).indexOf('합계') >= 0) { totalLine = lines[t]; break; }
      }
    }
    if (totalLine) {
      var tc = compact(totalLine.text);
      var mt = tc.match(/합계(\d+)판매금액([\d,]+)/);
      if (mt) {
        out.totals.qty = parseInt(mt[1], 10);
        out.totals.amount = parseInt(mt[2].replace(/,/g, ''), 10);
      } else {
        var mt2 = tc.match(/합계.*?(\d+).*?금액([\d,]+)/);
        if (mt2) {
          out.totals.qty = parseInt(mt2[1], 10);
          out.totals.amount = parseInt(mt2[2].replace(/,/g, ''), 10);
        }
      }
      var ms = tc.match(/정산금액([\d,]+)/);
      if (ms) out.totals.settled = parseInt(ms[1].replace(/,/g, ''), 10);
    }

    /* ---- validation notes ---- */
    if (!out.items.length) out.warnings.push('구매 상품 목록을 찾지 못했습니다. 이미지를 확인해 주세요.');
    out.items.forEach(function (it) {
      if (!it.code) out.warnings.push('No.' + it.no + ' 상품코드를 인식하지 못했습니다.');
      if (!it.name) out.warnings.push('No.' + it.no + ' 상품명을 인식하지 못했습니다.');
      if (it.price == null) out.warnings.push('No.' + it.no + ' 판매가를 인식하지 못했습니다.');
      if (!it.eye && it.remark && /^[RL]$/.test(it.remark)) it.eye = it.remark;
    });
    var sumQty = out.items.reduce(function (a, b) { return a + (b.qty || 0); }, 0);
    var sumAmt = out.items.reduce(function (a, b) { return a + ((b.price || 0) * (b.qty || 1)); }, 0);
    if (out.totals.qty != null && out.items.length && sumQty !== out.totals.qty) {
      out.warnings.push('인식된 수량 합계(' + sumQty + ')와 화면의 합계(' + out.totals.qty + ')가 다릅니다.');
    }
    if (out.totals.amount != null && out.items.length && sumAmt !== out.totals.amount) {
      out.warnings.push('인식된 금액 합계(' + sumAmt.toLocaleString() + ')와 화면의 판매금액(' + out.totals.amount.toLocaleString() + ')이 다릅니다.');
    }
    return out;
  }

  global.RxOCR = {
    build: OCR_BUILD,
    version: OCR_BUILD,
    recognize: recognize,
    parseSalesScreen: parseSalesScreen,
    normalizeDiopter: normalizeDiopter,
    normalizeNum: normalizeNum,
    helpers: { findLabel: findLabel, chunksByGap: chunksByGap, compact: compact },
    engineMode: function () { return sharedEngine ? sharedEngine.mode : null; },
    lastDiag: function () { return lastDiag; },
    resetEngine: function () { discardEngine(); },
  };
})(window);
