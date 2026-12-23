/* RX 영수증 — 한글→영문 OCR 자동 매칭 (경량 별칭 사전 · 2026-12-24)
 *
 * POS 판매화면 OCR 결과의 상품명은 한글이 섞여 나오는데(예: "호야 블루라이트 500 (1.60 ASP)",
 * "니콘 1.60 비구면 BLUV 여벌 ECC UV", "수퍼라이트 1.74 양면비구면"), 상품 카탈로그
 * (single-vision / progressive / contact-lens)의 name 은 전부 영문이다.
 * 이 파일은 한글 상품명을 카탈로그 영문 표기로 토큰 치환하고,
 * 브랜드 + 라인/모델 + 굴절률 + 속성(변색·고난시·맞춤·누진·토릭·팩 수)으로 점수화한다.
 *
 *   window.RxKoEn.analyze(text)  → { en, tokens, index, flags, packs, cycles }
 *   window.RxKoEn.rank(name, products) → { ko, query, candidates:[{...product, score, koAuto}], auto }
 *   window.RxKoEn.translate(text) / extractIndex(text) / norm(text)
 *
 * 외부 의존 없음 · 개인정보 없음 · 네트워크 없음.
 */
(function (global) {
  'use strict';

  var VERSION = '2026-12-24.1';

  /* ---- 한글 → 영문 별칭 사전 (긴 키부터 치환) ---------------------------------- */
  var DICT = [
    /* 브랜드 */
    ['한미스위스', 'HanmiSwiss'], ['바슈앤롬브', 'Bausch + Lomb'], ['다비치렌즈', 'Davich Lens'],
    ['쿠퍼비전', 'CooperVision'], ['핫세그란데', 'HUSSEY GRANDE'], ['셀레네루나', 'SELENE LUNA'],
    ['다크스펙터', 'DARK SPECTER'], ['다크 스펙터', 'DARK SPECTER'], ['뉴미라클', 'NEW MIRACLE'],
    ['뉴스타리', 'NEW STARRY'], ['셀레네', 'SELENE LUNA'], ['라이크 유', 'LIKE U'], ['라이크유', 'LIKE U'],
    ['데이어리', 'DAY-ARY'], ['헤이미쉬', 'HEIMISH'], ['세티나', 'CETINA'], ['아이젠', 'EYEZEN'],
    ['아큐브', 'ACUVUE'], ['바슈롬', 'Bausch + Lomb'], ['인터로조', 'Interojo'], ['클라렌', 'Clalen'],
    ['다비치', 'Davich Lens'], ['쿠퍼', 'CooperVision'], ['니콘', 'Nikon'], ['니콜', 'Nikon'],
    ['호야', 'HOYA'], ['에실로', 'Essilor'], ['자이스', 'ZEISS'], ['한미', 'Hanmi'], ['아사히', 'Asahi'],
    ['알콘', 'Alcon'], ['포레아', 'FORAEA'], ['디어비', 'DEAR.B'], ['퓨어링', 'PURERING'],
    ['오브제', 'OBJET'], ['우쥬', 'WOULD YOU'], ['문링', 'MOONRING'], ['스웰링', 'SWELLRING'],
    ['다이크', 'DAIK'], ['오로라', 'AURORA'], ['메르시', 'MERSEE'], ['유리블', 'URIBLE'],
    ['메이빅', 'MAYBIG'], ['핫세', 'HUSSEY'], ['베일링', 'VEILING'], ['라운', 'ROUN'], ['비브', 'BIV'],
    ['디크', 'DiQ'], ['하츠', 'HARTZ'], ['비비엠', 'BIBIEM'],
    /* 라인 / 모델 */
    ['블랙 에디션', 'Black Edition'], ['블랙에디션', 'Black Edition'],
    ['수퍼라이트', 'SUPERLIGHT'], ['슈퍼라이트', 'SUPERLIGHT'], ['수퍼 라이트', 'SUPERLIGHT'], ['슈퍼 라이트', 'SUPERLIGHT'],
    ['수퍼블루', 'SUPERBLUE'], ['슈퍼블루', 'SUPERBLUE'], ['수퍼 블루', 'SUPERBLUE'], ['슈퍼 블루', 'SUPERBLUE'],
    ['블루 라이트', 'BLUE LIGHT'], ['블루라이트', 'BLUE LIGHT'],
    ['블루 비전', 'BLUE VISION'], ['블루비전', 'BLUE VISION'], ['블루비전맥스', 'BLUE VISION MAX'],
    ['클리어 뷰', 'CLEARVIEW'], ['클리어뷰', 'CLEARVIEW'],
    ['아이젠 스타트', 'EYEZEN START'], ['아이젠스타트', 'EYEZEN START'],
    ['미오피시', 'MYOPSEE'], ['마이오피시', 'MYOPSEE'], ['마이어피시', 'MYOPSEE'],
    ['뉴럭스', 'NULUX'], ['누럭스', 'NULUX'], ['뉴룩스', 'NULUX'],
    ['블러브', 'BLUV'], ['블루브', 'BLUV'], ['블루v', 'BLUV'],
    ['시맥스', 'SEEMAX'], ['씨맥스', 'SEEMAX'],
    ['마이 비전', 'MY VISION'], ['마이비전', 'MY VISION'],
    ['마이 셀프', 'MYSELF'], ['마이셀프', 'MYSELF'],
    ['센서티2', 'Sensity 2'], ['센서티 2', 'Sensity 2'], ['센서티', 'Sensity'],
    ['트랜지션', 'Transition'], ['트렌지션', 'Transition'], ['트랜지션스', 'Transitions'],
    ['트랜지스', 'Transis'], ['트렌지스', 'Transis'], ['리액트', 'React'],
    ['미다스', 'Midas'], ['스타트', 'START'],
    ['하이브리드', 'hybrid'], ['하이 커브', 'hypercurve'],
    ['모이스트', 'Moist'], ['오아시스', 'OASYS'], ['바이오피니티', 'BIOFINITY'], ['에너지스', 'Energys'],
    ['프로클리어', 'PROCLEAR'], ['울트라', 'ULTRA'], ['소프렌', 'SOFLENS'], ['미그린', 'MYGREEN'],
    ['픽싱', 'FIXING'], ['그란데', 'GRANDE'], ['카멜', 'CAMEL'], ['라떼', 'LATTE'],
    ['에어옵틱스', 'AIR OPTIX'], ['데일리스', 'Dailies'], ['클라리티', 'Clariti'], ['마이데이', 'MyDay'],
    ['비오트루', 'Biotrue'], ['바이오트루', 'Biotrue'], ['토탈원', 'Total One'], ['토탈 원', 'Total One'],
    ['토릭', 'Toric'], ['난시', 'Toric'], ['멀티포컬', 'Multifocal'],
    ['원데이', '1DAY'], ['원 데이', '1DAY'], ['한달', '1MONTH'], ['한 달', '1MONTH'],
    ['2주', '2WEEK'], ['3일', '3DAY'], ['쓰리데이', '3DAY'], ['위클리', 'WEEKLY'],
    /* 색상 */
    ['그레이', 'GRAY'], ['그린', 'GREEN'], ['브라운', 'BROWN'], ['초코', 'CHOCO'], ['블랙', 'BLACK'],
    ['핑크', 'PINK'], ['베이지', 'BEIGE'], ['카키', 'KHAKI'], ['토프', 'TAUPE'], ['애쉬', 'ASH'],
    ['올리브', 'OLIVE'], ['데님', 'DENIM'], ['오트밀', 'OATMEAL'], ['차콜', 'CHARCOAL'],
    ['블루', 'BLUE'], ['레드', 'RED'], ['퍼플', 'PURPLE'], ['소프트', 'SOFT'], ['딥', 'DEEP'],
    ['라이트', 'LIGHT'],
    /* 버리는 한글 (치환 후 남는 한글은 공백 처리) */
    ['비구면', ' '], ['양면비구면', ' '], ['여벌', ' '], ['착색', ' '], ['하이커브', ' '],
    ['원시', ' '], ['근시', ' '], ['단초점', ' '], ['누진', ' '], ['다초점', ' '],
    ['변색', ' Transition '], ['고난시', ' High Astigmatism '], ['맞춤', ' Custom ']
  ].sort(function (a, b) { return b[0].length - a[0].length; });

  /* 브랜드 별칭(정규화 문자열) — 영문/한글 혼용 */
  var BRAND_ALIASES = {
    'hoya': ['hoya', '호야'],
    'nikon': ['nikon', '니콘', '니콜'],
    'essilor': ['essilor', '에실로'],
    'zeiss': ['zeiss', '자이스'],
    'asahi': ['asahi', '아사히'],
    'hanmiswiss': ['hanmiswiss', 'hanmi', '한미스위스', '한미'],
    'hanmi': ['hanmi', '한미', 'hanmiswiss'],
    'eyenet': ['eyenet', 'eye-net'],
    'acuvue': ['acuvue', '아큐브'],
    'coopervision': ['coopervision', '쿠퍼비전', '쿠퍼'],
    'alcon': ['alcon', '알콘'],
    'bauschlomb': ['bauschlomb', 'bausch', 'lomb', '바슈롬'],
    'interojo': ['interojo', '인터로조', 'clalen', '클라렌'],
    'davichlens': ['davichlens', 'davich', '다비치', '다비치렌즈'],
    'bibiem': ['bibiem', '비비엠'],
    'darkspecter': ['darkspecter', '다크스펙터']
  };

  var ALL_ALIASES = [];
  (function () {
    var seen = {};
    Object.keys(BRAND_ALIASES).forEach(function (k) {
      BRAND_ALIASES[k].forEach(function (a) {
        var n = norm(a);
        if (n && !seen[n]) { seen[n] = 1; ALL_ALIASES.push(n); }
      });
    });
  })();
  var STOP = { see: 1, uv: 1, asp: 1, sp: 1, ecc: 1, cz: 1, bu: 1, dp: 1, sph: 1, sphhr: 1, hr: 1, single: 1, focus: 1, aspheric: 1 };
  var IDX_SET = { '150': 1, '156': 1, '160': 1, '165': 1, '167': 1, '174': 1 };
  var CYCLE_RE = /^(1day|2week|3day|1month|weekly)$/;
  var COLOR_TOKENS = { black: 1, gray: 1, brown: 1, green: 1, choco: 1, pink: 1, beige: 1, khaki: 1, taupe: 1, ash: 1, olive: 1, denim: 1, oatmeal: 1, charcoal: 1, red: 1, purple: 1, soft: 1, deep: 1 };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]+/g, ''); }
  function lcsDice(a, b) {
    if (!a || !b) return 0;
    var la = a.length, lb = b.length, prev = new Uint16Array(lb + 1), cur = new Uint16Array(lb + 1);
    for (var i = 1; i <= la; i++) {
      for (var j = 1; j <= lb; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      var t = prev; prev = cur; cur = t; cur.fill(0);
    }
    return 2 * prev[lb] / (la + lb);
  }

  function canonIdx(token) {
    var t = String(token || '').toLowerCase().replace(/^0+/, '');
    if (/^1\.[5-7][0-9]$/.test(t)) t = t.replace('.', '');
    else if (/^1[5-7][0-9]$/.test(t)) { /* 156 / 160 / 167 / 174 */ }
    else return '';
    return IDX_SET[t] ? t : '';
  }

  function extractIndex(text) {
    var s = String(text || '');
    var out = [], seen = {};
    function add(v) { var c = canonIdx(v); if (c && !seen[c]) { seen[c] = 1; out.push(c); } }
    var m, re1 = /(?:^|[^0-9])(1\s*\.\s*[5-7][0-9])(?![0-9])/gi;
    while ((m = re1.exec(s))) add(m[1].replace(/\s/g, ''));
    /* 굴절률을 1.xx 로 적어 두었으면 150/160 같은 맨 숫자(등급 표기 등)는 무시한다. */
    if (!out.length) {
      var re2 = /(?:^|[^0-9a-z가-힣])(150|156|160|165|167|174)(?![0-9])/g;
      while ((m = re2.exec(s))) add(m[1]);
    }
    return out;
  }

  function translate(raw) {
    var t = String(raw == null ? '' : raw).toLowerCase();
    /* 팩 수 · 축 표기 정리 */
    t = t.replace(/(\d+)\s*(?:ea|매|개입)/g, '$1P ');
    t = t.replace(/(\d+)\s*축/g, '$1 ');
    t = t.replace(/(\d+)\s*팩/g, '$1PACK ');
    t = t.replace(/49\s*\+\s*1|반값/g, ' ');
    t = t.replace(/[_/(),+%&-]/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    /* "MIDASM" = "Midas M" (POS 표기) */
    t = t.replace(/(^|\s)midasm(?=\s|$)/g, '$1midas m');
    t = t.replace(/(^|\s)midasm(?=[0-9a-z])/g, '$1midas m ');
    /* 한글 별칭 치환 (긴 키부터) */
    for (var i = 0; i < DICT.length; i++) {
      var k = DICT[i][0], v = DICT[i][1];
      if (t.indexOf(k) >= 0) t = t.split(k).join(' ' + v + ' ');
    }
    /* 남은 미지 한글 토큰은 버린다 */
    t = t.replace(/[가-힣]+/g, ' ');
    /* 붙여쓰기 정규화: 2 fit → 2fit, 1 day → 1day */
    t = t.replace(/(\d)\s*-?\s*fit\b/g, '$1FIT');
    t = t.replace(/(\d)\s*-?\s*day\b/g, '$1DAY');
    t = t.replace(/(\d)\s*-?\s*month\b/g, '$1MONTH');
    t = t.replace(/(\d)\s*-?\s*week\b/g, '$1WEEK');
    t = t.replace(/(\d)\s*P\b/g, '$1P');
    return t.replace(/\s+/g, ' ').trim();
  }

  function tokenize(text) {
    var s = String(text == null ? '' : text).toLowerCase()
      .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2')
      .replace(/([a-z])(\d+\.\d+)/g, '$1 $2')
      .replace(/(\d+\.\d+)([a-z])/g, '$1 $2')
      .replace(/[^a-z0-9.가-힣]+/g, ' ').trim();
    var parts = s.split(/\s+/);
    var out = [], seen = {};
    function pushTok(t) {
      if (!t) return;
      if (t === '0' || t === '1') return;
      if (seen[t]) return;
      seen[t] = 1; out.push(t);
    }
    for (var i = 0; i < parts.length; i++) {
      var tok = parts[i].replace(/^\.+|\.+$/g, '');
      if (!tok) continue;
      if (STOP[tok] === 1) continue;
      if (/^uv/.test(tok)) continue;
      var ci = canonIdx(tok);
      if (ci) { pushTok(ci); continue; }
      /* Sensity2 → sensity + 2, Gen2 등 영문+한자리숫자 모델명 분리 (vd4/hd4 같은 짧은 코드는 그대로) */
      var m = /^([a-z]{4,})(\d)$/.exec(tok);
      if (m) { pushTok(m[1]); pushTok(m[2]); continue; }
      if (tok === 'transitions') tok = 'transition';
      pushTok(tok);
    }
    return out;
  }

  function analyze(raw) {
    var text = String(raw == null ? '' : raw);
    var low = text.toLowerCase();
    var en = translate(text);
    var enLow = en.toLowerCase();
    var both = low + ' ' + enLow;
    var tokens = tokenize(en);
    var tset = {};
    tokens.forEach(function (t) { tset[t] = 1; });
    var flags = {
      photo: /(변색|트랜지션|트렌지션|트랜지스|센서티|하이브리드|transition|sensity|transis|gen\s?s|react|photochrom)/i.test(both),
      highAst: /(고난시|high\s*astig)/i.test(both),
      custom: /(맞춤|custom)/i.test(both),
      progressive: /(누진|다초점|progressive|\bpal\b)/i.test(text) || /(progressive)/i.test(enLow),
      single: /(단초점|싱글\s*비전|single\s*focus|single\s*vision)/i.test(both),
      toric: /((?:^|[^가-힣])난시|토릭|toric)/i.test(both),
      multifocal: /(멀티포컬|multifocal)/i.test(both)
    };
    var packs = tokens.filter(function (t) { return /^\d+p$/.test(t) || t === '2pack' || t === '4p'; });
    var cycles = tokens.filter(function (t) { return CYCLE_RE.test(t); });
    var q = {
      raw: text, en: en, enNorm: tokens.join(''), rawLower: low, rawNorm: norm(text),
      tokens: tokens, tset: tset, index: extractIndex(text), flags: flags, packs: packs, cycles: cycles,
      hasKo: /[가-힣]/.test(text), brandHits: []
    };
    for (var bi = 0; bi < ALL_ALIASES.length; bi++) {
      if (aliasHit(q, ALL_ALIASES[bi])) q.brandHits.push(ALL_ALIASES[bi]);
    }
    return q;
  }

  function prodDesc(p) {
    if (p && p.__koDesc) return p.__koDesc;
    var name = String(p && p.name || '');
    var brand = String(p && p.brand || '');
    var option = String(p && p.option || '');
    var ri = String(p && p.refractive_index || '');
    var code = String(p && p.code || '');
    var tokens = tokenize([name, option, ri].join(' '));
    var tset = {};
    tokens.forEach(function (t) { tset[t] = 1; });
    var idx = '';
    var fromRi = canonIdx(ri) || extractIndex(ri)[0] || '';
    if (fromRi) idx = fromRi;
    else { var xi = extractIndex(name + ' ' + option); if (xi.length) idx = xi[0]; }
    /* 브랜드 별칭 */
    var bn = norm(brand);
    var aliases = [];
    function addAlias(x) { var n = norm(x); if (n && aliases.indexOf(n) < 0) aliases.push(n); }
    if (brand) addAlias(brand);
    var bkey = bn.replace(/\s+/g, '');
    var inMap = BRAND_ALIASES[bkey] || BRAND_ALIASES[bn] || null;
    if (inMap) inMap.forEach(addAlias);
    /* 이름 첫 토큰(모델명)도 브랜드 대신 매칭 힌트로 */
    var firstTok = (name.toLowerCase().match(/[a-z0-9]+/) || [''])[0];
    var memo = String(p && p.memo || '');
    var desc = {
      name: name, norm: tokens.join(''),
      tokens: tokens, tset: tset, idx: idx,
      photo: /transition|sensity|transis|gen\s?s|react|photochrom/i.test(name) || /변색\s*\d|변색\s*·|·\s*변색/.test(memo),
      highAst: /high\s*astigmatism/i.test(name),
      custom: /\bcustom\b/i.test(name),
      progressive: /^(BE[579KS]T?-|HOYA-(?:VD|HD|WD|XD)4|ESS-[2-5]FIT)/i.test(code) || /black edition|midas m/i.test(name),
      single: /^SV-/i.test(code),
      toric: /\btoric\b/i.test(name),
      multifocal: /\bmultifocal\b/i.test(name),
      pack: (tokens.filter(function (t) { return /^\d+p$/.test(t); })[0] || ''),
      cycle: (tokens.filter(function (t) { return CYCLE_RE.test(t); })[0] || ''),
      aliases: aliases, firstTok: firstTok,
      colors: tokens.filter(function (t) { return COLOR_TOKENS[t]; }),
      fits: tokens.filter(function (t) { return /^\d+fit$/.test(t); }),
      coreTokens: tokens.filter(function (t) { return !/^\d+$/.test(t) && !/^\d+p$/.test(t) && !CYCLE_RE.test(t) && !COLOR_TOKENS[t] && aliases.indexOf(t) < 0; }),
      nameCore: tokenize(name).filter(function (t) { return !/^\d{3}$/.test(t) && !/^\d+p$/.test(t) && !CYCLE_RE.test(t) && !COLOR_TOKENS[t]; }),
      category: p && p.category || ''
    };
    try { Object.defineProperty(p, '__koDesc', { value: desc, enumerable: false, configurable: true }); } catch (e0) { p.__koDesc = desc; }
    return desc;
  }

  function aliasHit(q, alias) {
    if (!alias) return false;
    if (q.tset[alias]) return true;
    if (alias.indexOf(' ') >= 0 || /[가-힣]/.test(alias)) return q.rawNorm.indexOf(alias) >= 0 || q.enNorm.indexOf(alias) >= 0;
    if (alias.length >= 4) return q.enNorm.indexOf(alias) >= 0 || q.rawLower.indexOf(alias) >= 0;
    return false;
  }

  function scoreOne(q, p) {
    var pd = prodDesc(p);
    var brandHit = false;
    for (var ai = 0; ai < pd.aliases.length; ai++) {
      if (aliasHit(q, pd.aliases[ai])) { brandHit = true; break; }
    }
    if (!brandHit && pd.firstTok && pd.firstTok.length >= 4 && q.tset[pd.firstTok]) brandHit = true;

    var qKeys = Object.keys(q.tset), pKeys = Object.keys(pd.tset);
    var inter = 0, matched = [];
    for (var i = 0; i < qKeys.length; i++) if (pd.tset[qKeys[i]]) { inter++; matched.push(qKeys[i]); }
    var rq = qKeys.length ? inter / qKeys.length : 0;
    var rp = pKeys.length ? inter / pKeys.length : 0;
    var f1 = (2 * inter) / Math.max(1, qKeys.length + pKeys.length);
    var tokScore = 0.5 * rq + 0.5 * rp;
    var contains = false, charSim = 0;
    if (q.enNorm && pd.norm) {
      if (q.enNorm.length >= 6 && pd.norm.indexOf(q.enNorm) >= 0) contains = true;
      else if (pd.norm.length >= 6 && q.enNorm.indexOf(pd.norm) >= 0) contains = true;
      charSim = contains ? 1 : lcsDice(q.enNorm, pd.norm);
    }
    var base = 0.55 * tokScore + 0.20 * charSim;
    if (contains && base < 0.60) base = 0.60;
    var s = base;
    if (brandHit) s += 0.06;
    /* 쿼리가 특정 브랜드를 지목했는데 다른 브랜드 상품이면 강하게 감점 */
    var brandMismatch = false;
    if (q.brandHits && q.brandHits.length) {
      var bh = false;
      for (var bj = 0; bj < pd.aliases.length; bj++) { if (q.brandHits.indexOf(pd.aliases[bj]) >= 0) { bh = true; break; } }
      if (!bh) { brandMismatch = true; s -= 0.25; }
    }
    /* 모델 접미사(AP/INF/MAX) 불일치 감점 */
    var qWords = (q.tokens || []).filter(function (t) { return t === 'ap' || t === 'inf' || t === 'max'; });
    if (qWords.length) {
      for (var wi = 0; wi < qWords.length; wi++) { if (!pd.tset[qWords[wi]]) s -= 0.15; }
    }
    /* 쿼리에 있는 모델 코드(vd4·hd4·2fit 등)가 상품에 없으면 감점 */
    var qModel = (q.tokens || []).filter(function (t) { return /^(?:[a-z]+\d+|\d+[a-z]+)$/.test(t) && !/^\d+p$/.test(t) && !CYCLE_RE.test(t) && !/^uv/.test(t); });
    if (qModel.length) {
      var un = 0;
      for (var mi = 0; mi < qModel.length; mi++) { if (!pd.tset[qModel[mi]]) un++; }
      if (un) s -= Math.min(0.35, 0.25 * un);
    }
    /* 상품 이름의 핵심 토큰(팩·주기 제외)이 모두 쿼리에 있으면 가점 */
    if (pd.nameCore.length >= 2) {
      var nc = 0;
      for (var ni = 0; ni < pd.nameCore.length; ni++) { if (q.tset[pd.nameCore[ni]]) nc++; }
      if (nc === pd.nameCore.length) s += 0.15;
    }

    /* 굴절률 */
    var idxMismatch = false;
    if (q.index.length) {
      if (pd.idx) {
        if (q.index.indexOf(pd.idx) >= 0) s += 0.14;
        else { s -= 0.22; idxMismatch = true; }
      }
    }
    /* 속성 */
    var f = q.flags;
    if (f.photo) { if (pd.photo) s += 0.12; else s -= 0.40; }
    else if (pd.photo) s -= 0.25;
    if (f.highAst) { if (pd.highAst) s += 0.15; else s -= 0.45; }
    else if (pd.highAst) s -= 0.18;
    if (f.custom) { if (pd.custom) s += 0.12; else s -= 0.25; }
    else if (pd.custom) s -= 0.12;
    if (f.single && pd.progressive) s -= 0.35;
    if (f.progressive && !pd.progressive) s -= 0.35;
    else if (pd.progressive && !f.progressive && coreHit === 0) s -= 0.18;
    if (f.toric) { if (pd.toric) s += 0.10; else s -= 0.35; }
    else if (pd.toric) s -= 0.20;
    if (f.multifocal) { if (pd.multifocal) s += 0.10; else s -= 0.35; }
    else if (pd.multifocal) s -= 0.20;
    /* 라인 번호(2Fit↔3Fit) · 색상 불일치 */
    var qFits = (q.tokens || []).filter(function (t) { return /^\d+fit$/.test(t); });
    if (qFits.length && pd.fits.length && !qFits.some(function (t) { return pd.fits.indexOf(t) >= 0; })) s -= 0.30;
    var coreHit = matched.filter(function (t) { return pd.coreTokens.indexOf(t) >= 0; }).length;
    var qColors = (q.tokens || []).filter(function (t) { return COLOR_TOKENS[t]; });
    if (qColors.length && pd.colors.length) {
      var cmiss = 0;
      for (var ci2 = 0; ci2 < qColors.length; ci2++) { if (pd.colors.indexOf(qColors[ci2]) < 0) cmiss++; }
      if (cmiss) s -= 0.20 * cmiss;
    }
    /* 콘택트 팩 · 주기 */
    if (pd.pack) {
      if (q.packs.indexOf(pd.pack) >= 0) s += 0.10;
      else if (q.packs.length) s -= 0.35;
    }
    if (pd.cycle) {
      if (q.cycles.indexOf(pd.cycle) >= 0) s += 0.04;
      else if (q.cycles.length) s -= 0.12;
    }
    if (s > 1) s = 1;
    var hardOk = true;
    if (brandMismatch) hardOk = false;
    if (idxMismatch) hardOk = false;
    if (f.photo && !pd.photo) hardOk = false;
    if (f.highAst && !pd.highAst) hardOk = false;
    if (f.custom && !pd.custom) hardOk = false;
    if (f.progressive && !pd.progressive) hardOk = false;
    if (f.single && pd.progressive) hardOk = false;
    if (f.toric && !pd.toric) hardOk = false;
    if (f.multifocal && !pd.multifocal) hardOk = false;
    if (q.packs.length && pd.pack && q.packs.indexOf(pd.pack) < 0) hardOk = false;
    return { score: s, f1: f1, charSim: charSim, inter: inter, psize: pKeys.length, brandHit: brandHit, contains: contains, matched: matched, hardOk: hardOk, desc: pd };
  }

  var CAND_FLOOR = 0.05;
  var AUTO_MIN = 0.80;
  var AUTO_GAP = 0.08;
  var AUTO_MIN_INTER = 2;

  function distinctive(r) {
    if (r.contains) return true;
    var m = r.matched || [];
    for (var i = 0; i < m.length; i++) {
      var t = m[i];
      if (COLOR_TOKENS[t]) continue;
      if (CYCLE_RE.test(t)) continue;
      if (/^\d+p$/.test(t) || /^\d+$/.test(t)) continue;
      if (t.length < 3) continue;
      return true;
    }
    return false;
  }

  function rank(name, products) {
    var q = analyze(name);
    if (!q.hasKo) return { ko: false, query: q, candidates: [], auto: false };
    var scored = [];
    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      if (!p || p.active === 0) continue;
      var r = scoreOne(q, p);
      if (r.score >= CAND_FLOOR && distinctive(r)) scored.push({ p: p, r: r });
    }
    scored.sort(function (a, b) {
      if (b.r.score !== a.r.score) return b.r.score - a.r.score;
      var ts = b.r.inter - a.r.inter; if (ts) return ts;
      return (a.p.id || 0) - (b.p.id || 0);
    });
    var top = scored[0] || null, second = scored[1] || null;
    var auto = false;
    if (top && top.r.hardOk && top.r.score >= AUTO_MIN && distinctive(top.r)) {
      var gap = second ? top.r.score - second.r.score : 1;
      var needInter = Math.min(AUTO_MIN_INTER, top.r.psize);
      if (gap >= AUTO_GAP && top.r.inter >= needInter && (top.r.f1 >= 0.5 || top.r.contains)) auto = true;
    }
    var out = [];
    var limit = auto ? 4 : 3;
    for (var k = 0; k < scored.length && k < limit; k++) {
      var it = scored[k], cp = {};
      for (var key in it.p) { if (key !== '__koDesc' && key !== '_n' && key !== '_b') cp[key] = it.p[key]; }
      cp.koEn = true;
      cp.koScore = Math.max(0, Math.round(it.r.score * 1000) / 1000);
      cp.koAuto = false;
      if (k === 0 && auto && !(it.p.code && /^\d+$/.test(String(it.p.code)) && false)) cp.koAuto = true;
      cp.koOriginal = q.raw;
      cp.koQuery = q.en;
      cp.koMatched = it.r.matched;
      out.push(cp);
    }
    return { ko: true, query: q, auto: auto, topScore: top ? top.r.score : 0, gap: (top && second) ? top.r.score - second.r.score : null, candidates: out };
  }

  global.RxKoEn = {
    version: VERSION,
    analyze: analyze,
    rank: rank,
    translate: translate,
    tokenize: tokenize,
    extractIndex: extractIndex,
    norm: norm,
    threshold: { floor: CAND_FLOOR, autoMin: AUTO_MIN, autoGap: AUTO_GAP }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
