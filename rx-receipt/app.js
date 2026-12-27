/* RX Receipt — main app */
(function () {
  'use strict';

  /* ================================================================
   * constants & tiny helpers
   * ================================================================ */
  var CATS = ['Frame', 'Lens', 'Contact Lens', 'Accessory', 'Other'];
  var RX_FIELDS = ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'va', 'bc', 'dia'];
  /* Lens Information 견본 — 실제 매장 영수증 엑셀 6종의 A33 리치텍스트를 그대로 옮긴 목록.
     (임의 문구 없음 · 이 목록에 있는 멘트만 선택 가능) */
  var LENS_PRESETS = [
    { id: "prog-seeuv", label: "Progressive · SEE+UV Coating",
      text: "Progressive Lens\nCoating : SEE+UV Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-custom-ultrav", label: "Single Focus Customized · Ultra V",
      text: "Single Focus Customized Lens\nCoating : Ultra V ( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Customized Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : Ultra V",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "prog-uv", label: "Progressive · UV Coating",
      text: "Progressive Lens\nCoating : UV Coating  ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1},
        {t:"\n",sz:10,b:1},
        {t:"Coating : UV Coating",sz:14,b:1,c:"FF00B050"},
        {t:"  ",sz:10,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, Anti-Blue Ray )",sz:10.5,b:1},
        {t:"\n",sz:10,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-transitions", label: "Single Focus Transitions · SEE+UV",
      text: "Single Focus Transitons Lens     Transitions Color : Gray\nCoating : SEE+UV Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Transitons Lens",sz:26,b:1,u:1},
        {t:" ",sz:20,b:1},
        {t:"    ",sz:18,b:1},
        {t:"Transitions Color : Gray",sz:18,b:1,c:"FF00B0F0"},
        {t:"\n",sz:11,b:1},
        {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "prog-vg", label: "Progressive · VG Coating",
      text: "Progressive Lens\nCoating : VG Coating ( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-BlueRay )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Progressive Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : VG Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-BlueRay )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-personal-seeuv", label: "Single Focus Personalization · SEE+UV",
      text: "Single Focus Personalization Lens\nCoating : SEE+UV Coating  ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Personalization Lens",sz:24,b:1,u:1},
        {t:"\n",sz:10,b:1},
        {t:"Coating : SEE+UV Coating",sz:14,b:1,c:"FF00B050"},
        {t:"  ",sz:10,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10.5,b:1},
        {t:"\n",sz:10,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    /* ---- 2026-12-23 추가: 사용자 제공 영문 렌즈 멘트 6종 (콘택트 3종은 Coating 없음) ---- */
    { id: "myopia-dp", label: "Reduce Progression of Myopia · DP Coating",
      text: "Reduce Progression of Myopia Lens\nCoating : DP Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Reduce Progression of Myopia Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : DP Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "anti-fatigue-vgb", label: "Anti-Fatigue · VGB Coating",
      text: "Anti-Fatigue Lens\nCoating : VGB Coating ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Anti-Fatigue Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : VGB Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-sunglasses-ultrav", label: "Single Focus Customized Sunglasses · Ultra V",
      text: "Single Focus Customized Sunglasses Lens\nCoating : Ultra V ( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nWarning : Don’t place infront of an electric heater, Do not use chemical things",
      runs: [{t:"Single Focus Customized Sunglasses Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : Ultra V",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-Bacterial, Anti-Viral, Anti-UV, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:10.5,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-rgp", label: "RGP Hard Contact Lens",
      text: "RGP Hard Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"RGP Hard Contact Lens",sz:26,b:1,u:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"},
        {t:"\n",sz:14,b:1,c:"FFFF0000"},
        {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-multifocal", label: "Silicon hydrogel Multifocal Contact Lens",
      text: "Silicon hydrogel Multifocal Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Multifocal Contact Lens",sz:26,b:1,u:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"},
        {t:"\n",sz:14,b:1,c:"FFFF0000"},
        {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-toric", label: "Silicon hydrogel Toric Contact Lens",
      text: "Silicon hydrogel Toric Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Toric Contact Lens",sz:26,b:1,u:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"},
        {t:"\n",sz:14,b:1,c:"FFFF0000"},
        {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    /* ---- 2026-12-26 추가: 사용자 제공 렌즈 안내 이미지 3종 (ECC Coating / Perfect UV + Office Distance) ---- */
    { id: "sf-ecc", label: "Single Focus · ECC Coating",
      text: "Single Focus Lens\nCoating : ECC Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Single Focus Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : ECC Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    { id: "office-progressive-perfectuv", label: "Office Progressive · Perfect UV",
      text: "Office Progressive Lens\nCoating : Perfect UV ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )\nDistance : 40 cm ~ 80 cm\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Office Progressive Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : Perfect UV",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Distance : 40 cm ~ 80 cm",sz:14,b:1,c:"FF00B0F0"},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-reading-ecc", label: "Single Focus Reading · ECC Coating",
      text: "Single Focus Reading Lens\nCoating : ECC Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals",
      runs: [{t:"Single Focus Reading Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : ECC Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Anti-Blue Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place in front of an electric heater, Do not use chemicals",sz:14,b:1,c:"FFFF0000"}] },
    /* ---- 2026-12-27 추가: 사용자 제공 렌즈 안내 이미지 4종 (콘택트 2종 · NOBA 9 · SENSITY 2 GRAY) ---- */
    { id: "cl-silicone-function", label: "Silicon hydrogel Function Contact Lens",
      text: "Silicon hydrogel Function Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Function Contact Lens",sz:26,b:1,u:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"},
        {t:"\n",sz:14,b:1,c:"FFFF0000"},
        {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-noba9", label: "Single Focus · NOBA 9 Coating",
      text: "Single Focus Lens\nCoating : NOBA 9 Coating ( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue-Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals.",
      runs: [{t:"Single Focus Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"Coating : NOBA 9 Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective coating, Anti-Scratch, EP coating, Low Anti-Blue-Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place in front of an electric heater, Do not use chemicals.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "cl-silicone-hydrogel", label: "Silicon hydrogel Contact Lens",
      text: "Silicon hydrogel Contact Lens\nWarning : Always wash your contact lenses every day.\nDon't go to sleep wearing contact lenses.",
      runs: [{t:"Silicon hydrogel Contact Lens",sz:26,b:1,u:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Always wash your contact lenses every day.",sz:14,b:1,c:"FFFF0000"},
        {t:"\n",sz:14,b:1,c:"FFFF0000"},
        {t:"              Don't go to sleep wearing contact lenses.",sz:14,b:1,c:"FFFF0000"}] },
    { id: "sf-transitions-sensity2", label: "Single Focus Transitions · SENSITY 2 GRAY",
      text: "Single Focus Transitions Lens\nSENSITY 2 GRAY\nCoating : VG Coating ( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue-Ray )\nWarning : Don’t place in front of an electric heater, Do not use chemicals.",
      runs: [{t:"Single Focus Transitions Lens",sz:26,b:1,u:1},
        {t:"\n",sz:11,b:1},
        {t:"SENSITY 2 GRAY",sz:14,b:1,c:"FF00B0F0"},
        {t:"\n",sz:11,b:1},
        {t:"Coating : VG Coating",sz:14,b:1,c:"FF00B050"},
        {t:" ",sz:11,b:1,c:"FF00B050"},
        {t:"( Anti-UV coating, Anti-Reflective, Anti-Scratch, EP coating, Low Anti-Blue-Ray )",sz:11,b:1},
        {t:"\n",sz:14,b:1},
        {t:"Warning",sz:14,b:1,u:1,c:"FFFF0000"},
        {t:" : Don’t place in front of an electric heater, Do not use chemicals.",sz:14,b:1,c:"FFFF0000"}] }
  ];
  var DEFAULT_LENS_NOTE = LENS_PRESETS[0].text;
  /* 이메일·메시지 발송용 영문 멘트 (줄바꿈·빈 줄 그대로) */
  var EMAIL_MENTE_TEXT = "Dear Customer,\n\nGreetings from Davich Optical Myeongdong.\n\nPlease find attached the receipt you requested.\n\nKindly review the attached receipt at your convenience.\n\nThank you for your time.\n\nBest regards,\nDavich Optical Myeongdong Team";
  var customLensTemplates = [];   // 내 문구 (SQLite / IndexedDB 에 영구 저장)
  var lensNotesFilter = 'all';    // 📋 영문 멘트 탭 분류 칩
  var lensNotesCache = [];
  var LENS_COLORS = { 'FF00B050': '#00B050', 'FFFF0000': '#FF0000', 'FF00B0F0': '#00B0F0' };
  function normNote(v) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim(); }
  /* SPH/CYL 자동 포맷 (Enter/blur 시 적용)
     규칙:
     - 빈 문자열은 '' 유지, 0·00·-0·+0·0.0·PL·Plano → '0.00'
     - 명시적 부호(+/-)는 보존, 부호가 없으면 '-' (근시) 기본
     - 소수점이 있으면 2자리 소수로 (예: 2.0 → -2.00, +1.5 → +1.50, .25 → -0.25)
     - 소수점 없는 정수: 한 자리(1~9)는 디옵터 그대로(2 → -2.00),
       두 자리 이상(10 이상이거나 0으로 시작)은 1/100 (200 → -2.00, 75 → -0.75, 025 → -0.25, 1050 → -10.50)
     - 숫자로 해석할 수 없는 값은 깨뜨리지 않고 공백만 제거해 그대로 둔다 */
  function formatRxPower(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    // 전각 숫자·부호와 유니코드 마이너스 정규화 후 공백 제거
    s = s.replace(/[\uFF0B]/g, '+').replace(/[\uFF0D\u2212\u2010-\u2015]/g, '-')
         .replace(/[\uFF10-\uFF19]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
         .replace(/\s+/g, '');
    if (/^(pl|plano)$/i.test(s)) return '0.00';
    var m = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(s);
    if (!m) return s;
    var sign = m[1];
    var intPart = m[2] != null ? m[2] : '0';
    var fracPart = m[4] != null ? m[4] : (m[3] != null ? m[3] : null);
    var hasDot = (m[3] != null) || (m[4] != null);
    var num;
    if (hasDot) {
      num = parseFloat(intPart + '.' + (fracPart || '0'));
    } else {
      var n = parseInt(intPart, 10);
      if (n === 0) num = 0;
      else if (n < 10 && !/^0/.test(intPart)) num = n;
      else num = n / 100;
    }
    if (!isFinite(num) || num === 0) return '0.00';
    var outSign = (sign === '+') ? '+' : '-';
    var rounded = Math.round(Math.abs(num) * 100) / 100;
    return outSign + rounded.toFixed(2);
  }
  window.__rxFormatPower = formatRxPower;

  /* D.O.B 마스크: 숫자 8자리 → YYYY-MM-DD (입력 중에도 자연스럽게 단계별 포맷) */
  function formatDobValue(v) {
    var d = String(v == null ? '' : v).replace(/\D/g, '').slice(0, 8);
    if (!d) return '';
    if (d.length <= 4) return d;
    if (d.length <= 6) return d.slice(0, 4) + '-' + d.slice(4);
    return d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6);
  }
  function applyDobMask(el) {
    var rawVal = el.value;
    var pos = (typeof el.selectionStart === 'number') ? el.selectionStart : rawVal.length;
    var digitsBefore = rawVal.slice(0, pos).replace(/\D/g, '').length;
    var formatted = formatDobValue(rawVal);
    if (formatted !== rawVal) {
      el.value = formatted;
      var newPos = 0, seen = 0;
      while (newPos < formatted.length && seen < digitsBefore) {
        if (/\d/.test(formatted.charAt(newPos))) seen++;
        newPos++;
      }
      try { el.setSelectionRange(newPos, newPos); } catch (e) {}
    }
    return formatted;
  }
  function lensPresetOf(note) {
    var n = normNote(note);
    if (!n) return null;
    for (var j = 0; j < customLensTemplates.length; j++) {
      var c = customLensTemplates[j];
      if (normNote(c.body) === n) {
        var baseRuns = lensFallbackRuns(c.body);
        for (var k = 0; k < LENS_PRESETS.length; k++) if (normNote(LENS_PRESETS[k].text) === n) { baseRuns = LENS_PRESETS[k].runs; break; }
        return { id: 'tpl:' + c.id, label: c.title, text: c.body, runs: baseRuns, custom: true };
      }
    }
    for (var i = 0; i < LENS_PRESETS.length; i++) if (normNote(LENS_PRESETS[i].text) === n) return LENS_PRESETS[i];
    return null;
  }
  function lensFallbackRuns(note) {
    // 목록에 없는 직접 수정 문구도 원본과 같은 3단 서식(제목 밑줄 / Coating 초록 / Warning 빨강)으로 표시
    var lines = normNote(note).split('\n');
    var runs = [], warnCont = false;
    lines.forEach(function (ln, li) {
      if (li > 0) runs.push({ t: '\n', sz: 11 });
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
      // Warning 다음 줄(콘택트렌즈 "Don't go to sleep ...")은 같은 빨강·살짝 들여쓰기
      if (warnCont && ln) { runs.push({ t: '              ' + ln, sz: 14, b: 1, c: 'FFFF0000' }); return; }
      runs.push({ t: ln, sz: 11, b: 1 });
    });
    return runs;
  }
  function lensRuns(note) { var p = lensPresetOf(note); return p ? p.runs : lensFallbackRuns(note); }
  var LENS_CAT_FILTERS = [
    { key: 'all', label: '전체' },
    { key: 'contact', label: '콘택트' },
    { key: 'single', label: '싱글비전' },
    { key: 'progressive', label: '다초점' }
  ];
  var lensPresetFilter = 'all';   // 새 영수증 > 렌즈 정보 문구 선택 분류 칩
  function lensCatOfText(text) {
    var title = String(text || '').split('\n')[0] || '';
    if (/contact\s*lens/i.test(title)) return 'contact';
    if (/progressive|다초점/i.test(title)) return 'progressive';
    return 'single';
  }
  function lensPresetKind(p) { return lensCatOfText(p && p.text); }
  function lensColorCss(c) { return (c && LENS_COLORS[c]) ? LENS_COLORS[c] : '#000000'; }
  function lensNoteHTML(note) {
    var runs = lensRuns(note);
    var out = '<div class="ln-wrap">';
    runs.forEach(function (r) {
      var st = 'font-size:calc(var(--u)*' + (r.sz || 11) + ');';
      if (r.b) st += 'font-weight:800;';
      if (r.u) st += 'text-decoration:underline;text-underline-offset:calc(var(--u)*1.2);';
      st += 'color:' + lensColorCss(r.c) + ';';
      out += '<span class="ln-run" style="' + st + '">' + esc(r.t).replace(/\n/g, '<br>') + '</span>';
    });
    out += '</div>';
    return out;
  }
  var BRAND_ALIASES = {
    NIKON: ['니콘', 'NIKON'], HANMI: ['HANMI', '한미'], HOYA: ['HOYA', '호야'], ESSILOR: ['ESSILOR', '에실로'],
    ZEISS: ['ZEISS', '자이스'], BIBIEM: ['BIBIEM', '비비엠'], 'DARK SPECTER': ['DARK SPECTER', 'DARKSPECTER', '다크스펙터']
  };
  var PLACEHOLDER_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>';
  // 인쇄/PDF용 영수증 이미지는 data URL 로 둔다. origin 'null'(pickle-artifact://)에서 상대 경로
  // 이미지를 canvas 에 그리면 taint 되어 PDF(canvas.toDataURL) 생성이 실패하기 때문이다.
  var RX_IMG = (typeof self !== 'undefined' && self.__RX_RECEIPT_IMAGES) || {};
  var RECEIPT_LOGO_SRC = RX_IMG.logo || 'assets/logo.png';
  var RECEIPT_STAMP_SRC = RX_IMG.stamp || 'assets/company-info.png';

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  }
  function fmtNum(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return '₩' + fmtNum(n); }
  function catKey(c) { return c === 'Contact Lens' ? 'ContactLens' : c; }

  /* ---------- Lens sub-chips (싱글비전 / 누진 / 누진변색) + 회사·굴절률 필터 ----------
     DB category 는 'Lens' 그대로 두고, 조회 필터만 서브분류로 나눈다.
     누진 = 일반 누진 44종(BE5/BE7/BE9/BEK/BES, HOYA VD4~XD4, ESS 2FIT~5FIT)
     누진변색 = 변색 누진 56종(BE*T-, HOYA -SH-/-S2-, ESS -GS- / 이름·메모에 Transition·Sensity·변색) */
  var LENS_CHIP_SUB = { '싱글비전': 'single', '누진': 'progressive', '누진변색': 'progressive_photo', 'Lens (기타)': 'other' };
  var LENS_SUB_LABEL = { single: '싱글비전', progressive: '누진', progressive_photo: '누진변색', other: 'Lens (기타)' };
  var PR_CODE_RE = /^(BE[579KS]T?-|HOYA-(?:VD|HD|WD|XD)4(?:-(?:SH|S2))?-|ESS-[2-5]FIT(?:-GS)?-)/;
  var PR_PHOTO_CODE_RE = /^(BE[579KS]T-|HOYA-(?:VD|HD|WD|XD)4-(?:SH|S2)-|ESS-[2-5]FIT-GS-)/;
  function lensSubOfProd(it) {
    var c = String((it && it.code) || '').trim().toUpperCase();
    if (c.indexOf('SV-') === 0) return 'single';
    if (PR_PHOTO_CODE_RE.test(c)) return 'progressive_photo';
    if (PR_CODE_RE.test(c)) return 'progressive';
    var txt = String((it && it.name) || '') + ' ' + String((it && it.memo) || '');
    if (/BLACK\s*EDITION|누진|다초점|progressive|\bPAL\b|MIDAS|VARILUX/i.test(txt)) {
      return /transition|gens|sensity|변색/i.test(txt) ? 'progressive_photo' : 'progressive';
    }
    if (/단초점|싱글비전|비구면|여벌|BLUV|single\s*vision|single\s*focus/i.test(txt)) return 'single';
    return 'other';
  }
  /* ---------- 변색 렌즈 색상 (Transition / Transition GenS / Sensity hybrid / Sensity2) ---------- */
  var PHOTO_COLORS = ['GREY', 'BROWN', 'GREEN', 'BLUE', 'AMETHYST', 'AMBER', 'EMERALD', 'SAPPHIRE', 'RUBY'];
  function isPhotoLens(it) {
    if (!it) return false;
    var txt = [it.name, it.desc, it.memo, it.group].join(' ');
    return /transition|gens|sensity|변색/i.test(txt);
  }
  function photoColorList(sel) {
    var cur = String(sel || '').trim();
    var list = PHOTO_COLORS.slice();
    if (cur && !list.some(function (c) { return c.toLowerCase() === cur.toLowerCase(); })) list.push(cur);
    return list;
  }
  function photoColorOptionsHTML(sel) {
    var cur = String(sel || '').trim();
    var html = '<option value="">선택 안 함</option>';
    photoColorList(cur).forEach(function (c) {
      var on = cur && c.toLowerCase() === cur.toLowerCase();
      html += '<option value="' + esc(c) + '"' + (on ? ' selected' : '') + '>' + esc(c) + '</option>';
    });
    html += '<option value="__custom">직접 입력…</option>';
    return html;
  }
  function descWithPhotoColor(base, color) {
    var b = String(base || '').trim(), c = String(color || '').trim();
    return c ? (b + ' ' + c).trim() : b;
  }
  function catLabel(it) {
    if (it && it.category === 'Lens') return LENS_SUB_LABEL[lensSubOfProd(it)] || 'Lens (기타)';
    return (it && it.category) || 'Other';
  }
  function normBrandKey(b) {
    var t = String(b == null ? '' : b).replace(/\s+/g, ' ').trim();
    return t ? t.toLowerCase() : '__none__';
  }
  function normRefrVal(v) {
    var t = String(v == null ? '' : v).replace(',', '.').replace(/\s+/g, '');
    if (!t) return '';
    var m = /^(\d)(\d{2})$/.exec(t); if (m) return m[1] + '.' + m[2];
    m = /^(\d)\.(\d)$/.exec(t); if (m) return m[1] + '.' + m[2] + '0';
    return t;
  }
  function refrNum(v) { var f = parseFloat(v); return isNaN(f) ? 9999 : f; }
  function lensChipList(facets) {
    var lt = (facets && facets.lens_totals) || {};
    var list = ['Frame', '싱글비전', '누진', '누진변색'];
    if ((lt.other || 0) > 0) list.push('Lens (기타)');
    list.push('Contact Lens', 'Accessory', 'Other');
    return list;
  }
  function catChipCount(facets, c) {
    if (!facets) return 0;
    if (c === '') return facets.total || 0;
    if (LENS_CHIP_SUB[c]) return ((facets.lens_totals || {})[LENS_CHIP_SUB[c]] || 0);
    return (facets.categories || {})[c] || 0;
  }
  function prodFilterQuery(st) {
    var parts = [];
    if (LENS_CHIP_SUB[st.category]) {
      parts.push('category=Lens');
      parts.push('lens=' + encodeURIComponent(LENS_CHIP_SUB[st.category]));
    } else if (st.category) {
      parts.push('category=' + encodeURIComponent(st.category));
    } else {
      parts.push('category=');
    }
    if (st.category === 'Contact Lens' && st.clsub) parts.push('clsub=' + encodeURIComponent(st.clsub));
    if (st.brand) parts.push('brand=' + encodeURIComponent(st.brand));
    if (st.refr && LENS_CHIP_SUB[st.category]) parts.push('refr=' + encodeURIComponent(st.refr));
    return parts.join('&');
  }
  function lensChipState(facets, sub, brandKey, refrVal) {
    var lf = (facets && facets.lens_facets) || [];
    var bmap = {}, rmapAll = {};
    lf.forEach(function (f) {
      if (f.sub !== sub) return;
      var bk = normBrandKey(f.brand);
      var rv = normRefrVal(f.refr);
      var e = bmap[bk];
      if (!e) { e = bmap[bk] = { key: bk, count: 0, labels: {}, refrs: {} }; }
      e.count += f.count;
      var lbl = String(f.brand == null ? '' : f.brand).replace(/\s+/g, ' ').trim();
      if (lbl) e.labels[lbl] = (e.labels[lbl] || 0) + f.count;
      e.refrs[rv] = (e.refrs[rv] || 0) + f.count;
      rmapAll[rv] = (rmapAll[rv] || 0) + f.count;
    });
    var brands = Object.keys(bmap).map(function (k) {
      var e = bmap[k];
      var label = '브랜드 없음';
      if (k !== '__none__') {
        var best = '', bestN = -1;
        Object.keys(e.labels).forEach(function (l) {
          if (e.labels[l] > bestN || (e.labels[l] === bestN && l < best)) { best = l; bestN = e.labels[l]; }
        });
        label = best || k;
      }
      return { value: k, label: label, count: e.count, on: !!brandKey && brandKey === k };
    }).sort(function (a, b) {
      if (a.value === '__none__') return 1;
      if (b.value === '__none__') return -1;
      return a.label.localeCompare(b.label, 'ko', { sensitivity: 'base' });
    });
    var rsrc = (brandKey && bmap[brandKey]) ? bmap[brandKey].refrs : rmapAll;
    var refrs = Object.keys(rsrc).sort(function (a, b) { return refrNum(a) - refrNum(b); }).map(function (rv) {
      return { value: rv, label: rv || '굴절률 없음', count: rsrc[rv], on: !!refrVal && refrVal === rv };
    });
    return { brands: brands, refrs: refrs };
  }
  function brandChipsHTML(brands, brandKey, brandAttr) {
    return '<button type="button" class="chip' + (!brandKey ? ' on' : '') + '" ' + brandAttr + '="">전체</button>' +
      brands.map(function (b) {
        return '<button type="button" class="chip' + (b.on ? ' on' : '') + '" ' + brandAttr + '="' + esc(b.value) + '">' + esc(b.label) + ' <span class="faint">' + b.count + '</span></button>';
      }).join('');
  }
  function subChipsHTML(cs, brandKey, refrVal, brandAttr, refrAttr) {
    var bh = brandChipsHTML(cs.brands, brandKey, brandAttr);
    var rh = '<button type="button" class="chip' + (!refrVal ? ' on' : '') + '" ' + refrAttr + '="">전체</button>' +
      cs.refrs.map(function (r) {
        return '<button type="button" class="chip' + (r.on ? ' on' : '') + '" ' + refrAttr + '="' + esc(r.value) + '">' + esc(r.label) + ' <span class="faint">' + r.count + '</span></button>';
      }).join('');
    return { brand: bh, refr: rh };
  }
  /* Contact Lens(투명/컬러) 회사 칩 */
  function clBrandState(facets, clsub, brandKey) {
    var cf = (facets && facets.cl_facets) || [];
    var bmap = {};
    cf.forEach(function (f) {
      if (clsub && f.sub !== clsub) return;
      var bk = normBrandKey(f.brand);
      var e = bmap[bk];
      if (!e) { e = bmap[bk] = { key: bk, count: 0, labels: {} }; }
      e.count += f.count;
      var lbl = String(f.brand == null ? '' : f.brand).replace(/\s+/g, ' ').trim();
      if (lbl) e.labels[lbl] = (e.labels[lbl] || 0) + f.count;
    });
    var brands = Object.keys(bmap).map(function (k) {
      var e = bmap[k];
      var label = '브랜드 없음';
      if (k !== '__none__') {
        var best = '', bestN = -1;
        Object.keys(e.labels).forEach(function (l) {
          if (e.labels[l] > bestN || (e.labels[l] === bestN && l < best)) { best = l; bestN = e.labels[l]; }
        });
        label = best || k;
      }
      return { value: k, label: label, count: e.count, on: !!brandKey && brandKey === k };
    }).sort(function (a, b) {
      if (a.value === '__none__') return 1;
      if (b.value === '__none__') return -1;
      return a.label.localeCompare(b.label, 'ko', { sensitivity: 'base' });
    });
    return { brands: brands };
  }
  function clTypeChipsHTML(facets, clsub) {
    var t = (facets && facets.cl_totals) || {};
    var all = (t.clear || 0) + (t.color || 0) + (t.other || 0);
    var h = '<button type="button" class="chip' + (!clsub ? ' on' : '') + '" data-cchip="">전체 <span class="faint">' + all + '</span></button>' +
      '<button type="button" class="chip' + (clsub === 'clear' ? ' on' : '') + '" data-cchip="clear">투명 <span class="faint">' + (t.clear || 0) + '</span></button>' +
      '<button type="button" class="chip' + (clsub === 'color' ? ' on' : '') + '" data-cchip="color">컬러 <span class="faint">' + (t.color || 0) + '</span></button>';
    if (t.other) h += '<button type="button" class="chip' + (clsub === 'other' ? ' on' : '') + '" data-cchip="other">기타 <span class="faint">' + t.other + '</span></button>';
    return h;
  }
  function resetClBrandIfMissing(facets, clsub, brandKey) {
    if (!brandKey) return brandKey;
    var cs = clBrandState(facets, clsub, '');
    var ok = cs.brands.some(function (b) { return b.value === brandKey; });
    return ok ? brandKey : '';
  }
  function resetRefrIfMissing(facets, category, brandKey, refrVal) {
    var sub = LENS_CHIP_SUB[category];
    if (!sub || !refrVal) return refrVal;
    var cs = lensChipState(facets, sub, brandKey, '');
    var ok = cs.refrs.some(function (r) { return r.value === refrVal; });
    return ok ? refrVal : '';
  }

  function descOf(it) {
    var brand = String(it.brand || '').trim();
    var name = String(it.name || '').trim();
    var opt = String(it.option || '').trim();
    var base;
    if (!brand) base = name;
    else {
      var low = name.toLowerCase();
      var aliases = [brand.toLowerCase()].concat((BRAND_ALIASES[brand.toUpperCase()] || []).map(function (x) { return x.toLowerCase(); }));
      base = aliases.some(function (a) { return a && low.indexOf(a) >= 0; }) ? name : (brand + ' - ' + name).trim();
    }
    if (opt && base.toLowerCase().indexOf(opt.toLowerCase()) < 0) base = (base + ' ' + opt).trim();
    return base;
  }

  function toast(msg, isErr, ms) {
    var root = $('toastRoot');
    var d = document.createElement('div');
    d.className = 'toast' + (isErr ? ' err' : '');
    d.textContent = msg;
    root.appendChild(d);
    setTimeout(function () { d.remove(); }, ms || (isErr ? 3600 : 2400));
  }

  async function api(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET' };
    if (opts.body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(opts.body);
    }
    var res = await fetch(path, init);
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || (data && data.ok === false)) {
      throw new Error((data && data.error) || ('요청 실패 (' + res.status + ')'));
    }
    return data || {};
  }

  function setVal(id, v) {
    var el = $(id);
    if (!el) return;
    if (el.value !== (v == null ? '' : v)) el.value = v == null ? '' : v;
  }

  /* ================================================================
   * client state — current receipt
   * ================================================================ */
  function emptyRx() { return { sph: '', cyl: '', axis: '', far_pd: '', add: '', near_pd: '', prism: '', va: '', bc: '', dia: '' }; }
  function emptyCustomer() {
    return { customer_id: null, name: '', dob: '', custom_number: '', membership_no: '', address: '', person_in_charge: '', phone: '', email: '' };
  }
  function emptyReceipt() {
    return {
      id: null, date: todayISO(), customer: emptyCustomer(),
      prescription: { r: emptyRx(), l: emptyRx() },
      lens_note: (window.initialData && window.initialData.default_lens_note) || DEFAULT_LENS_NOTE,
      items: []
    };
  }
  var S = { receipt: emptyReceipt(), savedId: null, dirty: false, autosaveCust: true, dlUrl: null };

  function calcTotals() {
    var qty = 0, total = 0;
    S.receipt.items.forEach(function (it) {
      var q = Math.max(1, parseInt(it.qty, 10) || 1);
      var p = Math.max(0, parseInt(it.price, 10) || 0);
      qty += q; total += q * p;
    });
    return { qty: qty, total: total };
  }

  function receiptPayload() {
    var r = S.receipt;
    return {
      id: r.id || null,
      date: r.date || todayISO(),
      customer: Object.assign({}, r.customer, { customer_id: r.customer.customer_id || null }),
      prescription: r.prescription,
      lens_note: r.lens_note,
      items: r.items.map(function (it) {
        return {
          product_id: it.product_id || null, category: it.category || 'Other', code: it.code || '', brand: it.brand || '',
          name: it.name || '', option: it.option || '', refractive_index: it.refractive_index || '',
          desc: it.desc || descOf(it), eye: it.eye || '', remark: it.remark || '', photo_color: it.photo_color || '',
          qty: Math.max(1, parseInt(it.qty, 10) || 1), price: Math.max(0, parseInt(it.price, 10) || 0)
        };
      }),
      autosave_customer: !!S.autosaveCust
    };
  }

  function rxErrorText() {
    var msgs = [];
    ['r', 'l'].forEach(function (eye) {
      var v = String(S.receipt.prescription[eye].axis || '').trim();
      if (v !== '') {
        var n = Number(v);
        if (!/^\d{1,3}$/.test(v) || !(n >= 0 && n <= 180)) {
          msgs.push((eye === 'r' ? 'O.D' : 'O.S') + ' AXIS는 0~180 사이의 정수여야 합니다.');
        }
      }
    });
    return msgs.join(' ');
  }
  function renderRxErrors() {
    var el = $('rxError');
    if (!el) return;
    var msg = rxErrorText();
    el.textContent = msg;
    ['r', 'l'].forEach(function (eye) {
      var inp = $('rx-' + eye + '-axis');
      if (!inp) return;
      var v = String(inp.value || '').trim();
      var bad = v !== '' && (!/^\d{1,3}$/.test(v) || !(Number(v) >= 0 && Number(v) <= 180));
      inp.classList.toggle('invalid', bad);
    });
  }

  function updateSaveState() {
    var txt;
    if (S.savedId) txt = '저장 #' + S.savedId + (S.dirty ? ' · 수정됨' : ' · 저장됨');
    else txt = S.dirty ? '새 영수증 · 미저장' : '새 영수증';
    var a = $('saveState'); if (a) a.textContent = txt;
    var b = $('saleChip'); if (b) b.textContent = txt;
  }
  function markDirty(v) {
    S.dirty = v === undefined ? true : !!v;
    updateSaveState();
  }

  /* ================================================================
   * receipt preview HTML (mirrors the original Excel template)
   * ================================================================ */
  var COLS = '<colgroup><col style="width:10.4545%"><col style="width:10.4545%"><col style="width:9.7727%"><col style="width:9.7727%"><col style="width:9.7727%"><col style="width:10.4545%"><col style="width:10.4545%"><col style="width:14.4318%"><col style="width:14.4318%"></colgroup>';

  function buildReceiptHTML(r) {
    var c = r.customer || {};
    var rx = r.prescription || { r: emptyRx(), l: emptyRx() };
    var items = r.items || [];
    var totals = { qty: 0, total: 0 };
    items.forEach(function (it) { var q = parseInt(it.qty, 10) || 1; var p = parseInt(it.price, 10) || 0; totals.qty += q; totals.total += q * p; });

    function td(txt, cls, span) { return '<td' + (span ? ' colspan="' + span + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + txt + '</td>'; }
    function tr(h, html) { return '<tr style="height:calc(var(--u)*' + h + ')">' + html + '</tr>'; }

    var h = '';
    h += '<div class="rt-head">' +
      '<img class="rt-logo" src="' + RECEIPT_LOGO_SRC + '" alt="">' +
      '<img class="rt-stamp" src="' + RECEIPT_STAMP_SRC + '" alt="">' +
      '<div class="rt-store">Myeong-Dong Store</div>' +
      '<div class="rt-tel"><span class="lbl">Tel</span><span>+82-2-752-1074</span></div>' +
      '<div class="rt-fax"><span class="lbl">Fax</span><span>+82-2-752-1096</span></div>' +
      '<div class="rt-addr">Dongam B/D, 25-13, Chungmuro-1ga Jung-Gu, Seoul, KOREA</div>' +
      '<div class="rt-title">Rx ( Prescription ) RECEIPT</div>' +
      '</div>';

    // Customer Information — 원본 서식처럼 Date / D.O.B · Name / Custom Number 2줄만 (The person in charge 없음)
    h += '<table class="rt">' + COLS;
    h += tr('20.25', td('Customer Information', 'b-med bar-dark', 4) + td('', 'b-none', 5));
    h += tr('24', td('Date', 'b-med', 2) + td(esc(r.date || ''), '', 3) + td('D.O.B', '', 2) + td(esc(c.dob || ''), '', 2));
    h += tr('24', td('Name', '', 2) + td(esc(c.name || ''), '', 3) + td('Custom Number', '', 2) + td(esc(c.custom_number || ''), '', 2));
    h += '</table>';

    h += '<div class="rt-space"></div>';

    // Glasses Prescription — 원본처럼 헤더 아래 O.D / O.S 두 줄만 (중복 R/L 블록 없음)
    h += '<table class="rt">' + COLS;
    h += tr('24', td('Glasses Prescription', 'b-med bar-blue', 4) + td('', 'b-none', 5));
    h += tr('26.25', ['', 'SPH', 'CYL', 'AXIS', 'FAR PD', 'ADD', 'NEAR PD', 'Prism', 'VA'].map(function (t) { return td(esc(t), 'rxhead'); }).join(''));
    var rv = rx.r || emptyRx(), lv = rx.l || emptyRx();
    function rxRow2(label, e) {
      return tr('24', td(label, 'rxval-b') + td(esc(e.sph || ''), 'rxval-b') + td(esc(e.cyl || ''), 'rxval-b') + td(esc(e.axis || ''), 'rxval-b') +
        td(esc(e.far_pd || ''), 'rxval-b') + td(esc(e.add || ''), 'rxval-b') + td(esc(e.near_pd || ''), 'rxval-b') +
        td(esc(e.prism || ''), 'rxval-b') + td(esc(e.va || ''), 'rxval-b'));
    }
    h += rxRow2('O.D', rv);
    h += rxRow2('O.S', lv);
    // Lens information (rows 33-34 merged) — 선택한 견본의 리치텍스트(제목 밑줄·Coating 초록·Warning 빨강)
    h += tr('146.25', '<td colspan="9" class="b-med lens-note" style="border-top:none">' + lensNoteHTML(r.lens_note || '') + '</td>');
    // Purchase List header row
    h += tr('24', td('Purchase List', 'b-med bar-green', 2) + '<td colspan="7" class="b-med" style="border-left:none">' + '</td>');
    // 연속으로 같은 카테고리(Frame/Lens)는 원본처럼 A열을 rowspan 으로 합쳐 한 번만 표시
    for (var ii = 0; ii < items.length;) {
      var jj = ii;
      while (jj + 1 < items.length && (items[jj + 1].category || 'Other') === (items[ii].category || 'Other')) jj++;
      var span = jj - ii + 1;
      for (var kk = ii; kk <= jj; kk++) {
        var it = items[kk];
        var desc = (it.eye ? (it.eye + ' : ') : '') + (it.desc || descOf(it));
        var rowHtml = (kk === ii ? '<td' + (span > 1 ? ' rowspan="' + span + '"' : '') + ' class="cat-cell">' + esc(it.category || 'Other') + '</td>' : '') +
          td('&nbsp;&nbsp;' + esc(desc), 'item-desc', 5) + td(String(parseInt(it.qty, 10) || 1), 'center-11') + td(esc(won(it.price || 0)), 'num', 2);
        h += tr('18', rowHtml);
      }
      ii = jj + 1;
    }
    h += tr('24', td('', 'b-none', 6) + td('TOTAL', 'b-med tot') + td(esc(won(totals.total)), 'b-med tot-amt', 2));
    h += tr('45', '<td colspan="9" class="b-med" style="border-top:none"></td>');
    h += '</table>';
    return h;
  }

  var previewEl, printEl;
  function fitReceipt() {
    if (!previewEl) return;
    var w = previewEl.clientWidth;
    if (w > 0) previewEl.style.setProperty('--u', (w / 611.25) + 'px');
  }
  function updatePreview() {
    if (!previewEl) return;
    var html = buildReceiptHTML(S.receipt);
    previewEl.innerHTML = html;
    if (printEl) printEl.innerHTML = html;
    fitReceipt();
  }

  /* ================================================================
   * sale form
   * ================================================================ */
  function productToItem(p, photoColor) {
    var base = (p.sale_price != null && p.sale_price !== '') ? Number(p.sale_price) : Number(p.price || 0);
    var pc = isPhotoLens(p) ? String(photoColor || '').trim() : '';
    var desc = descOf(p);
    if (pc) desc = descWithPhotoColor(desc, pc);
    return {
      key: uid(), product_id: p.id || null, category: p.category || 'Other', code: p.code || '', brand: p.brand || '',
      name: p.name || '', option: p.option || '', refractive_index: p.refractive_index || '', photo_color: pc,
      desc: desc, eye: '', remark: '', qty: 1, price: base, base_price: base
    };
  }
  function findLensItem(eye) {
    return S.receipt.items.find(function (it) { return it.category === 'Lens' && it.eye === eye; }) || null;
  }
  /* ---------- 프레임(Frame) 직접 입력 카드 ↔ 구매 상품 전용 행 ---------- */
  function findFrameInputItem() {
    return S.receipt.items.find(function (it) { return it.source === 'frame_input'; }) || null;
  }
  function clearFrameInputs() {
    var n = $('fFrameName'), p = $('fFramePrice');
    if (n) n.value = '';
    if (p) p.value = '';
  }
  function setFrameInputsFromItem() {
    var n = $('fFrameName'), p = $('fFramePrice');
    if (!n || !p) return;
    var it = findFrameInputItem();
    n.value = it ? (it.name || '') : '';
    var pr = it ? (parseInt(it.price, 10) || 0) : 0;
    p.value = pr ? fmtNum(pr) : '';
  }
  function onFrameInput() {
    var nameEl = $('fFrameName'), priceEl = $('fFramePrice');
    if (!nameEl || !priceEl) return;
    var name = nameEl.value.trim();
    var price = Math.max(0, parseInt(String(priceEl.value).replace(/\D/g, ''), 10) || 0);
    var existing = findFrameInputItem();
    var hasAny = !!(name || price > 0);
    if (!hasAny) {
      if (existing) {
        var ix = S.receipt.items.indexOf(existing);
        if (ix >= 0) S.receipt.items.splice(ix, 1);
        renderItems(); updatePreview(); markDirty();
      }
      return;
    }
    if (existing) {
      existing.category = 'Frame';
      existing.name = name;
      existing.desc = name || '프레임';
      existing.price = price;
    } else {
      S.receipt.items.push({
        key: uid(), source: 'frame_input', product_id: null, category: 'Frame', code: '', brand: '',
        name: name, option: '', refractive_index: '', desc: name || '프레임', eye: '', remark: '',
        qty: 1, price: price, base_price: null
      });
    }
    renderItems(); updatePreview(); markDirty();
  }

  function slotHTML(eye) {
    var it = findLensItem(eye);
    var label = eye === 'R' ? 'O.D (우안) 렌즈' : 'O.S (좌안) 렌즈';
    if (!it) {
      return '<div class="slot-head"><span>' + label + '</span></div>' +
        '<div class="slot-empty">선택된 렌즈가 없습니다</div>' +
        '<div class="slot-actions"><button type="button" class="btn small" data-slot-pick="' + eye + '">렌즈 선택</button></div>';
    }
    return '<div class="slot-head"><span>' + label + '</span><span class="muted">' + esc(it.eye) + '</span></div>' +
      '<div class="slot-desc">' + esc(it.desc) + '</div>' +
      '<div class="slot-price">' + esc(won(it.price)) + '</div>' +
      '<div class="slot-actions"><button type="button" class="btn small" data-slot-pick="' + eye + '">변경</button>' +
      '<button type="button" class="btn small danger" data-slot-del="' + eye + '">제거</button></div>';
  }
  function renderSlots() {
    var r = $('slotR'), l = $('slotL');
    if (r) r.innerHTML = slotHTML('R');
    if (l) l.innerHTML = slotHTML('L');
  }

  function itemCardHTML(it, idx) {
    var changed = it.base_price != null && Number(it.price) !== Number(it.base_price);
    var eyeSel = '<select data-field="eye">' +
      '<option value=""' + (!it.eye ? ' selected' : '') + '>없음</option>' +
      '<option value="R"' + (it.eye === 'R' ? ' selected' : '') + '>O.D (우안)</option>' +
      '<option value="L"' + (it.eye === 'L' ? ' selected' : '') + '>O.S (좌안)</option></select>';
    var meta = [];
    if (it.code) meta.push('코드 ' + esc(it.code));
    if (it.option) meta.push('옵션 ' + esc(it.option));
    if (it.refractive_index) meta.push('R.I ' + esc(it.refractive_index));
    if (it.product_id) meta.push('상품 #' + it.product_id);
    if (it.source === 'frame_input') meta.push('프레임 직접 입력');
    return '<div class="item-card" data-key="' + it.key + '">' +
      '<div class="item-no">' + pad(idx + 1, 3) + '</div>' +
      '<div>' +
        '<div class="item-top"><span class="cat cat-' + catKey(it.category) + '">' + esc(it.category) + '</span>' +
          '<span class="item-desc">' + (it.eye ? '<b>' + esc(it.eye) + ' :</b> ' : '') + esc(it.desc || descOf(it)) + '</span></div>' +
        '<div class="item-meta">' + (meta.join(' · ') || '직접 입력 상품') + '</div>' +
        '<div class="item-controls">' +
          '<label>R/L ' + eyeSel + '</label>' +
          (isPhotoLens(it) ? '<label>변색 색상 <select data-field="photo_color" aria-label="변색 색상">' + photoColorOptionsHTML(it.photo_color) + '</select></label>' : '') +
          '<div class="stepper"><button type="button" data-step="-1" aria-label="수량 감소">−</button>' +
          '<input class="qty" type="number" min="1" inputmode="numeric" data-field="qty" value="' + (parseInt(it.qty, 10) || 1) + '" aria-label="수량">' +
          '<button type="button" data-step="1" aria-label="수량 증가">＋</button></div>' +
          '<label>판매가 <input class="price" type="text" inputmode="numeric" data-field="price" value="' + esc(fmtNum(it.price)) + '" aria-label="판매가"></label>' +
          '<label class="remark">비고 <input type="text" data-field="remark" value="' + esc(it.remark || '') + '" aria-label="비고"></label>' +
          '<span class="item-amount">' + esc(won((parseInt(it.price, 10) || 0) * (parseInt(it.qty, 10) || 1))) + '</span>' +
          '<button type="button" class="item-del" data-del="1">삭제</button>' +
        '</div>' +
        (changed ? '<div class="price-changed">DB 기본 판매가 ' + esc(won(it.base_price)) + ' → 이번 영수증만 ' + esc(won(it.price)) + ' (상품 DB 기본가 미변경)</div>' : '') +
      '</div>' +
    '</div>';
  }

  function renderItems() {
    var list = $('itemList');
    if (!list) return;
    if (!S.receipt.items.length) {
      list.innerHTML = '<div class="item-empty">아직 상품이 없습니다.<br>[＋ 상품 추가]를 눌러 상품 DB에서 선택하세요.</div>';
    } else {
      list.innerHTML = S.receipt.items.map(itemCardHTML).join('');
    }
    updateTotals();
  }
  function updateTotals() {
    var t = calcTotals();
    var q = $('totalQty'), a = $('totalAmount');
    if (q) q.textContent = String(t.qty);
    if (a) a.textContent = won(t.total);
  }
  function updateItemAmount(card, it) {
    var amt = card.querySelector('.item-amount');
    if (amt) amt.textContent = won((parseInt(it.price, 10) || 0) * (parseInt(it.qty, 10) || 1));
  }

  function lensPresetMatchesFilter(cat) {
    return lensPresetFilter === 'all' || cat === lensPresetFilter;
  }
  function visibleLensPresets() {
    return LENS_PRESETS.filter(function (p) { return lensPresetMatchesFilter(lensPresetKind(p)); });
  }
  function visibleCustomTemplates() {
    return customLensTemplates.filter(function (t) { return lensPresetMatchesFilter(lensCatOfText(t.body)); });
  }
  function renderLensCatChips() {
    var el = $('lensCatChips'); if (!el) return;
    var counts = { all: 0, contact: 0, single: 0, progressive: 0 };
    LENS_PRESETS.forEach(function (p) { var c = lensPresetKind(p); counts[c] = (counts[c] || 0) + 1; counts.all++; });
    customLensTemplates.forEach(function (t) { var c = lensCatOfText(t.body); counts[c] = (counts[c] || 0) + 1; counts.all++; });
    el.innerHTML = LENS_CAT_FILTERS.map(function (f) {
      return '<button type="button" class="chip' + (lensPresetFilter === f.key ? ' on' : '') + '" data-lens-cat="' + f.key + '">' + esc(f.label) + ' <span class="faint">' + counts[f.key] + '</span></button>';
    }).join('');
  }
  function renderLensPresetOptions() {
    var sel = $('fLensPreset'); if (!sel) return;
    renderLensCatChips();
    var presets = visibleLensPresets();
    var opts = '';
    if (presets.length) {
      opts += '<optgroup label="매장 견본 ' + presets.length + '종">' + presets.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.label) + '</option>'; }).join('') + '</optgroup>';
    }
    var customs = visibleCustomTemplates();
    if (customs.length) {
      opts += '<optgroup label="내 문구">' + customs.map(function (t) {
        return '<option value="tpl:' + t.id + '">' + esc(t.title) + '</option>';
      }).join('') + '</optgroup>';
    }
    opts += '<option value="__custom">직접 입력 (빈 칸)</option>';
    sel.innerHTML = opts;
  }
  function syncLensTplDeleteBtn() {
    var btn = $('btnLensTplDel'); if (!btn) return;
    var p = lensPresetOf(S.receipt.lens_note);
    var isCustom = !!(p && p.custom);
    btn.hidden = !isCustom;
    btn.dataset.tplId = isCustom ? String(p.id).slice(4) : '';
  }
  function syncLensPresetSelect() {
    var sel = $('fLensPreset'); if (!sel) return;
    renderLensPresetOptions();
    var p = lensPresetOf(S.receipt.lens_note);
    if (p) {
      var cat = p.custom ? lensCatOfText(p.text) : lensPresetKind(p);
      sel.value = lensPresetMatchesFilter(cat) ? p.id : '';
    } else {
      sel.value = '__custom';
    }
    if (sel.value === '') sel.selectedIndex = -1;
    syncLensTplDeleteBtn();
  }

  /* ---------- 📋 영문 멘트 탭 (복사·붙여넣기 전용) ---------- */
  var LENS_NOTE_FILTERS = [
    { key: 'all', label: '전체' },
    { key: 'contact', label: '콘택트' },
    { key: 'single', label: '싱글비전' },
    { key: 'progressive', label: '다초점' },
    { key: 'custom', label: '내 문구' },
    { key: 'email', label: '이메일멘트' }
  ];
  function lensNoteCards() {
    var titleCount = {};
    LENS_PRESETS.forEach(function (p) {
      var first = normNote(p.text).split('\n')[0] || p.label;
      titleCount[first] = (titleCount[first] || 0) + 1;
    });
    var arr = LENS_PRESETS.map(function (p) {
      var first = normNote(p.text).split('\n')[0] || p.label;
      return { key: p.id, title: titleCount[first] > 1 ? p.label : first, kind: lensPresetKind(p), text: p.text, apply: p.id };
    });
    customLensTemplates.forEach(function (t) {
      arr.push({ key: 'tpl:' + t.id, title: t.title || '내 문구', kind: 'custom', text: t.body || '', apply: 'tpl:' + t.id });
    });
    arr.push({ key: 'email-myeongdong', title: '이메일멘트', kind: 'email', text: EMAIL_MENTE_TEXT, apply: null });
    return arr;
  }
  function lensNoteLinesHTML(text) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var warnCont = false;
    return lines.map(function (ln, i) {
      var cls = 'lmn-line', html = esc(ln);
      if (i === 0) { cls += ' lmn-line-title'; warnCont = false; }
      else if (/^Coating\b/.test(ln)) { cls += ' lmn-line-coating'; warnCont = false; }
      else if (/^Distance\b/.test(ln)) { cls += ' lmn-line-distance'; warnCont = false; }
      else if (/^(SENSITY\b|Transitions Color)/i.test(ln)) { cls += ' lmn-line-subtitle'; warnCont = false; }
      else if (/^Warning\b/.test(ln)) { cls += ' lmn-line-warning'; warnCont = true; }
      else if (warnCont && ln) { cls += ' lmn-line-warning lmn-line-cont'; }
      else warnCont = false;
      if (!ln) html = '&nbsp;';
      return '<div class="' + cls + '">' + html + '</div>';
    }).join('');
  }
  function renderLensNotesTab() {
    var chipsEl = $('lmnChips'), listEl = $('lmnList');
    if (!chipsEl || !listEl) return;
    var all = lensNoteCards();
    lensNotesCache = all;
    chipsEl.innerHTML = LENS_NOTE_FILTERS.map(function (f) {
      var n = f.key === 'all' ? all.length : all.filter(function (c) { return c.kind === f.key; }).length;
      return '<button type="button" class="chip' + (lensNotesFilter === f.key ? ' on' : '') + '" data-lmn-filter="' + f.key + '">' + esc(f.label) + ' <span class="faint">' + n + '</span></button>';
    }).join('');
    var list = lensNotesFilter === 'all' ? all : all.filter(function (c) { return c.kind === lensNotesFilter; });
    if (!list.length) {
      listEl.innerHTML = '<div class="empty-state">' + (lensNotesFilter === 'custom' ? '저장한 내 문구가 없습니다.<br>새 영수증의 렌즈 정보에서 [＋ 목록에 추가]로 저장하면 여기에 표시됩니다.' : '표시할 문구가 없습니다.') + '</div>';
      return;
    }
    listEl.innerHTML = list.map(function (c) {
      var tag = c.kind === 'single' ? '<span class="tag blue">싱글비전</span>'
        : c.kind === 'contact' ? '<span class="tag green">콘택트</span>'
        : c.kind === 'progressive' ? '<span class="tag amber">다초점</span>'
        : c.kind === 'custom' ? '<span class="tag gray">내 문구</span>'
        : '<span class="tag gray">발송용</span>';
      var body = c.kind === 'email'
        ? '<pre class="lmn-text lmn-email-text">' + esc(c.text) + '</pre>'
        : '<div class="lmn-text">' + lensNoteLinesHTML(c.text) + '</div>';
      return '<article class="lmn-card" data-lmn-kind="' + c.kind + '" data-lmn-key="' + esc(c.key) + '">' +
        '<div class="lmn-head"><h3 class="lmn-title">' + esc(c.title) + '</h3>' + tag + '</div>' +
        body +
        '<div class="lmn-actions">' +
          '<button type="button" class="btn small key lmn-copy-btn" data-lmn-copy="' + esc(c.key) + '">복사</button>' +
          (c.apply ? '<button type="button" class="btn small lmn-apply-btn" data-lmn-apply="' + esc(c.apply) + '">영수증에 적용</button>' : '') +
        '</div></article>';
    }).join('');
  }
  function copyTextWithFallback(text) {
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.left = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      var ok = false;
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }
  function applyLensNoteFromTab(key) {
    var text = '', found = false;
    if (/^tpl:/.test(key)) {
      var id = parseInt(key.slice(4), 10);
      var ct = customLensTemplates.find(function (x) { return x.id === id; });
      if (ct) { text = ct.body || ''; found = true; }
    } else {
      var p = LENS_PRESETS.find(function (x) { return x.id === key; });
      if (p) { text = p.text; found = true; }
    }
    if (!found) { toast('문구를 찾을 수 없습니다.', true); return; }
    S.receipt.lens_note = text;
    lensPresetFilter = 'all';
    setVal('fLensNote', text);
    syncLensPresetSelect();
    markDirty();
    updatePreview();
    switchTab('sale');
    var el = $('fLensNote');
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center' }); } catch (e) {} }
    toast('렌즈 문구를 영수증에 적용했습니다');
  }
  function bindLensNotesTabEvents() {
    var chipsEl = $('lmnChips'), listEl = $('lmnList');
    if (chipsEl) chipsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lmn-filter]'); if (!b) return;
      lensNotesFilter = b.dataset.lmnFilter;
      renderLensNotesTab();
    });
    if (!listEl) return;
    listEl.addEventListener('click', function (e) {
      var cp = e.target.closest('[data-lmn-copy]');
      if (cp) {
        var key = cp.dataset.lmnCopy;
        var item = lensNotesCache.find(function (x) { return x.key === key; });
        if (!item) return;
        copyTextWithFallback(item.text).then(function (ok) {
          if (!ok) { toast('복사에 실패했습니다. 문구를 길게 눌러 직접 복사해 주세요.', true); return; }
          if (!cp.dataset.orig) cp.dataset.orig = cp.textContent;
          cp.textContent = '복사됨!';
          cp.classList.add('done');
          clearTimeout(cp._t);
          cp._t = setTimeout(function () { cp.textContent = cp.dataset.orig || '복사'; cp.classList.remove('done'); }, 1500);
        });
        return;
      }
      var ap = e.target.closest('[data-lmn-apply]');
      if (ap) applyLensNoteFromTab(ap.dataset.lmnApply);
    });
  }

  function renderSaleForm() {
    var r = S.receipt, c = r.customer;
    r.customer.dob = formatDobValue(c.dob);
    setVal('fDate', r.date); setVal('fDob', r.customer.dob); setVal('fName', c.name); setVal('fCustomNo', c.custom_number);
    setVal('fMembership', c.membership_no); setVal('fAddress', c.address);
    ['r', 'l'].forEach(function (eye) {
      RX_FIELDS.forEach(function (f) { setVal('rx-' + eye + '-' + f, r.prescription[eye][f] || ''); });
    });
    setVal('fLensNote', r.lens_note || '');
    syncLensPresetSelect();
    var chk = $('fAutosaveCust'); if (chk) chk.checked = !!S.autosaveCust;
    renderRxErrors();
    renderSlots();
    setFrameInputsFromItem();
    renderItems();
    updatePreview();
    updateSaveState();
  }

  function resetReceiptState() {
    S.receipt = emptyReceipt();
    S.savedId = null;
    S.dirty = false;
    setVal('fLensTplTitle', '');
    renderSaleForm();
  }

  /* ---------- sale form events ---------- */
  function bindSaleEvents() {
    function bindText(id, fn) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () { fn(el.value); });
      el.addEventListener('change', function () { fn(el.value); });
    }
    bindText('fDate', function (v) { S.receipt.date = v; markDirty(); updatePreview(); });
    var dobEl = $('fDob');
    if (dobEl) {
      dobEl.addEventListener('input', function () {
        var f = applyDobMask(dobEl);
        S.receipt.customer.dob = f; markDirty(); updatePreview();
      });
      dobEl.addEventListener('blur', function () {
        var f = formatDobValue(dobEl.value);
        if (dobEl.value !== f) dobEl.value = f;
        S.receipt.customer.dob = f; markDirty(); updatePreview();
      });
    }
    bindText('fName', function (v) { S.receipt.customer.name = v; markDirty(); updatePreview(); });
    bindText('fCustomNo', function (v) { S.receipt.customer.custom_number = v; markDirty(); updatePreview(); });
    bindText('fMembership', function (v) { S.receipt.customer.membership_no = v; markDirty(); updatePreview(); });
    bindText('fAddress', function (v) { S.receipt.customer.address = v; markDirty(); updatePreview(); });
    bindText('fLensNote', function (v) { S.receipt.lens_note = v; syncLensPresetSelect(); markDirty(); updatePreview(); });
    var lensTplAddBtn = $('btnLensTplAdd');
    if (lensTplAddBtn) lensTplAddBtn.addEventListener('click', async function () {
      var titleEl = $('fLensTplTitle');
      var title = titleEl ? titleEl.value.trim() : '';
      var body = String(S.receipt.lens_note || '').trim();
      if (!title) { toast('새 문구 제목을 입력해 주세요.', true); if (titleEl) titleEl.focus(); return; }
      if (!body) { toast('저장할 문구 내용을 먼저 입력해 주세요.', true); return; }
      try {
        lensTplAddBtn.disabled = true;
        var res = await api('api/lens-templates', { method: 'POST', body: { title: title, body: body } });
        customLensTemplates.push(res.item);
        renderLensNotesTab();
        if (titleEl) titleEl.value = '';
        S.receipt.lens_note = body;
        lensPresetFilter = 'all';
        syncLensPresetSelect();
        var selEl = $('fLensPreset'); if (selEl) selEl.value = 'tpl:' + res.item.id;
        syncLensTplDeleteBtn();
        toast('내 문구에 추가했습니다: ' + res.item.title);
      } catch (e2) { toast(e2.message, true); }
      finally { lensTplAddBtn.disabled = false; }
    });
    var lensTplDelBtn = $('btnLensTplDel');
    if (lensTplDelBtn) lensTplDelBtn.addEventListener('click', async function () {
      var p = lensPresetOf(S.receipt.lens_note);
      if (!p || !p.custom) { toast('매장 견본은 삭제할 수 없습니다.', true); return; }
      var tid = parseInt(String(p.id).slice(4), 10);
      var yes = await openConfirm({ title: '내 문구 삭제', message: '「' + p.label + '」 문구를 목록에서 삭제할까요?', okText: '삭제', danger: true });
      if (!yes) return;
      try {
        await api('api/lens-templates/' + tid, { method: 'DELETE' });
        customLensTemplates = customLensTemplates.filter(function (x) { return x.id !== tid; });
        renderLensNotesTab();
        syncLensPresetSelect();
        toast('내 문구에서 삭제했습니다');
      } catch (e3) { toast(e3.message, true); }
    });
    var chk = $('fAutosaveCust');
    if (chk) chk.addEventListener('change', function () { S.autosaveCust = chk.checked; });

    // 프레임(Frame) 직접 입력 카드
    var frameNameEl = $('fFrameName'), framePriceEl = $('fFramePrice');
    if (frameNameEl) frameNameEl.addEventListener('input', onFrameInput);
    if (framePriceEl) {
      framePriceEl.addEventListener('input', function () {
        var raw = String(framePriceEl.value).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
        var formatted = raw ? Number(raw).toLocaleString('ko-KR') : '';
        if (framePriceEl.value !== formatted) framePriceEl.value = formatted;
        onFrameInput();
      });
      framePriceEl.addEventListener('blur', function () {
        var n = parseInt(String(framePriceEl.value).replace(/\D/g, ''), 10) || 0;
        framePriceEl.value = n ? fmtNum(n) : '';
      });
    }

    var rxInputEls = Array.prototype.slice.call(document.querySelectorAll('.rx-input input'));
    ['r', 'l'].forEach(function (eye) {
      RX_FIELDS.forEach(function (f) {
        var el = $('rx-' + eye + '-' + f);
        if (!el) return;
        function syncRx(maybeFormat) {
          if (maybeFormat && (f === 'sph' || f === 'cyl')) {
            var formatted = formatRxPower(el.value);
            if (el.value !== formatted) el.value = formatted;
          }
          S.receipt.prescription[eye][f] = el.value.trim();
          renderRxErrors(); markDirty(); updatePreview();
        }
        el.addEventListener('input', function () {
          S.receipt.prescription[eye][f] = el.value.trim();
          renderRxErrors(); markDirty(); updatePreview();
        });
        el.addEventListener('blur', function () { syncRx(true); });
        el.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          syncRx(true);
          var idx = rxInputEls.indexOf(el);
          var next = idx >= 0 ? rxInputEls[idx + 1] : null;
          if (next) {
            next.focus();
            try { next.select(); } catch (e2) {}
          } else {
            el.blur();
          }
        });
      });
    });
    document.querySelectorAll('[data-rxfill]').forEach(function (btn) {
      btn.title = 'O.D 값을 O.S 에 복사';
      btn.addEventListener('click', function () {
        var f = btn.dataset.rxfill;
        S.receipt.prescription.l[f] = S.receipt.prescription.r[f] || '';
        setVal('rx-l-' + f, S.receipt.prescription.l[f]);
        renderRxErrors(); markDirty(); updatePreview();
        toast('O.D ' + f.toUpperCase() + ' 값을 O.S 에 복사했습니다');
      });
    });
    var clearRx = $('btnClearRx');
    if (clearRx) clearRx.addEventListener('click', function () {
      S.receipt.prescription = { r: emptyRx(), l: emptyRx() };
      ['r', 'l'].forEach(function (eye) { RX_FIELDS.forEach(function (f) { setVal('rx-' + eye + '-' + f, ''); }); });
      renderRxErrors(); markDirty(); updatePreview();
    });
    var lensCatChips = $('lensCatChips');
    if (lensCatChips) lensCatChips.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lens-cat]'); if (!b) return;
      lensPresetFilter = b.dataset.lensCat || 'all';
      syncLensPresetSelect();
    });
    var lensSel = $('fLensPreset');
    if (lensSel) lensSel.addEventListener('change', function () {
      var v = lensSel.value;
      if (v === '__custom') {
        S.receipt.lens_note = ''; setVal('fLensNote', ''); markDirty(); updatePreview(); syncLensPresetSelect();
        return;
      }
      var p = LENS_PRESETS.find(function (x) { return x.id === v; });
      if (p) { S.receipt.lens_note = p.text; setVal('fLensNote', p.text); markDirty(); updatePreview(); syncLensPresetSelect(); return; }
      if (/^tpl:/.test(v)) {
        var id = parseInt(v.slice(4), 10);
        var ct = customLensTemplates.find(function (x) { return x.id === id; });
        if (ct) { S.receipt.lens_note = ct.body; setVal('fLensNote', ct.body); markDirty(); updatePreview(); syncLensPresetSelect(); }
      }
    });

    // R/L lens slots
    function slotClick(e) {
      var p = e.target.closest('[data-slot-pick]');
      if (p) { openProductPicker({ mode: p.dataset.slotPick === 'R' ? 'lensR' : 'lensL' }); return; }
      var d = e.target.closest('[data-slot-del]');
      if (d) {
        var eye = d.dataset.slotDel;
        var idx = S.receipt.items.findIndex(function (it) { return it.category === 'Lens' && it.eye === eye; });
        if (idx >= 0) { S.receipt.items.splice(idx, 1); renderItems(); renderSlots(); updatePreview(); markDirty(); }
      }
    }
    $('slotR').addEventListener('click', slotClick);
    $('slotL').addEventListener('click', slotClick);
    $('btnSameBoth').addEventListener('click', function () {
      var rItem = findLensItem('R');
      if (!rItem) { toast('먼저 O.D 렌즈를 선택하세요.', true); return; }
      var lItem = findLensItem('L');
      if (lItem) {
        Object.assign(lItem, {
          product_id: rItem.product_id, category: 'Lens', code: rItem.code, brand: rItem.brand, name: rItem.name,
          option: rItem.option, refractive_index: rItem.refractive_index, desc: rItem.desc, photo_color: rItem.photo_color || '', price: rItem.price,
          base_price: rItem.base_price, eye: 'L'
        });
      } else {
        var copy = JSON.parse(JSON.stringify(rItem));
        copy.key = uid(); copy.eye = 'L';
        S.receipt.items.push(copy);
      }
      renderItems(); renderSlots(); updatePreview(); markDirty();
      toast('O.D 렌즈를 O.S 에 복사했습니다');
    });

    // item list events
    var list = $('itemList');
    list.addEventListener('input', function (e) {
      var card = e.target.closest('[data-key]'); if (!card) return;
      var it = S.receipt.items.find(function (x) { return x.key === card.dataset.key; }); if (!it) return;
      var f = e.target.dataset.field;
      if (f === 'qty') {
        var q = parseInt(String(e.target.value).replace(/\D/g, ''), 10);
        it.qty = q > 0 ? q : 1;
        updateItemAmount(card, it); updateTotals(); updatePreview(); markDirty();
      } else if (f === 'price') {
        var p = parseInt(String(e.target.value).replace(/\D/g, ''), 10);
        it.price = p > 0 ? p : 0;
        if (it.source === 'frame_input') { var fpEl = $('fFramePrice'); if (fpEl) fpEl.value = it.price ? fmtNum(it.price) : ''; }
        updateItemAmount(card, it); updateTotals(); updatePreview(); markDirty();
        var hint = card.querySelector('.price-changed');
        var need = it.base_price != null && Number(it.price) !== Number(it.base_price);
        if (need && !hint) {
          var div = document.createElement('div'); div.className = 'price-changed';
          div.textContent = 'DB 기본 판매가 ' + won(it.base_price) + ' → 이번 영수증만 ' + won(it.price) + ' (상품 DB 기본가 미변경)';
          card.querySelector('.item-controls').insertAdjacentElement('afterend', div);
        } else if (!need && hint) hint.remove();
        else if (need && hint) hint.textContent = 'DB 기본 판매가 ' + won(it.base_price) + ' → 이번 영수증만 ' + won(it.price) + ' (상품 DB 기본가 미변경)';
      } else if (f === 'remark') {
        it.remark = e.target.value; updatePreview(); markDirty();
      }
    });
    list.addEventListener('change', function (e) {
      var card = e.target.closest('[data-key]'); if (!card) return;
      var it = S.receipt.items.find(function (x) { return x.key === card.dataset.key; }); if (!it) return;
      var f = e.target.dataset.field;
      if (f === 'eye') { it.eye = e.target.value; renderSlots(); updatePreview(); markDirty(); }
      if (f === 'photo_color') {
        var cv = e.target.value;
        if (cv === '__custom') {
          var custom = (window.prompt('변색 색상 이름 (예: GREY)', it.photo_color || '') || '').trim();
          cv = custom;
        }
        it.photo_color = cv;
        it.desc = descWithPhotoColor(descOf(it), cv);
        renderItems(); renderSlots(); updatePreview(); markDirty();
        return;
      }
      if (f === 'qty') { if (!(parseInt(it.qty, 10) >= 1)) it.qty = 1; e.target.value = it.qty; }
      if (f === 'price') { e.target.value = fmtNum(it.price); }
    });
    list.addEventListener('click', function (e) {
      var card = e.target.closest('[data-key]'); if (!card) return;
      var it = S.receipt.items.find(function (x) { return x.key === card.dataset.key; }); if (!it) return;
      var step = e.target.closest('[data-step]');
      if (step) {
        it.qty = Math.max(1, (parseInt(it.qty, 10) || 1) + parseInt(step.dataset.step, 10));
        var qi = card.querySelector('[data-field="qty"]'); if (qi) qi.value = it.qty;
        updateItemAmount(card, it); updateTotals(); updatePreview(); markDirty();
        return;
      }
      var del = e.target.closest('[data-del]');
      if (del) {
        var idx = S.receipt.items.indexOf(it);
        if (idx >= 0) S.receipt.items.splice(idx, 1);
        if (it.source === 'frame_input') clearFrameInputs();
        renderItems(); renderSlots(); updatePreview(); markDirty();
      }
    });

    $('btnAddItem').addEventListener('click', function () { openProductPicker({ mode: 'add' }); });
    $('btnFavAdd').addEventListener('click', function () { openProductPicker({ mode: 'add', favoritesOnly: true }); });
    $('btnPreviewZoom').addEventListener('click', function () { openPreviewZoom(); });
    $('btnNewReceipt').addEventListener('click', function () { newReceiptFlow(); });
    var csBtn1 = $('btnCustomerSearch'); if (csBtn1) csBtn1.addEventListener('click', openCustomerSearch);
    var csBtn2 = $('btnCustomerSearch2'); if (csBtn2) csBtn2.addEventListener('click', openCustomerSearch);
    $('btnSave').addEventListener('click', function () { saveReceipt(); });
    $('btnExcel').addEventListener('click', function () { downloadReceipt('excel'); });
    $('btnPdf').addEventListener('click', function () { downloadReceipt('pdf'); });
    $('btnPrint').addEventListener('click', function () {
      var err = rxErrorText(); if (err) { toast(err, true); return; }
      updatePreview();
      try { window.print(); } catch (e) { toast('인쇄를 열 수 없습니다.', true); }
    });
    $('btnReset').addEventListener('click', async function () {
      var ok = await openConfirm({ title: '초기화', message: '입력한 내용을 모두 지우고 새 영수증 상태로 돌아갑니다.', okText: '초기화', danger: true });
      if (ok) { resetReceiptState(); toast('초기화했습니다'); }
    });
    $('btnOcr').addEventListener('click', openOcrFlow);
  }

  function openPreviewZoom() {
    var m = openModal('<div class="modal tall" style="max-width:760px">' +
      '<div class="modal-head"><h3>RX Receipt Preview</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body"><div class="receipt" id="zoomReceipt"></div></div></div>');
    var box = m.q('#zoomReceipt');
    box.innerHTML = buildReceiptHTML(S.receipt);
    function fit() { var w = box.clientWidth; if (w > 0) box.style.setProperty('--u', (w / 611.25) + 'px'); }
    requestAnimationFrame(fit);
    window.addEventListener('resize', fit, { once: true });
  }

  /* ---------- save / new ---------- */
  async function saveReceipt(silent) {
    var err = rxErrorText();
    if (err) { toast(err, true); return null; }
    try {
      var res = await api('api/receipts', { method: 'POST', body: receiptPayload() });
      S.receipt.id = res.id;
      S.savedId = res.id;
      S.receipt.customer.customer_id = res.receipt && res.receipt.customer ? res.receipt.customer.customer_id : S.receipt.customer.customer_id;
      markDirty(false);
      if (!silent) toast('영수증이 저장되었습니다 (# ' + res.id + ')');
      return res;
    } catch (e) { toast(e.message, true); return null; }
  }

  async function newReceiptFlow() {
    if (S.dirty) {
      var ok = await openConfirm({ title: '새 영수증', message: '저장하지 않은 변경이 있습니다. 새 영수증으로 시작할까요?', okText: '새로 시작' });
      if (!ok) return;
    }
    resetReceiptState();
    switchTab('sale');
    toast('새 영수증을 시작합니다');
  }

  /* ---------- downloads ---------- */
  function offerDownload(blob, fname, kind) {
    if (S.dlUrl) { try { URL.revokeObjectURL(S.dlUrl); } catch (e) {} }
    var url = URL.createObjectURL(blob);
    S.dlUrl = url;
    var box = $('downloadResult');
    box.hidden = false;
    box.innerHTML = '<span>✅ <b>' + esc(fname) + '</b> 생성 완료</span>' +
      '<a class="dl-save" download="' + esc(fname) + '" href="' + url + '">📥 파일 저장</a>' +
      '<span class="faint">자동 저장이 되지 않으면 이 버튼을 누르세요</span>' +
      '<button type="button" class="btn small ghost" id="dlClose" style="margin-left:auto">닫기</button>';
    var closeBtn = box.querySelector('#dlClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { box.hidden = true; });
    try {
      var a = document.createElement('a');
      a.href = url; a.download = fname; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {}
  }

  async function fetchGenerated(kind, payload) {
    var res = await fetch('api/receipts/' + kind, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    if (!res.ok) {
      var msg = '생성에 실패했습니다.';
      try { var j = await res.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    var blob = await res.blob();
    var fname = res.headers.get('X-File-Name') || ('RX_RECEIPT_' + (payload.customer && payload.customer.name || '고객') + '_' + String(payload.date || '').replace(/-/g, '') + (kind === 'excel' ? '.xlsx' : '.pdf'));
    try { fname = decodeURIComponent(fname); } catch (e) {}
    return { blob: blob, fname: fname };
  }

  function safeFileName(s) {
    return String(s || '고객').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 30) || '고객';
  }

  /* ---- 경량화: PDF·OCR 도구는 클릭할 때만 동적으로 불러온다 ---- */
  var pdfLibPromise = null, ocrLibPromise = null, ocrOpening = false;
  function lazyVer() { return window.RXAssetVer || '20261227a'; }
  function ensurePdfLibs() {
    if (window.html2canvas && window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (!pdfLibPromise) {
      pdfLibPromise = window.RXLoadScript('vendor/pdf/html2canvas.min.js?v=' + lazyVer())
        .then(function () { return window.RXLoadScript('vendor/pdf/jspdf.umd.min.js?v=' + lazyVer()); })
        .catch(function (e) { pdfLibPromise = null; throw e; });
    }
    return pdfLibPromise;
  }
  function ensureOcrLibs() {
    if (window.RxOCR && window.Tesseract) return Promise.resolve();
    if (!ocrLibPromise) {
      ocrLibPromise = window.RXLoadScript('vendor/tesseract/tesseract.min.js?v=' + lazyVer())
        .then(function () { return window.RXLoadScript('ocr.js?v=' + lazyVer()); })
        .catch(function (e) { ocrLibPromise = null; throw e; });
    }
    return ocrLibPromise.then(function () {
      var be = $('appBuild');
      if (be && window.RxOCR) be.textContent = RxOCR.build || RxOCR.version || 'OCR v9';
    });
  }
  function imageToDataURL(src) {
    return fetch(src).then(function (res) {
      if (!res.ok) throw new Error('이미지를 불러오지 못했습니다: ' + src);
      return res.blob();
    }).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result || '')); };
        fr.onerror = function () { reject(fr.error || new Error('이미지를 읽지 못했습니다.')); };
        fr.readAsDataURL(blob);
      });
    });
  }

  /* Client-side PDF: renders the receipt preview at high resolution with html2canvas
   * and lays it out on A4 pages with jsPDF (works fully offline in the mini-app). */
  async function buildPdfBlob(r) {
    if (!window.html2canvas || !window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('PDF 모듈을 불러오지 못했습니다.');
    }
    var UNIT = 1.5; // px per template unit (~ 916px wide)
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-12000px;top:0;z-index:-1;background:#ffffff;';
    var node = document.createElement('div');
    node.className = 'receipt';
    node.style.setProperty('--u', UNIT + 'px');
    node.style.width = (611.25 * UNIT) + 'px';
    node.innerHTML = buildReceiptHTML(r);
    host.appendChild(node);
    document.body.appendChild(host);
    try {
      var imgs = Array.prototype.slice.call(node.querySelectorAll('img'));
      await Promise.all(imgs.map(async function (img) {
        /* 로고·직인은 assets/*.jpeg|png 에서 직접 읽는다. html2canvas 캔버스가 tainted 되지 않도록
         * PDF 직전에 원본 픽셀을 fetch→dataURL 로 바꿔 넣는다. */
        var src = img.getAttribute('src') || '';
        if (src && src.indexOf('data:') !== 0) {
          try { img.src = await imageToDataURL(src); } catch (e0) {}
        }
        if (img.complete && img.naturalWidth > 0) return;
        await new Promise(function (res) { img.onload = res; img.onerror = res; setTimeout(res, 2500); });
      }));
      await new Promise(function (res) { setTimeout(res, 30); });
      var canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: false });
      var jsPDF = window.jspdf.jsPDF;
      var pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
      var pw = pdf.internal.pageSize.getWidth();
      var ph = pdf.internal.pageSize.getHeight();
      var margin = 16;
      var maxW = pw - margin * 2, maxH = ph - margin * 2;
      var aspect = canvas.width / canvas.height;
      var fullW = maxW, fullH = fullW / aspect;
      if (fullH <= maxH) {
        var x0 = (pw - fullW) / 2;
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', x0, margin, fullW, fullH);
      } else if (maxH / fullH >= 0.55) {
        // shrink slightly to fit one A4 page (like the original Excel 72% print scale)
        var fitH = maxH, fitW = fitH * aspect;
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', (pw - fitW) / 2, margin, fitW, fitH);
      } else {
        // very long receipt → slice into multiple A4 pages at full width
        var pageW = maxW;
        var pxPerPt = canvas.width / pageW;
        var slicePx = Math.floor(maxH * pxPerPt);
        var sy = 0, idx = 0;
        while (sy < canvas.height) {
          var sh = Math.min(slicePx, canvas.height - sy);
          var c2 = document.createElement('canvas');
          c2.width = canvas.width; c2.height = sh;
          var ctx = c2.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c2.width, c2.height);
          ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
          if (idx > 0) pdf.addPage();
          pdf.addImage(c2.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, pageW, sh / pxPerPt);
          sy += sh; idx++;
        }
      }
      return pdf.output('blob');
    } finally {
      host.remove();
    }
  }

  async function downloadClientPdf(payload) {
    var blob = await buildPdfBlob(payload);
    var fname = 'RX_RECEIPT_' + safeFileName(payload.customer && payload.customer.name) + '_' + String(payload.date || '').replace(/[^0-9]/g, '') + '.pdf';
    offerDownload(blob, fname, 'pdf');
  }

  var dlBusy = { excel: false, pdf: false };
  async function downloadReceipt(kind) {
    var err = rxErrorText();
    if (err) { toast(err, true); return; }
    if (dlBusy[kind]) return;
    var btn = kind === 'pdf' ? $('btnPdf') : (kind === 'excel' ? $('btnExcel') : null);
    var oldLabel = btn ? btn.textContent : '';
    dlBusy[kind] = true;
    if (btn) btn.disabled = true;
    try {
      if (kind === 'excel') {
        if (!window.JSZip || !window.__RX_TEMPLATE_B64) {
          if (btn) btn.textContent = '⏳ Excel 도구 준비 중…';
          toast('Excel 도구를 불러오는 중…', false, 1400);
          if (window.RXLocal && window.RXLocal.ensureExcelTools) await window.RXLocal.ensureExcelTools();
        }
        if (btn) btn.textContent = '⏳ Excel 생성 중…';
      }
      if (kind === 'pdf') {
        if (!(window.html2canvas && window.jspdf && window.jspdf.jsPDF)) {
          if (btn) btn.textContent = '⏳ PDF 도구 준비 중…';
          toast('PDF 도구를 불러오는 중…', false, 1400);
          await ensurePdfLibs();
        }
        if (btn) btn.textContent = '⏳ PDF 생성 중…';
        try { await downloadClientPdf(receiptPayload()); return; }
        catch (clientErr) {
          // html2canvas 가 문서 복제 iframe 에 접근할 수 없는 격리 환경(origin 'null' sandbox 등)에서는
          // 미니앱 백엔드(ReportLab) PDF 로 대체한다.
          try {
            var srv = await fetchGenerated('pdf', receiptPayload());
            offerDownload(srv.blob, srv.fname, 'pdf');
            return;
          } catch (serverErr) { throw clientErr; }
        }
      }
      var out = await fetchGenerated(kind, receiptPayload());
      offerDownload(out.blob, out.fname, kind);
    } catch (e) { toast(e.message, true); }
    finally {
      dlBusy[kind] = false;
      if (btn) { btn.disabled = false; btn.textContent = oldLabel; }
    }
  }

  /* ================================================================
   * tabs
   * ================================================================ */
  function switchTab(name) {
    document.querySelectorAll('#mainTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    document.querySelectorAll('.tab').forEach(function (s) { s.classList.toggle('on', s.id === 'tab-' + name); });
    if (name === 'sale') { requestAnimationFrame(fitReceipt); }
    if (name === 'lensnotes') renderLensNotesTab();
    if (name === 'customers') loadCustomers(true);
    if (name === 'products') loadCatalog(true);
    if (name === 'admin') { if (admin) admin.reload(); }
    if (name === 'receipts') loadReceipts(true);
  }

  /* ================================================================
   * modals
   * ================================================================ */
  function openModal(innerHtml, backdropCls) {
    var back = document.createElement('div');
    back.className = 'modal-backdrop' + (backdropCls ? ' ' + backdropCls : '');
    back.innerHTML = innerHtml;
    $('modalRoot').appendChild(back);
    var handle = {
      el: back,
      q: function (sel) { return back.querySelector(sel); },
      qa: function (sel) { return Array.prototype.slice.call(back.querySelectorAll(sel)); },
      close: function () { if (back.parentNode) back.remove(); }
    };
    back.addEventListener('click', function (e) { if (e.target === back) handle.close(); });
    handle.qa('[data-close]').forEach(function (b) { b.addEventListener('click', function () { handle.close(); }); });
    return handle;
  }

  function openConfirm(opt) {
    return new Promise(function (resolve) {
      var done = false;
      var m = openModal('<div class="modal" style="max-width:420px">' +
        '<div class="modal-head"><h3>' + esc(opt.title || '확인') + '</h3></div>' +
        '<div class="modal-body"><p style="font-size:14px;color:var(--quiet);line-height:1.5">' + esc(opt.message || '') + '</p></div>' +
        '<div class="modal-foot"><button type="button" class="btn" data-close>' + esc(opt.cancelText || '취소') + '</button>' +
        '<button type="button" class="btn ' + (opt.danger ? 'danger' : 'key') + '" id="cfOk">' + esc(opt.okText || '확인') + '</button></div></div>');
      function finish(v) { if (done) return; done = true; m.close(); resolve(v); }
      m.q('#cfOk').addEventListener('click', function () { finish(true); });
      var obs = new MutationObserver(function () {
        if (!document.body.contains(m.el)) { obs.disconnect(); if (!done) { done = true; resolve(false); } }
      });
      obs.observe($('modalRoot'), { childList: true });
    });
  }

  /* ================================================================
   * VirtualList
   * ================================================================ */
  function VirtualList(el, opts) {
    this.el = el;
    this.opts = opts || {};
    this.rows = [];
    this.offsets = [];
    this.totalH = 0;
    el.innerHTML = '<div class="vspacer"></div>';
    this.spacer = el.firstElementChild;
    var self = this;
    this._raf = null;
    el.addEventListener('scroll', function () {
      if (self._raf) return;
      self._raf = requestAnimationFrame(function () {
        self._raf = null;
        self.render();
        if (self.opts.onBottom && self.el.scrollTop + self.el.clientHeight >= self.el.scrollHeight - 520) self.opts.onBottom();
      });
    });
  }
  VirtualList.prototype.setRows = function (rows) {
    this.rows = rows;
    var y = 0; this.offsets = [];
    for (var i = 0; i < rows.length; i++) { this.offsets.push(y); y += rows[i].h; }
    this.totalH = y;
    this.spacer.style.height = y + 'px';
    this.render();
  };
  VirtualList.prototype.render = function () {
    var el = this.el, rows = this.rows, offs = this.offsets;
    if (!rows.length) { this.spacer.innerHTML = this.opts.emptyHTML || '<div class="empty-state">표시할 상품이 없습니다.</div>'; return; }
    var sc = el.scrollTop, ch = el.clientHeight || 420;
    var lo = 0, hi = rows.length;
    // first row whose end > sc
    while (lo < hi) { var mid = (lo + hi) >> 1; if (offs[mid] + rows[mid].h < sc) lo = mid + 1; else hi = mid; }
    var start = Math.max(0, lo - 1);
    var end = start;
    while (end < rows.length && offs[end] < sc + ch + 200) end++;
    end = Math.min(rows.length, end + 2);
    var html = '';
    for (var i = start; i < end; i++) {
      var r = rows[i];
      html += '<div class="vrow" style="top:' + offs[i] + 'px;height:' + r.h + 'px" data-vidx="' + i + '">' + this.opts.render(r, i) + '</div>';
    }
    this.spacer.innerHTML = html;
  };
  VirtualList.prototype.refresh = function () { this.render(); };
  VirtualList.prototype.resetScroll = function () { this.el.scrollTop = 0; };

  /* ================================================================
   * 제품 선택 picker modal
   * ================================================================ */
  var ITEM_ROW_H = 78;
  var HEAD_ROW_H = 42;
  var FOOT_ROW_H = 46;

  function productRowHTML(it, opts) {
    var img = it.has_image ? '<img loading="lazy" src="' + esc(it.image_url || ('api/products/' + it.id + '/image')) + '" alt="" onerror="this.remove()">' : PLACEHOLDER_SVG;
    var sub = [it.brand, it.code, it.option, it.refractive_index ? 'R.I ' + it.refractive_index : ''].filter(Boolean).map(esc).join(' · ');
    var photoSel = '';
    if (opts && opts.colorSelect && isPhotoLens(it)) {
      var pc = (opts.photoColors && opts.photoColors[it.id]) || '';
      photoSel = '<select class="p-photo-color" data-pcolor="' + it.id + '" aria-label="변색 색상" title="변색 색상">' + photoColorOptionsHTML(pc) + '</select>';
    }
    return '<div class="p-row" data-pick="' + it.id + '">' +
      '<div class="p-thumb">' + img + '</div>' +
      '<div class="p-info"><div class="p-title"><span class="cat cat-' + catKey(it.category) + '">' + esc(catLabel(it)) + '</span>' +
      '<span class="nm">' + esc(it.desc || descOf(it)) + '</span></div>' +
      '<div class="p-sub">' + (sub || '&nbsp;') + '</div></div>' +
      '<div class="p-right">' + photoSel + '<div class="p-price">' + esc(won(it.sale_price)) + '</div>' +
      (it.sale_price !== it.price && it.price > 0 ? '<div class="faint">정가 ' + esc(won(it.price)) + '</div>' : '') + '</div>' +
      '<button type="button" class="p-star' + (it.favorite ? ' on' : '') + '" data-star="' + it.id + '" aria-label="즐겨찾기">' + (it.favorite ? '★' : '☆') + '</button>' +
      '</div>';
  }

  async function toggleFavorite(id, srcRows) {
    try {
      var res = await api('api/products/' + id + '/favorite', { method: 'POST', body: {} });
      srcRows.forEach(function (r) { if (r.item && r.item.id === id) r.item.favorite = res.favorite; });
      return res.favorite;
    } catch (e) { toast(e.message, true); return null; }
  }

  function recordRecent(pid) {
    if (!pid) return;
    api('api/products/' + pid + '/use', { method: 'POST', body: {} }).catch(function () {});
  }

  function openProductPicker(opts) {
    var mode = opts.mode || 'add';
    var lensEye = mode === 'lensR' ? 'R' : (mode === 'lensL' ? 'L' : null);
    var st = {
      mode: mode, q: '', category: lensEye ? '싱글비전' : '', brand: '', refr: '', clsub: '', sort: 'name', page: 0, hasMore: false,
      loading: false, rows: [], reqSeq: 0, sectioned: mode === 'add', facets: null,
      view: opts.favoritesOnly ? 'favorites' : 'all', photoColors: {}
    };
    var title = mode === 'add' ? '상품 선택' : (lensEye === 'R' ? 'O.D (우안) 렌즈 선택' : 'O.S (좌안) 렌즈 선택');
    var m = openModal('<div class="modal picker-modal">' +
      '<div class="modal-head"><h3>' + title + '</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body">' +
      '<div class="picker-tools">' +
      '<div class="search-row" style="margin-bottom:6px"><input type="text" id="pkSearch" placeholder="🔍 상품명 · 브랜드 · 상품코드 검색" autocomplete="off"></div>' +
      '<div class="chip-row" id="pkCats"></div>' +
      '<div class="sub-filter" id="pkSubFilter" hidden>' +
        '<div class="subchip-line" id="pkClTypeLine" hidden><span class="subchip-label">분류</span><div class="chip-row sub-chip-row" id="pkClTypeChips" aria-label="콘택트 분류 필터"></div></div>' +
        '<div class="subchip-line" id="pkBrandLine"><span class="subchip-label">회사</span><div class="chip-row sub-chip-row" id="pkBrandChips" aria-label="회사 필터"></div></div>' +
        '<div class="subchip-line" id="pkRefrLine"><span class="subchip-label">굴절률</span><div class="chip-row sub-chip-row" id="pkRefrChips" aria-label="굴절률 필터"></div></div>' +
      '</div>' +
      '<div class="row" style="margin-bottom:4px">' +
      '<select id="pkSort" style="flex:0 1 150px; min-height:38px; font-size:13px"><option value="name">이름순</option><option value="price_asc">판매가 낮은 순</option><option value="price_desc">판매가 높은 순</option><option value="recent">최근 등록순</option></select>' +
      '<span class="faint" id="pkCount" style="margin-left:auto"></span></div>' +
      '</div>' +
      '<div class="vlist" id="pkList"></div>' +
      '</div></div>', 'picker-modal');

    var vl = new VirtualList(m.q('#pkList'), {
      render: function (r) {
        if (r.type === 'header') return '<div class="vhead">' + esc(r.title) + '</div>';
        if (r.type === 'footer') return '<div class="vfoot">' + esc(r.text || '') + '</div>';
        return productRowHTML(r.item, { colorSelect: true, photoColors: st.photoColors });
      },
      onBottom: function () { if (st.hasMore && !st.loading) loadMore(); },
      emptyHTML: '<div class="empty-state">상품이 없습니다.<br>⚙️ 상품관리 탭에서 상품을 등록해 주세요.</div>'
    });

    function renderSubChips() {
      var wrap = m.q('#pkSubFilter'); if (!wrap) return;
      var sub = LENS_CHIP_SUB[st.category];
      var isCl = st.category === 'Contact Lens';
      if (!sub && !isCl) { wrap.hidden = true; return; }
      wrap.hidden = false;
      m.q('#pkClTypeLine').hidden = !isCl;
      m.q('#pkRefrLine').hidden = !sub;
      if (sub) {
        var cs = lensChipState(st.facets, sub, st.brand, st.refr);
        var h = subChipsHTML(cs, st.brand, st.refr, 'data-bchip', 'data-rchip');
        m.q('#pkBrandChips').innerHTML = h.brand;
        m.q('#pkRefrChips').innerHTML = h.refr;
      } else {
        m.q('#pkClTypeChips').innerHTML = clTypeChipsHTML(st.facets, st.clsub);
        var cbs = clBrandState(st.facets, st.clsub, st.brand);
        m.q('#pkBrandChips').innerHTML = brandChipsHTML(cbs.brands, st.brand, 'data-bchip');
      }
    }
    function renderCats() {
      var box = m.q('#pkCats');
      var list = [''].concat(lensChipList(st.facets));
      var html = '<button type="button" class="chip' + (st.view === 'favorites' ? ' on' : '') + '" data-cat="__fav">⭐ 즐겨찾기</button>';
      html += list.map(function (c) {
        var on = st.view === 'all' && st.category === c;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '' ? '전체' : esc(c)) + '</button>';
      }).join('');
      box.innerHTML = html;
      renderSubChips();
    }
    function addSection(title, items) {
      if (!items || !items.length) return;
      st.rows.push({ type: 'header', title: title, h: HEAD_ROW_H });
      items.forEach(function (it) { st.rows.push({ type: 'item', item: it, h: ITEM_ROW_H }); });
    }
    function finalize() {
      // footer
      if (st.rows.length && st.rows[st.rows.length - 1].type === 'footer') st.rows.pop();
      var hasItems = st.rows.some(function (r) { return r.type === 'item'; });
      if (st.hasMore) st.rows.push({ type: 'footer', text: '스크롤하여 더 불러오는 중…', h: FOOT_ROW_H });
      else if (hasItems) st.rows.push({ type: 'footer', text: '— 끝 —', h: FOOT_ROW_H });
      vl.setRows(st.rows);
      var cnt = st.rows.filter(function (r) { return r.type === 'item'; }).length;
      m.q('#pkCount').textContent = st.total != null ? ('총 ' + st.total + '개' + (st.q || st.category ? '' : ' · 표시 ' + cnt + '개')) : '';
    }

    async function loadFirst() {
      var seq = ++st.reqSeq;
      st.loading = true;
      try {
        st.page = 0; st.rows = []; st.total = null;
        st.sectioned = mode === 'add' && st.view === 'all' && !st.q && !st.category && !st.brand && !st.refr;
        if (st.sectioned) {
          var results = await Promise.all([
            api('api/products?view=favorites&limit=30'),
            api('api/products?view=recent&limit=12'),
            api('api/products?sort=' + st.sort + '&page=0&limit=30')
          ]);
          if (seq !== st.reqSeq) return;
          addSection('⭐ 즐겨찾기', results[0].items);
          addSection('🕘 최근 사용', results[1].items);
          addSection('전체 상품', results[2].items);
          st.page = 1; st.hasMore = results[2].has_more; st.total = results[2].total;
        } else {
          var q = 'api/products?view=' + st.view + '&' + prodFilterQuery(st) + '&q=' + encodeURIComponent(st.q) + '&sort=' + st.sort + '&page=0&limit=30';
          var res = await api(q);
          if (seq !== st.reqSeq) return;
          res.items.forEach(function (it) { st.rows.push({ type: 'item', item: it, h: ITEM_ROW_H }); });
          st.page = 1; st.hasMore = res.has_more; st.total = res.total;
        }
        st.loading = false;
        vl.resetScroll();
        finalize();
      } catch (e) { st.loading = false; toast(e.message, true); }
    }
    async function loadMore() {
      if (st.loading || !st.hasMore) return;
      var seq = st.reqSeq; st.loading = true;
      try {
        var q = 'api/products?view=' + st.view + '&' + prodFilterQuery(st) + '&q=' + encodeURIComponent(st.q) + '&sort=' + st.sort + '&page=' + st.page + '&limit=30';
        var res = await api(q);
        if (seq !== st.reqSeq) return;
        if (st.rows.length && st.rows[st.rows.length - 1].type === 'footer') st.rows.pop();
        res.items.forEach(function (it) { st.rows.push({ type: 'item', item: it, h: ITEM_ROW_H }); });
        st.page += 1; st.hasMore = res.has_more;
        st.loading = false;
        finalize();
      } catch (e) { st.loading = false; toast(e.message, true); }
    }

    function pickItem(item) {
      var color = st.photoColors[item.id] || '';
      m.close();
      if (lensEye) setLensSlot(lensEye, item, color);
      else addProductToReceipt(item, color);
    }

    m.q('#pkList').addEventListener('click', async function (e) {
      if (e.target.closest('[data-pcolor]')) return;
      var star = e.target.closest('[data-star]');
      if (star) {
        e.stopPropagation();
        var fav = await toggleFavorite(Number(star.dataset.star), st.rows);
        if (fav != null) { star.classList.toggle('on', fav); star.textContent = fav ? '★' : '☆'; }
        return;
      }
      var pick = e.target.closest('[data-pick]');
      if (pick) {
        var id = Number(pick.dataset.pick);
        var row = st.rows.find(function (r) { return r.type === 'item' && r.item.id === id; });
        if (row) pickItem(row.item);
      }
    });
    m.q('#pkList').addEventListener('change', function (e) {
      var sel = e.target.closest('[data-pcolor]'); if (!sel) return;
      var id = Number(sel.dataset.pcolor), v = sel.value;
      if (v === '__custom') {
        var custom = (window.prompt('변색 색상 이름 (예: GREY)', '') || '').trim();
        v = custom;
        if (v) { sel.innerHTML = photoColorOptionsHTML(v); sel.value = v; }
        else { sel.value = ''; }
      }
      st.photoColors[id] = v;
    });
    m.q('#pkCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      var prev = st.category;
      if (b.dataset.cat === '__fav') {
        st.view = st.view === 'favorites' ? 'all' : 'favorites';
        st.category = '';
      } else {
        st.view = 'all';
        st.category = b.dataset.cat;
      }
      if (st.category !== prev) { st.brand = ''; st.refr = ''; st.clsub = ''; }
      renderCats();
      loadFirst();
    });
    m.q('#pkClTypeChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cchip]'); if (!b) return;
      st.clsub = b.dataset.cchip;
      st.refr = '';
      st.brand = resetClBrandIfMissing(st.facets, st.clsub, st.brand);
      renderSubChips();
      loadFirst();
    });
    m.q('#pkBrandChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bchip]'); if (!b) return;
      st.brand = b.dataset.bchip;
      if (st.category === 'Contact Lens') st.refr = '';
      else st.refr = resetRefrIfMissing(st.facets, st.category, st.brand, st.refr);
      renderSubChips();
      loadFirst();
    });
    m.q('#pkRefrChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rchip]'); if (!b) return;
      st.refr = b.dataset.rchip;
      renderSubChips();
      loadFirst();
    });
    api('api/products/facets').then(function (f) { st.facets = f; renderCats(); }).catch(function () {});
    var searchTimer = null;
    m.q('#pkSearch').addEventListener('input', function (e) {
      clearTimeout(searchTimer);
      var v = e.target.value;
      searchTimer = setTimeout(function () { st.q = v.trim(); loadFirst(); }, 250);
    });
    m.q('#pkSort').addEventListener('change', function (e) { st.sort = e.target.value; loadFirst(); });

    renderCats();
    loadFirst();
  }

  function addProductToReceipt(prod, photoColor) {
    var it = productToItem(prod, photoColor);
    S.receipt.items.push(it);
    recordRecent(prod.id);
    renderItems(); renderSlots(); updatePreview(); markDirty();
    toast(it.desc + ' 추가됨');
  }

  function setLensSlot(eye, prod, photoColor) {
    var existing = findLensItem(eye);
    var it = productToItem(prod, photoColor);
    it.category = 'Lens';
    it.eye = eye;
    if (existing) Object.assign(existing, it, { key: existing.key });
    else S.receipt.items.push(it);
    recordRecent(prod.id);
    renderItems(); renderSlots(); updatePreview(); markDirty();
    toast((eye === 'R' ? 'O.D' : 'O.S') + ' 렌즈: ' + it.desc + ' 선택됨');
  }

  /* ================================================================
   * 고객 검색 modal (for sale form)
   * ================================================================ */
  function openCustomerSearch() {
    var m = openModal('<div class="modal tall">' +
      '<div class="modal-head"><h3>고객 검색</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body">' +
      '<div class="search-row"><input type="text" id="csQ" placeholder="이름 · 고객번호 · 전화번호 검색" autocomplete="off"><button type="button" class="btn" id="csGo">검색</button></div>' +
      '<div class="list-box" id="csList"></div>' +
      '</div></div>');
    var timer = null;
    async function run() {
      var q = m.q('#csQ').value.trim();
      try {
        var res = await api('api/customers?limit=30&q=' + encodeURIComponent(q));
        var box = m.q('#csList');
        if (!res.items.length) {
          box.innerHTML = '<div class="empty-state">검색된 고객이 없습니다.<br>새 고객은 영수증을 저장하면 자동 저장됩니다.</div>';
          return;
        }
        box.innerHTML = res.items.map(function (c) {
          return '<div class="row-card" data-cid="' + c.id + '" style="cursor:pointer">' +
            '<div class="rc-top"><span class="rc-title">' + esc(c.name || '(이름 없음)') + '</span>' +
            '<span class="muted">' + esc(c.phone || '') + '</span></div>' +
            '<div class="rc-sub">' + [c.custom_number ? '고객번호 ' + esc(c.custom_number) : '', c.membership_no ? '멤버십 ' + esc(c.membership_no) : '', c.email ? esc(c.email) : ''].filter(Boolean).join(' · ') + '</div>' +
            '<div class="rc-sub">영수증 ' + c.receipt_count + '건</div></div>';
        }).join('');
      } catch (e) { toast(e.message, true); }
    }
    m.q('#csList').addEventListener('click', function (e) {
      var card = e.target.closest('[data-cid]'); if (!card) return;
      var c = null;
      api('api/customers?limit=30&q=' + encodeURIComponent(m.q('#csQ').value.trim())).then(function (res) {
        c = res.items.find(function (x) { return x.id === Number(card.dataset.cid); });
        if (!c) return;
        applyCustomerToReceipt(c);
        m.close();
        toast('고객 정보를 불러왔습니다: ' + (c.name || ''));
      }).catch(function (err) { toast(err.message, true); });
    });
    m.q('#csQ').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 250); });
    m.q('#csGo').addEventListener('click', run);
    run();
    setTimeout(function () { try { m.q('#csQ').focus(); } catch (e) {} }, 60);
  }

  function applyCustomerToReceipt(c) {
    var cu = S.receipt.customer;
    cu.customer_id = c.id;
    cu.name = c.name || ''; cu.dob = formatDobValue(c.dob); cu.custom_number = c.custom_number || '';
    cu.membership_no = c.membership_no || ''; cu.address = c.address || ''; cu.phone = c.phone || '';
    cu.email = c.email || '';
    renderSaleForm(); markDirty();
  }

  /* ================================================================
   * 👤 고객 tab
   * ================================================================ */
  var custState = { q: '', page: 0, items: [], hasMore: false, loading: false };

  async function loadCustomers(reset) {
    if (custState.loading) { if (reset) custState._pending = true; return; }
    if (reset) { custState.page = 0; custState.items = []; custState.hasMore = false; }
    if (!reset && !custState.hasMore) return;
    custState.loading = true;
    try {
      var res = await api('api/customers?limit=20&page=' + custState.page + '&q=' + encodeURIComponent(custState.q));
      custState.items = custState.items.concat(res.items);
      custState.hasMore = res.has_more; custState.page += 1;
      renderCustomers();
    } catch (e) { toast(e.message, true); }
    custState.loading = false;
    if (custState._pending) { custState._pending = false; loadCustomers(true); }
  }
  function renderCustomers() {
    var box = $('customerList'); if (!box) return;
    if (!custState.items.length) {
      box.innerHTML = '<div class="empty-state">저장된 고객이 없습니다.<br>영수증을 저장하면 고객이 자동 저장됩니다.</div>';
    } else {
      box.innerHTML = custState.items.map(function (c) {
        return '<div class="row-card" data-id="' + c.id + '">' +
          '<div class="rc-top"><span class="rc-title">' + esc(c.name || '(이름 없음)') + '</span>' +
          (c.phone ? '<span class="muted">' + esc(c.phone) + '</span>' : '') + '</div>' +
          '<div class="rc-sub">' + [c.custom_number ? '고객번호 ' + esc(c.custom_number) : '', c.membership_no ? '멤버십 ' + esc(c.membership_no) : '', c.dob ? '생일 ' + esc(c.dob) : '', c.email ? esc(c.email) : ''].filter(Boolean).join(' · ') + '</div>' +
          (c.address ? '<div class="rc-sub">' + esc(c.address) + '</div>' : '') +
          '<div class="rc-sub">영수증 ' + c.receipt_count + '건 · 최근 ' + esc((c.updated_at || '').slice(0, 10)) + '</div>' +
          '<div class="rc-actions">' +
          '<button type="button" class="btn small key" data-cact="use">이 고객으로 새 영수증</button>' +
          '<button type="button" class="btn small" data-cact="edit">수정</button>' +
          '<button type="button" class="btn small" data-cact="receipts">영수증 보기</button>' +
          '<button type="button" class="btn small danger" data-cact="del">삭제</button>' +
          '</div></div>';
      }).join('');
    }
    var more = $('btnMoreCustomers'); if (more) more.hidden = !custState.hasMore;
  }
  function openCustomerEdit(c) {
    var m = openModal('<div class="modal"><div class="modal-head"><h3>고객 수정</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body"><div class="form-grid">' +
      '<label class="field"><span class="lbl">Name</span><input type="text" id="ceName" value="' + esc(c.name) + '"></label>' +
      '<label class="field"><span class="lbl">D.O.B</span><input type="date" id="ceDob" value="' + esc(c.dob) + '"></label>' +
      '<label class="field"><span class="lbl">Custom Number</span><input type="text" id="ceCustom" value="' + esc(c.custom_number) + '"></label>' +
      '<label class="field"><span class="lbl">Membership NO.</span><input type="text" id="ceMem" value="' + esc(c.membership_no) + '"></label>' +
      '<label class="field"><span class="lbl">Phone number</span><input type="tel" id="cePhone" value="' + esc(c.phone) + '"></label>' +
      '<label class="field"><span class="lbl">E-mail</span><input type="email" id="ceEmail" value="' + esc(c.email) + '"></label>' +
      '<label class="field span2"><span class="lbl">Address</span><input type="text" id="ceAddr" value="' + esc(c.address) + '"></label>' +
      '</div></div>' +
      '<div class="modal-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn key" id="ceSave">저장</button></div></div>');
    m.q('#ceSave').addEventListener('click', async function () {
      try {
        await api('api/customers/' + c.id, { method: 'PUT', body: {
          name: m.q('#ceName').value.trim(), dob: m.q('#ceDob').value, custom_number: m.q('#ceCustom').value.trim(),
          membership_no: m.q('#ceMem').value.trim(), address: m.q('#ceAddr').value.trim(), phone: m.q('#cePhone').value.trim(),
          email: m.q('#ceEmail').value.trim()
        } });
        m.close(); toast('고객 정보를 수정했습니다'); loadCustomers(true);
      } catch (e) { toast(e.message, true); }
    });
  }
  async function openCustomerReceipts(c) {
    try {
      var res = await api('api/customers/' + c.id + '/receipts');
      var m = openModal('<div class="modal"><div class="modal-head"><h3>' + esc(c.name || '') + ' — 영수증</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
        '<div class="modal-body"><div class="list-box">' +
        (res.items.length ? res.items.map(function (r) {
          return '<div class="row-card"><div class="rc-top"><span class="rc-title">' + esc(r.date) + '</span><span class="muted">#' + r.id + '</span></div>' +
            '<div class="rc-sub">' + r.item_count + '개 품목 · 수량 ' + r.qty + ' · ' + esc(won(r.total)) + '</div>' +
            '<div class="rc-actions"><button type="button" class="btn small key" data-open-receipt="' + r.id + '">열기</button></div></div>';
        }).join('') : '<div class="empty-state">저장된 영수증이 없습니다.</div>') +
        '</div></div></div>');
      m.el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-open-receipt]');
        if (b) { m.close(); openReceipt(Number(b.dataset.openReceipt)); }
      });
    } catch (e) { toast(e.message, true); }
  }
  function bindCustomerTabEvents() {
    var search = $('custSearch'); if (!search) return;
    var timer = null;
    search.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { custState.q = search.value.trim(); loadCustomers(true); }, 250); });
    $('btnCustSearch').addEventListener('click', function () { custState.q = search.value.trim(); loadCustomers(true); });
    $('btnMoreCustomers').addEventListener('click', function () { loadCustomers(false); });
    $('customerList').addEventListener('click', async function (e) {
      var btn = e.target.closest('[data-cact]'); if (!btn) return;
      var card = btn.closest('[data-id]'); var id = Number(card.dataset.id);
      var c = custState.items.find(function (x) { return x.id === id; }); if (!c) return;
      var act = btn.dataset.cact;
      if (act === 'use') {
        if (S.dirty) {
          var ok = await openConfirm({ title: '새 영수증', message: '저장하지 않은 변경이 있습니다. 새 영수증으로 시작할까요?', okText: '새로 시작' });
          if (!ok) return;
        }
        resetReceiptState();
        applyCustomerToReceipt(c);
        switchTab('sale'); toast('고객 정보를 불러왔습니다: ' + (c.name || ''));
      } else if (act === 'edit') openCustomerEdit(c);
      else if (act === 'receipts') openCustomerReceipts(c);
      else if (act === 'del') {
        var yes = await openConfirm({ title: '고객 삭제', message: '고객 "' + (c.name || '') + '" 정보를 삭제할까요? 저장된 영수증은 유지됩니다.', okText: '삭제', danger: true });
        if (!yes) return;
        try { await api('api/customers/' + id, { method: 'DELETE' }); toast('삭제했습니다'); loadCustomers(true); } catch (err) { toast(err.message, true); }
      }
    });
    $('btnClearCustomers').addEventListener('click', async function () {
      var yes = await openConfirm({ title: '고객 전체 삭제', message: '저장된 고객 정보를 모두 삭제합니다. 저장된 영수증은 유지됩니다. 되돌릴 수 없습니다.', okText: '전체 삭제', danger: true });
      if (!yes) return;
      try { var r = await api('api/customers', { method: 'DELETE' }); toast(r.deleted + '명의 고객 정보를 삭제했습니다'); loadCustomers(true); } catch (err) { toast(err.message, true); }
    });
  }

  /* ================================================================
   * 📦 상품 tab (catalog)
   * ================================================================ */
  var catalog = null;
  function initCatalog() {
    var st = { q: '', category: '', brand: '', refr: '', clsub: '', sort: 'name', page: 0, hasMore: false, loading: false, rows: [], reqSeq: 0 };
    var vl = new VirtualList($('catalogList'), {
      render: function (r) { return r.type === 'footer' ? '<div class="vfoot">' + esc(r.text) + '</div>' : productRowHTML(r.item); },
      onBottom: function () { if (st.hasMore && !st.loading) load(false); },
      emptyHTML: '<div class="empty-state">조건에 맞는 상품이 없습니다.</div>'
    });
    async function load(reset) {
      if (!reset && (st.loading || !st.hasMore)) return;
      var seq = reset ? ++st.reqSeq : st.reqSeq;
      if (reset) { st.page = 0; st.rows = []; st.hasMore = false; }
      st.loading = true;
      try {
        var res = await api('api/products?' + prodFilterQuery(st) + '&q=' + encodeURIComponent(st.q) + '&sort=' + st.sort + '&page=' + st.page + '&limit=30');
        if (seq !== st.reqSeq) return;
        if (st.rows.length && st.rows[st.rows.length - 1].type === 'footer') st.rows.pop();
        res.items.forEach(function (it) { st.rows.push({ type: 'item', item: it, h: ITEM_ROW_H }); });
        st.page += 1; st.hasMore = res.has_more;
        if (st.hasMore) st.rows.push({ type: 'footer', text: '스크롤하여 더 보기…', h: FOOT_ROW_H });
        else if (st.rows.length) st.rows.push({ type: 'footer', text: '— ' + res.total + '개 —', h: FOOT_ROW_H });
        vl.setRows(st.rows);
        if (reset) vl.resetScroll();
      } catch (e) { if (seq === st.reqSeq) toast(e.message, true); }
      finally { if (seq === st.reqSeq) st.loading = false; }
    }
    $('catalogList').addEventListener('click', async function (e) {
      var star = e.target.closest('[data-star]');
      if (star) {
        e.stopPropagation();
        var fav = await toggleFavorite(Number(star.dataset.star), st.rows);
        if (fav != null) { star.classList.toggle('on', fav); star.textContent = fav ? '★' : '☆'; }
        return;
      }
      var pick = e.target.closest('[data-pick]');
      if (pick) {
        var id = Number(pick.dataset.pick);
        var row = st.rows.find(function (r) { return r.type === 'item' && r.item.id === id; });
        if (!row) return;
        addProductToReceipt(row.item);
        switchTab('sale');
      }
    });
    var timer = null;
    $('prodSearch').addEventListener('input', function () { clearTimeout(timer); var v = this.value; timer = setTimeout(function () { st.q = v.trim(); load(true); }, 250); });
    $('prodSort').addEventListener('change', function () { st.sort = this.value; load(true); });
    $('prodBrand').addEventListener('change', function () { st.brand = this.value; st.refr = ''; load(true); });
    function renderProdSubChips() {
      var wrap = $('prodSubFilter'); if (!wrap) return;
      var sub = LENS_CHIP_SUB[st.category];
      var isCl = st.category === 'Contact Lens';
      var bf = $('prodBrandField');
      if (!sub && !isCl) { wrap.hidden = true; if (bf) bf.hidden = false; return; }
      wrap.hidden = false; if (bf) bf.hidden = true;
      $('prodClTypeLine').hidden = !isCl;
      $('prodRefrLine').hidden = !sub;
      if (sub) {
        var cs = lensChipState(catalog && catalog.facets, sub, st.brand, st.refr);
        var h = subChipsHTML(cs, st.brand, st.refr, 'data-bchip', 'data-rchip');
        $('prodBrandChips').innerHTML = h.brand;
        $('prodRefrChips').innerHTML = h.refr;
      } else {
        $('prodClTypeChips').innerHTML = clTypeChipsHTML(catalog && catalog.facets, st.clsub);
        var cbs = clBrandState(catalog && catalog.facets, st.clsub, st.brand);
        $('prodBrandChips').innerHTML = brandChipsHTML(cbs.brands, st.brand, 'data-bchip');
      }
    }
    $('prodClTypeChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cchip]'); if (!b) return;
      st.clsub = b.dataset.cchip;
      st.refr = '';
      st.brand = resetClBrandIfMissing(catalog && catalog.facets, st.clsub, st.brand);
      renderProdSubChips();
      load(true);
    });
    $('prodBrandChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bchip]'); if (!b) return;
      st.brand = b.dataset.bchip;
      if (st.category === 'Contact Lens') st.refr = '';
      else st.refr = resetRefrIfMissing(catalog && catalog.facets, st.category, st.brand, st.refr);
      renderProdSubChips();
      load(true);
    });
    $('prodRefrChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rchip]'); if (!b) return;
      st.refr = b.dataset.rchip;
      renderProdSubChips();
      load(true);
    });
    $('prodCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      var nc = b.dataset.cat;
      if (nc !== st.category) { st.brand = ''; st.refr = ''; st.clsub = ''; $('prodBrand').value = ''; }
      st.category = nc;
      renderCatChips($('prodCats'), st.category);
      renderProdSubChips();
      load(true);
    });
    catalog = { load: load, renderChips: function (facets) {
      catalog.facets = facets;
      $('prodCats').innerHTML = [''].concat(lensChipList(facets)).map(function (c) {
        var n = catChipCount(facets, c);
        return '<button type="button" class="chip' + (st.category === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '' ? '전체' : esc(c)) + ' <span class="faint">' + n + '</span></button>';
      }).join('');
      var sel = $('prodBrand');
      var cur = sel.value;
      sel.innerHTML = '<option value="">전체 브랜드</option>' + facets.brands.map(function (b) { return '<option value="' + esc(b.brand) + '">' + esc(b.brand) + ' (' + b.count + ')</option>'; }).join('');
      sel.value = cur && facets.brands.some(function (b) { return b.brand === cur; }) ? cur : '';
      renderProdSubChips();
    }, list: vl };
  }
  function renderCatChips(box, active) {
    box.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('on', b.dataset.cat === active); });
  }
  async function loadCatalog(reset) {
    try { var f = await api('api/products/facets'); catalog.renderChips(f); } catch (e) {}
    catalog.load(reset);
  }

  /* ================================================================
   * ⚙️ 상품관리 tab
   * ================================================================ */
  var admin = null;
  function initAdmin() {
    var st = { q: '', category: '', brand: '', sort: 'name', active: 'all', page: 0, hasMore: false, loading: false, rows: [], reqSeq: 0 };
    var vl = new VirtualList($('adminList'), {
      render: function (r) { return r.type === 'footer' ? '<div class="vfoot">' + esc(r.text) + '</div>' : adminRowHTML(r.item); },
      onBottom: function () { if (st.hasMore && !st.loading) load(false); },
      emptyHTML: '<div class="empty-state">상품이 없습니다.<br>[＋ 상품 추가] 또는 [📥 상품목록 가져오기]로 등록하세요.</div>'
    });
    var A_ROW_H = 112;
    async function load(reset) {
      if (!reset && (st.loading || !st.hasMore)) return;
      var seq = reset ? ++st.reqSeq : st.reqSeq;
      if (reset) { st.page = 0; st.rows = []; st.hasMore = false; }
      st.loading = true;
      try {
        var q = 'api/products?admin=1&q=' + encodeURIComponent(st.q) + '&category=' + encodeURIComponent(st.category) +
          '&brand=' + encodeURIComponent(st.brand) + '&sort=' + st.sort + '&active=' + st.active + '&page=' + st.page + '&limit=30';
        var res = await api(q);
        if (seq !== st.reqSeq) return;
        res.items.forEach(function (it) { st.rows.push({ type: 'item', item: it, h: A_ROW_H }); });
        st.page += 1; st.hasMore = res.has_more;
        if (st.hasMore) st.rows.push({ type: 'footer', text: '스크롤하여 더 보기…', h: FOOT_ROW_H });
        else if (st.rows.length) st.rows.push({ type: 'footer', text: '— ' + res.total + '개 —', h: FOOT_ROW_H });
        vl.setRows(st.rows);
        if (reset) vl.resetScroll();
        $('adminCount').textContent = '총 ' + res.total + '개';
      } catch (e) { if (seq === st.reqSeq) toast(e.message, true); }
      finally { if (seq === st.reqSeq) st.loading = false; }
    }
    function refreshFacets() {
      api('api/products/facets').then(function (f) {
        $('adminCats').innerHTML = [''].concat(lensChipList(f)).map(function (c) {
          var n = catChipCount(f, c);
          return '<button type="button" class="chip' + (st.category === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '' ? '전체' : esc(c)) + ' <span class="faint">' + n + '</span></button>';
        }).join('');
        var sel = $('adminBrand'); var cur = sel.value;
        sel.innerHTML = '<option value="">전체 브랜드</option>' + f.brands.map(function (b) { return '<option value="' + esc(b.brand) + '">' + esc(b.brand) + ' (' + b.count + ')</option>'; }).join('');
        sel.value = cur && f.brands.some(function (b) { return b.brand === cur; }) ? cur : '';
      }).catch(function () {});
    }
    async function reload() { refreshFacets(); load(true); }

    $('adminList').addEventListener('click', async function (e) {
      var btn = e.target.closest('[data-act]'); if (!btn) return;
      var rowEl = btn.closest('[data-id]'); if (!rowEl) return;
      var id = Number(rowEl.dataset.id);
      var row = st.rows.find(function (r) { return r.type === 'item' && r.item.id === id; }); if (!row) return;
      var it = row.item;
      var act = btn.dataset.act;
      if (act === 'toggle') {
        try {
          var res = await api('api/products/' + id + '/toggle', { method: 'POST', body: {} });
          it.active = res.active; vl.refresh(); refreshFacets();
          toast(it.desc + (res.active ? ' 사용으로 설정' : ' 미사용으로 설정'));
        } catch (err) { toast(err.message, true); }
      } else if (act === 'edit') openProductForm(it);
      else if (act === 'dup') {
        try { var r2 = await api('api/products/' + id + '/duplicate', { method: 'POST', body: {} }); toast('복제되었습니다: ' + r2.product.name); reload(); } catch (err) { toast(err.message, true); }
      } else if (act === 'del') {
        var yes = await openConfirm({ title: '상품 삭제', message: '"' + it.desc + '" 상품을 삭제할까요? 이미 저장된 영수증의 가격/내용은 그대로 유지됩니다.', okText: '삭제', danger: true });
        if (!yes) return;
        try { await api('api/products/' + id, { method: 'DELETE' }); toast('삭제했습니다'); reload(); } catch (err) { toast(err.message, true); }
      }
    });
    var timer = null;
    $('adminSearch').addEventListener('input', function () { clearTimeout(timer); var v = this.value; timer = setTimeout(function () { st.q = v.trim(); load(true); }, 250); });
    $('adminSort').addEventListener('change', function () { st.sort = this.value; load(true); });
    $('adminBrand').addEventListener('change', function () { st.brand = this.value; load(true); });
    $('adminActive').addEventListener('change', function () { st.active = this.value; load(true); });
    $('adminCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      st.category = b.dataset.cat;
      $('adminCats').querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('on', x.dataset.cat === st.category); });
      load(true);
    });
    $('btnAdminAdd').addEventListener('click', function () { openProductForm(null); });
    $('btnImport').addEventListener('click', openImportModal);
    $('btnExportXlsx').addEventListener('click', function () { exportProducts('xlsx'); });
    $('btnExportCsv').addEventListener('click', function () { exportProducts('csv'); });
    admin = { load: load, reload: reload };
  }

  function adminRowHTML(it) {
    var img = it.has_image ? '<img loading="lazy" src="' + esc(it.image_url || ('api/products/' + it.id + '/image')) + '" alt="" style="width:100%;height:100%;object-fit:cover" onerror="this.remove()">' : PLACEHOLDER_SVG;
    var sub = [it.code || '코드없음', it.option || '', it.refractive_index ? 'R.I ' + it.refractive_index : '', it.memo || ''].filter(Boolean).map(esc).join(' · ');
    return '<div class="a-row' + (it.active ? '' : ' off') + '" data-id="' + it.id + '">' +
      '<div class="p-thumb">' + img + '</div>' +
      '<div class="a-info">' +
      '<div class="a-title"><span class="cat cat-' + catKey(it.category) + '">' + esc(catLabel(it)) + '</span> ' + esc(it.desc || descOf(it)) + '</div>' +
      '<div class="a-sub">' + sub + '</div>' +
      '<div class="a-actions">' +
      '<button type="button" class="switch' + (it.active ? ' on' : '') + '" data-act="toggle" aria-label="사용 여부" title="' + (it.active ? '사용 중 (눌러서 미사용)' : '미사용 (눌러서 사용)') + '"></button>' +
      '<button type="button" data-act="edit">수정</button>' +
      '<button type="button" data-act="dup">복제</button>' +
      '<button type="button" class="del" data-act="del">삭제</button>' +
      '</div>' +
      '<div class="a-price" style="margin-top:4px">' + esc(won(it.sale_price)) + (it.price !== it.sale_price ? ' <span class="faint">정가 ' + esc(won(it.price)) + '</span>' : '') + '</div>' +
      '</div>' +
      '</div>';
  }

  async function resizeImageFile(file, max) {
    max = max || 320;
    var url = URL.createObjectURL(file);
    try {
      var img = await new Promise(function (resolve, reject) {
        var i = new Image();
        i.onload = function () { resolve(i); }; i.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
        i.src = url;
      });
      var sc = Math.min(1, max / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      var q = 0.72, out = c.toDataURL('image/jpeg', q);
      while (out.length > 60000 && q > 0.3) { q -= 0.14; out = c.toDataURL('image/jpeg', q); }
      return out;
    } finally { URL.revokeObjectURL(url); }
  }

  function openProductForm(product) {
    var edit = !!product;
    var p = product ? JSON.parse(JSON.stringify(product)) : {
      category: 'Lens', code: '', brand: '', name: '', option: '', refractive_index: '', price: 0, sale_price: 0, active: true, favorite: false, memo: '', image: '', has_image: false
    };
    var imageData = p.image || '';
    var m = openModal('<div class="modal tall"><div class="modal-head"><h3>' + (edit ? '상품 수정 #' + p.id : '상품 추가') + '</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-grid">' +
      '<label class="field"><span class="lbl">상품구분 *</span><select id="pfCat">' + CATS.map(function (c) { return '<option value="' + c + '"' + (p.category === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span class="lbl">상품코드</span><input type="text" id="pfCode" value="' + esc(p.code) + '" autocomplete="off"></label>' +
      '<label class="field"><span class="lbl">브랜드</span><input type="text" id="pfBrand" value="' + esc(p.brand) + '" autocomplete="off"></label>' +
      '<label class="field"><span class="lbl">상품명 *</span><input type="text" id="pfName" value="' + esc(p.name) + '" autocomplete="off"></label>' +
      '<label class="field"><span class="lbl">옵션</span><input type="text" id="pfOption" value="' + esc(p.option) + '" autocomplete="off"></label>' +
      '<label class="field"><span class="lbl">굴절률</span><input type="text" id="pfRefr" value="' + esc(p.refractive_index) + '" autocomplete="off" placeholder="예: 1.60"></label>' +
      '<label class="field"><span class="lbl">가격(정가)</span><input type="text" inputmode="numeric" id="pfPrice" value="' + esc(fmtNum(p.price)) + '"></label>' +
      '<label class="field"><span class="lbl">판매가</span><input type="text" inputmode="numeric" id="pfSale" value="' + esc(fmtNum(p.sale_price)) + '"></label>' +
      '<label class="field span2"><span class="lbl">메모</span><textarea id="pfMemo" rows="2">' + esc(p.memo) + '</textarea></label>' +
      '</div>' +
      '<div class="row" style="margin-top:10px">' +
      '<label class="check"><input type="checkbox" id="pfActive"' + (p.active ? ' checked' : '') + '> 사용</label>' +
      '<label class="check"><input type="checkbox" id="pfFav"' + (p.favorite ? ' checked' : '') + '> ⭐ 즐겨찾기</label>' +
      '</div>' +
      '<div class="review-block" style="margin-top:10px"><h4>상품 이미지</h4>' +
      '<input type="file" id="pfImg" accept="image/*" style="min-height:44px;padding:8px">' +
      '<img id="pfImgPreview" class="img-preview" alt="" ' + (imageData ? 'src="' + imageData + '"' : 'hidden') + '>' +
      '<div class="row" style="margin-top:6px"><button type="button" class="btn small danger" id="pfImgClear"' + (imageData ? '' : ' hidden') + '>이미지 삭제</button>' +
      '<span class="faint">이미지는 최대 320px 썸네일로 압축 저장됩니다 (lazy loading 표시).</span></div>' +
      '</div>' +
      (edit ? '<div class="review-block"><h4>가격 변경 이력</h4><div class="hist-list" id="pfHist"><span class="faint">불러오는 중…</span></div></div>' : '') +
      '</div>' +
      '<div class="modal-foot"><button type="button" class="btn" data-close>취소</button><button type="button" class="btn key" id="pfSave">' + (edit ? '수정 저장' : '상품 등록') + '</button></div></div>');

    if (edit) {
      api('api/products/' + p.id).then(function (res) {
        var pr = res.product;
        imageData = pr.image || imageData;
        if (imageData) { var pv = m.q('#pfImgPreview'); pv.src = imageData; pv.hidden = false; m.q('#pfImgClear').hidden = false; }
        var hist = pr.history || [];
        m.q('#pfHist').innerHTML = hist.length ? hist.map(function (h) {
          return '<div class="hist-row"><span>' + esc((h.changed_at || '').slice(0, 16)) + ' <span class="faint">' + esc(h.note || '') + '</span></span>' +
            '<span><b>' + esc(won(h.sale_price)) + '</b>' + (h.price && h.price !== h.sale_price ? ' <span class="faint">정가 ' + esc(won(h.price)) + '</span>' : '') + '</span></div>';
        }).join('') : '<span class="faint">이력이 없습니다.</span>';
      }).catch(function () {});
    }
    m.q('#pfImg').addEventListener('change', async function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      try {
        imageData = await resizeImageFile(f, 320);
        var pv = m.q('#pfImgPreview'); pv.src = imageData; pv.hidden = false; m.q('#pfImgClear').hidden = false;
      } catch (err) { toast(err.message, true); }
    });
    m.q('#pfImgClear').addEventListener('click', function () {
      imageData = ''; m.q('#pfImgPreview').hidden = true; m.q('#pfImgClear').hidden = true; m.q('#pfImg').value = '';
    });
    m.q('#pfSave').addEventListener('click', async function () {
      var payload = {
        category: m.q('#pfCat').value, code: m.q('#pfCode').value.trim(), brand: m.q('#pfBrand').value.trim(),
        name: m.q('#pfName').value.trim(), option: m.q('#pfOption').value.trim(), refractive_index: m.q('#pfRefr').value.trim(),
        price: parseInt(m.q('#pfPrice').value.replace(/\D/g, ''), 10) || 0,
        sale_price: parseInt(m.q('#pfSale').value.replace(/\D/g, ''), 10) || 0,
        active: m.q('#pfActive').checked, favorite: m.q('#pfFav').checked, memo: m.q('#pfMemo').value.trim(),
        image: imageData || ''
      };
      if (!payload.name) { toast('상품명을 입력해 주세요.', true); return; }
      try {
        if (edit) await api('api/products/' + p.id, { method: 'PUT', body: payload });
        else await api('api/products', { method: 'POST', body: payload });
        m.close(); toast(edit ? '상품을 수정했습니다' : '상품을 등록했습니다');
        if (admin) admin.reload();
      } catch (err) { toast(err.message, true); }
    });
  }

  /* ---------- import / export ---------- */
  function blobToB64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result); resolve(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = function () { reject(new Error('파일을 읽을 수 없습니다.')); };
      fr.readAsDataURL(blob);
    });
  }

  function openImportModal() {
    var m = openModal('<div class="modal tall"><div class="modal-head"><h3>상품목록 가져오기</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body" id="impBody">' +
      '<p class="muted" style="font-size:13px;line-height:1.5">Excel(.xlsx) 또는 CSV 파일을 올려 주세요.<br>컬럼 예: <b>상품코드 | 구분 | 브랜드 | 상품명 | 옵션 | 가격</b> (또는 상품구분, 판매가, 굴절률, 사용여부, 메모 컬럼 포함 가능)</p>' +
      '<input type="file" id="impFile" accept=".xlsx,.xls,.csv,text/csv" style="min-height:44px;padding:8px;margin-top:10px">' +
      '<div id="impProgress" class="faint" style="margin-top:8px"></div>' +
      '<div id="impPreview" style="margin-top:10px"></div>' +
      '</div>' +
      '<div class="modal-foot" id="impFoot"><button type="button" class="btn" data-close>취소</button></div></div>');

    var importToken = null;
    m.q('#impFile').addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0]; if (!file) return;
      var prog = m.q('#impProgress'), prev = m.q('#impPreview'), foot = m.q('#impFoot');
      prev.innerHTML = ''; foot.innerHTML = '<button type="button" class="btn" data-close>취소</button>';
      try {
        prog.textContent = '업로드 중…';
        var CHUNK = 90 * 1024;
        var total = Math.max(1, Math.ceil(file.size / CHUNK));
        var uploadId = uid().replace(/[^a-z0-9]/g, '').slice(0, 16);
        for (var i = 0; i < total; i++) {
          var blob = file.slice(i * CHUNK, (i + 1) * CHUNK);
          var b64 = await blobToB64(blob);
          await api('api/products/import/chunk', { method: 'POST', body: { upload_id: uploadId, index: i, total: total, chunk: b64 } });
          prog.textContent = '업로드 중… ' + Math.round((i + 1) / total * 100) + '%';
        }
        prog.textContent = '파일 분석 중…';
        var res = await api('api/products/import/parse', { method: 'POST', body: { upload_id: uploadId, total: total, filename: file.name } });
        importToken = res.token;
        prog.textContent = '';
        renderImportPreview(res);
      } catch (err) {
        prog.textContent = '';
        prev.innerHTML = '<div class="tag red">' + esc(err.message) + '</div>';
      }
    });

    function renderImportPreview(res) {
      var prev = m.q('#impPreview'), foot = m.q('#impFoot');
      var errRows = res.rows_preview.filter(function (r) { return r.errors && r.errors.length; });
      var html = '<div class="row" style="margin-bottom:8px">' +
        '<span class="tag green">정상 ' + res.valid_count + '행</span>' +
        '<span class="tag ' + (res.error_count ? 'red' : 'gray') + '">오류 ' + res.error_count + '행</span>' +
        '<span class="faint">전체 ' + res.total_rows + '행</span></div>';
      if (errRows.length) {
        html += '<div class="review-block" style="background:var(--red-soft)"><h4 style="color:var(--red)">잘못된 행</h4>' +
          errRows.slice(0, 8).map(function (r) { return '<div style="font-size:12.5px;color:var(--red)">· ' + r.line + '행: ' + esc(r.errors.join(', ')) + '</div>'; }).join('') +
          (res.error_count > 8 ? '<div class="faint">… 외 ' + (res.error_count - 8) + '행</div>' : '') + '</div>';
      }
      html += '<div style="overflow-x:auto;margin-top:8px"><table class="rt" style="font-size:12px;min-width:560px;border-collapse:collapse">' +
        '<thead><tr style="background:var(--fill)">' + ['행', '상태', '상품코드', '구분', '브랜드', '상품명', '옵션', '가격', '판매가'].map(function (h) { return '<th style="padding:4px 6px;border:1px solid var(--line);white-space:nowrap">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
        res.rows_preview.map(function (r) {
          var v = r.values, bad = r.errors && r.errors.length;
          return '<tr' + (bad ? ' style="background:var(--red-soft)"' : '') + '>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);text-align:center">' + r.line + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);text-align:center;white-space:nowrap">' + (bad ? '오류' : '정상') + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);white-space:nowrap">' + esc(v.code) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);white-space:nowrap">' + esc(v.category) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);white-space:nowrap">' + esc(v.brand) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.name) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);white-space:nowrap">' + esc(v.option) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);text-align:right;white-space:nowrap">' + esc(fmtNum(v.price)) + '</td>' +
            '<td style="padding:4px 6px;border:1px solid var(--line);text-align:right;white-space:nowrap">' + esc(fmtNum(v.sale_price)) + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
      if (res.total_rows > res.rows_preview.length) {
        html += '<div class="row" style="margin-top:8px"><span class="faint">미리보기는 앞 ' + res.rows_preview.length + '행만 표시합니다 (전체 ' + res.total_rows + '행).</span><button type="button" class="btn small" id="impMore">다음 40행 보기</button></div>';
      }
      html += '<div class="row" style="margin-top:10px;gap:8px">' +
        '<label class="field" style="flex:1 1 180px"><span class="lbl">중복 상품코드 처리</span>' +
        '<select id="impDup"><option value="skip">건너뛰기</option><option value="update">기존 상품 덮어쓰기</option><option value="add">별도 상품으로 추가</option></select></label>' +
        '</div>';
      prev.innerHTML = html;
      foot.innerHTML = '<button type="button" class="btn" data-close>취소</button>' +
        '<button type="button" class="btn key" id="impCommit">가져오기 (' + res.valid_count + '개)</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      var more = prev.querySelector('#impMore');
      if (more) more.addEventListener('click', async function () {
        more.disabled = true;
        try {
          var pg = await api('api/products/import/preview', { method: 'POST', body: { token: importToken, page: 1 } });
          var tbody = prev.querySelector('tbody');
          pg.rows_preview.forEach(function (r) {
            var v = r.values, bad = r.errors && r.errors.length;
            var tr = document.createElement('tr');
            if (bad) tr.style.background = 'var(--red-soft)';
            tr.innerHTML = '<td style="padding:4px 6px;border:1px solid var(--line);text-align:center">' + r.line + '</td>' +
              '<td style="padding:4px 6px;border:1px solid var(--line);text-align:center">' + (bad ? '오류' : '정상') + '</td>' +
              '<td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.code) + '</td><td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.category) + '</td>' +
              '<td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.brand) + '</td><td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.name) + '</td>' +
              '<td style="padding:4px 6px;border:1px solid var(--line)">' + esc(v.option) + '</td><td style="padding:4px 6px;border:1px solid var(--line);text-align:right">' + esc(fmtNum(v.price)) + '</td>' +
              '<td style="padding:4px 6px;border:1px solid var(--line);text-align:right">' + esc(fmtNum(v.sale_price)) + '</td>';
            tbody.appendChild(tr);
          });
          more.remove();
        } catch (err) { toast(err.message, true); more.disabled = false; }
      });
      var commit = foot.querySelector('#impCommit');
      if (commit) commit.addEventListener('click', async function () {
        commit.disabled = true;
        try {
          var out = await api('api/products/import/commit', { method: 'POST', body: { token: importToken, duplicate: prev.querySelector('#impDup').value, include_errors: false } });
          m.close();
          toast('가져오기 완료: 등록 ' + out.inserted + ' · 갱신 ' + out.updated + ' · 건너뜀 ' + out.skipped + ' · 오류 제외 ' + out.failed, false, 4200);
          if (admin) admin.reload();
        } catch (err) { toast(err.message, true); commit.disabled = false; }
      });
    }
  }

  async function exportProducts(fmt) {
    try {
      var res = await fetch('api/products/export?format=' + fmt + '&all=1');
      if (!res.ok) throw new Error('내보내기에 실패했습니다.');
      var blob = await res.blob();
      var fname = res.headers.get('X-File-Name') || ('RX_PRODUCTS.' + fmt);
      try { fname = decodeURIComponent(fname); } catch (e) {}
      offerDownload(blob, fname, fmt);
    } catch (e) { toast(e.message, true); }
  }

  /* ================================================================
   * 🗂 영수증 tab
   * ================================================================ */
  var receiptState = { q: '', page: 0, items: [], hasMore: false, loading: false };
  async function loadReceipts(reset) {
    if (receiptState.loading) { if (reset) receiptState._pending = true; return; }
    if (reset) { receiptState.page = 0; receiptState.items = []; receiptState.hasMore = false; }
    if (!reset && !receiptState.hasMore) return;
    receiptState.loading = true;
    try {
      var res = await api('api/receipts?limit=15&page=' + receiptState.page + '&q=' + encodeURIComponent(receiptState.q));
      receiptState.items = receiptState.items.concat(res.items);
      receiptState.page += 1; receiptState.hasMore = res.has_more;
      renderReceipts();
    } catch (e) { toast(e.message, true); }
    receiptState.loading = false;
    if (receiptState._pending) { receiptState._pending = false; loadReceipts(true); }
  }
  function renderReceipts() {
    var box = $('receiptList'); if (!box) return;
    if (!receiptState.items.length) {
      box.innerHTML = '<div class="empty-state">저장된 영수증이 없습니다.</div>';
    } else {
      box.innerHTML = receiptState.items.map(function (r) {
        return '<div class="row-card" data-rid="' + r.id + '">' +
          '<div class="rc-top"><span class="rc-title">' + esc(r.customer_name || '(이름 없음)') + '</span>' +
          '<span class="muted">' + esc(r.date || '') + ' · #' + r.id + '</span></div>' +
          '<div class="rc-sub">' + r.item_count + '개 품목 · 수량 ' + r.qty + ' · <b>' + esc(won(r.total)) + '</b> · 저장 ' + esc((r.created_at || '').slice(0, 16)) + '</div>' +
          '<div class="rc-actions">' +
          '<button type="button" class="btn small key" data-ract="open">열기</button>' +
          '<button type="button" class="btn small" data-ract="excel">Excel</button>' +
          '<button type="button" class="btn small" data-ract="pdf">PDF</button>' +
          '<button type="button" class="btn small danger" data-ract="del">삭제</button>' +
          '</div></div>';
      }).join('');
    }
    var more = $('btnMoreReceipts'); if (more) more.hidden = !receiptState.hasMore;
  }
  async function openReceipt(id) {
    try {
      var res = await api('api/receipts/' + id);
      var r = res.receipt;
      S.receipt = {
        id: r.id, date: r.date || todayISO(),
        customer: Object.assign(emptyCustomer(), r.customer || {}),
        prescription: { r: Object.assign(emptyRx(), r.prescription && r.prescription.r), l: Object.assign(emptyRx(), r.prescription && r.prescription.l) },
        lens_note: r.lens_note || DEFAULT_LENS_NOTE,
        items: (r.items || []).map(function (it) {
          return {
            key: uid(), product_id: it.product_id || null, category: it.category || 'Other', code: it.code || '', brand: it.brand || '',
            name: it.name || '', option: it.option || '', refractive_index: it.refractive_index || '', desc: it.desc || descOf(it),
            eye: it.eye || '', remark: it.remark || '', photo_color: it.photo_color || '', qty: it.qty || 1, price: it.price || 0, base_price: null
          };
        })
      };
      S.savedId = r.id; S.dirty = false;
      renderSaleForm();
      switchTab('sale');
      toast('영수증 #' + r.id + ' 을(를) 불러왔습니다');
    } catch (e) { toast(e.message, true); }
  }
  function bindReceiptTabEvents() {
    if (!$('receiptSearch') || !$('receiptList')) return;
    var timer = null;
    $('receiptSearch').addEventListener('input', function () { clearTimeout(timer); var v = this.value; timer = setTimeout(function () { receiptState.q = v.trim(); loadReceipts(true); }, 250); });
    $('btnReceiptSearch').addEventListener('click', function () { receiptState.q = $('receiptSearch').value.trim(); loadReceipts(true); });
    $('btnMoreReceipts').addEventListener('click', function () { loadReceipts(false); });
    $('receiptList').addEventListener('click', async function (e) {
      var btn = e.target.closest('[data-ract]'); if (!btn) return;
      var card = btn.closest('[data-rid]'); var id = Number(card.dataset.rid);
      var act = btn.dataset.ract;
      if (act === 'open') { openReceipt(id); return; }
      if (act === 'del') {
        var yes = await openConfirm({ title: '영수증 삭제', message: '저장된 영수증 #' + id + ' 을(를) 삭제할까요?', okText: '삭제', danger: true });
        if (!yes) return;
        try { await api('api/receipts/' + id, { method: 'DELETE' }); toast('삭제했습니다'); if (S.savedId === id) { S.savedId = null; updateSaveState(); } loadReceipts(true); } catch (err) { toast(err.message, true); }
        return;
      }
      if (act === 'excel' || act === 'pdf') {
        try {
          var res = await api('api/receipts/' + id);
          var rr = res.receipt;
          var payload = { date: rr.date, customer: rr.customer, prescription: rr.prescription, lens_note: rr.lens_note, items: rr.items };
          if (act === 'pdf') {
            try { await downloadClientPdf(payload); }
            catch (clientErr) {
              var srvOut = await fetchGenerated('pdf', payload);
              offerDownload(srvOut.blob, srvOut.fname, 'pdf');
            }
          }
          else {
            var out = await fetchGenerated('excel', payload);
            offerDownload(out.blob, out.fname, 'excel');
          }
        } catch (err) { toast(err.message, true); }
      }
    });
  }

  /* ================================================================
   * OCR flow
   * ================================================================ */
  async function openOcrFlow() {
    if (ocrOpening) return;
    if (!(window.RxOCR && window.Tesseract)) {
      ocrOpening = true;
      var ob = $('btnOcr'), ol = ob ? ob.textContent : '';
      if (ob) { ob.disabled = true; ob.textContent = '⏳ OCR 엔진 준비 중…'; }
      toast('OCR 엔진을 불러오는 중… (처음 한 번만)', false, 1800);
      try { await ensureOcrLibs(); }
      catch (e0) {
        toast(e0.message || 'OCR 엔진을 불러오지 못했습니다.', true);
        if (ob) { ob.disabled = false; ob.textContent = ol; }
        ocrOpening = false;
        return;
      }
      if (ob) { ob.disabled = false; ob.textContent = ol; }
      ocrOpening = false;
    }
    var m = openModal('<div class="modal tall" style="max-width:760px">' +
      '<div class="modal-head"><h3>📷 판매화면 이미지 불러오기 (OCR) <span class="build-badge" id="ocrBuildBadge">' + esc((window.RxOCR && (RxOCR.build || RxOCR.version)) || 'OCR v9') + '</span></h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body" id="ocrBody"></div>' +
      '<div class="modal-foot" id="ocrFoot"></div></div>');
    var body = m.q('#ocrBody'), foot = m.q('#ocrFoot');
    var ocrState = null;
    var ocrBusy = false;
    var cropState = null;   /* OCR v9: 영역 지정(자르기) 상태 — { mode, rect:{x,y,w,h}(0..1), zoomIdx, origW, origH } */

    /* ---------- 화면 캡처 / 카메라 촬영 도우미 ---------- */
    function screenCaptureSupported() {
      try {
        return !!(window.navigator && navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
      } catch (e) { return false; }
    }
    function friendlyCaptureError(err) {
      var name = (err && err.name) ? String(err.name) : '';
      var msg = (err && err.message) ? String(err.message) : '';
      if (name === 'NotAllowedError' || name === 'AbortError' || name === 'PermissionDeniedError') {
        return '화면 캡처가 취소되었거나 허용되지 않았어요. 캡처할 판매 화면을 고르고 [공유]를 눌러 주세요.';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return '캡처할 수 있는 화면을 찾지 못했어요. 판매 프로그램 창을 열어 두고 다시 시도해 주세요.';
      }
      if (name === 'NotReadableError') {
        return '화면을 읽지 못했어요. 다른 앱이 화면을 쓰고 있다면 잠시 후 다시 시도해 주세요.';
      }
      if (name === 'SecurityError' || /permissions policy|iframe|disallowed|cross-origin|not allowed/i.test(msg)) {
        return '이 환경에서는 화면 캡처가 제한돼요. 카메라 촬영이나 이미지 불러오기/붙여넣기를 써 주세요.';
      }
      return '화면 캡처를 시작하지 못했어요' + (name ? ' (' + name + ')' : '') + '. 카메라 촬영이나 이미지 불러오기/붙여넣기를 써 주세요.';
    }
    function showCaptureMsg(text) {
      var el = document.getElementById('ocrPickMsg');
      if (el) { el.textContent = text; el.className = 'ocr-msg show'; el.setAttribute('role', 'alert'); }
      else { toast(text, true, 4200); }
    }
    /* 영상 스트림에서 프레임 1장을 캔버스에 담고 즉시 트랙을 정지한다. */
    function grabStreamFrame(stream) {
      return new Promise(function (resolve, reject) {
        var video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('autoplay', '');
        video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:2147483647';
        document.body.appendChild(video);
        var settled = false;
        var startedAt = Date.now();
        function stopTracks() {
          try { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e1) {} }); } catch (e2) {}
        }
        function cleanup() {
          try { video.pause(); } catch (e3) {}
          try { video.removeAttribute('src'); video.srcObject = null; } catch (e4) {}
          if (video.parentNode) video.parentNode.removeChild(video);
        }
        function fail(name, message) {
          if (settled) return; settled = true;
          stopTracks(); cleanup();
          var err = new Error(message || '화면을 읽지 못했어요.');
          if (name) err.name = name;
          reject(err);
        }
        function finish() {
          if (settled) return;
          var vw = video.videoWidth || video.width || 0;
          var vh = video.videoHeight || video.height || 0;
          if (!vw || !vh) {
            try {
              var tr = stream.getVideoTracks && stream.getVideoTracks()[0];
              var st = tr && tr.getSettings ? tr.getSettings() : {};
              vw = st.width || 0; vh = st.height || 0;
            } catch (e5) {}
          }
          if (!vw || !vh) { fail('NotReadableError', '화면 프레임을 받지 못했어요.'); return; }
          var maxDim = 3200;
          var scale = Math.min(1, maxDim / Math.max(vw, vh));
          var cw = Math.max(1, Math.round(vw * scale));
          var ch = Math.max(1, Math.round(vh * scale));
          var canvas = document.createElement('canvas');
          canvas.width = cw; canvas.height = ch;
          var ctx = canvas.getContext('2d');
          if (!ctx) { fail('NotReadableError', '화면 캡처 이미지를 만들지 못했어요.'); return; }
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
          try { ctx.drawImage(video, 0, 0, cw, ch); }
          catch (e6) { fail('NotReadableError', '화면 프레임을 캡처하지 못했어요.'); return; }
          settled = true;
          stopTracks(); cleanup();
          canvas.toBlob(function (blob) {
            if (!blob) { var be = new Error('화면 캡처 이미지를 만들지 못했어요.'); be.name = 'NotReadableError'; reject(be); return; }
            var fname = 'screen-capture-' + Date.now() + '.png';
            var f;
            try { f = new File([blob], fname, { type: 'image/png' }); }
            catch (e7) { f = blob; try { f.name = fname; } catch (e8) {} }
            resolve(f);
          }, 'image/png');
        }
        var armed = false;
        function armFinish() {
          if (armed || settled) return;
          armed = true;
          var done = false;
          function go() { if (done || settled) return; done = true; finish(); }
          /* 새 프레임이 실제로 표시된 뒤에 캡처한다(초기 검은 프레임 방지). */
          if (typeof video.requestVideoFrameCallback === 'function') {
            try {
              video.requestVideoFrameCallback(function () {
                if (settled) return;
                try {
                  video.requestVideoFrameCallback(function () { setTimeout(go, 40); });
                } catch (e0) { setTimeout(go, 80); }
              });
            } catch (e1) {}
          }
          setTimeout(go, 500);
        }
        function pollReady() {
          if (settled) return;
          if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) { armFinish(); return; }
          if (Date.now() - startedAt > 2500) { finish(); return; }
          setTimeout(pollReady, 50);
        }
        video.onloadedmetadata = function () {
          try { var p = video.play(); if (p && p.catch) p.catch(function () {}); } catch (e9) {}
        };
        video.onerror = function () { fail('NotReadableError', '화면 스트림을 열지 못했어요.'); };
        try { video.srcObject = stream; }
        catch (e10) { fail('NotReadableError', '화면 스트림을 열지 못했어요.'); return; }
        /* MediaStream 비디오는 play()를 바로 불러야 프레임 로딩이 시작된다. */
        try { var p0 = video.play(); if (p0 && p0.catch) p0.catch(function () {}); } catch (e11) {}
        setTimeout(pollReady, 40);
      });
    }
    function captureScreen() {
      if (ocrBusy) return;
      if (!screenCaptureSupported()) {
        showCaptureMsg('이 환경에서는 화면 캡처가 제한돼요. 카메라 촬영이나 이미지 불러오기/붙여넣기를 써 주세요.');
        return;
      }
      var req;
      try {
        req = navigator.mediaDevices.getDisplayMedia({ video: { cursor: 'never' }, audio: false });
      } catch (err) {
        showCaptureMsg(friendlyCaptureError(err));
        return;
      }
      Promise.resolve(req).then(function (stream) {
        if (!stream) { showCaptureMsg('화면 캡처가 취소되었어요. 캡처할 판매 화면을 고르고 [공유]를 눌러 주세요.'); return; }
        return grabStreamFrame(stream).then(function (file) {
          return runOcr(file, 'screen');
        }, function (err) {
          try { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e1) {} }); } catch (e2) {}
          showCaptureMsg(friendlyCaptureError(err));
        });
      }, function (err) {
        showCaptureMsg(friendlyCaptureError(err));
      }).catch(function () {});
    }
    function firstImageFile(list) {
      if (!list) return null;
      for (var i = 0; i < list.length; i++) {
        var f = list[i];
        if (f && /^image\//i.test(f.type || '')) return f;
      }
      return null;
    }
    function releaseOcrState() {
      if (ocrState && ocrState.previewUrl) { try { URL.revokeObjectURL(ocrState.previewUrl); } catch (e) {} }
      ocrState = null;
      cropState = null;
    }
    function canRecapture() { return screenCaptureSupported(); }
    function recaptureBtnHTML() {
      return canRecapture() ? '<button type="button" class="btn" id="ocrRecapture">🖥️ 다시 캡처</button>' : '';
    }
    function bindRecapture(btn) {
      if (btn) btn.addEventListener('click', function () { captureScreen(); });
    }

    body.addEventListener('input', function (e) { onReviewInput(e); });
    body.addEventListener('change', function (e) { onReviewInput(e); });
    body.addEventListener('dragover', function (e) {
      if (ocrState || ocrBusy) return;
      e.preventDefault(); body.classList.add('ocr-drop-on');
    });
    body.addEventListener('dragleave', function (e) {
      if (e.target === body) body.classList.remove('ocr-drop-on');
    });
    body.addEventListener('drop', function (e) {
      if (ocrState || ocrBusy) return;
      e.preventDefault(); body.classList.remove('ocr-drop-on');
      var dt = e.dataTransfer; if (!dt) return;
      var f = firstImageFile(dt.files);
      if (f) runOcr(f, 'drop');
      else showCaptureMsg('이미지 파일만 올려 주세요. (PNG · JPG 등)');
    });
    function onDocPaste(e) {
      if (!document.body.contains(m.el)) { document.removeEventListener('paste', onDocPaste); return; }
      if (ocrState || ocrBusy) return;
      var cd = e.clipboardData || window.clipboardData; if (!cd) return;
      var files = [];
      if (cd.items) { for (var i = 0; i < cd.items.length; i++) { var it = cd.items[i]; if (it && it.kind === 'file' && it.getAsFile) { var f = it.getAsFile(); if (f) files.push(f); } } }
      if (!files.length && cd.files) { for (var j = 0; j < cd.files.length; j++) files.push(cd.files[j]); }
      var img = firstImageFile(files);
      if (img) { e.preventDefault(); runOcr(img, 'paste'); }
    }
    document.addEventListener('paste', onDocPaste);

    function renderPick() {
      ocrBusy = false;
      body.classList.remove('ocr-drop-on');
      body.innerHTML = '<p class="muted" style="font-size:13px;line-height:1.5">안경원 판매 프로그램의 판매 화면을 <b>직접 캡처</b>하거나 <b>카메라로 촬영</b>해 올려 주세요.<br>이미지는 이 기기 안에서만 OCR 처리되며 서버·외부로 전송되지 않습니다.</p>' +
        '<div class="ocr-source-grid" style="margin-top:10px">' +
          '<button type="button" class="btn key ocr-src-btn" id="ocrScreenBtn"><span class="ocr-src-ico">🖥️</span><span>화면 캡처<small>PC · 브라우저</small></span></button>' +
          '<button type="button" class="btn ocr-src-btn" id="ocrCameraBtn"><span class="ocr-src-ico">📷</span><span>카메라 촬영<small>모바일</small></span></button>' +
          '<label class="btn ocr-src-btn" id="ocrFileLabel"><span class="ocr-src-ico">📁</span><span>이미지 불러오기<small>파일 선택</small></span>' +
            '<input type="file" id="ocrFile" accept="image/*" hidden></label>' +
        '</div>' +
        '<input type="file" id="ocrCameraInput" accept="image/*" capture="environment" hidden>' +
        '<div id="ocrPickMsg" class="ocr-msg" role="status" aria-live="polite"></div>' +
        '<div class="faint" style="margin-top:8px">드래그앤드롭 · 클립보드 붙여넣기(Ctrl+V)도 됩니다.</div>' +
        '<div class="faint" style="margin-top:4px">인식 뒤 검수 화면에서 <b>✂️ 영역 지정(자르기)</b>으로 처방표·상품 목록만 다시 인식할 수 있습니다.</div>' +
        '<div class="review-block" style="margin-top:10px">' +
        '<p class="faint">인식 항목: 고객/검사/판매 담당 · 날짜 · R/L 처방(SPH·CYL·AXIS·원용PD·ADD·근용PD·교반) · 나안/교정 VA · 상품코드/상품명/수량/판매가/비고</p></div>' +
        '<div class="faint">Tip: 화면 전체가 선명하게 보이는 캡처일수록 정확도가 높습니다. 결과는 반드시 검수 후 적용됩니다.</div>';
      foot.innerHTML = '<button type="button" class="btn" data-close>닫기</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      body.querySelector('#ocrScreenBtn').addEventListener('click', captureScreen);
      body.querySelector('#ocrCameraBtn').addEventListener('click', function () {
        var inp = document.getElementById('ocrCameraInput'); if (inp) inp.click();
      });
      body.querySelector('#ocrCameraInput').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (f) runOcr(f, 'camera');
      });
      body.querySelector('#ocrFile').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (f) runOcr(f, 'file');
      });
    }

    async function runOcr(file, source) {
      if (ocrBusy) return;
      ocrBusy = true;
      releaseOcrState();
      var previewUrl = URL.createObjectURL(file);
      body.classList.remove('ocr-drop-on');
      body.innerHTML = '<img class="ocr-img" src="' + previewUrl + '" alt="">' +
        '<div class="ocr-progress"><div class="pct" id="ocrPct">0%</div><div class="bar"><i id="ocrBar"></i></div><div class="muted" id="ocrStage">OCR 엔진 준비 중…</div></div>';
      foot.innerHTML = '<button type="button" class="btn" data-close>취소</button>' +
        (source === 'screen' ? recaptureBtnHTML() : '');
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      if (source === 'screen') bindRecapture(foot.querySelector('#ocrRecapture'));
      try {
        var t0 = performance.now();
        var ocr = await RxOCR.recognize(file, function (p) {
          var pct = Math.round((p.progress || 0) * 100);
          var stgEl = document.getElementById('ocrStage');
          if (p.stage === 'recognize') {
            var el = document.getElementById('ocrPct'), bar = document.getElementById('ocrBar');
            if (el) { el.textContent = pct + '%'; bar.style.width = pct + '%'; }
            if (stgEl) stgEl.textContent = '텍스트 인식 중…';
          } else if (p.stage === 'engine') {
            if (stgEl) stgEl.textContent = p.label || 'OCR 엔진 준비 중…';
          } else if (stgEl) {
            stgEl.textContent = p.label || p.stage || 'OCR 엔진 준비 중…';
          }
        });
        var parsed = RxOCR.parseSalesScreen(ocr);
        var matchRes = { results: [] };
        if (parsed.items.length) {
          matchRes = await api('api/products/match', { method: 'POST', body: {
            items: parsed.items.map(function (it, idx) { return { index: idx, code: it.code, name: it.name, brand: '', price: it.price || 0 }; })
          } });
        }
        ocrState = {
          file: file, previewUrl: previewUrl, parsed: parsed, ocr: ocr, elapsed: Math.round((performance.now() - t0) / 100) / 10,
          review: buildOcrReview(parsed, matchRes.results || []), page: 0, source: source || '',
          warnings: (parsed.warnings || []).slice(), note: ''
        };
        ocrBusy = false;
        renderReview();
      } catch (err) {
        ocrBusy = false;
        if (previewUrl) { try { URL.revokeObjectURL(previewUrl); } catch (e0) {} }
        body.innerHTML = renderOcrError(err);
        foot.innerHTML = '<button type="button" class="btn" data-close>닫기</button>' + recaptureBtnHTML();
        foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
        bindRecapture(foot.querySelector('#ocrRecapture'));
        body.querySelector('#ocrRetry').addEventListener('click', renderPick);
      }
    }

    /* OCR 실패 시: 어느 단계에서 어떤 오류(err.message / stack)가 났는지 구체적으로 표시한다. */
    function renderOcrError(err) {
      var build = (window.RxOCR && (RxOCR.build || RxOCR.version)) || 'OCR v9';
      var msg = (err && err.message) ? String(err.message) : String(err);
      var stageLabel = (err && (err.ocrStageLabel || err.ocrStage)) ? String(err.ocrStageLabel || err.ocrStage) : '';
      var diag = (err && err.ocrDiag) || (window.RxOCR && RxOCR.lastDiag ? RxOCR.lastDiag() : null);
      var detail = [];
      if (err && err.stack) detail.push(String(err.stack));
      try { if (diag) detail.push('진단 정보:\n' + JSON.stringify(diag, null, 1)); } catch (e2) {}
      detail.push('현재 주소(baseURI): ' + String(document.baseURI || ''));
      detail.push('빌드: ' + build);
      return '<div class="review-block ocr-error-box">' +
        '<div class="row"><span class="tag red">OCR 실패</span>' +
        (stageLabel ? '<span class="tag amber" id="ocrErrStage">' + esc(stageLabel) + '</span>' : '') +
        '</div>' +
        '<p class="ocr-err-msg" id="ocrErrMsg">' + esc(msg) + '</p>' +
        '<details class="ocr-err-details"><summary>자세한 오류 정보 (단계 · 스택 · 진단)</summary>' +
        '<pre class="ocr-err-pre" id="ocrErrDetail">' + esc(detail.join('\n\n')) + '</pre></details>' +
        '</div>' +
        '<button type="button" class="btn key" id="ocrRetry">다시 시도</button>';
    }

    function buildOcrReview(parsed, matches) {
      var r = parsed.prescription.r, l = parsed.prescription.l;
      var items = parsed.items.map(function (it, idx) {
        var mr = matches.find(function (x) { return x.index === idx; }) || { candidates: [] };
        var cands = mr.candidates || [];
        var selected = null, autoKo = false;
        // 상품코드가 정확히 일치(tier 4)하거나, 한글→영문 자동 매칭이 확실한 1위(koAuto)일 때만 자동 선택한다.
        // 그 밖의 유사·모호 후보는 자동 선택하지 않고 후보 버튼으로 보여 준다.
        if (cands.length && cands[0].tier === 4) selected = cands[0].id;
        else if (cands.length && cands[0].koAuto) { selected = cands[0].id; autoKo = true; }
        var koCand = cands.find(function (x) { return x.koEn; }) || null;
        var koOriginal = (koCand && koCand.koOriginal) || it.name || '';
        return {
          no: it.no, code: it.code, name: it.name, sph: it.sph, cyl: it.cyl, axis: it.axis,
          qty: it.qty || 1, price: (cands.length && selected != null) ? (cands[0].sale_price != null ? cands[0].sale_price : cands[0].price) : (it.price != null ? it.price : 0),
          ocrPrice: it.price, amount: it.amount, remark: it.remark || '', eye: it.eye || '',
          candidates: cands, selected: selected, none: selected == null,
          koEn: !!koCand, koAuto: autoKo, koOriginal: koOriginal, koReverted: false
        };
      });
      var cust = parsed.customer || {};
      return {
        date: parsed.meta.date || todayISO(),
        dob: formatDobValue(parsed.meta.dob || ''),
        name: cust.name || '',
        customNo: cust.custom_number || '',
        gender: cust.gender || '',
        rx: {
          r: { sph: r.sph || '', cyl: r.cyl || '', axis: r.axis || '', far_pd: r.far_pd || '', add: r.add || '', near_pd: r.near_pd || '', prism: r.prism || '', va: r.va || '', bc: r.bc || '', dia: r.dia || '' },
          l: { sph: l.sph || '', cyl: l.cyl || '', axis: l.axis || '', far_pd: l.far_pd || '', add: l.add || '', near_pd: l.near_pd || '', prism: l.prism || '', va: l.va || '', bc: l.bc || '', dia: l.dia || '' }
        },
        vaUncorrected: { r: r.va_uncorrected || '', l: l.va_uncorrected || '' },
        items: items
      };
    }

    function candHTML(it, c, idx) {
      var checked = it.selected === c.id && !it.none;
      var desc = c.desc || descOf(c);
      return '<label class="cand"><input type="radio" name="cand-' + idx + '" data-cand="' + idx + '" data-pid="' + c.id + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="cand-main"><span class="cand-name">' + esc(desc) + '</span>' +
        '<span class="cand-sub">' + esc([c.category, c.brand, c.code ? '코드 ' + c.code : '', c.option].filter(Boolean).join(' · ')) + ' · ' + esc(c.reason || '') +
        (c.reason === '상품명 유사' || c.reason === '가격 일치' ? ' (' + Math.round((c.sim || 0) * 100) + '%)' : '') + '</span></span>' +
        '<span class="cand-price">' + esc(won(c.sale_price != null ? c.sale_price : c.price)) + '</span></label>';
    }

    /* 한글→영문 자동 매칭 UI: 자동 확정 배지 + 원본 한글 툴팁 + 원클릭 원복 + 후보 선택 */
    function koenBadgeHTML(it, idx) {
      var koCands = it.candidates.filter(function (c) { return c.koEn; });
      var sel = (it.selected != null) ? it.candidates.find(function (c) { return c.id === it.selected; }) : null;
      var isAuto = !!(it.koAuto && !it.koReverted && !it.none && sel);
      var h = '';
      h += '<div class="koen-box' + (isAuto ? ' auto' : ' ambig') + '" data-kobox="' + idx + '">';
      if (isAuto) {
        h += '<span class="koen-badge" title="OCR 한글 원본: ' + esc(it.koOriginal) + '">한글→영문 자동</span>';
      } else {
        h += '<span class="koen-badge ambig" title="OCR 한글 원본: ' + esc(it.koOriginal) + '">한글→영문 후보 ' + koCands.length + '개</span>';
      }
      h += '<span class="koen-orig" title="' + esc(it.koOriginal) + '">원본: ' + esc(it.koOriginal) + '</span>';
      if (isAuto && sel) {
        h += '<span class="koen-name">→ ' + esc(sel.desc || descOf(sel)) + '</span>';
        h += '<button type="button" class="btn small ghost" data-ko-revert="' + idx + '" title="OCR 한글 원본 그대로 영수증에 적용">↩ 원본으로 되돌리기</button>';
      }
      if (koCands.length) {
        h += '<label class="koen-sel"><span class="lbl">' + (isAuto ? '다른 후보로 바꾸기' : '후보 선택') + '</span><select data-ko-select="' + idx + '">';
        if (it.selected == null) h += '<option value="" selected disabled>— 후보를 선택해 주세요 —</option>';
        koCands.forEach(function (c) {
          h += '<option value="' + c.id + '"' + ((it.selected === c.id && !it.none) ? ' selected' : '') + '>' +
            esc((c.desc || descOf(c)) + ' · ' + won(c.sale_price != null ? c.sale_price : c.price)) + '</option>';
        });
        h += '<option value="none"' + (it.none ? ' selected' : '') + '>일치 상품 없음 — OCR 원본 그대로</option>';
        h += '</select></label>';
      }
      h += '</div>';
      if (!isAuto && koCands.length) {
        h += '<div class="ko-cand-row">' + koCands.map(function (c) {
          return '<button type="button" class="ko-cand-btn' + ((it.selected === c.id && !it.none) ? ' on' : '') + '" data-ko-pick="' + idx + ':' + c.id + '">' +
            '<b>' + esc(c.desc || descOf(c)) + '</b>' +
            '<span>' + esc(won(c.sale_price != null ? c.sale_price : c.price)) + '</span>' +
            '<small>' + esc([c.brand, c.code, c.option].filter(Boolean).join(' · ')) + ' · 일치도 ' + Math.round((c.koScore || 0) * 100) + '%</small></button>';
        }).join('') +
        '<button type="button" class="ko-cand-btn none' + (it.none ? ' on' : '') + '" data-ko-pick="' + idx + ':none"><b>일치 상품 없음</b><small>OCR 원본 그대로 영수증에 적용</small></button></div>';
      }
      return h;
    }

    function renderReview() {
      var rv = ocrState.review, meta = ocrState.parsed.meta, totals = ocrState.parsed.totals;
      var warns = (ocrState.warnings != null ? ocrState.warnings : ocrState.parsed.warnings) || [];
      var h = '<img class="ocr-img" src="' + ocrState.previewUrl + '" alt="">';
      h += '<div class="row ocr-top-row" style="margin-bottom:8px"><span class="tag green">OCR 완료 ' + ocrState.elapsed + '초</span>' +
        '<span class="chip-static">품목 ' + rv.items.length + '개</span>' +
        (totals.amount != null ? '<span class="chip-static">화면 판매금액 ' + esc(won(totals.amount)) + '</span>' : '') +
        '<button type="button" class="btn small ocr-crop-open" id="ocrCropBtn" title="원본 스크린샷에서 영역을 직접 골라 다시 인식">✂️ 영역 지정(자르기)</button></div>';
      if (ocrState.note) h += '<div class="ocr-note" id="ocrPartNote" role="status">' + esc(ocrState.note) + '</div>';
      if (warns.length) {
        h += '<div class="review-block" style="background:var(--amber-soft)"><h4 style="color:var(--amber)">검수 필요</h4>' +
          warns.map(function (w) { return '<div style="font-size:12.5px;color:var(--amber)">· ' + esc(w) + '</div>'; }).join('') + '</div>';
      }
      h += '<div class="review-block"><h4>기본 정보</h4><div class="review-grid">' +
        '<label class="field"><span class="lbl">Date (판매일)</span><input type="date" id="orvDate" value="' + esc(rv.date) + '"></label>' +
        '<label class="field"><span class="lbl">D.O.B</span><input type="text" id="orvDob" inputmode="numeric" maxlength="10" placeholder="YYYY-MM-DD (예: 19880430)" value="' + esc(rv.dob || '') + '"></label>' +
        '<label class="field"><span class="lbl">Name (고객명)</span><input type="text" id="orvName" placeholder="고객 이름" autocomplete="off" value="' + esc(rv.name || '') + '"></label>' +
        '<label class="field"><span class="lbl">Custom Number (고객번호)</span><input type="text" id="orvCustomNo" inputmode="numeric" placeholder="고객번호" autocomplete="off" value="' + esc(rv.customNo || '') + '"></label>' +
        '</div><div class="faint" style="margin-top:6px">' + [rv.gender ? '성별 ' + rv.gender : '', meta.sale_date ? '판매일자 ' + meta.sale_date : '', meta.exam_date ? '검사일자 ' + meta.exam_date : '', meta.exam_staff ? '검사담당 ' + meta.exam_staff : '', meta.sale_staff ? '판매담당 ' + meta.sale_staff : ''].filter(Boolean).map(esc).join(' · ') + '</div></div>';

      // prescription review
      var rxLabels = [['sph', 'SPH'], ['cyl', 'CYL'], ['axis', 'AXIS (0-180)'], ['far_pd', 'FAR PD'], ['add', 'ADD'], ['near_pd', 'NEAR PD'], ['prism', 'Prism'], ['va', 'VA(교정)']];
      // RGP(하드렌즈) 처방표처럼 BC/DIA 를 읽어냈으면 그 두 칸도 보여 준다
      if (rv.rx.r.bc || rv.rx.l.bc || rv.rx.r.dia || rv.rx.l.dia) rxLabels = rxLabels.concat([['bc', 'BC'], ['dia', 'DIA']]);
      h += '<div class="review-block"><h4>처방 정보 (O.D · O.S)</h4><div style="overflow-x:auto"><table class="review-rx"><thead><tr><th></th>' +
        rxLabels.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
      ['r', 'l'].forEach(function (eye) {
        h += '<tr><th>' + (eye === 'r' ? 'O.D' : 'O.S') + '</th>' + rxLabels.map(function (x) {
          return '<td><input type="text" data-rxeye="' + eye + '" data-rxfield="' + x[0] + '" value="' + esc(rv.rx[eye][x[0]]) + '" inputmode="' + (x[0] === 'axis' ? 'numeric' : 'decimal') + '"></td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table></div><div class="faint" style="margin-top:4px">나안(비교정) 시력 — O.D: ' + esc(rv.vaUncorrected.r || '-') + ' / O.S: ' + esc(rv.vaUncorrected.l || '-') + ' · VA에는 교정시력을 넣었습니다.</div></div>';

      // items
      rv.items.forEach(function (it, idx) {
        h += '<div class="ocr-item-card" data-oitem="' + idx + '">' +
          '<div class="ocr-item-head"><span class="tag blue">No.' + esc(it.no) + '</span>' +
          '<span>OCR: <b>' + esc(it.code || '코드없음') + '</b> ' + esc(it.name || '') + '</span>' +
          (it.sph || it.cyl || it.axis ? '<span class="chip-static">SPH ' + esc(it.sph || '-') + ' · CYL ' + esc(it.cyl || '-') + (it.axis ? ' · AXIS ' + esc(it.axis) : '') + '</span>' : '') +
          '</div>' +
          '<div class="ocr-item-fields">' +
          '<label class="field"><span class="lbl">상품코드</span><input type="text" data-ifield="code" value="' + esc(it.code) + '"></label>' +
          '<label class="field" style="grid-column: span 2"><span class="lbl">상품명 (OCR)</span><input type="text" data-ifield="name" value="' + esc(it.name) + '"></label>' +
          '<label class="field"><span class="lbl">수량</span><input type="number" min="1" data-ifield="qty" value="' + it.qty + '"></label>' +
          '<label class="field"><span class="lbl">판매가</span><input type="text" inputmode="numeric" data-ifield="price" value="' + esc(fmtNum(it.price)) + '"></label>' +
          '<label class="field"><span class="lbl">O.D / O.S</span><select data-ifield="eye"><option value=""' + (!it.eye ? ' selected' : '') + '>없음</option><option value="R"' + (it.eye === 'R' ? ' selected' : '') + '>O.D (우안)</option><option value="L"' + (it.eye === 'L' ? ' selected' : '') + '>O.S (좌안)</option></select></label>' +
          '<label class="field"><span class="lbl">비고</span><input type="text" data-ifield="remark" value="' + esc(it.remark) + '"></label>' +
          '</div>' +
          (it.koEn
            ? (koenBadgeHTML(it, idx) + '</div>')
            : ('<div style="margin-top:8px;font-size:12.5px;font-weight:800;color:var(--quiet)">상품 DB 매칭 결과 — ' + (it.candidates.length ? '선택해 주세요' : '후보 없음') + '</div>' +
              '<div class="cand-list">' +
              it.candidates.map(function (c) { return candHTML(it, c, idx); }).join('') +
              '<label class="cand none"><input type="radio" name="cand-' + idx + '" data-cand="' + idx + '" data-pid="none"' + (it.none ? ' checked' : '') + '>' +
              '<span class="cand-main"><span class="cand-name">일치 상품 없음 — OCR 값 그대로 영수증에 적용</span>' +
              '<span class="cand-sub">카테고리는 R/L이면 Lens, 아니면 Other로 추가됩니다. 필요하면 상품관리에서 나중에 등록하세요.</span></span></label>' +
              '</div></div>'));
      });
      h += '<p class="faint">OCR이 잘못 읽은 값은 위에서 직접 고친 뒤 [적용]을 눌러 주세요. OCR은 자동 확정하지 않습니다.</p>';
      body.innerHTML = h;
      foot.innerHTML = '<button type="button" class="btn" data-close>취소</button>' + recaptureBtnHTML() + '<button type="button" class="btn" id="ocrAgain">다른 이미지</button><button type="button" class="btn key" id="ocrApply">검수 완료 · 적용</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      bindRecapture(foot.querySelector('#ocrRecapture'));
      foot.querySelector('#ocrAgain').addEventListener('click', function () { releaseOcrState(); renderPick(); });
      foot.querySelector('#ocrApply').addEventListener('click', applyReview);
      body.querySelectorAll('.ocr-crop-open').forEach(function (b) { b.addEventListener('click', openCropStage); });
      body.querySelectorAll('[data-ko-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = String(b.dataset.koPick || '').split(':');
          pickKo(Number(p[0]), p[1]);
        });
      });
      body.querySelectorAll('[data-ko-revert]').forEach(function (b) {
        b.addEventListener('click', function () { revertKo(Number(b.dataset.koRevert)); });
      });

    }

    /* ================================================================
     * OCR v9 — 영역 지정(자르기)
     * 원본 스크린샷 위에서 직사각형을 드래그해 일부 영역만 다시 인식한다.
     *  - 전체 영역 다시 인식 : 선택 영역을 판매화면처럼 parseSalesScreen 으로 전체 재해석
     *  - 처방표만 인식       : 선택 영역의 O.D / O.S 처방표만 덮어쓰기 (상품·판매일·고객 유지)
     *  - 상품 목록만 인식     : 선택 영역의 상품 목록만 덮어쓰기 (처방표·판매일·고객 유지)
     * ================================================================ */
    var CROP_MODES = {
      all: { label: '전체 영역 다시 인식', desc: '선택한 영역을 판매화면 전체처럼 다시 읽어 날짜·고객·처방·상품을 모두 새로 채웁니다.' },
      rx: { label: '처방표만 인식', desc: '선택한 영역에서 O.D / O.S 처방표만 읽어 덮어씁니다. 상품·판매일·고객 정보는 그대로 둡니다.' },
      items: { label: '상품 목록만 인식', desc: '선택한 영역에서 구매 상품 목록만 읽어 덮어씁니다. 처방표·판매일·고객 정보는 그대로 둡니다.' }
    };
    var CROP_ZOOMS = [1, 1.5, 2, 2.5, 3];

    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function getImageDims(url) {
      return new Promise(function (resolve, reject) {
        var im = new Image();
        im.onload = function () { resolve({ w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }); };
        im.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
        im.src = url;
      });
    }
    async function openCropStage() {
      if (!ocrState || ocrBusy) return;
      var url = ocrState.previewUrl;
      var dims;
      try { dims = await getImageDims(url); }
      catch (e) { toast('이미지를 열 수 없어 영역을 지정할 수 없습니다.', true); return; }
      if (!ocrState || !document.body.contains(m.el) || ocrState.previewUrl !== url) return;
      if (!cropState || cropState.origW !== dims.w || cropState.origH !== dims.h) {
        cropState = { mode: cropState ? cropState.mode : 'all', rect: { x: 0, y: 0, w: 1, h: 1 }, zoomIdx: 0, origW: dims.w, origH: dims.h };
      }
      renderCropStage();
    }

    function showCropMsg(text) {
      var el = document.getElementById('cropMsg');
      if (el) { el.textContent = text; el.hidden = false; }
    }
    function hideCropMsg() {
      var el = document.getElementById('cropMsg');
      if (el) el.hidden = true;
    }

    function renderCropStage() {
      if (!ocrState || !cropState) return;
      body.classList.remove('ocr-drop-on');
      var c = cropState;
      body.innerHTML =
        '<div class="crop-modes" role="group" aria-label="영역 인식 방식">' +
          ['all', 'rx', 'items'].map(function (k) {
            return '<button type="button" class="crop-mode' + (c.mode === k ? ' on' : '') + '" data-cropmode="' + k + '" aria-pressed="' + (c.mode === k ? 'true' : 'false') + '">' + esc(CROP_MODES[k].label) + '</button>';
          }).join('') +
        '</div>' +
        '<p class="crop-desc" id="cropDesc">' + esc(CROP_MODES[c.mode].desc) + '</p>' +
        '<div class="crop-zoombar">' +
          '<span class="crop-zoom-label">보기</span>' +
          '<button type="button" class="btn small crop-zoom-btn" id="cropZoomOut" aria-label="축소">−</button>' +
          '<span class="crop-zoom-val" id="cropZoomVal">100%</span>' +
          '<button type="button" class="btn small crop-zoom-btn" id="cropZoomIn" aria-label="확대">＋</button>' +
          '<button type="button" class="btn small" id="cropZoomFit">전체 보기</button>' +
          '<span class="crop-sel-size" id="cropSelSize"></span>' +
        '</div>' +
        '<div class="crop-scroll" id="cropScroll"><div class="crop-pad"><div class="crop-stage" id="cropStage">' +
          '<img class="crop-img" id="cropImg" src="' + ocrState.previewUrl + '" alt="업로드한 판매화면 스크린샷" draggable="false">' +
          '<div class="crop-box" id="cropBox">' +
            ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(function (hd) { return '<span class="crop-handle ch-' + hd + '" data-h="' + hd + '"></span>'; }).join('') +
          '</div>' +
        '</div></div></div>' +
        '<p class="crop-hint">사진 위를 드래그해 인식할 영역을 고르세요. 상자 안을 끌면 이동, 모서리·변 핸들로 크기를 조정할 수 있습니다.</p>' +
        '<div class="crop-msg" id="cropMsg" role="alert" hidden></div>';

      foot.innerHTML = '<button type="button" class="btn" id="cropCancel">취소</button>' +
        '<button type="button" class="btn" id="cropReset">초기화</button>' +
        '<button type="button" class="btn key" id="cropRun">이 영역으로 인식</button>';

      foot.querySelector('#cropCancel').addEventListener('click', function () { renderReview(); });
      foot.querySelector('#cropReset').addEventListener('click', function () {
        if (!cropState) return;
        cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
        cropState.zoomIdx = 0;
        hideCropMsg();
        var z = document.getElementById('cropZoomVal'); if (z) z.textContent = '100%';
        applyCropLayout(false);
      });
      foot.querySelector('#cropRun').addEventListener('click', runCropStage);

      body.querySelectorAll('.crop-mode').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!cropState) return;
          cropState.mode = b.dataset.cropmode;
          body.querySelectorAll('.crop-mode').forEach(function (x) {
            var on = x.dataset.cropmode === cropState.mode;
            x.classList.toggle('on', on);
            x.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          var d = document.getElementById('cropDesc');
          if (d) d.textContent = CROP_MODES[cropState.mode].desc;
          hideCropMsg();
        });
      });
      document.getElementById('cropZoomIn').addEventListener('click', function () { setCropZoom(cropState.zoomIdx + 1); });
      document.getElementById('cropZoomOut').addEventListener('click', function () { setCropZoom(cropState.zoomIdx - 1); });
      document.getElementById('cropZoomFit').addEventListener('click', function () { setCropZoom(0); });

      bindCropPointer();
      applyCropLayout(false);
    }

    function setCropZoom(idx) {
      if (!cropState) return;
      idx = Math.max(0, Math.min(CROP_ZOOMS.length - 1, idx));
      if (idx === cropState.zoomIdx) return;
      cropState.zoomIdx = idx;
      var z = document.getElementById('cropZoomVal');
      if (z) z.textContent = Math.round(CROP_ZOOMS[idx] * 100) + '%';
      applyCropLayout(true);
    }

    function applyCropLayout(centerOnSel) {
      var sc = document.getElementById('cropScroll'), st = document.getElementById('cropStage');
      if (!sc || !st || !cropState) return;
      var base = Math.max(160, sc.clientWidth - 24);
      var zoom = CROP_ZOOMS[cropState.zoomIdx] || 1;
      var w = Math.round(base * zoom);
      var hh = Math.max(1, Math.round(w * cropState.origH / Math.max(1, cropState.origW)));
      st.style.width = w + 'px';
      st.style.height = hh + 'px';
      drawCropBox();
      updateCropSelSize();
      if (centerOnSel) {
        var r = cropState.rect;
        var cx = (r.x + r.w / 2) * w + 12;
        var cy = (r.y + r.h / 2) * hh + 12;
        sc.scrollLeft = Math.max(0, Math.round(cx - sc.clientWidth / 2));
        sc.scrollTop = Math.max(0, Math.round(cy - sc.clientHeight / 2));
      }
    }

    function drawCropBox() {
      var box = document.getElementById('cropBox'), st = document.getElementById('cropStage');
      if (!box || !st || !cropState) return;
      var r = cropState.rect;
      var W = st.clientWidth, H = st.clientHeight;
      box.style.left = Math.round(r.x * W) + 'px';
      box.style.top = Math.round(r.y * H) + 'px';
      var bw = Math.max(6, Math.round(r.w * W));
      var bh = Math.max(6, Math.round(r.h * H));
      box.style.width = bw + 'px';
      box.style.height = bh + 'px';
      /* 작은 상자에서는 변 중간 핸들이 상자 안을 덮어 '이동' 드래그를 막으므로 숨긴다(모서리 핸들만) */
      box.classList.toggle('tiny', bw < 46 || bh < 46);
    }

    function updateCropSelSize() {
      var el = document.getElementById('cropSelSize');
      if (!el || !cropState) return;
      var r = cropState.rect;
      var pw = Math.max(1, Math.round(r.w * cropState.origW));
      var ph = Math.max(1, Math.round(r.h * cropState.origH));
      el.textContent = '선택 ' + pw + ' × ' + ph + ' px';
    }

    function bindCropPointer() {
      var st = document.getElementById('cropStage'), box = document.getElementById('cropBox');
      if (!st || !box) return;
      var drag = null;
      function pt(e) {
        var rc = st.getBoundingClientRect();
        return { x: clamp01((e.clientX - rc.left) / Math.max(1, rc.width)), y: clamp01((e.clientY - rc.top) / Math.max(1, rc.height)) };
      }
      function mins() {
        var rc = st.getBoundingClientRect();
        return { w: Math.max(0.02, 28 / Math.max(1, rc.width)), h: Math.max(0.02, 28 / Math.max(1, rc.height)) };
      }
      function onDown(e) {
        if (ocrBusy || !cropState) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        var handle = e.target && e.target.closest ? e.target.closest('.crop-handle') : null;
        var r = cropState.rect;
        var full = r.w >= 0.999 && r.h >= 0.999;
        var inBox = !!handle || e.target === box || (box.contains && box.contains(e.target));
        var p = pt(e);
        var kind = handle ? 'resize' : (inBox && !full ? 'move' : 'new');
        drag = { id: e.pointerId, kind: kind, dir: handle ? handle.getAttribute('data-h') : '', start: p, orig: { x: r.x, y: r.y, w: r.w, h: r.h }, newRect: null };
        if (kind === 'new') drag.newRect = { x: p.x, y: p.y, w: 0, h: 0 };
        try { st.setPointerCapture(e.pointerId); } catch (e0) {}
        hideCropMsg();
      }
      function onMove(e) {
        if (!drag || e.pointerId !== drag.id) return;
        e.preventDefault();
        var p = pt(e);
        var mn = mins();
        var o = drag.orig;
        var dx = p.x - drag.start.x, dy = p.y - drag.start.y;
        if (drag.kind === 'move') {
          cropState.rect = {
            x: Math.max(0, Math.min(1 - o.w, o.x + dx)),
            y: Math.max(0, Math.min(1 - o.h, o.y + dy)),
            w: o.w, h: o.h
          };
        } else if (drag.kind === 'resize') {
          var x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h, d = drag.dir;
          if (d.indexOf('w') >= 0) x0 = Math.max(0, Math.min(x1 - mn.w, o.x + dx));
          if (d.indexOf('e') >= 0) x1 = Math.min(1, Math.max(x0 + mn.w, o.x + o.w + dx));
          if (d.indexOf('n') >= 0) y0 = Math.max(0, Math.min(y1 - mn.h, o.y + dy));
          if (d.indexOf('s') >= 0) y1 = Math.min(1, Math.max(y0 + mn.h, o.y + o.h + dy));
          cropState.rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
        } else {
          var nx = clamp01(p.x), ny = clamp01(p.y);
          var rx0 = Math.min(drag.start.x, nx), ry0 = Math.min(drag.start.y, ny);
          var rw = Math.abs(nx - drag.start.x), rh = Math.abs(ny - drag.start.y);
          drag.newRect = { x: rx0, y: ry0, w: rw, h: rh };
          if (rw >= mn.w && rh >= mn.h) cropState.rect = { x: rx0, y: ry0, w: rw, h: rh };
        }
        drawCropBox();
        updateCropSelSize();
      }
      function onUp(e) {
        if (!drag || e.pointerId !== drag.id) return;
        try { st.releasePointerCapture(e.pointerId); } catch (e0) {}
        var d = drag; drag = null;
        if (d.kind === 'new') {
          var mn = mins();
          var nr = d.newRect;
          if (!nr || nr.w < mn.w || nr.h < mn.h) cropState.rect = d.orig;
          drawCropBox();
          updateCropSelSize();
        }
      }
      st.addEventListener('pointerdown', onDown);
      st.addEventListener('pointermove', onMove);
      st.addEventListener('pointerup', onUp);
      st.addEventListener('pointercancel', onUp);
      st.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }

    function applyOcrProgress(p) {
      var pct = Math.round((p.progress || 0) * 100);
      var stgEl = document.getElementById('ocrStage');
      if (p.stage === 'recognize') {
        var el = document.getElementById('ocrPct'), bar = document.getElementById('ocrBar');
        if (el) el.textContent = pct + '%';
        if (bar) bar.style.width = pct + '%';
        if (stgEl) stgEl.textContent = '선택 영역 텍스트 인식 중…';
      } else if (p.stage === 'engine') {
        if (stgEl) stgEl.textContent = p.label || 'OCR 엔진 준비 중…';
      } else if (stgEl) {
        stgEl.textContent = p.label || p.stage || 'OCR 엔진 준비 중…';
      }
    }

    function makeCropPreview(url, px) {
      return new Promise(function (resolve, reject) {
        var im = new Image();
        im.onload = function () {
          try {
            var s = Math.min(1, 720 / Math.max(px.w, px.h));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(px.w * s));
            c.height = Math.max(1, Math.round(px.h * s));
            var cx = c.getContext('2d');
            cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, c.width, c.height);
            cx.drawImage(im, px.x, px.y, px.w, px.h, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/jpeg', 0.86));
          } catch (e) { reject(e); }
        };
        im.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
        im.src = url;
      });
    }

    function scoreRxDict(rx) {
      var keys = ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'bc', 'dia', 'va', 'va_uncorrected'];
      var n = 0;
      ['r', 'l'].forEach(function (e) {
        if (!rx || !rx[e]) return;
        keys.forEach(function (k) {
          var v = rx[e][k];
          if (v) { n += 1; if (/^[+-]/.test(String(v))) n += 0.25; }
        });
      });
      return n;
    }
    function scoreItemsList(items) {
      var n = 0;
      (items || []).forEach(function (it) {
        ['code', 'name', 'price', 'amount', 'qty', 'sph', 'cyl', 'axis', 'remark', 'eye', 'service', 'discount'].forEach(function (k) {
          var v = it[k];
          if (v === '' || v == null) return;
          n += 1;
          if ((k === 'sph' || k === 'cyl') && /^[+-]/.test(String(v))) n += 0.25;
        });
      });
      return n;
    }
    function scoreAllParsed(p) {
      var n = scoreRxDict(p.prescription) + scoreItemsList(p.items);
      if (p.meta && p.meta.date) n += 1;
      if (p.customer && (p.customer.name || p.customer.custom_number)) n += 1;
      return n;
    }

    /* 영역을 두 배율(2000px / 2200px)로 읽어, 모드별 완성도 점수가 높은 결과를 고른다. */
    async function recognizeBestForMode(mode, px) {
      var widths = [2000, 2200];
      var best = null;
      for (var wi = 0; wi < widths.length; wi++) {
        var ocr;
        try {
          ocr = await RxOCR.recognizeRegion(ocrState.file, px, function (p) {
            if (p.stage === 'recognize') {
              applyOcrProgress({ stage: 'recognize', progress: Math.min(1, (wi + (p.progress || 0)) / widths.length) });
            } else {
              applyOcrProgress(p);
            }
          }, { targetWidth: widths[wi] });
        } catch (e) {
          if (wi === 0) throw e;
          break;
        }
        var parsed, score;
        if (mode === 'rx') {
          parsed = RxOCR.parseRxRegion(ocr);
          score = parsed.found ? scoreRxDict(parsed.prescription) : 0;
        } else if (mode === 'items') {
          parsed = RxOCR.parseItemsRegion(ocr);
          score = scoreItemsList(parsed.items);
        } else {
          parsed = RxOCR.parseSalesScreen(ocr);
          score = scoreAllParsed(parsed);
        }
        if (!best || score > best.score) best = { score: score, ocr: ocr, parsed: parsed };
      }
      return best;
    }

    function itemWarningsOf(items) {
      var out = [];
      var anyCode = items.some(function (it) { return !!it.code; });
      items.forEach(function (it) {
        if (anyCode && !it.code) out.push('No.' + it.no + ' 상품코드를 인식하지 못했습니다.');
        if (!it.name) out.push('No.' + it.no + ' 상품명을 인식하지 못했습니다.');
        if (it.price == null) out.push('No.' + it.no + ' 판매가를 인식하지 못했습니다.');
      });
      return out;
    }

    async function runCropStage() {
      if (ocrBusy || !ocrState || !cropState) return;
      var r = cropState.rect;
      var ow = cropState.origW, oh = cropState.origH;
      var px = { x: Math.max(0, Math.round(r.x * ow)), y: Math.max(0, Math.round(r.y * oh)), w: Math.round(r.w * ow), h: Math.round(r.h * oh) };
      px.w = Math.min(px.w, ow - px.x);
      px.h = Math.min(px.h, oh - px.y);
      if (px.w < 24 || px.h < 16) { showCropMsg('선택한 영역이 너무 작습니다. 조금 더 크게 지정해 주세요.'); return; }
      var mode = cropState.mode;
      ocrBusy = true;
      var previewUrl = '';
      try { previewUrl = await makeCropPreview(ocrState.previewUrl, px); } catch (e0) { previewUrl = ''; }
      if (!document.body.contains(m.el)) { ocrBusy = false; return; }
      if (!previewUrl) previewUrl = ocrState.previewUrl;
      body.innerHTML = '<img class="ocr-img ocr-crop-preview" src="' + previewUrl + '" alt="선택 영역 미리보기">' +
        '<div class="ocr-progress"><div class="pct" id="ocrPct">0%</div><div class="bar"><i id="ocrBar"></i></div><div class="muted" id="ocrStage">선택 영역 인식 준비 중…</div></div>';
      foot.innerHTML = '<button type="button" class="btn" disabled>선택 영역 인식 중…</button>';
      try {
        var t0 = performance.now();
        var best = await recognizeBestForMode(mode, px);
        var ocr = best.ocr, parsed = best.parsed;
        var elapsed = Math.round((performance.now() - t0) / 100) / 10;
        if (!document.body.contains(m.el)) { ocrBusy = false; return; }
        var areaTxt = px.w + '×' + px.h;
        if (mode === 'all') {
          var matchRes = { results: [] };
          if (parsed.items && parsed.items.length) {
            matchRes = await api('api/products/match', { method: 'POST', body: {
              items: parsed.items.map(function (it, idx) { return { index: idx, code: it.code, name: it.name, brand: '', price: it.price || 0 }; })
            } });
          }
          /* 선택 영역 밖의 정보(예: 왼쪽 고객 사이드바)는 새로 읽을 수 없으므로,
           * 영역에서 찾지 못한 항목은 기존 검수 값을 그대로 둔다. */
          var prevTotals = ocrState.parsed ? ocrState.parsed.totals : null;
          if ((!parsed.totals || parsed.totals.amount == null) && prevTotals) parsed.totals = prevTotals;
          var newRev = buildOcrReview(parsed, matchRes.results || []);
          var oldRev = ocrState.review;
          var anyNewRx = ['r', 'l'].some(function (e) {
            return ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'bc', 'dia', 'va'].some(function (k) { return !!newRev.rx[e][k]; });
          });
          var gotItems = !!(newRev.items && newRev.items.length);
          ocrState.review = {
            date: (parsed.meta && parsed.meta.date) ? newRev.date : oldRev.date,
            dob: newRev.dob || oldRev.dob,
            name: newRev.name || oldRev.name,
            customNo: newRev.customNo || oldRev.customNo,
            gender: newRev.gender || oldRev.gender,
            rx: anyNewRx ? newRev.rx : oldRev.rx,
            vaUncorrected: anyNewRx ? newRev.vaUncorrected : oldRev.vaUncorrected,
            items: gotItems ? newRev.items : oldRev.items
          };
          ocrState.ocr = ocr;
          ocrState.parsed = parsed;
          ocrState.warnings = gotItems ? (parsed.warnings || []).slice() : (parsed.warnings || []).filter(function (w) { return !/상품 목록|No\./.test(w); });
          ocrState.note = '✂️ 선택 영역(' + areaTxt + ')을 다시 인식했습니다 — 날짜·고객·처방·상품을 새로 채웠습니다 · ' + elapsed + '초';
          ocrBusy = false;
          renderReview();
          return;
        }
        if (mode === 'rx') {
          if (!parsed.found) {
            ocrBusy = false; renderCropStage();
            showCropMsg('선택한 영역에서 처방표(O.D / O.S)를 찾지 못했습니다. 처방표가 포함되도록 다시 지정해 주세요.');
            return;
          }
          var rv = ocrState.review;
          ['r', 'l'].forEach(function (eye) {
            var src = (parsed.prescription && parsed.prescription[eye]) || {};
            rv.rx[eye] = {
              sph: src.sph || '', cyl: src.cyl || '', axis: src.axis || '', far_pd: src.far_pd || '',
              add: src.add || '', near_pd: src.near_pd || '', prism: src.prism || '',
              va: src.va || '', bc: src.bc || '', dia: src.dia || ''
            };
          });
          rv.vaUncorrected = {
            r: (parsed.prescription && parsed.prescription.r && parsed.prescription.r.va_uncorrected) || '',
            l: (parsed.prescription && parsed.prescription.l && parsed.prescription.l.va_uncorrected) || ''
          };
          ocrState.warnings = [];
          ocrState.note = '✂️ 처방표 영역(' + areaTxt + ')만 다시 인식해 O.D / O.S 처방표를 덮어썼습니다 — 상품 ' + rv.items.length + '건 · 판매일 · 고객 정보는 유지 · ' + elapsed + '초';
          ocrBusy = false;
          renderReview();
          return;
        }
        /* items */
        if (!parsed.items.length) {
          ocrBusy = false; renderCropStage();
          showCropMsg('선택한 영역에서 상품 목록을 찾지 못했습니다. 상품 행이 포함되도록 다시 지정해 주세요.');
          return;
        }
        var matchRes2 = await api('api/products/match', { method: 'POST', body: {
          items: parsed.items.map(function (it, idx) { return { index: idx, code: it.code, name: it.name, brand: '', price: it.price || 0 }; })
        } });
        var tmpRev = buildOcrReview({ meta: {}, customer: {}, prescription: { r: {}, l: {} }, items: parsed.items }, matchRes2.results || []);
        ocrState.review.items = tmpRev.items;
        ocrState.warnings = itemWarningsOf(parsed.items);
        ocrState.note = '✂️ 상품 목록 영역(' + areaTxt + ')만 다시 인식해 상품 ' + parsed.items.length + '건을 덮어썼습니다 — 처방표 · 판매일 · 고객 정보는 유지 · ' + elapsed + '초';
        ocrBusy = false;
        renderReview();
      } catch (err) {
        ocrBusy = false;
        if (!document.body.contains(m.el)) return;
        body.innerHTML = renderOcrError(err);
        foot.innerHTML = '<button type="button" class="btn" data-close>닫기</button><button type="button" class="btn" id="ocrCropRetry">✂️ 영역 다시 지정</button>';
        foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
        var rb = foot.querySelector('#ocrCropRetry');
        if (rb) rb.addEventListener('click', function () { renderCropStage(); });
        var rb2 = body.querySelector('#ocrRetry');
        if (rb2) rb2.addEventListener('click', function () { renderCropStage(); });
      }
    }

    function pickKo(idx, pid) {
      if (!ocrState) return;
      var it = ocrState.review.items[idx];
      if (!it) return;
      if (pid === 'none' || pid === '' || pid == null) {
        it.none = true; it.selected = null; it.koReverted = true;
        it.price = it.ocrPrice != null ? it.ocrPrice : 0;
      } else {
        it.none = false; it.selected = Number(pid); it.koReverted = false;
        var c = it.candidates.find(function (x) { return x.id === it.selected; });
        if (c) it.price = (c.sale_price != null ? c.sale_price : c.price);
      }
      renderReview();
    }
    function revertKo(idx) {
      if (!ocrState) return;
      var it = ocrState.review.items[idx];
      if (!it) return;
      it.none = true; it.selected = null; it.koReverted = true;
      it.price = it.ocrPrice != null ? it.ocrPrice : 0;
      renderReview();
    }

    function onReviewInput(e) {
      if (!ocrState) return;
      var rv = ocrState.review;
      var t = e.target;
      if (t.dataset && t.dataset.koSelect != null) { pickKo(Number(t.dataset.koSelect), t.value); return; }
      if (t.id === 'orvDate') { rv.date = t.value; return; }
      if (t.id === 'orvDob') { rv.dob = applyDobMask(t); return; }
      if (t.id === 'orvName') { rv.name = t.value.trim(); return; }
      if (t.id === 'orvCustomNo') { rv.customNo = t.value.trim(); return; }
      if (t.dataset.rxeye) { rv.rx[t.dataset.rxeye][t.dataset.rxfield] = t.value.trim(); return; }
      var card = t.closest('[data-oitem]');
      if (!card) return;
      var it = rv.items[Number(card.dataset.oitem)];
      if (t.dataset.cand != null) {
        var pid = t.dataset.pid;
        if (pid === 'none') { it.none = true; it.selected = null; }
        else {
          it.none = false; it.selected = Number(pid);
          var c = it.candidates.find(function (x) { return x.id === it.selected; });
          if (c && t.type === 'radio') {
            // if the user hasn't customised price, fill DB selling price
            var priceInput = card.querySelector('[data-ifield="price"]');
            if (priceInput) { it.price = c.sale_price != null ? c.sale_price : c.price; priceInput.value = fmtNum(it.price); }
            var eyeSel = card.querySelector('[data-ifield="eye"]');
            if (eyeSel && !it.eye && c.category === 'Lens') { /* keep blank; user decides */ }
          }
        }
        return;
      }
      var f = t.dataset.ifield;
      if (!f) return;
      if (f === 'qty') it.qty = Math.max(1, parseInt(t.value, 10) || 1);
      else if (f === 'price') it.price = parseInt(String(t.value).replace(/\D/g, ''), 10) || 0;
      else if (f === 'code') it.code = t.value.trim();
      else if (f === 'name') it.name = t.value.trim();
      else if (f === 'remark') it.remark = t.value.trim();
      else if (f === 'eye') it.eye = t.value;
    }

    async function applyReview() {
      if (!ocrState) return;
      var rv = ocrState.review;
      // axis validation
      for (var k = 0; k < 2; k++) {
        var eye = k === 0 ? 'r' : 'l';
        var ax = String(rv.rx[eye].axis || '').trim();
        if (ax !== '' && (!/^\d{1,3}$/.test(ax) || Number(ax) > 180)) {
          toast((eye === 'r' ? 'O.D' : 'O.S') + ' AXIS는 0~180 사이여야 합니다.', true); return;
        }
      }
      // every item needs a choice
      for (var i = 0; i < rv.items.length; i++) {
        var it = rv.items[i];
        if (!it.none && it.selected == null) {
          toast('No.' + it.no + ' 상품의 매칭 상품을 선택하거나 [일치 상품 없음]을 선택해 주세요.', true); return;
        }
      }
      // apply into receipt
      var r = S.receipt;
      r.date = rv.date || r.date;
      if (rv.name != null && rv.name !== '') r.customer.name = rv.name;
      if (rv.customNo != null && rv.customNo !== '') r.customer.custom_number = rv.customNo;
      if (rv.dob != null && rv.dob !== '') r.customer.dob = formatDobValue(rv.dob);
      ['r', 'l'].forEach(function (eye) {
        RX_FIELDS.forEach(function (f) { r.prescription[eye][f] = rv.rx[eye][f] || ''; });
      });
      // fill SPH/CYL from items when the top table left them blank
      rv.items.forEach(function (it) {
        var eye = it.eye ? it.eye.toLowerCase() : '';
        if (eye === 'r' || eye === 'l') {
          var tgt = r.prescription[eye];
          if (!tgt.sph && it.sph) tgt.sph = it.sph;
          if (!tgt.cyl && it.cyl) tgt.cyl = it.cyl;
          if (!tgt.axis && it.axis) tgt.axis = it.axis;
        }
      });
      r.items = rv.items.map(function (it, idx) {
        var eye = it.eye || '';
        if (!it.none && it.selected != null) {
          var c = it.candidates.find(function (x) { return x.id === it.selected; });
          if (c) {
            var item = productToItem(c);
            item.category = c.category || 'Other';
            item.eye = eye === 'R' || eye === 'L' ? eye : '';
            item.remark = it.remark || '';
            item.qty = Math.max(1, parseInt(it.qty, 10) || 1);
            item.price = Math.max(0, parseInt(it.price, 10) || 0);
            item.base_price = c.sale_price != null ? c.sale_price : c.price;
            recordRecent(c.id);
            return item;
          }
        }
        // free-text item from OCR values
        var cat = (eye === 'R' || eye === 'L') ? 'Lens' : 'Other';
        return {
          key: uid(), product_id: null, category: cat, code: it.code || '', brand: '', name: it.name || '',
          option: '', refractive_index: '', desc: (it.name || it.code || 'OCR 상품'), eye: eye === 'R' || eye === 'L' ? eye : '',
          remark: it.remark || '', qty: Math.max(1, parseInt(it.qty, 10) || 1), price: Math.max(0, parseInt(it.price, 10) || 0), base_price: null
        };
      });
      releaseOcrState();
      m.close();
      renderSaleForm();
      markDirty(true);
      switchTab('sale');
      toast('OCR 결과를 영수증에 적용했습니다. 내용을 검수하고 저장하세요.', false, 3200);
    }

    renderPick();
  }

  /* ================================================================
   * boot
   * ================================================================ */
  async function boot() {
    previewEl = $('receiptPreview');
    printEl = $('printArea');
    var buildEl = $('appBuild');
    if (buildEl && window.RxOCR && (RxOCR.build || RxOCR.version)) buildEl.textContent = RxOCR.build || RxOCR.version;

    // main tabs
    $('mainTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]'); if (!b) return;
      switchTab(b.dataset.tab);
    });

    bindSaleEvents();
    bindLensNotesTabEvents();
    bindCustomerTabEvents();
    bindReceiptTabEvents();
    initCatalog();
    initAdmin();

    // 저장소(IndexedDB) 응답을 기다리지 않고 먼저 렌더한다.
    // 매장 견본 6종 드롭다운과 기본 문구는 정적 데이터라 즉시 그릴 수 있고,
    // 저장소가 막히거나 느려도 화면이 비어 보이지 않게 한다.
    renderSaleForm();
    fitReceipt();
    requestAnimationFrame(fitReceipt);

    function withTimeout(p, ms) {
      return Promise.race([
        p,
        new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms || 4000); })
      ]);
    }

    // initial data (from mini-app host) — only non-sensitive metadata
    try {
      var init = window.initialData || await withTimeout(api('api/load'));
      if (init && init.default_lens_note && !S.receipt.lens_note) S.receipt.lens_note = init.default_lens_note;
    } catch (e) { /* ignore */ }
    try {
      var tplRes = await withTimeout(api('api/lens-templates'));
      customLensTemplates = (tplRes.items || []).slice();
    } catch (e) { customLensTemplates = []; }
    renderLensNotesTab();

    if (window.ResizeObserver && previewEl) {
      var ro = new ResizeObserver(function () { fitReceipt(); });
      ro.observe(previewEl);
    }
    window.addEventListener('resize', fitReceipt);
    window.addEventListener('beforeprint', function () { previewEl.innerHTML = buildReceiptHTML(S.receipt); printEl.innerHTML = previewEl.innerHTML; });

    setVal('fLensNote', S.receipt.lens_note || '');
    syncLensPresetSelect();
    updatePreview();
    fitReceipt();
    requestAnimationFrame(fitReceipt);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
