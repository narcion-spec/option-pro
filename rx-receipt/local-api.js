/* RX 영수증 — 브라우저 단독(local) API 레이어
 *
 * 공개 GitHub 저장소(정적 사이트)에서 서버 없이 미니앱과 같은 기능을 쓰기 위한
 * 클라이언트 구현입니다.
 *   - 모든 고객·영수증·상품 데이터는 이 브라우저의 IndexedDB(rx_receipt_web)에만 저장됩니다.
 *   - app.js 가 호출하는 상대 경로 fetch('api/...') 를 가로채 로컬 IndexedDB 로직으로 응답합니다.
 *   - Excel(영수증)은 내장된 원본 template.xlsx(ZIP)의 XML만 정밀 패치해 JSZip 으로 생성합니다.
 *   - 상품목록 가져오기(xlsx/csv)·내보내기(xlsx/csv)도 브라우저 안에서 처리합니다.
 * 외부 서버 호출·API 키·계정 없음.
 */
(function (global) {
  'use strict';

  /* ---- 경량화: 무거운 도구(PDF·Excel·OCR)는 필요할 때만 동적으로 불러온다 ---- */
  var ASSET_VER = '20261227a';
  var scriptPromises = {};
  function loadScriptOnce(src) {
    if (scriptPromises[src]) return scriptPromises[src];
    if (!global.document) return Promise.reject(new Error('스크립트를 불러올 수 없습니다: ' + src));
    scriptPromises[src] = new Promise(function (resolve, reject) {
      var el = global.document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = function () { resolve(src); };
      el.onerror = function () { delete scriptPromises[src]; reject(new Error('스크립트를 불러오지 못했습니다: ' + src)); };
      (global.document.head || global.document.body || global.document.documentElement).appendChild(el);
    });
    return scriptPromises[src];
  }
  global.RXLoadScript = loadScriptOnce;
  global.RXAssetVer = ASSET_VER;
  async function ensureJSZip() {
    if (!global.JSZip) await loadScriptOnce('vendor/jszip.min.js?v=' + ASSET_VER);
    if (!global.JSZip) throw new Error('JSZip을 불러오지 못했습니다.');
  }
  async function ensureTemplateData() {
    if (!global.__RX_TEMPLATE_B64) await loadScriptOnce('assets/template-data.js?v=' + ASSET_VER);
    if (!global.__RX_TEMPLATE_B64) throw new Error('영수증 템플릿을 찾지 못했습니다.');
  }
  async function ensureExcelTools() {
    await ensureTemplateData();
    await ensureJSZip();
  }

  var DB_NAME = 'rx_receipt_web';
  var DB_VER = 2;
  var CATEGORIES = ['Frame', 'Lens', 'Contact Lens', 'Accessory', 'Other'];
  var CATEGORY_ALIASES = {
    'frame': 'Frame', '안경테': 'Frame', '테': 'Frame', '안경': 'Frame',
    'lens': 'Lens', '렌즈': 'Lens', '안경렌즈': 'Lens',
    'contact lens': 'Contact Lens', 'contact': 'Contact Lens', 'contactlens': 'Contact Lens',
    '콘택트': 'Contact Lens', '콘택트렌즈': 'Contact Lens', '콘텍트': 'Contact Lens',
    'accessory': 'Accessory', '액세서리': 'Accessory', '소모품': 'Accessory',
    'other': 'Other', '기타': 'Other'
  };
  var BRAND_ALIASES = {
    'NIKON': ['니콘', 'NIKON'],
    'HANMI': ['HANMI', '한미'],
    'HOYA': ['HOYA', '호야'],
    'ESSILOR': ['ESSILOR', '에실로'],
    'ZEISS': ['ZEISS', '자이스'],
    'BIBIEM': ['BIBIEM', '비비엠'],
    'DARK SPECTER': ['DARK SPECTER', '다크스펙터', 'DARKSPECTER']
  };
  /* Lens Information 견본 — 실제 매장 영수증 엑셀 6종의 A33 리치텍스트 (app.js 와 동일 목록) */
  var LENS_PRESETS = [
    { id: "prog-seeuv", label: "Progressive · SEE+UV Coating",
      text: "Progressive Lens\nCoating : SEE+UV Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-custom-ultrav", label: "Single Focus Customized · Ultra V",
      text: "Single Focus Customized Lens\nCoating : Ultra V ( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Customized Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : Ultra V",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "prog-uv", label: "Progressive · UV Coating",
      text: "Progressive Lens\nCoating : UV Coating  ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1}, {t:"\n",sz:10,b:1}, {t:"Coating : UV Coating",sz:14,b:1,c:"FF00B050"}, {t:"  ",sz:10,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, Anti-Blue Ray )",sz:10.5,b:1}, {t:"\n",sz:10,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-transitions", label: "Single Focus Transitions · SEE+UV",
      text: "Single Focus Transitons Lens     Transitions Color : Gray\nCoating : SEE+UV Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Transitons Lens",sz:26,b:1,u:1}, {t:" ",sz:20,b:1}, {t:"    ",sz:18,b:1}, {t:"Transitions Color : Gray",sz:18,b:1,c:"FF00B0F0"}, {t:"\n",sz:11,b:1}, {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "prog-vg", label: "Progressive · VG Coating",
      text: "Progressive Lens\nCoating : VG Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-BlueRay )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : VG Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-BlueRay )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-personal-seeuv", label: "Single Focus Personalization · SEE+UV",
      text: "Single Focus Personalization Lens\nCoating : SEE+UV Coating  ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Personalization Lens",sz:24,b:1,u:1}, {t:"\n",sz:10,b:1}, {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"}, {t:"  ",sz:10,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10.5,b:1}, {t:"\n",sz:10,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "myopia-dp", label: "Reduce Progression of Myopia · DP Coating",
      text: "Reduce Progression of Myopia Lens\nCoating : DP Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Reduce Progression of Myopia Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : DP Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "anti-fatigue-vgb", label: "Anti-Fatigue · VGB Coating",
      text: "Anti-Fatigue Lens\nCoating : VGB Coating ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Anti-Fatigue Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : VGB Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-sunglasses-ultrav", label: "Single Focus Customized Sunglasses · Ultra V",
      text: "Single Focus Customized Sunglasses Lens\nCoating : Ultra V ( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Customized Sunglasses Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : Ultra V",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10.5,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-rgp", label: "RGP Hard Contact Lens",
      text: "RGP Hard Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"RGP Hard Contact Lens",sz:26,b:1,u:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"}, {t:"\n",sz:14,b:1,c:"FFFF0000"}, {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-multifocal", label: "Silicon hydrogel Multifocal Contact Lens",
      text: "Silicon hydrogel Multifocal Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Multifocal Contact Lens",sz:26,b:1,u:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"}, {t:"\n",sz:14,b:1,c:"FFFF0000"}, {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-toric", label: "Silicon hydrogel Toric Contact Lens",
      text: "Silicon hydrogel Toric Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Toric Contact Lens",sz:26,b:1,u:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"}, {t:"\n",sz:14,b:1,c:"FFFF0000"}, {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-ecc", label: "Single Focus · ECC Coating",
      text: "Single Focus Lens\nCoating : ECC Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Single Focus Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : ECC Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    { id: "office-progressive-perfectuv", label: "Office Progressive · Perfect UV",
      text: "Office Progressive Lens\nCoating : Perfect UV ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nDistance : 40 cm ~ 80 cm\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Office Progressive Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : Perfect UV",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Distance : 40 cm ~ 80 cm",sz:14,b:1,c:"FF00B0F0"}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-reading-ecc", label: "Single Focus Reading · ECC Coating",
      text: "Single Focus Reading Lens\nCoating : ECC Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Single Focus Reading Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : ECC Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    /* ---- 2026-12-27 추가: 사용자 제공 렌즈 안내 이미지 4종 (콘택트 2종 · NOBA 9 · SENSITY 2 GRAY) ---- */
    { id: "cl-silicone-function", label: "Silicon hydrogel Function Contact Lens",
      text: "Silicon hydrogel Function Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Function Contact Lens",sz:26,b:1,u:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"}, {t:"\n",sz:14,b:1,c:"FFFF0000"}, {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-noba9", label: "Single Focus · NOBA 9 Coating",
      text: "Single Focus Lens\nCoating : NOBA 9 Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue-Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals.",
      runs: [{t:"Single Focus Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"Coating : NOBA 9 Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue-Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place in front of an electric heater, Do not use chemicals.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-hydrogel", label: "Silicon hydrogel Contact Lens",
      text: "Silicon hydrogel Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Contact Lens",sz:26,b:1,u:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"}, {t:"\n",sz:14,b:1,c:"FFFF0000"}, {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-transitions-sensity2", label: "Single Focus Transitions · SENSITY 2 GRAY",
      text: "Single Focus Transitions Lens\nSENSITY 2 GRAY\nCoating : VG Coating ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue-Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals.",
      runs: [{t:"Single Focus Transitions Lens",sz:26,b:1,u:1}, {t:"\n",sz:11,b:1}, {t:"SENSITY 2 GRAY",sz:14,b:1,c:"FF00B0F0"}, {t:"\n",sz:11,b:1}, {t:"Coating : VG Coating",sz:14,b:1,c:"FF00B050"}, {t:" ",sz:11,b:1,c:"FF00B050"}, {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue-Ray )",sz:11,b:1}, {t:"\n",sz:14,b:1}, {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"}, {t:" : Don’t place in front of an electric heater, Do not use chemicals.",sz:14,b:1,c:"FFFF0000"}] }
  ];
  var DEFAULT_LENS_NOTE = LENS_PRESETS[0].text;
  function normNote(v) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim(); }
  function lensPresetOf(note) {
    var n = normNote(note);
    for (var i = 0; i < LENS_PRESETS.length; i++) if (normNote(LENS_PRESETS[i].text) === n) return LENS_PRESETS[i];
    return null;
  }
  function lensFallbackRuns(note) {
    var lines = normNote(note).split('\n'), runs = [], warnCont = false;
    lines.forEach(function (ln, li) {
      if (li > 0) runs.push({ t: '\n', sz: 11, b: 1 });
      if (li === 0) { runs.push({ t: ln, sz: 24, b: 1, u: 1 }); return; }
      var m = /^(Warning)(\s*:[\s\S]*)$/.exec(ln);
      if (m) { runs.push({ t: m[1], sz: 14, b: 1, u: 1, c: 'FFFF0000' }); runs.push({ t: m[2], sz: 14, b: 1, c: 'FFFF0000' }); warnCont = true; return; }
      m = /^(Coating[^()]*?)(\s*)(\([\s\S]*\))?$/.exec(ln);
      if (m) {
        warnCont = false;
        runs.push({ t: m[1], sz: 14, b: 1, c: 'FF00B050' });
        if (m[2]) runs.push({ t: m[2], sz: 10, b: 1, c: 'FF00B050' });
        if (m[3]) runs.push({ t: m[3], sz: 10.5, b: 1 });
        return;
      }
      if (/^Distance\b/.test(ln)) { warnCont = false; runs.push({ t: ln, sz: 14, b: 1, c: 'FF00B0F0' }); return; }
      if (/^(SENSITY\b|Transitions Color)/i.test(ln)) { warnCont = false; runs.push({ t: ln, sz: 14, b: 1, c: 'FF00B0F0' }); return; }
      if (warnCont && ln) { runs.push({ t: '              ' + ln, sz: 14, b: 1, c: 'FFFF0000' }); return; }
      runs.push({ t: ln, sz: 11, b: 1 });
    });
    return runs;
  }
  function lensRuns(note) { var p = lensPresetOf(note); return p ? p.runs : lensFallbackRuns(note); }
  var RX_FIELDS = ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'va'];

  /* ====================================================================== */
  /* helpers                                                                */
  /* ====================================================================== */
  function s(v) { return v == null ? '' : String(v).trim(); }
  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function nowISO() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
  function toInt(v, def) {
    if (def === undefined) def = 0;
    if (v == null || v === '') return def;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return Math.round(v);
    var t = String(v).replace(/[^\d\-]/g, '');
    if (t === '' || t === '-') return def;
    var n = parseInt(t, 10);
    return isNaN(n) ? def : n;
  }
  function parseNumberLoose(v) {
    if (v == null) return null;
    if (typeof v === 'number' && !isNaN(v)) return Math.round(v);
    var t = String(v).replace(/[^\d\-]/g, '');
    if (t === '' || t === '-') return null;
    var n = parseInt(t, 10);
    return isNaN(n) ? null : n;
  }
  /* Lens sub-classification (DB category stays 'Lens' — filter-only virtual chips)
   *   싱글비전: code SV-* or 단초점/싱글비전/비구면/여벌/BLUV/Single Vision/Single Focus
   *   누진: code BE5/BE7/BE9/BEK/BES-* (일반 44종),
   *         HOYA-VD4/HD4/WD4/XD4-* (일반 12종), ESS-2FIT~5FIT-* (일반 12종)
   *         or BLACK EDITION/누진/다초점/Progressive/PAL/MIDAS/VARILUX (변색 아님)
   *   누진변색: 위 누진 중 변색 56종 — code BE*T- (Hanmi Transition),
   *         HOYA -SH- (Sensity hybrid) / -S2- (Sensity2), ESS -GS- (Transition GenS)
   *         or 누진 텍스트에 Transition/GenS/Sensity/변색 포함
   *   Lens (기타): anything else still in category 'Lens' (never dropped) */
  var LENS_CHIP_SUB = { '싱글비전': 'single', '누진': 'progressive', '누진변색': 'progressive_photo', 'Lens (기타)': 'other' };
  var PR_CODE_RE = /^(BE[579KS]T?-|HOYA-(?:VD|HD|WD|XD)4(?:-(?:SH|S2))?-|ESS-[2-5]FIT(?:-GS)?-)/;
  var PR_PHOTO_CODE_RE = /^(BE[579KS]T-|HOYA-(?:VD|HD|WD|XD)4-(?:SH|S2)-|ESS-[2-5]FIT-GS-)/;
  function lensSubOf(r) {
    var c = s(r.code).toUpperCase();
    if (c.indexOf('SV-') === 0) return 'single';
    if (PR_PHOTO_CODE_RE.test(c)) return 'progressive_photo';
    if (PR_CODE_RE.test(c)) return 'progressive';
    var txt = s(r.name) + ' ' + s(r.memo);
    if (/BLACK\s*EDITION|누진|다초점|progressive|\bPAL\b|MIDAS|VARILUX/i.test(txt)) {
      return /transition|gens|sensity|변색/i.test(txt) ? 'progressive_photo' : 'progressive';
    }
    if (/단초점|싱글비전|비구면|여벌|BLUV|single\s*vision|single\s*focus/i.test(txt)) return 'single';
    return 'other';
  }
  function normRefr(v) {
    var t = s(v).replace(',', '.').replace(/\s+/g, '');
    if (!t) return '';
    var m = /^(\d)(\d{2})$/.exec(t);
    if (m) return m[1] + '.' + m[2];
    m = /^(\d)\.(\d)$/.exec(t);
    if (m) return m[1] + '.' + m[2] + '0';
    return t;
  }
  function clSubOf(r) {
    var t = s(r && r.memo);
    if (t.indexOf('컬러') >= 0) return 'color';
    if (t.indexOf('투명') >= 0) return 'clear';
    return 'other';
  }
  function formatDob(v) {
    var d = s(v).replace(/\D/g, '').slice(0, 8);
    if (!d) return '';
    if (d.length <= 4) return d;
    if (d.length <= 6) return d.slice(0, 4) + '-' + d.slice(4);
    return d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6);
  }
  function normCat(v) {
    var t = s(v).toLowerCase().replace(/_/g, ' ');
    if (!t) return 'Other';
    if (Object.prototype.hasOwnProperty.call(CATEGORY_ALIASES, t)) return CATEGORY_ALIASES[t];
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].toLowerCase() === t) return CATEGORIES[i];
    return null;
  }
  function itemDesc(it) {
    var brand = s(it.brand), name = s(it.name), opt = s(it.option), base;
    if (!brand) base = name;
    else {
      var nlow = name.toLowerCase();
      var aliases = [brand.toLowerCase()].concat((BRAND_ALIASES[brand.toUpperCase()] || []).map(function (a) { return a.toLowerCase(); }));
      if (aliases.some(function (a) { return a && nlow.indexOf(a) >= 0; })) base = name;
      else base = (brand + ' - ' + name).trim();
    }
    if (opt && base.toLowerCase().indexOf(opt.toLowerCase()) < 0) base = (base + ' ' + opt).trim();
    return base;
  }
  function normalizeItem(it, idx) {
    it = it || {};
    var cat = normCat(it.category) || 'Other';
    var desc = s(it.desc) || itemDesc(it);
    var eye = s(it.eye).toUpperCase();
    if (eye !== 'R' && eye !== 'L') eye = '';
    var qty = parseInt(it.qty || 1, 10); if (isNaN(qty)) qty = 1; if (qty < 1) qty = 1;
    var price = Math.max(0, toInt(it.price, 0));
    return {
      no: ('00' + (idx + 1)).slice(-3),
      product_id: it.product_id == null ? null : it.product_id,
      category: cat, code: s(it.code), brand: s(it.brand), name: s(it.name), option: s(it.option),
      refractive_index: s(it.refractive_index), desc: desc, eye: eye, remark: s(it.remark), photo_color: s(it.photo_color),
      qty: qty, price: price, amount: price * qty
    };
  }
  function eyeVals(v) {
    v = v || {}; var out = {};
    RX_FIELDS.forEach(function (k) { out[k] = s(v[k]); });
    return out;
  }
  function normalizeReceipt(data) {
    data = data || {};
    var cust = data.customer || {}, rx = data.prescription || {};
    var items = (data.items || []).map(function (it, i) { return normalizeItem(it, i); });
    var total = 0, qty = 0;
    items.forEach(function (it) { total += it.amount; qty += it.qty; });
    return {
      id: data.id == null ? null : data.id,
      date: s(data.date) || todayISO(),
      customer: {
        customer_id: cust.customer_id == null ? null : cust.customer_id,
        name: s(cust.name), dob: formatDob(cust.dob), custom_number: s(cust.custom_number),
        membership_no: s(cust.membership_no), address: s(cust.address),
        person_in_charge: s(cust.person_in_charge), phone: s(cust.phone), email: s(cust.email)
      },
      prescription: { r: eyeVals(rx.r), l: eyeVals(rx.l) },
      lens_note: (data.lens_note == null ? DEFAULT_LENS_NOTE : s(data.lens_note)),
      items: items,
      totals: { qty: qty, total: total }
    };
  }
  function normMatch(t) { return (t || '').toLowerCase().replace(/[\s\-_/().,]+/g, ''); }
  function similarity(a, b) {
    if (!a || !b) return 0;
    var la = a.length, lb = b.length, prev = new Uint16Array(lb + 1), cur = new Uint16Array(lb + 1);
    for (var i = 1; i <= la; i++) {
      for (var j = 1; j <= lb; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
      var t = prev; prev = cur; cur = t; cur.fill(0);
    }
    return 2 * prev[lb] / (la + lb);
  }
  function safeFileName(x) { return String(x || '고객').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 30) || '고객'; }
  function ApiError(status, message) { this.status = status; this.message = message; this.api = true; }
  function fail(msg, status) { throw new ApiError(status || 400, msg); }
  function sleep0() { return new Promise(function (r) { setTimeout(r, 0); }); }

  /* ====================================================================== */
  /* IndexedDB                                                              */
  /* ====================================================================== */
  var dbPromise = null;
  function ensureStores(db) {
    if (!db.objectStoreNames.contains('products')) db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('price_history')) db.createObjectStore('price_history', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('customers')) db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('receipts')) db.createObjectStore('receipts', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    if (!db.objectStoreNames.contains('lens_templates')) db.createObjectStore('lens_templates', { keyPath: 'id', autoIncrement: true });
  }
  function bindVersionChange(db) {
    try {
      db.onversionchange = function () {
        try { db.close(); } catch (e) {}
        dbPromise = null; // 다음 호출 때 새 버전으로 다시 연다
      };
    } catch (e) {}
  }
  function openDB() {
    if (dbPromise) return dbPromise;
    var req;
    try { req = global.indexedDB.open(DB_NAME, DB_VER); }
    catch (e) { return Promise.reject(e); }
    dbPromise = new Promise(function (resolve, reject) {
      var done = false;
      var blockTimer = null;
      function failBlocked(ms) {
        if (done) return;
        if (blockTimer) return;
        blockTimer = setTimeout(function () {
          if (done) return;
          done = true;
          dbPromise = null;
          var err = new Error('저장소가 다른 창에서 사용 중입니다. 열려 있는 창을 닫고 새로고침해 주세요.');
          err.blocked = true;
          reject(err);
        }, ms);
      }
      // 안전망: onblocked 이벤트가 오지 않고 조용히 큐에만 쌓이는 경우까지 포함해
      // 0.8초 안에 열리지 않으면 실패로 돌려 앱이 멈추지 않게 한다.
      var hardTimer = setTimeout(function () { failBlocked(0); }, 800);
      req.onupgradeneeded = function () { ensureStores(req.result); };
      req.onsuccess = function () {
        var db = req.result;
        bindVersionChange(db);
        if (done) { dbPromise = Promise.resolve(db); return; } // 막혔던 업그레이드가 뒤늦게 성공한 경우
        done = true; clearTimeout(hardTimer);
        resolve(db);
      };
      req.onerror = function () {
        if (done) return;
        done = true; clearTimeout(hardTimer); dbPromise = null;
        reject(req.error || new Error('IndexedDB를 열 수 없습니다.'));
      };
      // 다른 탭(업그레이드 전에 열어 둔 예전 탭 등)이 DB 연결을 잡고 있으면 버전 업그레이드가
      // 무한정 막힌다. 이때는 잠시 뒤 실패로 돌려 API가 영원히 기다리지 않게 하고
      // (드롭다운·기본 문구는 정적 데이터로 이미 그려짐), 요청 자체는 살려 두어 예전 탭이
      // 닫히면 그때 업그레이드가 성공해 다음 호출부터 정상 동작한다.
      req.onblocked = function () { failBlocked(200); };
    });
    return dbPromise;
  }
  function reqP(req) { return new Promise(function (resolve, reject) { req.onsuccess = function () { resolve(req.result); }; req.onerror = function () { reject(req.error); }; }); }
  function store(name, mode) {
    mode = mode || 'readonly';
    return openDB().then(function (db) {
      if (!db.objectStoreNames.contains(name)) {
        if (mode === 'readonly') return null;
        throw new ApiError(503, '저장소를 준비하는 중입니다. 예전에 열어 둔 창을 닫고 새로고침해 주세요.');
      }
      return db.transaction(name, mode).objectStore(name);
    });
  }
  function all(name) { return store(name).then(function (st) { return st ? reqP(st.getAll()) : []; }); }
  function getOne(name, id) { return store(name).then(function (st) { return st ? reqP(st.get(id)) : undefined; }); }
  function addObj(name, obj) { return store(name, 'readwrite').then(function (st) { return reqP(st.add(obj)); }); }
  function putObj(name, obj) { return store(name, 'readwrite').then(function (st) { return reqP(st.put(obj)); }); }
  function delObj(name, id) { return store(name, 'readwrite').then(function (st) { return reqP(st.delete(id)); }); }
  function clearStore(name) { return store(name, 'readwrite').then(function (st) { return reqP(st.clear()); }); }

  var mutex = Promise.resolve();
  function locked(fn) {
    var p = mutex.then(fn, fn);
    mutex = p.then(function () {}, function () {});
    return p;
  }

  /* ---------------- seed (spec #37 + POS OCR test products only) -------- */
  function seedSamples() {
    var ts = '2026-12-01 09:00:00';
    var samples = [
      ['Frame', 'BF-CLASSY13-03', 'BIBIEM', 'Fleon CLASSY 13 C.03 Wine', 'C.03 Wine', '', 120000, 120000, 1, 'BIBIEM Fleon CLASSY 13 C.03 Wine (샘플)', 1, null],
      ['Frame', '23959356', 'DARK SPECTER', 'JUPITERA-C2', 'C2', '', 68000, 68000, 1, 'DARK SPECTER JUPITERA-C2 (판매화면 OCR 테스트 상품)', 0, null],
      ['Lens', 'BE7-156', 'HANMI', 'BLACK EDITION 7', '1.56', '1.56', 150000, 150000, 1, '', 0, [['2026-01-01', 150000]]],
      ['Lens', 'BE7-160', 'HANMI', 'BLACK EDITION 7', '1.60', '1.60', 180000, 180000, 1, '', 0, [['2026-01-01', 180000]]],
      ['Lens', 'BE7-167', 'HANMI', 'BLACK EDITION 7', '1.67', '1.67', 230000, 230000, 1, '', 0, [['2026-01-01', 230000]]],
      ['Lens', 'BE7-174', 'HANMI', 'BLACK EDITION 7', '1.74', '1.74', 290000, 290000, 1, 'BLACK EDITION 7 1.74 대표 상품', 1, [['2026-01-01', 250000], ['2026-06-01', 270000], ['2026-12-01', 290000]]],
      // 5611776 / 5611777 (니콘 1.60 비구면 BLUV 여벌 ECC UV · 1.60 · 55,000)은
      // SV-nikonbluv160 (NIKON BLUV 1.60 · 1.60 · 55,000)과 같은 상품의 중복이라 시드에서 뺐다.
      // 기존 브라우저 DB의 중복 시드는 dedupeSvSeedProducts() 가 한 번 정리한다.
      ['Accessory', 'CASE-001', '', 'Case', '', '', 20000, 20000, 1, '안경집', 0, null]
    ];
    var chain = Promise.resolve();
    samples.forEach(function (sp) {
      chain = chain.then(function () {
        return addObj('products', {
          category: sp[0], code: sp[1], brand: sp[2], name: sp[3], option: sp[4], refractive_index: sp[5],
          price: sp[6], sale_price: sp[7], active: sp[8], memo: sp[9], image: '', favorite: sp[10],
          created_at: ts, updated_at: ts, use_count: 0, last_used_at: null
        }).then(function (pid) {
          var hist = sp[11];
          if (hist) {
            return hist.reduce(function (p, h) {
              return p.then(function () {
                return addObj('price_history', { product_id: pid, changed_at: h[0], price: h[1], sale_price: h[1], note: hist.length > 1 ? '초기 가격 이력' : '최초 등록' });
              });
            }, Promise.resolve());
          }
          return addObj('price_history', { product_id: pid, changed_at: ts.slice(0, 10), price: sp[6], sale_price: sp[7], note: '최초 등록' });
        });
      });
    });
    return chain;
  }
  /* ---------------- 싱글비전 연동 렌즈 카탈로그 (idempotent upsert) --------
     single-vision-catalog.js (window.SV_LENS_CATALOG) 의 SV- 코드 상품만 갱신/추가한다.
     기존 사용자 상품(다른 code)과 기존 저장 데이터는 건드리지 않는다. */
  async function syncSvCatalog() {
    var cat = global.SV_LENS_CATALOG;
    if (!cat || !cat.items || !cat.items.length) return 0;
    var vr = await getOne('meta', 'sv_catalog_version');
    if (vr && vr.value === cat.version) return 0;
    var rows = await all('products');
    var byCode = {};
    rows.forEach(function (r) { if (r.code && !byCode[r.code]) byCode[r.code] = r; });
    var ts = nowISO();
    var changed = 0;
    for (var i = 0; i < cat.items.length; i++) {
      var it = cat.items[i];
      var price = Number(it.sale_price != null ? it.sale_price : it.price) || 0;
      var memo = it.memo || '';
      var ex = byCode[it.code];
      if (!ex) {
        var pid = await addObj('products', {
          category: 'Lens', code: it.code, brand: it.brand || '', name: it.name, option: it.option || '',
          refractive_index: it.refractive_index || '', price: price, sale_price: price, active: 1, memo: memo,
          image: '', favorite: 0, created_at: ts, updated_at: ts, use_count: 0, last_used_at: null
        });
        await addPriceHistory(pid, price, price, '싱글비전 연동 최초 등록');
        changed += 1;
        continue;
      }
      var same = ex.category === 'Lens' && (ex.brand || '') === (it.brand || '') && ex.name === it.name &&
        (ex.option || '') === (it.option || '') && (ex.refractive_index || '') === (it.refractive_index || '') &&
        Number(ex.price) === price && Number(ex.sale_price) === price && (ex.memo || '') === memo;
      if (same) continue;
      var upd = Object.assign({}, ex, {
        category: 'Lens', brand: it.brand || '', name: it.name, option: it.option || '',
        refractive_index: it.refractive_index || '', price: price, sale_price: price, memo: memo, updated_at: ts
      });
      await putObj('products', upd);
      if (Number(ex.price) !== price || Number(ex.sale_price) !== price) {
        await addPriceHistory(ex.id, price, price, '싱글비전 동기화');
      }
      changed += 1;
    }
    await putObj('meta', { key: 'sv_catalog_version', value: cat.version });
    return changed;
  }
  /* ---------------- 콘택트렌즈 연동 가격 목록 (idempotent upsert) --------
     contact-lens-catalog.js (window.CL_LENS_CATALOG) 의 CL- 코드 상품만 갱신/추가한다.
     1팩(박스) 가격 그대로. 기존 사용자 상품·SV- 상품은 건드리지 않는다. */
  async function syncClCatalog() {
    var cat = global.CL_LENS_CATALOG;
    if (!cat || !cat.items || !cat.items.length) return 0;
    var vr = await getOne('meta', 'cl_catalog_version');
    if (vr && vr.value === cat.version) return 0;
    var rows = await all('products');
    var byCode = {};
    rows.forEach(function (r) { if (r.code && !byCode[r.code]) byCode[r.code] = r; });
    var ts = nowISO();
    var changed = 0;
    for (var i = 0; i < cat.items.length; i++) {
      var it = cat.items[i];
      if (!it.code || it.code.indexOf('CL-') !== 0) continue;
      var price = Number(it.sale_price != null ? it.sale_price : it.price) || 0;
      var memo = it.memo || '';
      var ex = byCode[it.code];
      if (!ex) {
        var pid = await addObj('products', {
          category: 'Contact Lens', code: it.code, brand: it.brand || '', name: it.name, option: it.option || '',
          refractive_index: '', price: price, sale_price: price, active: 1, memo: memo,
          image: '', favorite: 0, created_at: ts, updated_at: ts, use_count: 0, last_used_at: null
        });
        await addPriceHistory(pid, price, price, '콘택트렌즈 연동 최초 등록');
        changed += 1;
        continue;
      }
      var same = ex.category === 'Contact Lens' && (ex.brand || '') === (it.brand || '') && ex.name === it.name &&
        (ex.option || '') === (it.option || '') && (ex.refractive_index || '') === '' &&
        Number(ex.price) === price && Number(ex.sale_price) === price && (ex.memo || '') === memo;
      if (same) continue;
      var upd = Object.assign({}, ex, {
        category: 'Contact Lens', brand: it.brand || '', name: it.name, option: it.option || '',
        refractive_index: '', price: price, sale_price: price, memo: memo, updated_at: ts
      });
      await putObj('products', upd);
      if (Number(ex.price) !== price || Number(ex.sale_price) !== price) {
        await addPriceHistory(ex.id, price, price, '콘택트렌즈 동기화');
      }
      changed += 1;
    }
    await putObj('meta', { key: 'cl_catalog_version', value: cat.version });
    return changed;
  }
  /* ---------------- 누진다초점 연동 렌즈 카탈로그 (idempotent upsert) ----
     progressive-catalog.js (window.PR_LENS_CATALOG) 의 100종(일반 44 + 변색 56)만 갱신/추가한다.
       · 한미 일반 BE5/BE7/BE9/BEK/BES 20 + 한미 Transition(BE*T-) 20
       · HOYA 일반 VD4/HD4/WD4/XD4 12 + Sensity hybrid(-SH-) 12 + Sensity2(-S2-) 12
       · Essilor 일반 2FIT~5FIT 12 + Transition GenS(-GS-) 12
     기존 BE7-* 4종(시드 포함)은 같은 code 로 찾아 중복 없이 갱신·통합한다.
     기존 사용자 상품(다른 code)과 SV-·CL- 상품은 건드리지 않는다. */
  async function syncPrCatalog() {
    var cat = global.PR_LENS_CATALOG;
    if (!cat || !cat.items || !cat.items.length) return 0;
    var vr = await getOne('meta', 'pr_catalog_version');
    if (vr && vr.value === cat.version) return 0;
    var rows = await all('products');
    var byCode = {};
    rows.forEach(function (r) { if (r.code && !byCode[r.code]) byCode[r.code] = r; });
    var ts = nowISO();
    var changed = 0;
    for (var i = 0; i < cat.items.length; i++) {
      var it = cat.items[i];
      if (!it.code || !PR_CODE_RE.test(it.code.toUpperCase())) continue;
      var price = Number(it.sale_price != null ? it.sale_price : it.price) || 0;
      var memo = it.memo || '';
      var ex = byCode[it.code];
      if (!ex) {
        var pid = await addObj('products', {
          category: 'Lens', code: it.code, brand: it.brand || '', name: it.name, option: it.option || '',
          refractive_index: it.refractive_index || '', price: price, sale_price: price, active: 1, memo: memo,
          image: '', favorite: 0, created_at: ts, updated_at: ts, use_count: 0, last_used_at: null
        });
        await addPriceHistory(pid, price, price, '누진다초점 연동 최초 등록');
        changed += 1;
        continue;
      }
      var same = ex.category === 'Lens' && (ex.brand || '') === (it.brand || '') && ex.name === it.name &&
        (ex.option || '') === (it.option || '') && (ex.refractive_index || '') === (it.refractive_index || '') &&
        Number(ex.price) === price && Number(ex.sale_price) === price && (ex.memo || '') === memo;
      if (same) continue;
      var upd = Object.assign({}, ex, {
        category: 'Lens', brand: it.brand || '', name: it.name, option: it.option || '',
        refractive_index: it.refractive_index || '', price: price, sale_price: price, memo: memo, updated_at: ts
      });
      await putObj('products', upd);
      if (Number(ex.price) !== price || Number(ex.sale_price) !== price) {
        await addPriceHistory(ex.id, price, price, '누진다초점 동기화');
      }
      changed += 1;
    }
    await putObj('meta', { key: 'pr_catalog_version', value: cat.version });
    return changed;
  }
  /* ---------------- 중복 시드 상품 정리 (2026-12-22.2, 1회) ----------------
     초기 시드 5611776 / 5611777 은 서로 이름·굴절률·가격이 같고,
     싱글비전 카탈로그 SV-nikonbluv160 (NIKON BLUV 1.60 · 1.60 · 55,000)과도 겹쳤다.
     · 새 설치: seedSamples() 가 더 이상 만들지 않는다.
     · 기존 DB: 두 시드 행과 그 가격이력을 지우고, 즐겨찾기는 SV-nikonbluv160 으로 옮긴다.
     · 영수증은 상품 필드(code/name/brand/price…)를 자체 보관하므로 삭제해도 기존 영수증 표시·엑셀은 그대로다. */
  async function dedupeSvSeedProducts() {
    var vk = 'sv_seed_dedupe_version', ver = '2026-12-22.2';
    var vr = await getOne('meta', vk);
    if (vr && vr.value === ver) return 0;
    var dupCodes = ['5611776', '5611777'];
    var rows = await all('products');
    var dups = rows.filter(function (r) { return r.category === 'Lens' && dupCodes.indexOf(s(r.code)) >= 0 && lensSubOf(r) === 'single'; });
    if (dups.length) {
      var canon = rows.find(function (r) { return s(r.code).toUpperCase() === 'SV-NIKONBLUV160'; }) || null;
      var fav = dups.some(function (r) { return !!r.favorite; });
      var hist = await all('price_history');
      for (var i = 0; i < dups.length; i++) {
        var id = dups[i].id;
        for (var h = 0; h < hist.length; h++) { if (hist[h].product_id === id) await delObj('price_history', hist[h].id); }
        await delObj('products', id);
      }
      if (fav && canon && !canon.favorite) {
        canon.favorite = 1; canon.updated_at = nowISO();
        await putObj('products', canon);
      }
    }
    await putObj('meta', { key: vk, value: ver });
    return dups.length;
  }
  var initPromise = null;
  function ensureInit() {
    if (initPromise) return initPromise;
    initPromise = openDB().then(function () { return getOne('meta', 'seeded'); }).then(function (row) {
      if (row) return;
      return seedSamples().then(function () { return putObj('meta', { key: 'seeded', value: '1' }); });
    }).then(function () {
      return syncSvCatalog();
    }).then(function () {
      return syncClCatalog();
    }).then(function () {
      return syncPrCatalog();
    }).then(function () {
      return dedupeSvSeedProducts();
    }).catch(function (e) { initPromise = null; throw e; });
    return initPromise;
  }

  /* ====================================================================== */
  /* Products (mirrors app.py)                                              */
  /* ====================================================================== */
  function rowToProduct(r, withImage) {
    var d = {
      id: r.id, category: r.category, code: r.code || '', brand: r.brand || '', name: r.name || '',
      option: r.option || '', refractive_index: r.refractive_index || '',
      price: r.price || 0, sale_price: r.sale_price || 0,
      active: !!r.active, favorite: !!r.favorite, memo: r.memo || '',
      has_image: !!r.image, created_at: r.created_at, updated_at: r.updated_at,
      use_count: r.use_count || 0, last_used_at: r.last_used_at || null
    };
    d.desc = itemDesc(d);
    if (withImage) d.image = r.image || '';
    if (r.image) d.image_url = r.image; // 브라우저 <img src> 용 data URL
    return d;
  }
  function cleanProductPayload(data, existing) {
    data = data || {};
    var cat = normCat(data.category);
    if (cat == null) fail('상품구분이 올바르지 않습니다. (Frame, Lens, Contact Lens, Accessory, Other)');
    var name = s(data.name);
    if (!name) fail('상품명을 입력해 주세요.');
    var price = toInt(data.price, -1);
    if (price < 0) fail('가격이 올바르지 않습니다.');
    var spRaw = data.sale_price;
    var salePrice = (spRaw === undefined || spRaw === null || spRaw === '') ? price : toInt(spRaw, -1);
    if (salePrice < 0) fail('판매가가 올바르지 않습니다.');
    var image = data.image;
    if (image === undefined || image === null) image = existing ? existing.image : '';
    image = s(image);
    if (image && image.indexOf('data:image/') !== 0) fail('이미지 형식이 올바르지 않습니다.');
    if (image.length > 60000) fail('이미지가 너무 큽니다. (썸네일로 저장해 주세요)');
    var active = (data.active === undefined) ? 1 : (data.active ? 1 : 0);
    var favorite;
    if (data.favorite === undefined) favorite = existing ? (existing.favorite ? 1 : 0) : 0;
    else favorite = data.favorite ? 1 : 0;
    return {
      category: cat, code: s(data.code), brand: s(data.brand), name: name, option: s(data.option),
      refractive_index: s(data.refractive_index), price: Math.max(0, price), sale_price: Math.max(0, salePrice),
      active: active, memo: s(data.memo), image: image, favorite: favorite
    };
  }
  function addPriceHistory(productId, price, salePrice, note) {
    return addObj('price_history', { product_id: productId, changed_at: nowISO(), price: price, sale_price: salePrice, note: note || '' });
  }
  function cmpStr(a, b) { a = a == null ? '' : String(a); b = b == null ? '' : String(b); return a < b ? -1 : a > b ? 1 : 0; }
  function cmpNoCase(a, b) { return cmpStr(String(a == null ? '' : a).toLowerCase(), String(b == null ? '' : b).toLowerCase()); }

  async function queryProducts(params) {
    var rows = await all('products');
    var q = s(params.q).trim(), category = s(params.category).trim(), brand = s(params.brand).trim();
    var lens = s(params.lens).toLowerCase(), refr = normRefr(params.refr);
    var clsub = s(params.clsub).toLowerCase();
    var sort = params.sort || 'name', view = params.view || 'all';
    var activeFilter = (params.active === '1' || params.active === '0') ? params.active : null;
    var includeInactive = params.admin === '1';
    var activeOnly = !includeInactive;
    if (LENS_CHIP_SUB[category]) { lens = LENS_CHIP_SUB[category]; category = 'Lens'; }
    var out = rows.filter(function (r) {
      if (activeFilter) { if (String(r.active ? 1 : 0) !== activeFilter) return false; }
      else if (activeOnly && !r.active) return false;
      if (view === 'favorites' && !r.favorite) return false;
      if (view === 'recent' && !(r.use_count > 0)) return false;
      if (category && r.category !== category) return false;
      if (lens && lensSubOf(r) !== lens) return false;
      if (category === 'Contact Lens' && (clsub === 'clear' || clsub === 'color' || clsub === 'other') && clSubOf(r) !== clsub) return false;
      if (refr && normRefr(r.refractive_index) !== refr) return false;
      if (brand) {
        var rb = s(r.brand).toLowerCase();
        if (brand === '__none__') { if (rb !== '') return false; }
        else if (rb !== brand.toLowerCase()) return false;
      }
      if (q) {
        var needle = q.toLowerCase();
        var hay = [r.name, r.brand, r.code, r.option, r.memo].map(function (x) { return String(x == null ? '' : x).toLowerCase(); });
        if (!hay.some(function (h) { return h.indexOf(needle) >= 0; })) return false;
      }
      return true;
    });
    return out;
  }

  function sortProductRows(rows, order) {
    // deterministic port of SQL ORDER BY (… , id ASC|DESC)
    var descId = (order === 'recent' || order === 'updated' || order === 'use');
    return rows.slice().sort(function (a, b) {
      var c = 0;
      if (order === 'name') c = cmpNoCase(a.name, b.name);
      else if (order === 'code') c = cmpNoCase(a.code, b.code);
      else if (order === 'price_asc') c = (a.sale_price || 0) - (b.sale_price || 0);
      else if (order === 'price_desc') c = (b.sale_price || 0) - (a.sale_price || 0);
      else if (order === 'recent') c = cmpStr(b.created_at, a.created_at);
      else if (order === 'updated') c = cmpStr(b.updated_at, a.updated_at);
      else if (order === 'use') {
        c = cmpStr(b.last_used_at || '', a.last_used_at || '');
        if (c === 0) c = (b.use_count || 0) - (a.use_count || 0);
      }
      if (c === 0) c = descId ? (b.id - a.id) : (a.id - b.id);
      return c;
    });
  }

  /* ====================================================================== */
  /* Product import / export                                                */
  /* ====================================================================== */
  var IMPORT_HEADER_MAP = {
    '상품코드': 'code', '코드': 'code', 'code': 'code', 'productcode': 'code', 'barcode': 'code', '바코드': 'code',
    '구분': 'category', '상품구분': 'category', '카테고리': 'category', 'category': 'category',
    '브랜드': 'brand', 'brand': 'brand',
    '상품명': 'name', '품명': 'name', 'name': 'name', 'productname': 'name',
    '옵션': 'option', 'option': 'option',
    '굴절률': 'refractive_index', 'refractiveindex': 'refractive_index', 'refr': 'refractive_index', 'ref': 'refractive_index',
    '가격': 'price', 'price': 'price', '정가': 'price',
    '판매가': 'sale_price', 'sale_price': 'sale_price', 'saleprice': 'sale_price', '판매가격': 'sale_price',
    '사용': 'active', '사용여부': 'active', 'active': 'active',
    '메모': 'memo', '비고': 'memo', 'memo': 'memo',
    '즐겨찾기': 'favorite', 'favorite': 'favorite'
  };
  function parseActive(v) {
    if (v == null || s(v) === '') return 1;
    var t = s(v).toLowerCase();
    if (['0', 'false', 'n', 'no', '미사용', '비활성', '중지', 'x'].indexOf(t) >= 0) return 0;
    return 1;
  }
  function decodeBytes(bytes) {
    // utf-8 시도 → 실패(치환문자) 시 euc-kr/cp949
    try {
      var t = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
      return t;
    } catch (e) { /* fallthrough */ }
    try { return new TextDecoder('euc-kr').decode(bytes); } catch (e2) { return new TextDecoder('utf-8').decode(bytes); }
  }
  function parseCsvText(text) {
    // delimiter: tab if more tabs than commas in the first 4000 chars
    var sample = text.slice(0, 4000);
    var tabCount = (sample.match(/\t/g) || []).length, commaCount = (sample.match(/,/g) || []).length;
    var delim = tabCount > commaCount ? '\t' : ',';
    var rows = [], row = [], cur = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch === '\r') { /* skip */ }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function xmlChildrenByLocal(node, name) {
    var out = [], kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) if (kids[i].nodeType === 1 && kids[i].localName === name) out.push(kids[i]);
    return out;
  }
  function parseXmlDoc(text) { return new DOMParser().parseFromString(text, 'application/xml'); }
  function colToIndex(ref) {
    var m = /^([A-Z]+)/.exec(ref || '');
    if (!m) return -1;
    var idx = 0;
    for (var i = 0; i < m[1].length; i++) idx = idx * 26 + (m[1].charCodeAt(i) - 64);
    return idx - 1;
  }
  async function readXlsxTable(bytes) {
    await ensureJSZip();
    var zip = await global.JSZip.loadAsync(bytes);
    var wbFile = zip.file('xl/workbook.xml'); if (!wbFile) throw new Error('워크북을 읽을 수 없습니다.');
    var wbDoc = parseXmlDoc(await wbFile.async('string'));
    var sheets = wbDoc.getElementsByTagName('sheet');
    if (!sheets.length) throw new Error('시트가 없습니다.');
    var rid = null;
    for (var ai = 0; ai < sheets[0].attributes.length; ai++) {
      var at = sheets[0].attributes[ai];
      if (at.localName === 'id') { rid = at.value; break; }
    }
    var relsDoc = parseXmlDoc(await zip.file('xl/_rels/workbook.xml.rels').async('string'));
    var rels = relsDoc.getElementsByTagName('Relationship'), target = null;
    for (var ri = 0; ri < rels.length; ri++) if (rels[ri].getAttribute('Id') === rid) { target = rels[ri].getAttribute('Target'); break; }
    if (!target) throw new Error('시트 경로를 찾을 수 없습니다.');
    if (target.charAt(0) === '/') target = target.slice(1);
    else target = 'xl/' + target;
    var sheetFile = zip.file(target); if (!sheetFile) throw new Error('시트 파일을 찾을 수 없습니다.');
    var sheetDoc = parseXmlDoc(await sheetFile.async('string'));
    // shared strings
    var sst = [];
    var ssFile = zip.file('xl/sharedStrings.xml');
    if (ssFile) {
      var ssDoc = parseXmlDoc(await ssFile.async('string'));
      var sis = ssDoc.getElementsByTagName('si');
      for (var si = 0; si < sis.length; si++) {
        var tNodes = sis[si].getElementsByTagName('t'), txt = '';
        for (var ti = 0; ti < tNodes.length; ti++) {
          var p = tNodes[ti].parentNode, phonetic = false;
          while (p && p !== sis[si]) { if (p.localName === 'rPh') { phonetic = true; break; } p = p.parentNode; }
          if (!phonetic) txt += tNodes[ti].textContent || '';
        }
        sst.push(txt);
      }
    }
    var table = [];
    var rows = sheetDoc.getElementsByTagName('row');
    for (var r = 0; r < rows.length; r++) {
      var cells = rows[r].getElementsByTagName('c'), arr = [];
      for (var c = 0; c < cells.length; c++) {
        var cell = cells[c], ref = cell.getAttribute('r') || '', ci = colToIndex(ref);
        if (ci < 0) ci = arr.length;
        var t = cell.getAttribute('t') || 'n', vNode = null, isNode = null, kids = cell.childNodes;
        for (var k = 0; k < kids.length; k++) {
          if (kids[k].nodeType !== 1) continue;
          if (kids[k].localName === 'v') vNode = kids[k];
          else if (kids[k].localName === 'is') isNode = kids[k];
        }
        var val = '';
        if (t === 's') { var idx = vNode ? parseInt(vNode.textContent, 10) : -1; val = (idx >= 0 && idx < sst.length) ? sst[idx] : ''; }
        else if (t === 'inlineStr') {
          if (isNode) { var tns = isNode.getElementsByTagName('t'); for (var q = 0; q < tns.length; q++) val += tns[q].textContent || ''; }
          else val = vNode ? vNode.textContent : '';
        } else if (t === 'str') val = vNode ? vNode.textContent : '';
        else if (t === 'b') val = (vNode && vNode.textContent === '1') ? 'TRUE' : 'FALSE';
        else if (t === 'e') val = '';
        else {
          if (vNode) { var num = Number(vNode.textContent); val = isNaN(num) ? vNode.textContent : num; }
        }
        while (arr.length < ci) arr.push('');
        arr[ci] = val;
      }
      table.push(arr);
    }
    return table;
  }
  async function parseProductTable(filename, bytes) {
    var fname = (filename || '').toLowerCase();
    var table = [];
    if (fname.slice(-5) === '.xlsx' || fname.slice(-5) === '.xlsm') {
      table = await readXlsxTable(bytes);
    } else if (fname.slice(-4) === '.xls') {
      throw new Error('이 오래된 .xls 형식은 읽을 수 없습니다. .xlsx 또는 .csv로 저장 후 다시 올려 주세요.');
    } else {
      var text = decodeBytes(bytes);
      table = parseCsvText(text);
    }
    while (table.length && table[0].every(function (c) { return s(c) === ''; })) table.shift();
    if (!table.length) throw new Error('파일에 데이터가 없습니다.');
    var headerRow = table[0];
    var mapped = headerRow.map(function (h) {
      var key1 = s(h).toLowerCase().replace(/ /g, '');
      var key2 = s(h);
      return Object.prototype.hasOwnProperty.call(IMPORT_HEADER_MAP, key1) ? IMPORT_HEADER_MAP[key1]
        : (Object.prototype.hasOwnProperty.call(IMPORT_HEADER_MAP, key2) ? IMPORT_HEADER_MAP[key2] : null);
    });
    var fields = mapped.filter(function (m) { return !!m; });
    var hasHeader = fields.length > 0;
    var dataRows;
    if (!hasHeader) {
      fields = ['code', 'category', 'brand', 'name', 'option', 'price', 'sale_price', 'refractive_index', 'active', 'memo'];
      dataRows = table;
    } else dataRows = table.slice(1);
    var outRows = [], startLine = hasHeader ? 2 : 1;
    for (var li = 0; li < dataRows.length; li++) {
      var row = dataRows[li], line = startLine + li, vals = {};
      if (hasHeader) {
        for (var ci = 0; ci < mapped.length; ci++) if (mapped[ci] && ci < row.length) vals[mapped[ci]] = row[ci];
      } else {
        for (var cj = 0; cj < fields.length; cj++) if (cj < row.length) vals[fields[cj]] = row[cj];
      }
      var allEmpty = Object.keys(vals).every(function (k) { return s(vals[k]) === ''; });
      if (allEmpty) continue;
      var errors = [];
      var catRaw = s(vals.category);
      var cat = catRaw ? normCat(catRaw) : 'Other';
      if (cat == null) { errors.push("구분 값 '" + catRaw + "'이(가) 올바르지 않습니다 (Frame/Lens/Contact Lens/Accessory/Other)"); cat = 'Other'; }
      var name = s(vals.name);
      if (!name) errors.push('상품명이 비어 있습니다');
      var priceRaw = vals.price;
      var price = parseNumberLoose(priceRaw);
      if (price == null) { errors.push("가격 '" + s(priceRaw) + "'이(가) 숫자가 아닙니다"); price = 0; }
      var saleRaw = vals.sale_price;
      var salePrice = s(saleRaw) === '' ? null : parseNumberLoose(saleRaw);
      if (s(saleRaw) !== '' && salePrice == null) errors.push("판매가 '" + s(saleRaw) + "'이(가) 숫자가 아닙니다");
      if (salePrice == null) salePrice = price;
      if (price < 0 || salePrice < 0) { errors.push('가격은 0 이상이어야 합니다'); price = Math.max(0, price); salePrice = Math.max(0, salePrice); }
      outRows.push({
        line: line,
        values: {
          code: s(vals.code), category: cat, brand: s(vals.brand), name: name, option: s(vals.option),
          refractive_index: s(vals.refractive_index), price: price, sale_price: salePrice,
          active: parseActive(vals.active), memo: s(vals.memo),
          favorite: ['1', 'y', 'yes', 'true', '예', '사용'].indexOf(s(vals.favorite).toLowerCase()) >= 0 ? 1 : 0
        },
        errors: errors
      });
    }
    return { fields: fields, rows: outRows };
  }

  function escCsv(v) {
    var t = v == null ? '' : String(v);
    if (/[",\n\r]/.test(t)) t = '"' + t.replace(/"/g, '""') + '"';
    return t;
  }
  function escXml(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function colName(n) { // 1-based → A..
    var t = '';
    while (n > 0) { var m = (n - 1) % 26; t = String.fromCharCode(65 + m) + t; n = Math.floor((n - 1) / 26); }
    return t;
  }
  async function buildProductsXlsx(headers, dataRows) {
    await ensureJSZip();
    var zip = new global.JSZip();
    var cols = [16, 13, 14, 38, 10, 9, 12, 12, 9, 24, 10, 12];
    var colXml = '<cols>' + cols.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
    function cellXml(ref, val, style) {
      var st = style ? ' s="' + style + '"' : '';
      if (typeof val === 'number' && isFinite(val)) return '<c r="' + ref + '"' + st + '><v>' + val + '</v></c>';
      var t = val == null ? '' : String(val);
      if (t === '') return '<c r="' + ref + '"' + st + '/>';
      return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + escXml(t) + '</t></is></c>';
    }
    var rowsXml = '<row r="1">' + headers.map(function (h, i) { return cellXml(colName(i + 1) + '1', h, 1); }).join('') + '</row>';
    dataRows.forEach(function (dr, ri) {
      var r = ri + 2;
      rowsXml += '<row r="' + r + '">' + dr.map(function (v, ci) {
        var style = (ci === 6 || ci === 7) ? 2 : 0;
        return cellXml(colName(ci + 1) + r, v, style);
      }).join('') + '</row>';
    });
    var sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:' + colName(headers.length) + (dataRows.length + 1) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="16.5"/>' + colXml + '<sheetData>' + rowsXml + '</sheetData>' +
      '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
    var stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2937"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="상품목록" sheetId="1" r:id="rId1"/></sheets></workbook>');
    zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    zip.file('xl/worksheets/sheet1.xml', sheetXml);
    zip.file('xl/styles.xml', stylesXml);
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
  }
  function base64ToBytes(b64) {
    var bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  /* ====================================================================== */
  /* Receipt XLSX — lossless template patcher (ported 1:1 from app.py)      */
  /* ====================================================================== */
  var XLSX_SHEET2 = 'xl/worksheets/sheet2.xml';
  var XLSX_STYLES = 'xl/styles.xml';
  var XLSX_WORKBOOK = 'xl/workbook.xml';
  var XLSX_CALCCHAIN = 'xl/calcChain.xml';
  var XLSX_SHEET2_RELS = 'xl/worksheets/_rels/sheet2.xml.rels';
  var SX_FIRST = { A: 161, B: 191, C: 191, D: 191, E: 191, F: 191, G: 61, H: 163, I: 164 };
  var SX_LAST = { A: 162, B: 171, C: 171, D: 171, E: 171, F: 171, G: 48, H: 165, I: 166 };
  var SX_ONE = { A: 90, B: 139, C: 140, D: 140, E: 140, F: 141, G: 91, H: 142, I: 143 };
  var SX_TOTAL = { A: 6, B: 7, C: 7, D: 7, E: 7, F: 7, G: 39, H: 160, I: 143 };
  var SX_FOOT = { A: 15, B: 16, C: 16, D: 16, E: 16, F: 16, G: 16, H: 16, I: 17 };

  function xesc(text) { return String(text == null ? '' : text).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function xescAttr(text) { return xesc(text).replace(/"/g, '&quot;'); }
  function xnum(v) { return (typeof v === 'number' && Math.floor(v) === v) ? String(v) : String(v); }
  function xcellXml(ref, style, value, numeric) {
    var sattr = style != null ? ' s="' + style + '"' : '';
    if (value == null || value === '') return '<c r="' + ref + '"' + sattr + '/>';
    if (numeric) return '<c r="' + ref + '"' + sattr + '><v>' + xnum(value) + '</v></c>';
    return '<c r="' + ref + '"' + sattr + ' t="inlineStr"><is><t xml:space="preserve">' + xesc(value) + '</t></is></c>';
  }
  function xpatchCell(xml, ref, value, numeric) {
    var pat = new RegExp('<c r="' + ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"(?:\\s[^>]*?)?(?:/>|>[\\s\\S]*?</c>)');
    var m = pat.exec(xml);
    if (!m) return xml;
    var old = m[0];
    var sm = /\ss="(\d+)"/.exec(old);
    var style = sm ? sm[1] : null;
    return xml.slice(0, m.index) + xcellXml(ref, style, value, numeric) + xml.slice(m.index + old.length);
  }
  function xhideRow(sheet, rnum) {
    var pat = new RegExp('<row\\b([^>]*?\\br="' + rnum + '"[^>]*?)(/?)>');
    var m = pat.exec(sheet);
    if (!m) return sheet;
    if (m[1].indexOf('hidden="1"') >= 0 || m[1].indexOf('hidden="true"') >= 0) return sheet;
    return sheet.slice(0, m.index) + '<row' + m[1] + ' hidden="1"' + m[2] + '>' + sheet.slice(m.index + m[0].length);
  }
  function xcolorXml(c) {
    c = String(c || '');
    if (c.indexOf('theme:') === 0) return '<color theme="' + c.split(':')[1] + '"/>';
    if (c) return '<color rgb="' + c + '"/>';
    return '<color theme="1"/>';
  }
  function xszStr(sz) { var f = parseFloat(sz); if (!isFinite(f)) return '11'; return (f === Math.floor(f)) ? String(f) : String(f); }
  function xrichRunsXml(runs) {
    var out = [];
    (runs || []).forEach(function (r) {
      var t = String(r.t || '');
      if (t === '') return;
      var rpr = '<rPr>' + (r.b ? '<b/>' : '') + (r.u ? '<u/>' : '') + '<sz val="' + xszStr(r.sz || 11) + '"/>' + xcolorXml(r.c)
        + '<rFont val="맑은 고딕"/><family val="3"/><charset val="129"/><scheme val="minor"/></rPr>';
      out.push('<r>' + rpr + '<t xml:space="preserve">' + xesc(t) + '</t></r>');
    });
    return out.join('');
  }
  function xpatchRichCell(xml, ref, runs) {
    var pat = new RegExp('<c r="' + ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"(?:\\s[^>]*?)?(?:/>|>[\\s\\S]*?</c>)');
    var m = pat.exec(xml);
    if (!m) return xml;
    var old = m[0], sm = /\ss="(\d+)"/.exec(old), style = sm ? sm[1] : null;
    var sattr = style != null ? ' s="' + style + '"' : '';
    var nw = '<c r="' + ref + '"' + sattr + ' t="inlineStr"><is>' + xrichRunsXml(runs) + '</is></c>';
    return xml.slice(0, m.index) + nw + xml.slice(m.index + old.length);
  }
  function xiterTopLevel(xml, tag) {
    var pat = new RegExp('<' + tag + '\\b[^>]*?/>|<' + tag + '\\b[^>]*?>[\\s\\S]*?</' + tag + '>', 'g');
    var out = [], m;
    while ((m = pat.exec(xml))) out.push(m[0]);
    return out;
  }
  function xtopBorderThin(borderXml) {
    var m = /<top\b[^>]*?\/>|<top\b[^>]*?>[\s\S]*?<\/top>/.exec(borderXml);
    if (!m) return borderXml.replace('</border>', '<top style="thin"><color indexed="64"/></top></border>');
    var seg = m[0], nw;
    if (/\/>$/.test(seg)) nw = '<top style="thin"><color indexed="64"/></top>';
    else nw = seg.replace(/style="[^"]*"/, 'style="thin"');
    return borderXml.slice(0, m.index) + nw + borderXml.slice(m.index + seg.length);
  }
  function xaddMiddleStyles(stylesXml) {
    var bm = /<borders count="(\d+)">([\s\S]*?)<\/borders>/.exec(stylesXml);
    if (!bm) throw new Error('template borders not found');
    var bCount = parseInt(bm[1], 10);
    var bElems = xiterTopLevel(bm[2], 'border');
    if (bElems.length !== bCount) throw new Error('template border count mismatch');
    var borderMap = {};
    [19, 20, 21].forEach(function (oldId) {
      borderMap[oldId] = bCount;
      bElems.push(xtopBorderThin(bElems[oldId]));
      bCount += 1;
    });
    stylesXml = stylesXml.slice(0, bm.index) + '<borders count="' + bCount + '">' + bElems.join('') + '</borders>' + stylesXml.slice(bm.index + bm[0].length);

    var xm = /<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/.exec(stylesXml);
    if (!xm) throw new Error('template cellXfs not found');
    var xCount = parseInt(xm[1], 10);
    var xElems = xiterTopLevel(xm[2], 'xf');
    if (xElems.length !== xCount) throw new Error('template cellXfs count mismatch');
    var ids = {};
    [['A', 161], ['B', 191], ['G', 61], ['H', 163], ['I', 164]].forEach(function (pair) {
      var key = pair[0], base = pair[1];
      var baseXml = xElems[base];
      var ob = parseInt(/borderId="(\d+)"/.exec(baseXml)[1], 10);
      var cloned = baseXml.replace(/borderId="\d+"/, 'borderId="' + borderMap[ob] + '"');
      ids[key] = xCount;
      xElems.push(cloned);
      xCount += 1;
    });
    stylesXml = stylesXml.slice(0, xm.index) + '<cellXfs count="' + xCount + '">' + xElems.join('') + '</cellXfs>' + stylesXml.slice(xm.index + xm[0].length);
    return { styles: stylesXml, ids: ids };
  }
  function xrowsXml(items, mid, total) {
    var out = [], n = items.length;
    for (var i = 0; i < n; i++) {
      var it = items[i], r = 36 + i, st;
      if (n === 1) st = SX_ONE;
      else if (i === 0) st = SX_FIRST;
      else if (i === n - 1) st = SX_LAST;
      else st = { A: mid.A, B: mid.B, C: mid.B, D: mid.B, E: mid.B, F: mid.B, G: mid.G, H: mid.H, I: mid.I };
      var desc = it.eye ? ('  ' + it.eye + ' : ' + it.desc) : ('  ' + it.desc);
      var cells = [
        xcellXml('A' + r, st.A, it.category),
        xcellXml('B' + r, st.B, desc),
        xcellXml('C' + r, st.C, null),
        xcellXml('D' + r, st.D, null),
        xcellXml('E' + r, st.E, null),
        xcellXml('F' + r, st.F, null),
        xcellXml('G' + r, st.G, parseInt(it.qty, 10), true),
        xcellXml('H' + r, st.H, parseInt(it.price, 10), true),
        xcellXml('I' + r, st.I, null)
      ];
      out.push('<row r="' + r + '" spans="1:9" ht="17.25" customHeight="1" x14ac:dyDescent="0.3">' + cells.join('') + '</row>');
    }
    var rt = 36 + n;
    var formula = n > 0 ? ('SUMPRODUCT(G36:G' + (35 + n) + ',H36:H' + (35 + n) + ')') : '0';
    var tCells = [
      xcellXml('A' + rt, SX_TOTAL.A, null),
      xcellXml('B' + rt, SX_TOTAL.B, null),
      xcellXml('C' + rt, SX_TOTAL.C, null),
      xcellXml('D' + rt, SX_TOTAL.D, null),
      xcellXml('E' + rt, SX_TOTAL.E, null),
      xcellXml('F' + rt, SX_TOTAL.F, null),
      xcellXml('G' + rt, SX_TOTAL.G, 'TOTAL'),
      '<c r="H' + rt + '" s="' + SX_TOTAL.H + '"><f>' + xesc(formula) + '</f><v>' + xnum(total) + '</v></c>',
      xcellXml('I' + rt, SX_TOTAL.I, null)
    ];
    out.push('<row r="' + rt + '" spans="1:9" ht="24" customHeight="1" thickBot="1" x14ac:dyDescent="0.3">' + tCells.join('') + '</row>');
    var rf = rt + 1;
    var fCells = [
      xcellXml('A' + rf, SX_FOOT.A, null),
      xcellXml('B' + rf, SX_FOOT.B, null),
      xcellXml('C' + rf, SX_FOOT.C, null),
      xcellXml('D' + rf, SX_FOOT.D, null),
      xcellXml('E' + rf, SX_FOOT.E, null),
      xcellXml('F' + rf, SX_FOOT.F, null),
      xcellXml('G' + rf, SX_FOOT.G, null),
      xcellXml('H' + rf, SX_FOOT.H, ' '),
      xcellXml('I' + rf, SX_FOOT.I, null)
    ];
    out.push('<row r="' + rf + '" spans="1:9" ht="45" customHeight="1" thickBot="1" x14ac:dyDescent="0.3">' + fCells.join('') + '</row>');
    return { xml: out.join(''), rt: rt, rf: rf };
  }
  function fmtDate(v) { v = s(v); return v ? v.slice(0, 10) : null; }

  async function buildReceiptXlsxBlob(payload) {
    await ensureExcelTools();
    var receipt = normalizeReceipt(payload);
    var c = receipt.customer, rx = receipt.prescription, items = receipt.items;
    var zip = await global.JSZip.loadAsync(global.__RX_TEMPLATE_B64, { base64: true });
    var sheet = await zip.file(XLSX_SHEET2).async('string');
    var styles = await zip.file(XLSX_STYLES).async('string');
    var wb = await zip.file(XLSX_WORKBOOK).async('string');
    var calc = await zip.file(XLSX_CALCCHAIN).async('string');
    var rels2 = await zip.file(XLSX_SHEET2_RELS).async('string');
    var ss = await zip.file('xl/sharedStrings.xml').async('string');
    var sheet1 = await zip.file('xl/worksheets/sheet1.xml').async('string');
    var sheet3 = await zip.file('xl/worksheets/sheet3.xml').async('string');

    // Customer Information
    sheet = xpatchCell(sheet, 'C16', fmtDate(receipt.date));
    sheet = xpatchCell(sheet, 'H16', fmtDate(c.dob));
    sheet = xpatchCell(sheet, 'C17', c.name);
    sheet = xpatchCell(sheet, 'H17', c.custom_number);
    sheet = xpatchCell(sheet, 'C18', c.membership_no);
    sheet = xpatchCell(sheet, 'H18', fmtDate(c.dob));
    sheet = xpatchCell(sheet, 'C19', c.address);
    // The person in charge (20~22행) 완전 제거: 템플릿 견본 값 지우고 행 숨김 (행 번호·병합·인쇄영역 유지)
    ['A20', 'A21', 'C21', 'F21', 'H21', 'A22', 'C22'].forEach(function (ref) { sheet = xpatchCell(sheet, ref, ''); });
    [20, 21, 22].forEach(function (rn) { sheet = xhideRow(sheet, rn); });

    // Glasses Prescription
    [['r', 29], ['l', 30]].forEach(function (p) {
      var e = rx[p[0]], row = p[1];
      sheet = xpatchCell(sheet, 'B' + row, e.sph);
      sheet = xpatchCell(sheet, 'C' + row, e.cyl);
      sheet = xpatchCell(sheet, 'D' + row, e.axis);
      sheet = xpatchCell(sheet, 'E' + row, e.far_pd);
      sheet = xpatchCell(sheet, 'F' + row, null);
      sheet = xpatchCell(sheet, 'G' + row, e.add);
      sheet = xpatchCell(sheet, 'H' + row, null);
      sheet = xpatchCell(sheet, 'I' + row, null);
    });
    [['r', 31], ['l', 32]].forEach(function (p) {
      var e = rx[p[0]], row = p[1];
      sheet = xpatchCell(sheet, 'B' + row, e.sph);
      sheet = xpatchCell(sheet, 'C' + row, e.cyl);
      sheet = xpatchCell(sheet, 'D' + row, e.axis);
      sheet = xpatchCell(sheet, 'E' + row, e.far_pd);
      sheet = xpatchCell(sheet, 'F' + row, e.add);
      sheet = xpatchCell(sheet, 'G' + row, e.near_pd);
      sheet = xpatchCell(sheet, 'H' + row, e.prism);
      sheet = xpatchCell(sheet, 'I' + row, e.va);
    });

    // Lens Information (A33) — 선택한 견본(또는 직접 수정 문구)의 리치텍스트를 그대로 넣는다.
    sheet = xpatchRichCell(sheet, 'A33', lensRuns(receipt.lens_note || ''));

    // C22 mailto hyperlink : The person in charge 제거로 항상 삭제
    //  주의: Excel 은 자식이 없는 <hyperlinks></hyperlinks> 요소를 스키마 위반으로 보고
    //  "파일이 손상되었습니다 / 복구" 경고를 띄운다. 마지막 hyperlink 를 지워 래퍼가 비면
    //  <hyperlinks> 요소 자체를 제거하고, 더 이상 쓰이지 않는 관계(rId)도 정리한다.
    var c22Hyper = /<hyperlink\b[^>]*\bref="C22"[^>]*\/>/.exec(sheet);
    var c22Rid = c22Hyper ? (/\br:id="([^"]+)"/.exec(c22Hyper[0]) || [])[1] : null;
    if (c22Hyper) sheet = sheet.replace(c22Hyper[0], '');
    var hlBlock = /<hyperlinks>([\s\S]*?)<\/hyperlinks>/.exec(sheet);
    if (hlBlock && hlBlock[1].replace(/<hyperlink\b[^>]*\/>/g, '').trim() === '') {
      sheet = sheet.replace(hlBlock[0], '');
    }
    if (c22Rid && sheet.indexOf('r:id="' + c22Rid + '"') < 0) {
      rels2 = rels2.replace(/<Relationship\b[^>]*\/>/g, function (tag) {
        return tag.indexOf('Id="' + c22Rid + '"') >= 0 ? '' : tag;
      });
    }

    // Purchase List
    var total = 0, n = items.length, i;
    for (i = 0; i < n; i++) total += parseInt(items[i].qty, 10) * parseInt(items[i].price, 10);
    var mid = { A: 0, B: 0, G: 0, H: 0, I: 0 };
    if (n >= 3) { var added = xaddMiddleStyles(styles); styles = added.styles; mid = added.ids; }
    var built = xrowsXml(items, mid, total);
    var rt = built.rt, rf = built.rf, maxRow = Math.max(43, rf);
    var m = /<row r="36"[\s\S]*?<\/sheetData>/.exec(sheet);
    if (!m) throw new Error('template purchase rows not found');
    sheet = sheet.slice(0, m.index) + built.xml + '</sheetData>' + sheet.slice(m.index + m[0].length);

    sheet = sheet.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:I' + maxRow + '"/>');

    var mm = /<mergeCells count="(\d+)">([\s\S]*?)<\/mergeCells>/.exec(sheet);
    if (!mm) throw new Error('template mergeCells not found');
    var refs = [], re = /<mergeCell ref="([^"]+)"\/>/g, rmatch;
    while ((rmatch = re.exec(mm[2]))) refs.push(rmatch[1]);
    var kept = refs.filter(function (ref) { var rm = /^[A-Z]+(\d+):[A-Z]+(\d+)$/.exec(ref); return !rm || (parseInt(rm[1], 10) < 36 && parseInt(rm[2], 10) < 36); });
    var newMerges = [];
    for (i = 0; i < n; i++) { newMerges.push('B' + (36 + i) + ':F' + (36 + i)); newMerges.push('H' + (36 + i) + ':I' + (36 + i)); }
    i = 0;
    while (i < n) {
      var j = i;
      while (j + 1 < n && items[j + 1].category === items[i].category) j += 1;
      if (j > i) newMerges.push('A' + (36 + i) + ':A' + (36 + j));
      i = j + 1;
    }
    newMerges.push('H' + rt + ':I' + rt);
    var allMerges = kept.concat(newMerges);
    sheet = sheet.slice(0, mm.index) + '<mergeCells count="' + allMerges.length + '">' + allMerges.map(function (ref) { return '<mergeCell ref="' + ref + '"/>'; }).join('') + '</mergeCells>' + sheet.slice(mm.index + mm[0].length);

    wb = wb.replace(/(\$A\$1:\$I\$)\d+/, function (m2, p1) { return p1 + maxRow; });
    if (wb.indexOf('fullCalcOnLoad') < 0) wb = wb.replace(/<calcPr\b([^>]*?)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>');
    calc = calc.replace(/(<calcChain\b[^>]*>)[\s\S]*?(<\/calcChain>)/, function (m3, p1, p2) { return p1 + '<c r="H' + rt + '" i="4"/>' + p2; });

    var totalRefs = 0;
    [sheet1, sheet, sheet3].forEach(function (txt) { var re2 = /<c\b[^>]*\bt="s"/g; var mm2; while ((mm2 = re2.exec(txt))) totalRefs += 1; });
    ss = ss.replace(/(<sst\b[^>]*?\bcount=")\d+(")/, function (m4, p1, p2) { return p1 + totalRefs + p2; });

    var NFC = { createFolders: false };
    zip.file(XLSX_SHEET2, sheet, NFC);
    zip.file(XLSX_STYLES, styles, NFC);
    zip.file(XLSX_WORKBOOK, wb, NFC);
    zip.file(XLSX_CALCCHAIN, calc, NFC);
    zip.file(XLSX_SHEET2_RELS, rels2, NFC);
    zip.file('xl/sharedStrings.xml', ss, NFC);

    var blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
    var dt = String(receipt.date || todayISO()).replace(/[^0-9]/g, '') || todayISO().replace(/-/g, '');
    var fname = 'RX_RECEIPT_' + safeFileName(c.name) + '_' + dt + '.xlsx';
    return { blob: blob, fname: fname };
  }

  /* ====================================================================== */
  /* Customers / Receipts (mirrors app.py)                                  */
  /* ====================================================================== */
  function rowToCustomer(r) {
    return {
      id: r.id, name: r.name || '', dob: r.dob || '', custom_number: r.custom_number || '',
      membership_no: r.membership_no || '', address: r.address || '', phone: r.phone || '',
      email: r.email || '', memo: r.memo || '', created_at: r.created_at, updated_at: r.updated_at
    };
  }
  async function customerUpsertCore(fields, cid) {
    // fields: already trimmed strings
    var rows = await all('customers'), row = null;
    if (cid != null) row = rows.filter(function (r) { return r.id === cid; })[0] || null;
    if (!row && fields.custom_number) row = rows.filter(function (r) { return r.custom_number === fields.custom_number; })[0] || null;
    if (!row && fields.phone) row = rows.filter(function (r) { return r.phone === fields.phone; })[0] || null;
    if (!row && fields.name && fields.membership_no) row = rows.filter(function (r) { return r.name === fields.name && r.membership_no === fields.membership_no; })[0] || null;
    var ts = nowISO();
    if (row) {
      var merged = {}; Object.keys(fields).forEach(function (k) { merged[k] = fields[k] ? fields[k] : (row[k] || ''); });
      var upd = Object.assign({}, row, merged, { updated_at: ts });
      await putObj('customers', upd);
      return upd.id;
    }
    var obj = Object.assign({ name: '', dob: '', custom_number: '', membership_no: '', address: '', phone: '', email: '', memo: '' }, fields, { created_at: ts, updated_at: ts });
    return await addObj('customers', obj);
  }

  /* ====================================================================== */
  /* dispatch                                                               */
  /* ====================================================================== */
  var importUploads = {};   // upload_id -> { chunks: [Uint8Array] }
  var importTokens = {};    // token -> { filename, fields, rows }

  function parseQuery(qs) {
    var out = {};
    if (!qs) return out;
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i >= 0 ? kv.slice(0, i) : kv, v = i >= 0 ? kv.slice(i + 1) : '';
      try { out[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { out[k] = v; }
    });
    return out;
  }

  async function dispatch(method, url, body) {
    await ensureInit();
    var qIdx = url.indexOf('?');
    var path = qIdx >= 0 ? url.slice(0, qIdx) : url;
    var params = parseQuery(qIdx >= 0 ? url.slice(qIdx + 1) : '');
    if (path.charAt(0) === '/') path = path.slice(1);
    var parts = path.split('/'); // e.g. api, products, 12, favorite
    method = (method || 'GET').toUpperCase();
    body = body || {};
    var seg2 = parts[1] || '', seg3 = parts[2] || '', seg4 = parts[3] || '';

    if (seg2 === 'load' && parts.length === 2) {
      var prods = await all('products');
      return {
        ok: true, product_count: prods.length,
        active_count: prods.filter(function (p) { return p.active; }).length,
        favorite_count: prods.filter(function (p) { return p.favorite && p.active; }).length,
        categories: CATEGORIES, default_lens_note: DEFAULT_LENS_NOTE
      };
    }
    if (seg2 === 'diag') return { ok: true, local: true, template: !!global.__RX_TEMPLATE_B64, jszip: !!global.JSZip };

    /* ---------------- products ---------------- */
    if (seg2 === 'products') {
      if (parts.length === 2 && method === 'GET') {
        var allRows = await queryProducts(params);
        var limit = Math.max(1, Math.min(60, parseInt(params.limit || '30', 10) || 30));
        var page = Math.max(0, parseInt(params.page || '0', 10) || 0);
        var order = params.view === 'recent' ? 'use' : (params.sort || 'name');
        var sorted = sortProductRows(allRows, order);
        var total = sorted.length;
        var pageRows = sorted.slice(page * limit, (page + 1) * limit);
        return { ok: true, items: pageRows.map(function (r) { return rowToProduct(r); }), total: total, page: page, limit: limit, has_more: (page + 1) * limit < total };
      }
      if (seg3 === 'facets' && method === 'GET') {
        var arows = await all('products');
        var cats = {}; CATEGORIES.forEach(function (c) { cats[c] = 0; });
        var bmap = {};
        var tot = 0;
        var lmap = {}, ltot = { single: 0, progressive: 0, progressive_photo: 0, other: 0 };
        var cmap = {}, ctot = { clear: 0, color: 0, other: 0 };
        arows.forEach(function (r) {
          if (!r.active) return;
          tot += 1;
          if (Object.prototype.hasOwnProperty.call(cats, r.category)) cats[r.category] += 1;
          if (r.brand) bmap[r.brand] = (bmap[r.brand] || 0) + 1;
          if (r.category === 'Lens') {
            var sub = lensSubOf(r), lk = sub + '\u0001' + s(r.brand) + '\u0001' + normRefr(r.refractive_index);
            lmap[lk] = (lmap[lk] || 0) + 1;
            ltot[sub] = (ltot[sub] || 0) + 1;
          } else if (r.category === 'Contact Lens') {
            var csub = clSubOf(r), ck = csub + '\u0001' + s(r.brand);
            cmap[ck] = (cmap[ck] || 0) + 1;
            ctot[csub] = (ctot[csub] || 0) + 1;
          }
        });
        var brands = Object.keys(bmap).map(function (b) { return { brand: b, count: bmap[b] }; }).sort(function (x, y) { return cmpStr(x.brand, y.brand); });
        var lensFacets = Object.keys(lmap).map(function (k) {
          var p = k.split('\u0001');
          return { sub: p[0], brand: p[1], refr: p[2], count: lmap[k] };
        }).sort(function (a, b) {
          return cmpStr(a.sub, b.sub) || cmpNoCase(a.brand, b.brand) || cmpStr(a.refr, b.refr);
        });
        var clFacets = Object.keys(cmap).map(function (k) {
          var p = k.split('\u0001');
          return { sub: p[0], brand: p[1], count: cmap[k] };
        }).sort(function (a, b) {
          return cmpStr(a.sub, b.sub) || cmpNoCase(a.brand, b.brand);
        });
        return { ok: true, categories: cats, brands: brands, total: tot, lens_facets: lensFacets, lens_totals: ltot, cl_facets: clFacets, cl_totals: ctot };
      }
      if (seg3 === 'match' && method === 'POST') {
        var ocrItems = body.items || [];
        var prodsAll = (await all('products')).filter(function (r) { return r.active; });
        var prods = prodsAll.map(function (r) { var p = rowToProduct(r); p._n = normMatch(p.name); p._b = normMatch(p.brand); return p; });
        var results = [];
        ocrItems.slice(0, 12).forEach(function (it, ii) {
          var code = s(it.code).replace(/\D/g, ''), name = s(it.name), brand = s(it.brand), price = toInt(it.price, 0);
          var nn = normMatch(name), cands = {};
          var hasKo = /[가-힣]/.test(name);
          var koRes = (hasKo && global.RxKoEn) ? global.RxKoEn.rank(name, prods) : null;
          function add(p, tier, reason, sim) {
            var cur = cands[p.id], rec = Object.assign({}, p);
            delete rec._n; delete rec._b; delete rec.__koDesc;
            rec.tier = tier; rec.reason = reason; rec.sim = Math.round((sim || 0) * 1000) / 1000;
            if (!cur || rec.tier > cur.tier || (rec.tier === cur.tier && rec.sim > cur.sim)) cands[p.id] = rec;
          }
          prods.forEach(function (p) {
            var pcode = s(p.code).replace(/\D/g, '');
            if (code && pcode && code === pcode) { add(p, 4, '상품코드 일치', 1); return; }
            if (hasKo) return; /* 한글 상품명은 아래 RxKoEn(한글→영문) 점수만 사용한다. */
            var sim = (nn && p._n) ? similarity(nn, p._n) : 0;
            var brandMatch = false;
            if (brand && p._b) {
              var aliases = (BRAND_ALIASES[brand.toUpperCase()] || [brand]).map(normMatch).concat([p._b]);
              brandMatch = p._b === normMatch(brand) || aliases.some(function (a) { return a && normMatch(brand).indexOf(a) >= 0; });
            }
            if (p._b && nn && !brandMatch) {
              var ocrBrandHit = [p.brand].concat(BRAND_ALIASES[(p.brand || '').toUpperCase()] || []).some(function (a) { return a && nn.indexOf(normMatch(a)) >= 0; });
              if (ocrBrandHit) brandMatch = true;
            }
            var containment = !!(nn && p._n && (nn.indexOf(p._n) >= 0 || p._n.indexOf(nn) >= 0));
            var nameSim = Math.max(sim, containment ? 0.9 : 0);
            var optHit = !!(p.option && normMatch(p.option) && nn.indexOf(normMatch(p.option)) >= 0);
            if (brandMatch && optHit) nameSim = Math.max(nameSim, 0.75);
            if (brandMatch && nameSim >= 0.6) add(p, 3, '상품명+브랜드 일치', nameSim);
            else if (nameSim >= 0.55) add(p, 2, '상품명 유사', nameSim);
            else if (price && (price === p.sale_price || price === p.price)) add(p, 1, '가격 일치', nameSim);
          });
          /* 한글→영문 자동 매칭 후보 병합: 확실한 1위는 tier 3(자동 선택), 모호한 후보는 tier 2 */
          if (koRes && koRes.ko) {
            (koRes.candidates || []).forEach(function (kp) {
              var tier = kp.koAuto ? 3 : 2;
              var cur = cands[kp.id];
              var rec = Object.assign({}, kp);
              rec.tier = tier;
              rec.reason = kp.koAuto ? '한글→영문 자동 일치' : '한글→영문 후보';
              rec.sim = Math.round((kp.koScore || 0) * 1000) / 1000;
              rec.koEn = true; rec.koAuto = !!kp.koAuto; rec.koOriginal = kp.koOriginal; rec.koQuery = kp.koQuery; rec.koScore = kp.koScore;
              if (!cur || rec.tier > cur.tier || (rec.tier === cur.tier && rec.sim > cur.sim)) cands[kp.id] = rec;
            });
          }
          var maxN = hasKo ? (koRes && koRes.auto ? 4 : 3) : 6;
          var ranked = Object.keys(cands).map(function (k) { return cands[k]; }).sort(function (a, b) { return (b.tier - a.tier) || (b.sim - a.sim) || (a.id - b.id); }).slice(0, maxN);
          results.push({ index: it.index === undefined ? ii : it.index, candidates: ranked });
        });
        return { ok: true, results: results };
      }
      if (seg3 === 'import') {
        var act = seg4, sub = parts[4] || '';
        if (act === 'chunk' && method === 'POST') {
          var uploadId = s(body.upload_id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
          if (!uploadId) fail('upload_id가 필요합니다.');
          var idx = parseInt(body.index || 0, 10) || 0;
          var raw;
          try { raw = base64ToBytes(body.chunk || ''); } catch (e) { fail('청크 디코딩 실패'); }
          if (!importUploads[uploadId]) importUploads[uploadId] = { chunks: {} };
          importUploads[uploadId].chunks[idx] = raw;
          return { ok: true, index: idx, size: raw.length };
        }
        if (act === 'parse' && method === 'POST') {
          var uid = s(body.upload_id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
          var filename = s(body.filename).slice(0, 120);
          var tot = parseInt(body.total || 0, 10) || 0;
          if (!uid || tot <= 0) fail('업로드 정보가 없습니다.');
          var up = importUploads[uid];
          if (!up) fail('업로드 청크가 누락되었습니다.');
          var size = 0, k;
          for (k = 0; k < tot; k++) { if (!up.chunks[k]) fail('업로드 청크가 누락되었습니다.'); size += up.chunks[k].length; }
          var buf = new Uint8Array(size), off = 0;
          for (k = 0; k < tot; k++) { buf.set(up.chunks[k], off); off += up.chunks[k].length; }
          delete importUploads[uid];
          var parsed;
          try { parsed = await parseProductTable(filename, buf); }
          catch (e) { fail(e.message || ('파일을 해석할 수 없습니다: ' + String(e).slice(0, 120))); }
          var token = '';
          var chars = '0123456789abcdef';
          for (k = 0; k < 16; k++) token += chars[Math.floor(Math.random() * 16)];
          importTokens[token] = { filename: filename, fields: parsed.fields, rows: parsed.rows };
          var valid = parsed.rows.filter(function (r) { return !r.errors.length; }).length;
          return {
            ok: true, token: token, filename: filename, fields: parsed.fields,
            total_rows: parsed.rows.length, valid_count: valid, error_count: parsed.rows.length - valid,
            rows_preview: parsed.rows.slice(0, 40), preview_limit: 40
          };
        }
        if (act === 'preview' && method === 'POST') {
          var tk = s(body.token).replace(/[^a-f0-9]/g, '').slice(0, 20);
          var pg = Math.max(0, parseInt(body.page || 0, 10) || 0);
          var sess = importTokens[tk];
          if (!tk || !sess) fail('가져오기 세션이 만료되었습니다.', 404);
          var lim = 40;
          return { ok: true, rows_preview: sess.rows.slice(pg * lim, (pg + 1) * lim), page: pg, has_more: (pg + 1) * lim < sess.rows.length, total_rows: sess.rows.length };
        }
        if (act === 'commit' && method === 'POST') {
          var tk2 = s(body.token).replace(/[^a-f0-9]/g, '').slice(0, 20);
          var duplicate = s(body.duplicate) || 'skip';
          var includeErrors = !!body.include_errors;
          var sess2 = importTokens[tk2];
          if (!tk2 || !sess2) fail('가져오기 세션이 만료되었습니다. 다시 올려 주세요.', 404);
          var ts = nowISO(), inserted = 0, updated = 0, skipped = 0, failed = 0;
          var existingByCode = {};
          (await all('products')).forEach(function (p) { if (p.code && !Object.prototype.hasOwnProperty.call(existingByCode, p.code)) existingByCode[p.code] = p; });
          for (var ri = 0; ri < sess2.rows.length; ri++) {
            var row = sess2.rows[ri];
            if (row.errors.length && !includeErrors) { failed += 1; continue; }
            var v = row.values;
            if (!v.name) { failed += 1; continue; }
            var ex = v.code ? existingByCode[v.code] : null;
            if (ex) {
              if (duplicate === 'skip') { skipped += 1; continue; }
              if (duplicate === 'update') {
                var oldPrice = ex.price, oldSale = ex.sale_price;
                var upd = Object.assign({}, ex, {
                  category: v.category, code: v.code, brand: v.brand, name: v.name, option: v.option,
                  refractive_index: v.refractive_index, price: v.price, sale_price: v.sale_price,
                  active: v.active, memo: v.memo, updated_at: ts
                });
                await putObj('products', upd);
                if (oldPrice !== v.price || oldSale !== v.sale_price) await addPriceHistory(ex.id, v.price, v.sale_price, '가져오기로 갱신');
                updated += 1; continue;
              }
            }
            var newId = await addObj('products', {
              category: v.category, code: v.code, brand: v.brand, name: v.name, option: v.option,
              refractive_index: v.refractive_index, price: v.price, sale_price: v.sale_price, active: v.active,
              memo: v.memo, image: '', favorite: v.favorite, created_at: ts, updated_at: ts, use_count: 0, last_used_at: null
            });
            await addPriceHistory(newId, v.price, v.sale_price, '가져오기 등록');
            if (v.code) existingByCode[v.code] = { id: newId, code: v.code };
            inserted += 1;
          }
          delete importTokens[tk2];
          return { ok: true, inserted: inserted, updated: updated, skipped: skipped, failed: failed };
        }
      }
      if (seg3 && /^\d+$/.test(seg3)) {
        var pid = parseInt(seg3, 10);
        var prow = await getOne('products', pid);
        if (!prow) fail('Not Found', 404);
        if (parts.length === 3 && method === 'GET') {
          var p = rowToProduct(prow, true);
          var hist = (await all('price_history')).filter(function (h) { return h.product_id === pid; })
            .sort(function (a, b) { return cmpStr(b.changed_at, a.changed_at) || (b.id - a.id); })
            .map(function (h) { return { id: h.id, changed_at: h.changed_at, price: h.price, sale_price: h.sale_price, note: h.note }; });
          p.history = hist;
          return { ok: true, product: p };
        }
        if (parts.length === 3 && method === 'PUT') {
          var cp = cleanProductPayload(body, prow);
          var upd2 = Object.assign({}, prow, cp, { updated_at: nowISO() });
          await putObj('products', upd2);
          if (prow.price !== cp.price || prow.sale_price !== cp.sale_price) await addPriceHistory(pid, cp.price, cp.sale_price, s(body.price_note) || '가격 변경');
          return { ok: true, product: rowToProduct(await getOne('products', pid), true) };
        }
        if (parts.length === 3 && method === 'DELETE') {
          var hs = (await all('price_history')).filter(function (h) { return h.product_id === pid; });
          for (var hi = 0; hi < hs.length; hi++) await delObj('price_history', hs[hi].id);
          await delObj('products', pid);
          return { ok: true };
        }
        if (seg4 === 'duplicate' && method === 'POST') {
          var ts2 = nowISO();
          var newPid = await addObj('products', {
            category: prow.category, code: prow.code, brand: prow.brand, name: prow.name + ' (복사)', option: prow.option,
            refractive_index: prow.refractive_index, price: prow.price, sale_price: prow.sale_price, active: prow.active,
            memo: prow.memo, image: prow.image || '', favorite: 0, created_at: ts2, updated_at: ts2, use_count: 0, last_used_at: null
          });
          await addPriceHistory(newPid, prow.price, prow.sale_price, '복제 등록');
          return { ok: true, product: rowToProduct(await getOne('products', newPid)) };
        }
        if (seg4 === 'toggle' && method === 'POST') {
          prow.active = prow.active ? 0 : 1; prow.updated_at = nowISO();
          await putObj('products', prow);
          return { ok: true, active: !!prow.active };
        }
        if (seg4 === 'favorite' && method === 'POST') {
          var val;
          if (Object.prototype.hasOwnProperty.call(body, 'favorite')) val = body.favorite ? 1 : 0;
          else val = prow.favorite ? 0 : 1;
          prow.favorite = val; prow.updated_at = nowISO();
          await putObj('products', prow);
          return { ok: true, favorite: !!val };
        }
        if (seg4 === 'use' && method === 'POST') {
          prow.use_count = (prow.use_count || 0) + 1; prow.last_used_at = nowISO();
          await putObj('products', prow);
          return { ok: true };
        }
      }
      if (parts.length === 2 && method === 'POST') {
        var cp2 = cleanProductPayload(body);
        var ts3 = nowISO();
        var pid2 = await addObj('products', Object.assign({}, cp2, { created_at: ts3, updated_at: ts3, use_count: 0, last_used_at: null }));
        await addPriceHistory(pid2, cp2.price, cp2.sale_price, '상품 등록');
        return { ok: true, product: rowToProduct(await getOne('products', pid2), true) };
      }
    }

    /* ---------------- customers ---------------- */
    if (seg2 === 'customers') {
      if (parts.length === 2 && method === 'GET') {
        var q = s(params.q);
        var pgn = Math.max(0, parseInt(params.page || '0', 10) || 0);
        var limc = Math.max(1, Math.min(40, parseInt(params.limit || '20', 10) || 20));
        var crows = await all('customers');
        if (q) {
          var ql = q.toLowerCase();
          crows = crows.filter(function (r) { return ['name', 'custom_number', 'phone', 'membership_no', 'email'].some(function (k) { return String(r[k] || '').toLowerCase().indexOf(ql) >= 0; }); });
        }
        crows.sort(function (a, b) { return cmpStr(b.updated_at, a.updated_at) || (b.id - a.id); });
        var rcounts = {};
        (await all('receipts')).forEach(function (r) { if (r.customer_id != null) rcounts[r.customer_id] = (rcounts[r.customer_id] || 0) + 1; });
        var citems = crows.slice(pgn * limc, (pgn + 1) * limc).map(function (r) { var d = rowToCustomer(r); d.receipt_count = rcounts[r.id] || 0; return d; });
        return { ok: true, items: citems, total: crows.length, has_more: (pgn + 1) * limc < crows.length };
      }
      if (seg3 === 'upsert' && method === 'POST') {
        var fields = { name: s(body.name), dob: s(body.dob), custom_number: s(body.custom_number), membership_no: s(body.membership_no), address: s(body.address), phone: s(body.phone), email: s(body.email), memo: s(body.memo) };
        if (!(fields.name || fields.phone || fields.custom_number || fields.membership_no)) fail('저장할 고객 정보가 없습니다.');
        var cidU = await customerUpsertCore(fields, body.id != null ? body.id : null);
        return { ok: true, customer: rowToCustomer(await getOne('customers', cidU)) };
      }
      if (parts.length === 2 && method === 'DELETE') {
        var nC = (await all('customers')).length;
        await clearStore('customers');
        return { ok: true, deleted: nC };
      }
      if (seg3 && /^\d+$/.test(seg3)) {
        var cid = parseInt(seg3, 10);
        var crow = await getOne('customers', cid);
        if (parts.length === 3 && method === 'PUT') {
          if (!crow) fail('Not Found', 404);
          var vals = {};
          ['name', 'dob', 'custom_number', 'membership_no', 'address', 'phone', 'email', 'memo'].forEach(function (k) {
            vals[k] = s(Object.prototype.hasOwnProperty.call(body, k) ? body[k] : crow[k]);
          });
          var cupd = Object.assign({}, crow, vals, { updated_at: nowISO() });
          await putObj('customers', cupd);
          return { ok: true, customer: rowToCustomer(cupd) };
        }
        if (parts.length === 3 && method === 'DELETE') {
          await delObj('customers', cid);
          return { ok: true };
        }
        if (seg4 === 'receipts' && method === 'GET') {
          var rrows = (await all('receipts')).filter(function (r) { return r.customer_id === cid; })
            .sort(function (a, b) { return b.id - a.id; }).slice(0, 30)
            .map(function (r) { return { id: r.id, date: r.date, customer_name: r.customer_name, total: r.total, qty: r.qty, item_count: r.item_count, created_at: r.created_at }; });
          return { ok: true, items: rrows };
        }
      }
    }

    /* ---------------- lens templates (custom Lens Information 문구) -------- */
    if (seg2 === 'lens-templates') {
      if (parts.length === 2 && method === 'GET') {
        var tplRows = await all('lens_templates');
        tplRows.sort(function (a, b) { return (a.id || 0) - (b.id || 0); });
        return { ok: true, items: tplRows.map(function (t) { return { id: t.id, title: t.title, body: t.body, created_at: t.created_at }; }) };
      }
      if (parts.length === 2 && method === 'POST') {
        var tplTitle = s(body.title).slice(0, 80);
        var tplBody = s(body.body).slice(0, 6000);
        if (!tplTitle) fail('문구 제목을 입력해 주세요.');
        if (!tplBody) fail('문구 내용을 먼저 입력해 주세요.');
        var tplTs = nowISO();
        var tplId = await addObj('lens_templates', { title: tplTitle, body: tplBody, created_at: tplTs });
        return { ok: true, item: { id: tplId, title: tplTitle, body: tplBody, created_at: tplTs } };
      }
      if (seg3 && /^\d+$/.test(seg3) && parts.length === 3 && method === 'DELETE') {
        var tplId2 = parseInt(seg3, 10);
        await delObj('lens_templates', tplId2);
        return { ok: true, deleted: tplId2 };
      }
    }

    /* ---------------- receipts ---------------- */
    if (seg2 === 'receipts') {
      if (parts.length === 2 && method === 'GET') {
        var rq = s(params.q);
        var rpg = Math.max(0, parseInt(params.page || '0', 10) || 0);
        var rlim = Math.max(1, Math.min(30, parseInt(params.limit || '15', 10) || 15));
        var allR = await all('receipts');
        if (rq) {
          var rql = rq.toLowerCase();
          allR = allR.filter(function (r) { return String(r.customer_name || '').toLowerCase().indexOf(rql) >= 0 || String(r.date || '').toLowerCase().indexOf(rql) >= 0 || String(r.id).indexOf(rql) >= 0; });
        }
        allR.sort(function (a, b) { return b.id - a.id; });
        var ritems = allR.slice(rpg * rlim, (rpg + 1) * rlim).map(function (r) {
          return { id: r.id, date: r.date, customer_name: r.customer_name, total: r.total, qty: r.qty, item_count: r.item_count, created_at: r.created_at, updated_at: r.updated_at };
        });
        return { ok: true, items: ritems, total: allR.length, has_more: (rpg + 1) * rlim < allR.length };
      }
      if (parts.length === 2 && method === 'POST') {
        var receipt = normalizeReceipt(body);
        var autosave = body.autosave_customer === undefined ? true : !!body.autosave_customer;
        var tsR = nowISO();
        var c = receipt.customer;
        var cidR = c.customer_id;
        if (autosave && (c.name || c.phone || c.custom_number || c.membership_no)) {
          var crowsAll = await all('customers'), cRow = null;
          if (cidR != null) cRow = crowsAll.filter(function (r) { return r.id === cidR; })[0] || null;
          if (!cRow && c.phone) cRow = crowsAll.filter(function (r) { return r.phone === c.phone; })[0] || null;
          if (!cRow && c.name && c.membership_no) cRow = crowsAll.filter(function (r) { return r.name === c.name && r.membership_no === c.membership_no; })[0] || null;
          if (cRow) {
            var updC = Object.assign({}, cRow, {
              name: c.name || cRow.name, dob: c.dob || cRow.dob, custom_number: c.custom_number || cRow.custom_number,
              membership_no: c.membership_no || cRow.membership_no, address: c.address || cRow.address,
              phone: c.phone || cRow.phone, email: c.email || cRow.email, updated_at: tsR
            });
            await putObj('customers', updC);
            cidR = cRow.id;
          } else {
            cidR = await addObj('customers', {
              name: c.name, dob: c.dob, custom_number: c.custom_number, membership_no: c.membership_no,
              address: c.address, phone: c.phone, email: c.email, memo: '', created_at: tsR, updated_at: tsR
            });
          }
        }
        receipt.customer.customer_id = cidR;
        var rid = body.id != null ? body.id : null;
        var payloadStr = JSON.stringify(receipt);
        if (rid != null) {
          var oldR = await getOne('receipts', rid);
          if (oldR) {
            Object.assign(oldR, {
              updated_at: tsR, date: receipt.date, customer_name: receipt.customer.name, customer_id: cidR,
              total: receipt.totals.total, qty: receipt.totals.qty, item_count: receipt.items.length, data: payloadStr
            });
            await putObj('receipts', oldR);
          } else {
            rid = await addObj('receipts', { created_at: tsR, updated_at: tsR, date: receipt.date, customer_name: receipt.customer.name, customer_id: cidR, total: receipt.totals.total, qty: receipt.totals.qty, item_count: receipt.items.length, data: payloadStr });
          }
        } else {
          rid = await addObj('receipts', { created_at: tsR, updated_at: tsR, date: receipt.date, customer_name: receipt.customer.name, customer_id: cidR, total: receipt.totals.total, qty: receipt.totals.qty, item_count: receipt.items.length, data: payloadStr });
        }
        receipt.id = rid;
        return { ok: true, id: rid, receipt: receipt };
      }
      if (seg3 && /^\d+$/.test(seg3)) {
        var rid2 = parseInt(seg3, 10);
        if (parts.length === 3 && method === 'GET') {
          var rrow = await getOne('receipts', rid2);
          if (!rrow) fail('Not Found', 404);
          var rdata = normalizeReceipt(JSON.parse(rrow.data));
          rdata.id = rrow.id; rdata.saved_at = rrow.updated_at; rdata.created_at = rrow.created_at;
          rdata.customer.customer_id = rrow.customer_id;
          return { ok: true, receipt: rdata };
        }
        if (parts.length === 3 && method === 'DELETE') {
          await delObj('receipts', rid2);
          return { ok: true };
        }
      }
    }
    fail('Not Found: ' + path, 404);
  }

  /* ====================================================================== */
  /* binary endpoints + fetch interceptor                                   */
  /* ====================================================================== */
  async function exportProductsResponse(fmt) {
    await ensureInit();
    var rows = (await all('products')).slice().sort(function (a, b) { return a.id - b.id; });
    var headers = ['상품코드', '구분', '브랜드', '상품명', '옵션', '굴절률', '가격', '판매가', '사용여부', '메모', '즐겨찾기', '등록일'];
    var dataRows = rows.map(function (r) {
      return [r.code || '', r.category || '', r.brand || '', r.name || '', r.option || '', r.refractive_index || '',
        r.price || 0, r.sale_price || 0, r.active ? '사용' : '미사용', r.memo || '', r.favorite ? 'Y' : '', String(r.created_at || '').slice(0, 10)];
    });
    var d = new Date(), stamp = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes());
    if ((fmt || 'csv').toLowerCase() === 'xlsx') {
      var blob = await buildProductsXlsx(headers, dataRows);
      return { blob: blob, fname: 'RX_PRODUCTS_' + stamp + '.xlsx' };
    }
    var lines = [headers.map(escCsv).join(',')];
    dataRows.forEach(function (dr) { lines.push(dr.map(escCsv).join(',')); });
    var csv = '\ufeff' + lines.join('\r\n') + '\r\n';
    return { blob: new Blob([csv], { type: 'text/csv; charset=utf-8' }), fname: 'RX_PRODUCTS_' + stamp + '.csv' };
  }

  function jsonResponse(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  function fileResponse(blob, fname) {
    return new Response(blob, { status: 200, headers: { 'Content-Type': blob.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(fname), 'Content-Disposition': 'attachment; filename="download' + (fname.lastIndexOf('.') >= 0 ? fname.slice(fname.lastIndexOf('.')) : '.bin') + '"; filename*=UTF-8\'\'' + encodeURIComponent(fname) } });
  }

  /* Returns a Response for any api/... call (JSON or binary) */
  async function fetchApi(method, url, bodyText) {
    var body = {};
    if (bodyText) { try { body = JSON.parse(bodyText); } catch (e) { body = {}; } }
    var qIdx = url.indexOf('?');
    var path = (qIdx >= 0 ? url.slice(0, qIdx) : url).replace(/^\/+/, '');
    var params = parseQuery(qIdx >= 0 ? url.slice(qIdx + 1) : '');
    try {
      if (path === 'api/receipts/excel' && method === 'POST') {
        var out = await buildReceiptXlsxBlob(body);
        return fileResponse(out.blob, out.fname);
      }
      if (path === 'api/receipts/pdf' && method === 'POST') {
        return jsonResponse({ ok: false, error: 'PDF는 브라우저에서 생성합니다.' }, 400);
      }
      if (path === 'api/products/export' && method === 'GET') {
        var ex = await locked(function () { return exportProductsResponse(params.format); });
        return fileResponse(ex.blob, ex.fname);
      }
      var im = /^api\/products\/(\d+)\/image$/.exec(path);
      if (im && method === 'GET') {
        await ensureInit();
        var pr = await getOne('products', parseInt(im[1], 10));
        if (!pr || !pr.image || pr.image.indexOf(',') < 0) return jsonResponse({ ok: false, error: 'Not Found' }, 404);
        var comma = pr.image.indexOf(',');
        var head = pr.image.slice(0, comma), b64 = pr.image.slice(comma + 1);
        var mimeMatch = /data:([^;]+);/.exec(head + ';');
        var mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        var bytes = base64ToBytes(b64);
        return new Response(new Blob([bytes], { type: mime }), { status: 200, headers: { 'Cache-Control': 'private, max-age=300' } });
      }
      var result = await locked(function () { return dispatch(method, url, body); });
      return jsonResponse(result, 200);
    } catch (e) {
      var status = (e && e.api) ? e.status : 500;
      var msg = (e && e.message) ? e.message : String(e);
      return jsonResponse({ ok: false, error: msg }, status);
    }
  }

  var origFetch = null;
  function installFetchInterceptor() {
    if (origFetch) return;
    origFetch = global.fetch ? global.fetch.bind(global) : null;
    global.fetch = function (input, init) {
      var url = '';
      if (typeof input === 'string') url = input;
      else if (input && input.url) url = input.url;
      var method = (init && init.method) || (input && input.method) || 'GET';
      if (/^\/?api\//.test(url)) {
        var bodyText = init && init.body ? String(init.body) : '';
        return fetchApi(String(method).toUpperCase(), url.replace(/^\/+/, ''), bodyText);
      }
      if (!origFetch) return Promise.reject(new Error('fetch를 사용할 수 없습니다.'));
      return origFetch(input, init);
    };
  }

  /* direct JSON helper (tests / debugging) */
  async function handle(method, url, body) {
    var r = await fetchApi(String(method || 'GET').toUpperCase(), String(url).replace(/^\/+/, ''), body === undefined ? '' : JSON.stringify(body));
    var ct = r.headers.get('Content-Type') || '';
    if (ct.indexOf('application/json') >= 0) {
      var j = await r.json();
      if (!r.ok || (j && j.ok === false)) throw new Error((j && j.error) || ('요청 실패 (' + r.status + ')'));
      return j;
    }
    return r;
  }
  async function resetAll() {
    await ensureInit();
    await clearStore('products'); await clearStore('price_history'); await clearStore('customers'); await clearStore('receipts');
    await clearStore('meta');
    initPromise = null;
    await ensureInit();
  }

  global.RXLocal = {
    handle: handle,
    fetchApi: fetchApi,
    loadScriptOnce: loadScriptOnce,
    ensureExcelTools: ensureExcelTools,
    buildReceiptXlsx: buildReceiptXlsxBlob,
    exportProducts: exportProductsResponse,
    normalizeReceipt: normalizeReceipt,
    resetAll: resetAll,
    installFetchInterceptor: installFetchInterceptor
  };
  installFetchInterceptor();
})(window);
