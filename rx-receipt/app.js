/* RX Receipt — main app */
(function () {
  'use strict';

  /* ================================================================
   * constants & tiny helpers
   * ================================================================ */
  var CATS = ['Frame', 'Lens', 'Contact Lens', 'Accessory', 'Other'];
  var RX_FIELDS = ['sph', 'cyl', 'axis', 'far_pd', 'add', 'near_pd', 'prism', 'va'];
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
        {t:" : Don’t place infront of an electric heater, Do not use chemical things",sz:14,b:1,c:"FFFF0000"}] }
  ];
  var DEFAULT_LENS_NOTE = LENS_PRESETS[0].text;
  var LENS_COLORS = { 'FF00B050': '#00B050', 'FFFF0000': '#FF0000', 'FF00B0F0': '#00B0F0' };
  function normNote(v) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim(); }
  function lensPresetOf(note) {
    var n = normNote(note);
    for (var i = 0; i < LENS_PRESETS.length; i++) if (normNote(LENS_PRESETS[i].text) === n) return LENS_PRESETS[i];
    return null;
  }
  function lensFallbackRuns(note) {
    // 목록에 없는 직접 수정 문구도 원본과 같은 3단 서식(제목 밑줄 / Coating 초록 / Warning 빨강)으로 표시
    var lines = normNote(note).split('\n');
    var runs = [];
    lines.forEach(function (ln, li) {
      if (li > 0) runs.push({ t: '\n', sz: 11 });
      if (li === 0) { runs.push({ t: ln, sz: 24, b: 1, u: 1 }); return; }
      var m = /^(Warning)(\s*:[\s\S]*)$/.exec(ln);
      if (m) { runs.push({ t: m[1], sz: 14, b: 1, u: 1, c: 'FFFF0000' }); runs.push({ t: m[2], sz: 14, b: 1, c: 'FFFF0000' }); return; }
      m = /^(Coating[^()]*?)(\s*)(\([\s\S]*\))?$/.exec(ln);
      if (m) {
        runs.push({ t: m[1], sz: 14, b: 1, c: 'FF00B050' });
        if (m[2]) runs.push({ t: m[2], sz: 10, b: 1, c: 'FF00B050' });
        if (m[3]) runs.push({ t: m[3], sz: 10.5, b: 1 });
        return;
      }
      runs.push({ t: ln, sz: 11, b: 1 });
    });
    return runs;
  }
  function lensRuns(note) { var p = lensPresetOf(note); return p ? p.runs : lensFallbackRuns(note); }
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
  var RECEIPT_LOGO_SRC = RX_IMG.logo || 'assets/logo.jpeg';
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
  function emptyRx() { return { sph: '', cyl: '', axis: '', far_pd: '', add: '', near_pd: '', prism: '', va: '' }; }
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
          desc: it.desc || descOf(it), eye: it.eye || '', remark: it.remark || '',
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
  function productToItem(p) {
    var base = (p.sale_price != null && p.sale_price !== '') ? Number(p.sale_price) : Number(p.price || 0);
    return {
      key: uid(), product_id: p.id || null, category: p.category || 'Other', code: p.code || '', brand: p.brand || '',
      name: p.name || '', option: p.option || '', refractive_index: p.refractive_index || '',
      desc: descOf(p), eye: '', remark: '', qty: 1, price: base, base_price: base
    };
  }
  function findLensItem(eye) {
    return S.receipt.items.find(function (it) { return it.category === 'Lens' && it.eye === eye; }) || null;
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
    return '<div class="item-card" data-key="' + it.key + '">' +
      '<div class="item-no">' + pad(idx + 1, 3) + '</div>' +
      '<div>' +
        '<div class="item-top"><span class="cat cat-' + catKey(it.category) + '">' + esc(it.category) + '</span>' +
          '<span class="item-desc">' + (it.eye ? '<b>' + esc(it.eye) + ' :</b> ' : '') + esc(it.desc || descOf(it)) + '</span></div>' +
        '<div class="item-meta">' + (meta.join(' · ') || '직접 입력 상품') + '</div>' +
        '<div class="item-controls">' +
          '<label>R/L ' + eyeSel + '</label>' +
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

  function renderLensPresetOptions() {
    var sel = $('fLensPreset'); if (!sel) return;
    var opts = LENS_PRESETS.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.label) + '</option>'; }).join('');
    opts += '<option value="__custom">직접 입력</option>';
    sel.innerHTML = opts;
  }
  function syncLensPresetSelect() {
    var sel = $('fLensPreset'); if (!sel) return;
    if (!sel.options.length) renderLensPresetOptions();
    var p = lensPresetOf(S.receipt.lens_note);
    sel.value = p ? p.id : '__custom';
  }

  function renderSaleForm() {
    var r = S.receipt, c = r.customer;
    setVal('fDate', r.date); setVal('fDob', c.dob); setVal('fName', c.name); setVal('fCustomNo', c.custom_number);
    setVal('fMembership', c.membership_no); setVal('fAddress', c.address);
    ['r', 'l'].forEach(function (eye) {
      RX_FIELDS.forEach(function (f) { setVal('rx-' + eye + '-' + f, r.prescription[eye][f] || ''); });
    });
    setVal('fLensNote', r.lens_note || '');
    syncLensPresetSelect();
    var chk = $('fAutosaveCust'); if (chk) chk.checked = !!S.autosaveCust;
    renderRxErrors();
    renderSlots();
    renderItems();
    updatePreview();
    updateSaveState();
  }

  function resetReceiptState() {
    S.receipt = emptyReceipt();
    S.savedId = null;
    S.dirty = false;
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
    bindText('fDob', function (v) { S.receipt.customer.dob = v; markDirty(); updatePreview(); });
    bindText('fName', function (v) { S.receipt.customer.name = v; markDirty(); updatePreview(); });
    bindText('fCustomNo', function (v) { S.receipt.customer.custom_number = v; markDirty(); updatePreview(); });
    bindText('fMembership', function (v) { S.receipt.customer.membership_no = v; markDirty(); updatePreview(); });
    bindText('fAddress', function (v) { S.receipt.customer.address = v; markDirty(); updatePreview(); });
    bindText('fLensNote', function (v) { S.receipt.lens_note = v; syncLensPresetSelect(); markDirty(); updatePreview(); });
    var chk = $('fAutosaveCust');
    if (chk) chk.addEventListener('change', function () { S.autosaveCust = chk.checked; });

    ['r', 'l'].forEach(function (eye) {
      RX_FIELDS.forEach(function (f) {
        var el = $('rx-' + eye + '-' + f);
        if (!el) return;
        el.addEventListener('input', function () {
          S.receipt.prescription[eye][f] = el.value.trim();
          renderRxErrors(); markDirty(); updatePreview();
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
    var lensSel = $('fLensPreset');
    if (lensSel) lensSel.addEventListener('change', function () {
      var p = LENS_PRESETS.find(function (x) { return x.id === lensSel.value; });
      if (!p) return;
      S.receipt.lens_note = p.text; setVal('fLensNote', p.text); markDirty(); updatePreview();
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
          option: rItem.option, refractive_index: rItem.refractive_index, desc: rItem.desc, price: rItem.price,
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
      await Promise.all(imgs.map(function (img) {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise(function (res) { img.onload = res; img.onerror = res; setTimeout(res, 2500); });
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

  async function downloadReceipt(kind) {
    var err = rxErrorText();
    if (err) { toast(err, true); return; }
    try {
      if (kind === 'pdf') {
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
  }

  /* ================================================================
   * tabs
   * ================================================================ */
  function switchTab(name) {
    document.querySelectorAll('#mainTabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    document.querySelectorAll('.tab').forEach(function (s) { s.classList.toggle('on', s.id === 'tab-' + name); });
    if (name === 'sale') { requestAnimationFrame(fitReceipt); }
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

  function productRowHTML(it) {
    var img = it.has_image ? '<img loading="lazy" src="' + esc(it.image_url || ('api/products/' + it.id + '/image')) + '" alt="" onerror="this.remove()">' : PLACEHOLDER_SVG;
    var sub = [it.brand, it.code, it.option, it.refractive_index ? 'R.I ' + it.refractive_index : ''].filter(Boolean).map(esc).join(' · ');
    return '<div class="p-row" data-pick="' + it.id + '">' +
      '<div class="p-thumb">' + img + '</div>' +
      '<div class="p-info"><div class="p-title"><span class="cat cat-' + catKey(it.category) + '">' + esc(it.category) + '</span>' +
      '<span class="nm">' + esc(it.desc || descOf(it)) + '</span></div>' +
      '<div class="p-sub">' + (sub || '&nbsp;') + '</div></div>' +
      '<div class="p-right"><div class="p-price">' + esc(won(it.sale_price)) + '</div>' +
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
      mode: mode, q: '', category: lensEye ? 'Lens' : '', sort: 'name', page: 0, hasMore: false,
      loading: false, rows: [], reqSeq: 0, sectioned: mode === 'add',
      view: opts.favoritesOnly ? 'favorites' : 'all'
    };
    var title = mode === 'add' ? '상품 선택' : (lensEye === 'R' ? 'O.D (우안) 렌즈 선택' : 'O.S (좌안) 렌즈 선택');
    var m = openModal('<div class="modal picker-modal">' +
      '<div class="modal-head"><h3>' + title + '</h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body">' +
      '<div class="picker-tools">' +
      '<div class="search-row" style="margin-bottom:6px"><input type="text" id="pkSearch" placeholder="🔍 상품명 · 브랜드 · 상품코드 검색" autocomplete="off"></div>' +
      '<div class="chip-row" id="pkCats"></div>' +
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
        return productRowHTML(r.item);
      },
      onBottom: function () { if (st.hasMore && !st.loading) loadMore(); },
      emptyHTML: '<div class="empty-state">상품이 없습니다.<br>⚙️ 상품관리 탭에서 상품을 등록해 주세요.</div>'
    });

    function renderCats() {
      var box = m.q('#pkCats');
      var list = [''].concat(CATS);
      var html = '<button type="button" class="chip' + (st.view === 'favorites' ? ' on' : '') + '" data-cat="__fav">⭐ 즐겨찾기</button>';
      html += list.map(function (c) {
        var on = st.view === 'all' && st.category === c;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '' ? '전체' : esc(c)) + '</button>';
      }).join('');
      box.innerHTML = html;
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
        st.sectioned = mode === 'add' && st.view === 'all' && !st.q && !st.category;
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
          var q = 'api/products?view=' + st.view + '&q=' + encodeURIComponent(st.q) + '&category=' + encodeURIComponent(st.category) + '&sort=' + st.sort + '&page=0&limit=30';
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
        var q = 'api/products?view=' + st.view + '&q=' + encodeURIComponent(st.q) + '&category=' + encodeURIComponent(st.category) + '&sort=' + st.sort + '&page=' + st.page + '&limit=30';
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
      m.close();
      if (lensEye) setLensSlot(lensEye, item);
      else addProductToReceipt(item);
    }

    m.q('#pkList').addEventListener('click', async function (e) {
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
    m.q('#pkCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      if (b.dataset.cat === '__fav') {
        st.view = st.view === 'favorites' ? 'all' : 'favorites';
        st.category = '';
      } else {
        st.view = 'all';
        st.category = b.dataset.cat;
      }
      renderCats();
      loadFirst();
    });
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

  function addProductToReceipt(prod) {
    var it = productToItem(prod);
    S.receipt.items.push(it);
    recordRecent(prod.id);
    renderItems(); renderSlots(); updatePreview(); markDirty();
    toast(it.desc + ' 추가됨');
  }

  function setLensSlot(eye, prod) {
    var existing = findLensItem(eye);
    var it = productToItem(prod);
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
    cu.name = c.name || ''; cu.dob = c.dob || ''; cu.custom_number = c.custom_number || '';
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
    var st = { q: '', category: '', brand: '', sort: 'name', page: 0, hasMore: false, loading: false, rows: [], reqSeq: 0 };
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
        var res = await api('api/products?q=' + encodeURIComponent(st.q) + '&category=' + encodeURIComponent(st.category) + '&brand=' + encodeURIComponent(st.brand) + '&sort=' + st.sort + '&page=' + st.page + '&limit=30');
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
    $('prodBrand').addEventListener('change', function () { st.brand = this.value; load(true); });
    $('prodCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      st.category = b.dataset.cat; renderCatChips($('prodCats'), st.category); load(true);
    });
    catalog = { load: load, renderChips: function (facets) {
      $('prodCats').innerHTML = [''].concat(CATS).map(function (c) {
        var n = c === '' ? facets.total : (facets.categories[c] || 0);
        return '<button type="button" class="chip' + (st.category === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + (c === '' ? '전체' : esc(c)) + ' <span class="faint">' + n + '</span></button>';
      }).join('');
      var sel = $('prodBrand');
      var cur = sel.value;
      sel.innerHTML = '<option value="">전체 브랜드</option>' + facets.brands.map(function (b) { return '<option value="' + esc(b.brand) + '">' + esc(b.brand) + ' (' + b.count + ')</option>'; }).join('');
      sel.value = cur && facets.brands.some(function (b) { return b.brand === cur; }) ? cur : '';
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
        $('adminCats').innerHTML = [''].concat(CATS).map(function (c) {
          var n = c === '' ? f.total : (f.categories[c] || 0);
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
      '<div class="a-title"><span class="cat cat-' + catKey(it.category) + '">' + esc(it.category) + '</span> ' + esc(it.desc || descOf(it)) + '</div>' +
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
            eye: it.eye || '', remark: it.remark || '', qty: it.qty || 1, price: it.price || 0, base_price: null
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
  function openOcrFlow() {
    var m = openModal('<div class="modal tall" style="max-width:760px">' +
      '<div class="modal-head"><h3>📷 판매화면 이미지 불러오기 (OCR) <span class="build-badge" id="ocrBuildBadge">' + esc((window.RxOCR && (RxOCR.build || RxOCR.version)) || 'OCR v4') + '</span></h3><button type="button" class="btn small" data-close>닫기</button></div>' +
      '<div class="modal-body" id="ocrBody"></div>' +
      '<div class="modal-foot" id="ocrFoot"></div></div>');
    var body = m.q('#ocrBody'), foot = m.q('#ocrFoot');
    var ocrState = null;
    body.addEventListener('input', function (e) { onReviewInput(e); });
    body.addEventListener('change', function (e) { onReviewInput(e); });

    function renderPick() {
      body.innerHTML = '<p class="muted" style="font-size:13px;line-height:1.5">안경원 판매 프로그램의 판매 화면을 캡처한 이미지를 올려 주세요.<br>이미지는 이 기기 안에서만 OCR 처리되며 서버·외부로 전송되지 않습니다.</p>' +
        '<div class="review-block" style="margin-top:10px">' +
        '<input type="file" id="ocrFile" accept="image/*" style="min-height:44px;padding:8px">' +
        '<p class="faint" style="margin-top:6px">인식 항목: 고객/검사/판매 담당 · 날짜 · R/L 처방(SPH·CYL·AXIS·원용PD·ADD·근용PD·교반) · 나안/교정 VA · 상품코드/상품명/수량/판매가/비고</p></div>' +
        '<div class="faint">Tip: 화면 전체가 선명하게 보이는 캡처일수록 정확도가 높습니다. 결과는 반드시 검수 후 적용됩니다.</div>';
      foot.innerHTML = '<button type="button" class="btn" data-close>닫기</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      body.querySelector('#ocrFile').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0]; if (f) runOcr(f);
      });
    }

    async function runOcr(file) {
      var previewUrl = URL.createObjectURL(file);
      body.innerHTML = '<img class="ocr-img" src="' + previewUrl + '" alt="">' +
        '<div class="ocr-progress"><div class="pct" id="ocrPct">0%</div><div class="bar"><i id="ocrBar"></i></div><div class="muted" id="ocrStage">OCR 엔진 준비 중…</div></div>';
      foot.innerHTML = '<button type="button" class="btn" data-close>취소</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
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
          review: buildOcrReview(parsed, matchRes.results || []), page: 0
        };
        renderReview();
      } catch (err) {
        body.innerHTML = renderOcrError(err);
        foot.innerHTML = '<button type="button" class="btn" data-close>닫기</button>';
        foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
        body.querySelector('#ocrRetry').addEventListener('click', renderPick);
      }
    }

    /* OCR 실패 시: 어느 단계에서 어떤 오류(err.message / stack)가 났는지 구체적으로 표시한다. */
    function renderOcrError(err) {
      var build = (window.RxOCR && (RxOCR.build || RxOCR.version)) || 'OCR v4';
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
        var selected = null;
        if (cands.length && (cands[0].tier === 4 || cands[0].tier >= 3)) selected = cands[0].id;
        return {
          no: it.no, code: it.code, name: it.name, sph: it.sph, cyl: it.cyl, axis: it.axis,
          qty: it.qty || 1, price: (cands.length && selected != null) ? (cands[0].sale_price != null ? cands[0].sale_price : cands[0].price) : (it.price != null ? it.price : 0),
          ocrPrice: it.price, amount: it.amount, remark: it.remark || '', eye: it.eye || '',
          candidates: cands, selected: selected, none: false
        };
      });
      return {
        date: parsed.meta.date || todayISO(),
        rx: {
          r: { sph: r.sph || '', cyl: r.cyl || '', axis: r.axis || '', far_pd: r.far_pd || '', add: r.add || '', near_pd: r.near_pd || '', prism: r.prism || '', va: r.va || '' },
          l: { sph: l.sph || '', cyl: l.cyl || '', axis: l.axis || '', far_pd: l.far_pd || '', add: l.add || '', near_pd: l.near_pd || '', prism: l.prism || '', va: l.va || '' }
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

    function renderReview() {
      var rv = ocrState.review, meta = ocrState.parsed.meta, totals = ocrState.parsed.totals, warns = ocrState.parsed.warnings;
      var h = '<img class="ocr-img" src="' + ocrState.previewUrl + '" alt="">';
      h += '<div class="row" style="margin-bottom:8px"><span class="tag green">OCR 완료 ' + ocrState.elapsed + '초</span>' +
        '<span class="chip-static">품목 ' + rv.items.length + '개</span>' +
        (totals.amount != null ? '<span class="chip-static">화면 판매금액 ' + esc(won(totals.amount)) + '</span>' : '') + '</div>';
      if (warns.length) {
        h += '<div class="review-block" style="background:var(--amber-soft)"><h4 style="color:var(--amber)">검수 필요</h4>' +
          warns.map(function (w) { return '<div style="font-size:12.5px;color:var(--amber)">· ' + esc(w) + '</div>'; }).join('') + '</div>';
      }
      h += '<div class="review-block"><h4>기본 정보</h4><div class="review-grid">' +
        '<label class="field"><span class="lbl">Date (판매일)</span><input type="date" id="orvDate" value="' + esc(rv.date) + '"></label>' +
        '</div><div class="faint" style="margin-top:6px">' + [meta.sale_date ? '판매일자 ' + meta.sale_date : '', meta.exam_date ? '검사일자 ' + meta.exam_date : '', meta.exam_staff ? '검사담당 ' + meta.exam_staff : '', meta.sale_staff ? '판매담당 ' + meta.sale_staff : ''].filter(Boolean).map(esc).join(' · ') + '</div></div>';

      // prescription review
      var rxLabels = [['sph', 'SPH'], ['cyl', 'CYL'], ['axis', 'AXIS (0-180)'], ['far_pd', 'FAR PD'], ['add', 'ADD'], ['near_pd', 'NEAR PD'], ['prism', 'Prism'], ['va', 'VA(교정)']];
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
          '<div style="margin-top:8px;font-size:12.5px;font-weight:800;color:var(--quiet)">상품 DB 매칭 결과 — ' + (it.candidates.length ? '선택해 주세요' : '후보 없음') + '</div>' +
          '<div class="cand-list">' +
          it.candidates.map(function (c) { return candHTML(it, c, idx); }).join('') +
          '<label class="cand none"><input type="radio" name="cand-' + idx + '" data-cand="' + idx + '" data-pid="none"' + (it.none ? ' checked' : '') + '>' +
          '<span class="cand-main"><span class="cand-name">일치 상품 없음 — OCR 값 그대로 영수증에 적용</span>' +
          '<span class="cand-sub">카테고리는 R/L이면 Lens, 아니면 Other로 추가됩니다. 필요하면 상품관리에서 나중에 등록하세요.</span></span></label>' +
          '</div></div>';
      });
      h += '<p class="faint">OCR이 잘못 읽은 값은 위에서 직접 고친 뒤 [적용]을 눌러 주세요. OCR은 자동 확정하지 않습니다.</p>';
      body.innerHTML = h;
      foot.innerHTML = '<button type="button" class="btn" data-close>취소</button><button type="button" class="btn" id="ocrAgain">다른 이미지</button><button type="button" class="btn key" id="ocrApply">검수 완료 · 적용</button>';
      foot.querySelector('[data-close]').addEventListener('click', function () { m.close(); });
      foot.querySelector('#ocrAgain').addEventListener('click', function () { if (ocrState && ocrState.previewUrl) URL.revokeObjectURL(ocrState.previewUrl); ocrState = null; renderPick(); });
      foot.querySelector('#ocrApply').addEventListener('click', applyReview);

    }

    function onReviewInput(e) {
      if (!ocrState) return;
      var rv = ocrState.review;
      var t = e.target;
      if (t.id === 'orvDate') { rv.date = t.value; return; }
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
      if (ocrState.previewUrl) URL.revokeObjectURL(ocrState.previewUrl);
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
    bindCustomerTabEvents();
    bindReceiptTabEvents();
    initCatalog();
    initAdmin();

    // initial data (from mini-app host) — only non-sensitive metadata
    try {
      var init = window.initialData || await api('api/load');
      if (init && init.default_lens_note && !S.receipt.lens_note) S.receipt.lens_note = init.default_lens_note;
    } catch (e) { /* ignore */ }

    if (window.ResizeObserver && previewEl) {
      var ro = new ResizeObserver(function () { fitReceipt(); });
      ro.observe(previewEl);
    }
    window.addEventListener('resize', fitReceipt);
    window.addEventListener('beforeprint', function () { previewEl.innerHTML = buildReceiptHTML(S.receipt); printEl.innerHTML = previewEl.innerHTML; });

    renderSaleForm();
    fitReceipt();
    requestAnimationFrame(fitReceipt);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
