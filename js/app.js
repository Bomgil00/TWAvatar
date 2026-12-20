'use strict';
(() => {
  let root = null;
  const $ = id => root.getElementById(id);
  const BG_BASE = new URL('../bg/', (document.currentScript && document.currentScript.src) || location.href).href;
  const BG_KEY = /^[a-z0-9-]{1,40}$/;
  const bgUrl = key => BG_BASE + key + '.jpg';
  const bgCardUrl = key => BG_BASE + key + '-card.jpg';
  let bgList = [], bgSize = [800, 960];
  const bgImgs = {};
  const bgOn = () => !!st.bg && st.mode !== 'tf';
  const bgOff = () => bgOn() ? [-st.bgAt[0], -st.bgAt[1]] : null;
  const bgClamp = ([x, y]) => { const mx = Math.max(0, bgSize[0] / 2 - 40), my = Math.max(0, bgSize[1] / 2 - 60);
    return [Math.round(Math.max(-mx, Math.min(mx, x))), Math.round(Math.max(-my, Math.min(my, y)))]; };
  Promise.resolve(window.TW_LOCAL.bg).then(j => {
    bgList = (j && Array.isArray(j.list) ? j.list : []).filter(e => e && BG_KEY.test(e.key));
    if (j && Array.isArray(j.size) && j.size.length === 2) bgSize = j.size.map(Number);
    if (root) bgButton();
    if (st.char && st.cat === 'bg') fillGrid();
  }).catch(() => {});
  function bgImage(key) {
    if (!key || !BG_KEY.test(key)) return null;
    let im = bgImgs[key];
    if (!im) { im = bgImgs[key] = new Image(); im.onload = () => { if (st.bg === key && st.char) drawNow(); }; window.__twImg(bgUrl(key)).then(d => { im.src = d; }, () => im.dispatchEvent(new Event('error'))); }
    return im.complete && im.naturalWidth ? im : null;
  }
  function bgLoaded(key) {
    if (!key || !BG_KEY.test(key)) return Promise.resolve(null);
    const ready = bgImage(key); if (ready) return Promise.resolve(ready);
    const im = bgImgs[key];
    return new Promise(res => { im.addEventListener('load', () => res(im.naturalWidth ? im : null), { once: true }); im.addEventListener('error', () => res(null), { once: true }); });
  }
  const BG_ICON = 'roshu-store';
  function bgButton() {
    const b = root && root.getElementById('btnBg'); if (!b) return;
    const key = st.bg || (bgList.some(e => e.key === BG_ICON) ? BG_ICON : (bgList[0] && bgList[0].key)) || '';
    const ic = b.querySelector('.bgic'); if (ic) ic.style.backgroundImage = key ? `url('${bgCardUrl(key)}')` : '';
    b.classList.toggle('on', st.cat === 'bg');
    b.classList.toggle('worn', !!st.bg);
    b.title = st.bg ? `배경: ${(bgList.find(e => e.key === st.bg) || {}).name || st.bg}` : '캐릭터 뒤에 까는 배경 (게임 맵의 한 부분)';
  }
  const FOOT_RATE_MAX = 30;
  const MARKUP = `
<div id="pick" class="pick-modal hidden">
  <div class="pick-box">
    <div class="pick-head"><h1>캐릭터 선택</h1><button id="pickClose" class="pick-close" title="닫기">×</button></div>
    <div id="pickGrid" class="pick-grid"></div>
    <div id="pickStatus" class="status"></div>
  </div>
</div>
<div id="my" class="pick-modal hidden">
  <div class="pick-box my-box">
    <div class="pick-head"><h1>내 코디</h1><button id="myClose" class="pick-close" title="닫기">×</button></div>
    <div class="my-row"><input id="myName" type="text" maxlength="40" placeholder="코디 이름 (비우면 캐릭터 이름)" autocomplete="off"><button class="btn primary" data-my="save" type="button">지금 코디 저장</button></div>
    <div id="myList" class="my-list"></div>
    <div class="my-row my-io"><button class="btn" data-my="file" type="button">파일 불러오기</button><button class="btn" data-my="paste" type="button">코드 붙여 넣기</button></div>
    <div id="myPaste" class="my-row hidden"><textarea id="myCode" rows="3" placeholder="TW-로 시작하는 짧은 코드나 TWPK1.cody. 로 시작하는 긴 코드를 붙여 넣으세요"></textarea><button class="btn" data-my="pasteGo" type="button">불러오기</button></div>
    <p class="muted my-note">브라우저 캐시에 저장됩니다. 캐시를 지우면 모든 내용이 삭제되니 유의하시기 바랍니다.</p>
    <div id="myStatus" class="status"></div>
  </div>
</div>
<div id="own" class="pick-modal hidden">
  <div class="pick-box own-box">
    <div class="pick-head"><h1>보유 아바타</h1><button id="ownClose" class="pick-close" title="닫기">×</button></div>
    <div class="own-top"><label class="filt-chk own-rand" title="켜 두면 🎲 랜덤이 여기서 체크한 아바타 안에서만 고릅니다"><input id="ownRand" type="checkbox"><span>랜덤을 보유한 아바타로만 돌리기</span></label><span id="ownTotal" class="muted"></span></div>
    <div class="filt own-filt">
      <div class="filt-row"><span class="filt-lbl">부위</span><div id="ownSlots" class="filt-opts"></div></div>
      <div class="filt-row"><span class="filt-lbl">획득처</span><div id="ownGroups" class="filt-opts"></div></div>
      <div class="filt-row"><span class="filt-lbl">찾기</span><div class="filt-opts"><input id="ownQ" type="search" placeholder="아바타 이름 · 상자 이름 검색 (Enter)" autocomplete="off">
        <label class="filt-chk"><input id="ownOnly" type="checkbox"><span>보유만 보기</span></label>
        <span class="filt-end"><span id="ownCount" class="filt-count"></span><button type="button" class="filt-reset" data-own="all">보이는 것 모두 체크</button><button type="button" class="filt-reset" data-own="none">보이는 것 모두 해제</button></span></div></div>
    </div>
    <div id="ownList" class="own-list"></div>
    <div class="my-row my-io own-io"><button class="btn" data-own="code" type="button">코드 복사</button><button class="btn" data-own="paste" type="button">코드 붙여 넣기</button><button class="btn" data-own="export" type="button">파일 저장</button><button class="btn" data-own="file" type="button">파일 불러오기</button><button class="btn own-clear" data-own="clear" type="button">전부 지우기</button></div>
    <div id="ownPaste" class="my-row hidden"><textarea id="ownCode" rows="3" placeholder="TW-로 시작하는 짧은 코드나 TWPK1.own. 로 시작하는 긴 코드를 붙여 넣으세요"></textarea><span class="own-paste-acts"><button class="btn primary" data-own="pasteGo" type="button" title="지금 목록을 지우고 코드의 목록으로 바꿉니다">바꾸기</button><button class="btn" data-own="pasteAdd" type="button" title="지금 목록에 코드의 목록을 더합니다">합치기</button></span></div>
    <p class="muted my-note">브라우저 캐시에 저장됩니다. 캐시를 지우면 모든 내용이 삭제되니 코드나 파일로 따로 보관해 두세요. 무기 · 보조는 캐릭터마다 저장됩니다.</p>
    <div id="ownStatus" class="status"></div>
  </div>
</div>
<div id="sim" class="screen hidden">
  <div class="left">
    <div class="who">
      <div id="whoCard" class="who-card" title="클릭 = 캐릭터 바꾸기"><img id="whoArt" alt=""><div id="whoTf" class="hidden"></div><div id="whoName" class="nm"></div></div>
      <div class="who-right">
        <div id="cats" class="group"></div>
        <div class="btn-row" style="margin:0">
          <span id="kinds" class="group"></span>
          <input id="search" type="search" placeholder="이름 검색 (Enter)" autocomplete="off">
          <span id="countLabel" class="muted"></span>
          <button id="searchBack" type="button" class="btn search-back hidden" title="검색 결과를 다시 전체 부위에서 봅니다">전체 부위 결과</button>
        </div>
      </div>

      <div id="shareBox" class="share-box"><button id="btnBg" class="btn bg-open" type="button"><span class="bgic"></span>배경</button><button id="btnOwn" class="btn bg-open own-open" type="button" title="가진 아바타를 체크해 두고, 랜덤을 그 안에서만 돌립니다"><span class="ownic">✔</span>보유 아바타</button><button id="btnMy" class="btn my-open" type="button" title="이 브라우저에 코디를 저장하고 불러옵니다. 파일·코드로 주고받을 수도 있습니다">내 코디</button></div>
    </div>

    <div id="filt" class="filt hidden">
      <div id="filtSrc" class="filt-row hidden"><span class="filt-lbl">획득처</span><div class="filt-opts">
        <div id="srcBox" class="src-box"><span id="srcTags" class="src-tags"></span><input id="srcQ" type="text" role="combobox" aria-label="획득처 이름 찾기" aria-expanded="false" aria-controls="srcPop" aria-autocomplete="list" autocomplete="off" spellcheck="false"><button id="srcOpen" class="src-open" type="button" tabindex="-1" title="획득처 목록"><span class="tri">▾</span></button>
          <div id="srcPop" class="src-pop hidden" role="listbox" aria-multiselectable="true"></div></div>
      </div></div>
      <div id="filtRest"></div>
    </div>
    <div id="parts" class="group parts hidden"></div>
    <div id="grid" class="grid"><div class="grid-wait" role="status"><span class="spin"></span><span>아이템 목록을 불러오는 중…</span></div></div>
    <div id="pager" class="pager hidden"></div>
  </div>
  <div class="right panel">
    <div class="stage">
      <canvas id="view" width="516" height="600"></canvas>
      <div class="ov ov-left"><span class="ov-title">동작</span><div id="motions" class="ov-col"></div><span id="cmotionsTitle" class="ov-title hidden" title="로컬에서만: 확장 의상 애니메이션에 들어 있는 동작을 동작표 없이 그대로">의상 동작</span><div id="cmotions" class="ov-col hidden"></div></div>
      <div class="ov ov-right">
        <div id="hairBox" class="ov-col"><span class="ov-title">헤어</span><div id="hairModes" class="ov-col"></div></div>
        <span class="ov-title">확대</span>
        <div id="zoomCtl" class="ov-zoom"><button class="btn" data-z="-1" title="축소 (마우스 휠)">−</button><button class="btn lbl" data-z="0" title="원래 크기·위치로 (그림 더블클릭과 같음)">2x</button><button class="btn" data-z="1" title="확대 (마우스 휠)">+</button></div>
        <div id="beamBox" class="ov-col hidden"><span class="ov-title">광선</span><button id="weaponFx" class="btn on" title="예프넨 소드셰이프의 광선을 켜고 끕니다">켜짐</button></div>
      </div>
      <div id="cdye" class="ov-dye hidden closed"></div>
      <button id="lookBtn" type="button" class="btn look-btn hidden"></button>
      <button id="decoBtn" type="button" class="btn look-btn deco-btn hidden"></button>
      <div id="face" class="ov-dye face-dye hidden closed"></div>
      <div id="findc" class="ov-dye find-dye hidden"></div>
      <button class="arrow ar-up" data-motion="-1" title="이전 동작">▲</button>

      <button class="arrow ar-left" data-step="1" title="왼쪽으로 한 칸 회전">◀</button>
      <button class="arrow ar-right" data-step="-1" title="오른쪽으로 한 칸 회전">▶</button>
      <button class="arrow ar-down" data-motion="1" title="다음 동작">▼</button>
    </div>

    <div id="animRow" class="anim-row">
      <button id="btnPlay" class="btn" type="button" title="애니메이션 멈추기 / 다시 재생">⏸ 정지</button>
      <input id="tick" type="range" min="0" max="0" value="0" aria-label="애니메이션 순간 (틱)" title="움직이면 멈추고 그 순간을 보여 줍니다">
      <span id="tickLabel" class="muted"></span>
    </div>

    <div id="footRow" class="anim-row hidden">
      <span class="lbl">발자국 속도</span>
      <input id="footRate" type="range" min="1" max="${FOOT_RATE_MAX}" value="${FOOT_RATE_MAX}" aria-label="발자국이 나오는 속도" title="오른쪽일수록 발자국이 촘촘하게 이어집니다">
      <span id="footLabel" class="muted"></span>
    </div>
    <div id="slots" class="slots"></div>
    <div class="btn-row hidden" id="playRow">
      <span class="lbl">확대</span><span id="zooms" class="group"></span>
    </div>
    <div class="btn-row hidden" id="presetRow">
      <span class="lbl">프리셋</span><span id="presets" class="group"></span>
    </div>
    <div class="btn-row hidden" id="exportRow">
      <button id="btnPng" class="btn">PNG 저장</button>
      <button id="btnSheet" class="btn">8방향 시트</button>
      <button id="btnGif" class="btn">프레임 PNG 묶음</button>
    </div>
    <div id="status" class="status hidden"></div>
    <div id="suggest" class="suggest hidden"></div>
  </div>
</div>`;
  const VIEW = [516, 600];
  const CAT_ORDER = ['head', 'face', 'body', 'back', 'foot', 'hair', 'costume', 'weapon_av', 'weapon_eq', 'sub'];
  const SLOT_ORDER = ['head', 'face', 'body', 'back', 'foot', 'hair', 'costume', 'weapon', 'sub'];
  const CAT_FILTER = { weapon_av: ['weapon', 'avatar'], weapon_eq: ['weapon', 'equip'] };
  const catSlot = c => (CAT_FILTER[c] || [c])[0], catKind = c => (CAT_FILTER[c] || [])[1];
  const NO_KIND_FILTER = new Set(['weapon_av', 'weapon_eq', 'sub', 'bg']);
  const SUB_LABEL = { '이솔렛': '보조 무기', '조슈아': '보조 무기' };
  const hasSub = () => st.char.items.some(it => it.slot === 'sub');
  const LIST_LS = 'tw_avatar_list';
  const listKept = loadLS(LIST_LS, { ids: [] });
  let skipIds = new Set(listKept.ids);
  let listKnown = false;
  function listFromKept() {
    if (listKnown || !TW.S.ver || listKept.ver !== TW.S.ver) return;
    listKnown = true; listArrived();
  }
  let listReady = Promise.resolve();
  async function loadList() {
    try {
      const j = window.TW_LOCAL.list;
      if (Array.isArray(j.hidden)) {
        skipIds = new Set([...j.hidden, ...(st.full ? skipIds : [])]);
        await (TW.S.verP || 0);
        try { localStorage.setItem(LIST_LS, JSON.stringify({ ids: j.hidden, ver: TW.S.ver || 0 })); } catch (e) { }
      }
      if (j.unlocked === true && !st.full) await openFull(j.bundle);
    } catch (e) { }
    listKnown = true; listArrived();
  }
  function listArrived() {
    if (!st.char || st.mode === 'tf') return;
    let off = false;
    if (!st.full) for (const [k, id] of Object.entries(st.equip)) { const it = st.char.byId[id]; if (it && skipped(it)) { delete st.equip[k]; off = true; } }
    catIcons(); partChips(); fillGrid(); ownRefresh();
    if (off) { markSelected(); refresh(); }
  }
  const bundleUrl = b => b ? (/^https?:/.test(b) ? b : b.startsWith('/') ? new URL(b, location.origin).href : new URL((b.includes('/') ? '' : 'avatar-sim-p/') + b, new URL('..', new URL(DATA_BASE, location.href))).href).replace(/\/?$/, '/') : '';
  async function openFull(bundle) {
    st.more = bundleUrl(bundle);
    st.full = true;
    if (!st.char) return;
    await moreItems(); catIcons(); listBtns(); partChips(); fillGrid();
  }
  window.addEventListener('tw-login', () => { if (!st.full) loadList(); });
  window.addEventListener('tw-logout', () => {
    if (!st.full) return;
    st.full = false;
    st.more = '';
    if (st.char) { listArrived(); listBtns(); }
  });
  async function moreItems() {
    if (!st.full || !st.more || st.ci < 0) return;
    try { for (const id of await TW.mergeBundle(st.ci, st.more)) skipIds.add(id); } catch (e) { }
  }
  const skipped = it => skipIds.has(it.id);
  const shown = it => st.full || (listKnown && !skipped(it));
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const squash = t => t.toLowerCase().replace(/[\s\u2000-\u2bff\u3000-\u303f()[\]\-_·.,]/g, '');
  const initials = t => [...t].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
  const nameCache = new Map();
  function nameKeys(name) { let k = nameCache.get(name); if (!k) { const sq = squash(name); k = [sq, initials(sq)]; nameCache.set(name, k); } return k; }
  function nameMatch(name, q) {
    if (!q) return true; const qq = squash(q); if (!qq) return true;
    const [sq, ini] = nameKeys(name);
    return sq.includes(qq) || (/^[ㄱ-ㅎ]+$/.test(qq) && ini.includes(qq));
  }
  const PART_CATS = new Set(['weapon_av', 'weapon_eq', 'sub']);
  const AV_WEAPON_SERIES = [/^별빛/, /^코스믹/, /^드래고닉 레거시/, /탄생석/, /슈팅스타/, /쿠루쿠루/, /뮤직/, /야채/, /키친/, /^아발론/,
    /^프리즘 플라워/, /^금빛 은하/, /보노보노/,
    [1045754, 1045762],
    [1046284, 1046318],
    /^하트리본/,
    [1047348, 1047362],
    [1047823, 1047852],
    /^엔젤릭/];
  const avSeries = it => { const k = AV_WEAPON_SERIES.findIndex(s => Array.isArray(s) ? it.id >= s[0] && it.id <= s[1] : s.test(it.name)); return k < 0 ? AV_WEAPON_SERIES.length : k; };
  const avOrder = list => list.map((it, i) => [avSeries(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  const st = { ci: -1, char: null, hair: -1, hairHidden: false, hairMode: 'all', equip: {}, hidden: new Set(), dye: 0, dyeBy: {}, cdye: {},
               motion: 0, dir: 10, tick: 0, maxT: 0, zoom: 2, pan: [0, 0], cat: 'head', kind: 'all', q: '', shown: 0, list: [],
               playing: true, loading: 0, timer: null, lastPose: null, mode: 'char', tf: 0,
               full: false,
               part: 'all',
               bdye: {},
               lookOff: false,
               decoOff: false,
               eye: 0, eyeDye: -1, lip: false, lipDye: -1,
               bg: '',
               bgAt: [0, 0] };
  const settings = loadLS('tw_avatar_settings', { hatHairModes: {}, presets: {}, lastChar: null, weaponFx: true });
  const randOff = new Set(Array.isArray(settings.randOff) ? settings.randOff : []);
  const randOffSet = (key, off) => { if (off === randOff.has(key)) return; if (off) randOff.add(key); else randOff.delete(key); settings.randOff = [...randOff]; saveLS(); };
  function loadLS(k, def) { try { return Object.assign(def, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return def; } }
  function saveLS() { try { localStorage.setItem('tw_avatar_settings', JSON.stringify(settings)); } catch (e) { } }
  const status = s => { $('status').textContent = s; };

  const TDB_SLOTS = new Set(['head', 'face', 'body', 'back', 'foot']);
  let TDB = { base: '', icons: {} };
  const tdbUrl = (slot, id) => TDB_SLOTS.has(slot) && TDB.icons[id] ? TDB.base + TDB.icons[id].split('/').map(encodeURIComponent).join('/') : null;
  const tdbImg = url => `<img class="tdb" src="${url}" alt="" loading="lazy" decoding="async" draggable="false">`;
  const tdbIcon = (slot, id) => { if (!TDB_SLOTS.has(slot)) return null; const cell = TW.tdbCell(id); if (cell) return { cell }; const url = tdbUrl(slot, id); return url ? { url } : null; };
  const tdbHtml = t => t.cell ? `<span class="tdb" style="background-image:url('${t.cell.url}');background-position:${-t.cell.x}px ${-t.cell.y}px"></span>` : tdbImg(t.url);

  let DATA_BASE = 'data/', TDB_BASE = '', ART_BASE = '', cssReady = Promise.resolve();
  const artUrl = name => (ART_BASE || DATA_BASE + 'art/') + encodeURIComponent(name) + '.png';

  async function main() {
    const q = new URLSearchParams(location.search), tf = q.has('tf'), first = q.has('char') ? +q.get('char') : (settings.lastChar ?? 0);
    TW.setBase(DATA_BASE);
    const charP = TW.loadChar(tf ? 0 : first).catch(() => null);
    listReady = loadList();
    const idx = await TW.load(DATA_BASE);
    listFromKept();
    TDB = TW.S.tdb || (await TW.getJSON(DATA_BASE + 'tdbicons.json').catch(() => null)) || TDB;
    if (TDB_BASE) TDB.base = TDB_BASE;
    await charP;
    const g = $('pickGrid'); g.innerHTML = '';
    for (const c of idx.chars) {
      const d = document.createElement('div'); d.className = 'pick-card';
      d.innerHTML = `<img data-src="${artUrl(c.art)}" alt=""><div class="nm">${c.name}</div>`; d.title = c.full;
      d.onclick = () => selectChar(c.idx);
      g.appendChild(d);
    }
    const t = document.createElement('div'); t.className = 'pick-card pick-tf';
    t.innerHTML = `<div class="tf-art"></div><div class="nm">변신 망토</div>`; t.title = '모든 캐릭터 공통';
    t.onclick = selectTransforms; g.appendChild(t);
    { const im = new Image(); im.alt = ''; im.onerror = () => im.remove(); im.src = DATA_BASE + 'icons/t/card' + (idx.img_ext || '.png') + '?v=' + (idx.stamp || 0); t.querySelector('.tf-art').appendChild(im); }
    buildStatic(idx);
    $('pickClose').onclick = hidePicker;
    $('pick').onclick = e => { if (e.target === $('pick')) hidePicker(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePicker(); });
    await cssReady;
    addEventListener('pagehide', saveSession);
    const keep = !tf && !q.has('char') ? sessionLook() : null;
    if (tf) selectTransforms();
    else if (!(keep && await setLook(keep))) selectChar(first);
  }
  function buildStatic(idx) {
    group($('zooms'), [[1, '1x'], [2, '2x']], v => { st.zoom = v; applyZoom(); }, () => st.zoom);
    buildHairToggles();
    if ($('weaponFx')) $('weaponFx').onclick = () => { settings.weaponFx = settings.weaponFx === false; saveLS(); syncWeaponFx(); refresh(); };
    syncWeaponFx();
    st.zoom = ZOOMS.includes(settings.zoom) ? settings.zoom : ZOOM_DEFAULT; wireStageZoom();
    group($('presets'), [['1', '1'], ['2', '2'], ['3', '3']], v => preset(v, false), () => null, v => preset(v, true));
    root.querySelectorAll('.arrow').forEach(b => b.onclick = () => { if (b.dataset.motion) stepMotion(+b.dataset.motion); else stepDir(+b.dataset.step); });
    $('whoCard').onclick = showPicker;
    $('pager').onclick = e => { const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; gridPage = +b.dataset.p; appendCards(); };
    if (window.ResizeObserver) new ResizeObserver(() => {
      const n = pageSize(); if (!gridSize || n === gridSize || !st.list.length) return;
      if (searchAll() || bySource()) { fillGrid(); return; }
      gridPage = Math.floor(gridPage * gridSize / n); appendCards();
    }).observe($('grid'));
    $('search').oninput = () => { if (searchLive() || !typedQ()) applySearch(); else suggest(); };
    $('search').onkeydown = suggestKey;
    $('searchBack').onclick = () => { st.searchOne = false; fillGrid(); };
    $('search').onfocus = () => suggest();
    $('search').onblur = () => setTimeout(closeSuggest, 150);
    $('btnPlay').onclick = togglePlay;
    $('tick').oninput = () => { stopPlay(); st.tick = +$('tick').value; drawNow(); };
    $('footRate').oninput = () => { settings.footGap = footGapOf(+$('footRate').value); saveLS(); syncFoot(); drawNow(); };
    $('lookBtn').onclick = () => { st.lookOff = !st.lookOff; refresh(); };
    $('decoBtn').onclick = () => { st.decoOff = !st.decoOff; refresh(); };
    $('btnPng').onclick = savePng; $('btnSheet').onclick = saveSheet; $('btnGif').onclick = saveFrames;
    group($('kinds'), [['all', '전체'], ['avatar', '아바타'], ['equip', '장비']], v => { st.kind = v; fillGrid(); }, () => st.kind);
    wireFilt();
    wireMy();
    wireOwn();
  }
  const hairOn = () => ({ front: st.hairMode === 'all' || st.hairMode === 'front', back: st.hairMode === 'all' || st.hairMode === 'back' });
  function buildHairToggles() {
    const el = $('hairModes'); el.innerHTML = '';
    for (const [k, label] of [['front', '앞머리'], ['back', '뒷머리']]) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.dataset.k = k; b.title = '켜면 보이고 끄면 숨깁니다';
      b.onclick = () => { const h = hairOn(); h[k] = !h[k]; st.hairMode = h.front && h.back ? 'all' : h.front ? 'front' : h.back ? 'back' : 'none';
                          const hat = st.equip.head; if (hat) { settings.hatHairModes[hat] = st.hairMode; saveLS(); } syncHair(); refresh(); };
      el.appendChild(b);
    }
    syncHair();
  }
  function syncHair() {
    const h = hairOn(), parts = hairParts();
    $('hairModes').querySelectorAll('.btn').forEach(b => {
      const k = b.dataset.k, on = h[k], has = parts[k];
      b.classList.toggle('on', on && has); b.classList.toggle('off', !on || !has); b.disabled = !has;
      b.title = has ? '켜면 보이고 끄면 숨깁니다' : (k === 'back' ? '이 헤어는 뒷머리가 따로 없는 한 장짜리입니다' : '이 헤어에는 앞머리 조각이 없습니다');
    });
  }
  function hairParts() {
    const out = { front: true, back: true }, h = st.char && st.hair >= 0 ? st.char.hairById[st.hair] : null; if (!h) return out;
    const keys = new Set(); let loaded = true;
    for (const a of h.anims) { const A = TW.S.anims[a]; if (!A) { loaded = false; continue; } for (const m in A.m) for (const dv in A.m[m]) for (const e of A.m[m][dv].e) for (const k of e) if (k[0] === 6) keys.add(k[1]); }
    if (!loaded) return out;
    out.front = TW.S.index.hair_front_layers.some(k => keys.has(k)); out.back = TW.S.index.hair_back_layers.some(k => keys.has(k));
    return out;
  }
  function group(el, items, onPick, get, onRight) {
    el.innerHTML = '';
    for (const [v, label, title] of items) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; if (title) b.title = title;
      b.dataset.v = v; b.onclick = () => { onPick(v); syncGroup(el, get); };
      if (onRight) b.oncontextmenu = e => { e.preventDefault(); onRight(v); };
      el.appendChild(b);
    }
    syncGroup(el, get);
  }
  function syncGroup(el, get) { const cur = get(); el.querySelectorAll('.btn').forEach(b => b.classList.toggle('on', String(b.dataset.v) === String(cur))); }
  function showPicker() {
    $('pickGrid').querySelectorAll('img[data-src]').forEach(im => { im.src = im.dataset.src; im.removeAttribute('data-src'); });
    $('pick').classList.remove('hidden');
  }
  function hidePicker() { if (st.ci >= 0) $('pick').classList.add('hidden'); }

  let shareOpt = null;
  function placeShare() {
    const box = $('shareBox');
    if (!shareOpt || !box || box.querySelector('.share')) return;
    const b = document.createElement('button');
    b.className = 'btn share'; b.type = 'button';
    b.textContent = shareOpt.label || '코디 게시판 업로드';
    b.title = shareOpt.title || '지금 화면에 보이는 모습 그대로 올라갑니다';
    b.onclick = () => shareOpt.onClick(b);
    box.prepend(b);
  }

  const NEW_N = 30;
  const isListCat = c => c === 'new' || c === 'hidden';
  const newKey = t => squash(String(t || '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s+E$/, '').replace(/,\s*안경O\)/, ')').replace(/\(안경\)$/, ''));
  let newRank = null;
  Promise.resolve(window.TW_LOCAL.labels).then(j => {
    const list = j?.avatar?.new; if (!Array.isArray(list) || !list.length) return;
    newRank = new Map(); list.forEach((n, i) => { const k = newKey(n); if (!newRank.has(k)) newRank.set(k, i); });
    if (st.char) { listBtns(); if (st.cat === 'new') fillGrid(); else if (st.list.length) fillGrid(); }
  }).catch(() => {});
  const inNew = it => !!newRank && newRank.has(newKey(it.name));
  const SHEET_CATS = new Set(['head', 'face', 'body', 'back', 'foot']);
  let sheetRank = null, sheetById = null, sheetBusy = true;
  function csvRows(text) {
    const out = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; continue; }
      if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n') { row.push(f.replace(/\r$/, '')); out.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f || row.length) { row.push(f); out.push(row); }
    return out;
  }
  const SRC_GROUPS = [
    ['fancy', '화려한 모음집', s => s.match(/화려한\s*아바타\s*모음집\s*\(([^)]+)\)/)?.[1].replace(/\s+/g, '')],
    ['premium', '프리미엄 아바타 상자', s => { const m = s.match(/프리미엄\s*아바타\s*상자\s*Vol\.?\s*(\d+)/i); return m && 'Vol.' + m[1]; }],
    ['setbox', '세트 모음집 상자', s => { const m = s.match(/세트\s*모음집\s*상자\s*(\d+)/); return m && '상자 ' + m[1]; }],
    ['vol', '세트 상자 Vol', s => { const m = s.match(/세트\s*상자\s*Vol\.?\s*(\d+)/i); return m && 'Vol.' + m[1]; }],
    ['season', '계절 상자', s => s.match(/^(.+?)(?:의)?\s*화려한\s*아바타\s*상자$/)?.[1]],
    ['set', '아바타 세트', s => s.match(/^(.+?)\s*아바타\s*세트$/)?.[1]],
    ['month', '月-아바타 교환', s => /^月-아바타\s*교환/.test(s) ? '' : null],
    ['event', '이벤트 · 콜라보', s => s],
  ];
  const SRC_ORDER = ['event', 'fancy', 'premium', 'setbox', 'vol', 'season', 'set', 'month', 'none'];
  const SRC_ONE = 'set';
  const srcGroupLabel = g => g === 'none' ? '획득처 미정' : SRC_GROUPS.find(x => x[0] === g)[1];
  const srcFirst = new Map();
  function srcInfo(row, rank) {
    const groups = new Set(), subs = new Set(), srcs = [];
    for (const src of String(row[3] || '').split(/\s+\/\s+/).map(x => x.trim()).filter(Boolean)) {
      for (const [g, , sub] of SRC_GROUPS) { const v = sub(src); if (v == null) continue; const k = g + '|' + v; groups.add(g); srcs.push([k, src]); if (v) { subs.add(k); if (!srcFirst.has(k)) srcFirst.set(k, { name: src, rank }); } break; }
    }
    if (String(row[6] || '').trim() === 'O') groups.add('month');
    const keys = [...[...subs].filter(k => srcGroupOf(k) !== SRC_ONE), ...['month', SRC_ONE].filter(g => groups.has(g)).map(g => g + '|'), ...(String(row[3] || '').trim() ? [] : ['none|'])];
    return { rank, srcs, groups, subs, keys };
  }
  Promise.resolve(window.TW_LOCAL.avatarCsv).then(text => {
      const rows = csvRows(text.replace(/^\ufeff/, '')).slice(1).filter(r => r[2]);
      if (!rows.length) return;
      sheetRank = new Map(); sheetById = new Map();
      rows.forEach((r, i) => {
        const k = newKey(r[2]); if (k && !sheetRank.has(k)) sheetRank.set(k, i);
        const id = +r[7]; if (id && !sheetById.has(id)) sheetById.set(id, srcInfo(r, i));
      });
      ownRefresh();
    }).catch(() => {}).finally(() => { sheetBusy = false; if (st.char && (SHEET_CATS.has(st.cat) || isListCat(st.cat))) fillGrid(); });
  const bySheet = list => {
    if (!sheetRank) return list;
    const rank = it => sheetById.get(it.id)?.rank ?? sheetRank.get(newKey(it.name)) ?? Infinity;
    return list.map((it, i) => [rank(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  };
  const SORTS = [['base', '기본', '테일즈DB 아바타 DB 순서 (획득처 순)'], ['new', '최신순', '최근에 추가된 아이템부터'], ['name', '이름순', '가나다 순']];
  const filt = { src: new Set(), newOnly: false, hiddenOnly: false, sort: SORTS.some(x => x[0] === settings.sort) ? settings.sort : 'base' };
  const filtOn = () => st.mode !== 'tf' && !!st.char && st.cat !== 'bg' && !searchAll();
  const hiddenOf = it => st.cat === 'hair' ? !!it.alt : st.full && skipped(it);
  const filtSrcOn = () => !!sheetById && (SHEET_CATS.has(st.cat) || isListCat(st.cat));
  const filtActive = () => filt.src.size > 0 || filt.newOnly || filt.hiddenOnly;
  const filtClear = () => { filt.src.clear(); filt.newOnly = false; filt.hiddenOnly = false; };
  const isNewItem = it => !!it.new || (st.cat !== 'hair' && inNew(it));
  const plainName = n => String(n || '').replace(/^[^0-9A-Za-z가-힣ㄱ-ㅎ]+/, '');
  const srcKeys = it => sheetById.get(it.id)?.keys || ['none|'];
  const srcGroupOf = k => k.slice(0, k.indexOf('|'));
  const srcName = k => srcFirst.get(k)?.name || srcGroupLabel(srcGroupOf(k));
  const srcWhole = k => k.endsWith('|');
  const srcYear = k => +(srcName(k).match(/\b20\d\d\b/)?.[0] || 0);
  const srcOrder = (a, b) => srcGroupOf(a) === 'event' ? srcYear(b) - srcYear(a) || srcFirst.get(b).rank - srcFirst.get(a).rank : subOrder(a, b);
  function srcSections(list, extra = []) {
    const by = new Map([...extra].map(k => [k, []])), cnt = new Map();
    for (const it of list) {
      const keys = srcKeys(it);
      for (const k of keys) { if (!by.has(k)) by.set(k, []); by.get(k).push(it); }
      for (const g of new Set(keys.map(srcGroupOf))) cnt.set(g, (cnt.get(g) || 0) + 1);
    }
    return SRC_ORDER.map(g => ({ g, n: cnt.get(g) || 0, srcs: [...by.keys()].filter(k => srcGroupOf(k) === g).sort(srcOrder).map(key => ({ key, list: by.get(key) })) }))
      .filter(x => x.srcs.length);
  }
  const bySource = () => filtOn() && filtSrcOn() && !filt.src.size && !squash(st.q);
  const filtKeeps = it => (!filtSrcOn() || !filt.src.size || srcKeys(it).some(k => filt.src.has(k))) && (!filt.newOnly || isNewItem(it)) && (!filt.hiddenOnly || hiddenOf(it));
  function filtApply(list) {
    st.base = list;
    if (!filtOn()) return list;
    let out = filtActive() ? list.filter(filtKeeps) : list;
    if (filt.sort === 'new') {
      const nr = it => inNew(it) ? newRank.get(newKey(it.name)) : Infinity;
      out = out.map(it => [nr(it), it]).sort((a, b) => a[0] - b[0] || b[1].id - a[1].id).map(x => x[1]);
    } else if (filt.sort === 'name') out = [...out].sort((a, b) => plainName(a.name).localeCompare(plainName(b.name), 'ko'));
    return out;
  }
  const subNum = k => { const m = k.match(/\d+/); return m ? +m[0] : Infinity; };
  const subOrder = (a, b) => subNum(a) - subNum(b) || a.localeCompare(b, 'ko');
  const filtChk = (f, v, label, n, on) => `<label class="filt-chk f-${f}${on ? ' on' : ''}${n ? '' : ' zero'}"><input type="checkbox" data-f="${f}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(label)}</span><em>${n.toLocaleString()}</em></label>`;
  function filtRender() {
    const box = $('filt'); if (!box) return;
    const srcOn = filtOn() && filtSrcOn();
    $('filtSrc').classList.toggle('hidden', !srcOn);
    if (srcOn) srcRender(); else srcClose();
    if (!filtOn()) { box.classList.add('hidden'); return; }
    const base = st.base || [], rows = [];
    if (PART_CATS.has(st.cat) && partTypes.length) {
      const pt = [['all', '전체'], ...partTypes.map(p => [String(p), partLabel(p)])];
      rows.push(`<div class="filt-row"><span class="filt-lbl">종류</span><div class="filt-opts"><span class="filt-tabs">` +
        pt.map(([k, l]) => `<button type="button" class="filt-tab${String(st.part) === k ? ' on' : ''}" data-part="${k}">${esc(l)}</button>`).join('') + '</span></div></div>');
    }
    const tabs = SORTS.map(([k, l, t]) => `<button type="button" class="filt-tab${filt.sort === k ? ' on' : ''}" data-sort="${k}" title="${t}">${l}</button>`).join('');
    rows.push(`<div class="filt-row"><span class="filt-lbl">정렬</span><div class="filt-opts"><span class="filt-tabs">${tabs}</span>` +
      filtChk('new', '1', 'New', base.filter(isNewItem).length, filt.newOnly) +
      (st.full ? filtChk('hidden', '1', 'Hidden', base.filter(hiddenOf).length, filt.hiddenOnly) : '') +
      `<span class="filt-end"><span class="filt-count">${st.list.length.toLocaleString()}개</span>` +
      (filtActive() ? '<button type="button" class="filt-reset" data-reset="1">조건 초기화</button>' : '') + '</span></div></div>');
    $('filtRest').innerHTML = rows.join('');
    box.classList.remove('hidden');
  }
  let srcAct = '';
  const srcOpened = () => !$('srcPop').classList.contains('hidden');
  const srcRows = () => [...$('srcPop').querySelectorAll('.src-opt')];
  function srcRender() {
    $('srcTags').innerHTML = [...filt.src].map(k => `<span class="src-tag"><span title="${esc(srcName(k))}">${esc(srcName(k))}</span><button type="button" data-srcoff="${esc(k)}" title="빼기" aria-label="${esc(srcName(k))} 빼기">✕</button></span>`).join('');
    $('srcQ').placeholder = filt.src.size ? '더 고르기' : '획득처 이름 찾기 · 고르기';
    if (srcOpened()) srcPopRender();
  }
  const srcHit = ({ key, list }, q) => squash(srcName(key)).includes(q) || (srcGroupOf(key) === SRC_ONE
    && list.some(it => [...sheetById.get(it.id).subs].some(k => srcGroupOf(k) === SRC_ONE && squash(srcName(k)).includes(q))));
  function srcPopRender() {
    const pop = $('srcPop'), q = squash($('srcQ').value), y = pop.scrollTop;
    const html = srcSections(st.base || [], filt.src).map(({ g, n, srcs }) => {
      const hit = srcs.filter(s => !q || srcHit(s, q)); if (!hit.length) return '';
      return `<div class="src-grp">${esc(srcGroupLabel(g))}<em>${n.toLocaleString()}</em></div>` + hit.map(({ key, list }) => {
        const on = filt.src.has(key);
        return `<div class="src-opt${on ? ' on' : ''}" role="option" aria-selected="${on}" data-src="${esc(key)}"><i></i><span>${esc(srcName(key))}</span><em>${list.length.toLocaleString()}</em></div>`;
      }).join('');
    }).join('');
    pop.innerHTML = html || '<div class="src-none">그 이름의 획득처가 없습니다.</div>';
    pop.scrollTop = y;
    const rows = srcRows();
    if (!rows.some(d => d.dataset.src === srcAct)) srcAct = q && rows.length ? rows[0].dataset.src : '';
    srcMark();
  }
  function srcMark(scroll) {
    let id = '';
    srcRows().forEach((d, i) => {
      const on = d.dataset.src === srcAct; d.id = 'srcOpt' + i; d.classList.toggle('act', on);
      if (on) { id = d.id; if (scroll) d.scrollIntoView({ block: 'nearest' }); }
    });
    if (id) $('srcQ').setAttribute('aria-activedescendant', id); else $('srcQ').removeAttribute('aria-activedescendant');
  }
  function srcShow() {
    if (srcOpened()) return;
    $('srcPop').classList.remove('hidden'); $('srcBox').classList.add('open'); $('srcQ').setAttribute('aria-expanded', 'true');
    $('srcPop').scrollTop = 0; srcAct = ''; srcPopRender();
  }
  function srcClose() {
    $('srcQ').value = '';
    if (!srcOpened()) return;
    $('srcPop').classList.add('hidden'); $('srcPop').innerHTML = ''; $('srcBox').classList.remove('open'); srcAct = '';
    $('srcQ').setAttribute('aria-expanded', 'false'); $('srcQ').removeAttribute('aria-activedescendant');
  }
  function srcToggle(k) {
    if (filt.src.has(k)) filt.src.delete(k); else filt.src.add(k);
    fillGrid();
  }
  function srcPick(k) { const typed = !!$('srcQ').value; $('srcQ').value = ''; srcAct = k; srcToggle(k); if (typed) srcMark(true); }
  function srcKey(ev) {
    if (ev.isComposing) return;
    if (ev.key === 'Escape') { if (srcOpened()) { ev.stopPropagation(); srcClose(); } return; }
    if (ev.key === 'Tab') { srcClose(); return; }
    if (ev.key === 'Backspace' && !$('srcQ').value && filt.src.size) { srcToggle([...filt.src].pop()); return; }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); srcShow();
      const rows = srcRows(); if (!rows.length) return;
      const i = rows.findIndex(d => d.dataset.src === srcAct), n = rows.length;
      srcAct = rows[ev.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n : i) - 1].dataset.src; srcMark(true);
    } else if (ev.key === 'Enter') { ev.preventDefault(); if (srcOpened() && srcAct) srcPick(srcAct); else srcShow(); }
  }
  function wireSrc() {
    const box = $('srcBox'), q = $('srcQ'), pop = $('srcPop');
    q.onclick = srcShow;
    q.oninput = () => { srcShow(); srcAct = ''; pop.scrollTop = 0; srcPopRender(); };
    q.onkeydown = srcKey;
    pop.onmousedown = e => e.preventDefault();
    box.onclick = e => {
      const off = e.target.closest('[data-srcoff]'), opt = e.target.closest('.src-opt');
      if (off) srcToggle(off.dataset.srcoff);
      else if (opt) srcPick(opt.dataset.src);
      else if (e.target.closest('#srcOpen') && srcOpened()) srcClose();
      else if (e.target !== q && !e.target.closest('#srcPop')) { srcShow(); if (!matchMedia('(pointer: coarse)').matches) q.focus(); }
    };
    document.addEventListener('pointerdown', e => { if (srcOpened() && !e.composedPath().includes(box)) srcClose(); });
  }
  function wireFilt() {
    wireSrc();
    const box = $('filtRest');
    box.onchange = e => {
      const t = e.target, f = t.dataset && t.dataset.f; if (!f) return;
      if (f === 'new') filt.newOnly = t.checked;
      else if (f === 'hidden') filt.hiddenOnly = t.checked;
      fillGrid();
    };
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.part) st.part = b.dataset.part;
      else if (b.dataset.sort) { filt.sort = b.dataset.sort; settings.sort = filt.sort; saveLS(); }
      else if (b.dataset.reset) filtClear();
      fillGrid();
    };
  }
  function listBtns() { bgButton(); }
  function openListCat(v) {
    st.cat = v; st.part = 'all'; st.q = ''; $('search').value = ''; closeSuggest();
    $('kinds').classList.toggle('hidden', NO_KIND_FILTER.has(v));
    syncGroup($('cats'), () => st.cat); listBtns(); partChips(); fillGrid();
  }

  async function selectChar(ci) {
    $('pickStatus').textContent = '불러오는 중…';
    const idx = TW.S.index, c = await TW.loadChar(ci);
    const prev = st.mode !== 'tf' && st.char ? { equip: st.equip, hidden: st.hidden, cdye: st.cdye } : null;
    if (st.ci !== ci) st.lookOff = false;
    st.ci = ci; await moreItems();
    setMode('char');
    st.ci = ci; st.char = c; st.equip = {}; st.hidden = new Set(); st.hairHidden = false; st.dye = 0; st.dyeBy = {}; st.cdye = {}; st.bdye = {};
    if (prev) for (const [slot, id] of Object.entries(prev.equip)) {
      const it = c.byId[id];
      if (slot === 'weapon' || slot === 'sub' || !it || it.slot !== slot || !shown(it)) continue;
      st.equip[slot] = id;
      if (prev.hidden.has(id)) st.hidden.add(id);
      if (slot === 'costume') st.cdye = prev.cdye;
    }
    if (!CAT_ORDER.includes(st.cat) && !(st.cat === 'new' || (st.cat === 'hidden' && st.full))) st.cat = 'head';
    st.hair = idx.chars[ci].default_hair; st.motion = 0; st.dir = 10; st.tick = 0; st.q = ''; $('search').value = '';
    settings.lastChar = ci; saveLS();
    $('whoArt').src = artUrl(idx.chars[ci].art); $('whoName').textContent = idx.chars[ci].name; $('whoCard').title = idx.chars[ci].full;
    const byKey = Object.fromEntries(idx.slots.map(s => [s.key, [s.key, s.label.replace(' (방패/펜듈럼)', ''), s.label]]));
    byKey.weapon_av = ['weapon_av', '확장 무기', '아바타 무기']; byKey.weapon_eq = ['weapon_eq', '일반 무기', '장비 무기'];
    if (byKey.sub && SUB_LABEL[idx.chars[ci].name]) byKey.sub = ['sub', SUB_LABEL[idx.chars[ci].name], byKey.sub[2]];
    if (!hasSub()) { delete byKey.sub; if (st.cat === 'sub') st.cat = 'head'; }
    group($('cats'), CAT_ORDER.map(k => k === 'hair' ? ['hair', '헤어', '헤어 스타일'] : byKey[k]).filter(Boolean),
          v => { st.cat = v; st.part = 'all'; st.q = ''; $('search').value = ''; closeSuggest(); $('kinds').classList.toggle('hidden', NO_KIND_FILTER.has(v)); listBtns(); partChips(); fillGrid(); }, () => st.cat);
    placeShare(); listBtns();
    $('kinds').classList.toggle('hidden', NO_KIND_FILTER.has(st.cat));
    st.part = 'all'; partChips();
    catIcons();
    $('motions').classList.remove('many');
    group($('motions'), idx.chars[ci].motions.map(m => [m, idx.motion_names[m] || ('동작 ' + m)]), v => { st.motion = +v; st.rawCostume = null; st.tick = 0; refresh(); }, () => (rawCostumeOn() ? null : st.motion));
    buildSlots(idx);
    $('pick').classList.add('hidden'); $('sim').classList.remove('hidden'); $('pickStatus').textContent = '';
    applyZoom(); fillGrid(); await refresh(); startPlay(); bootDone();
  }
  function bootDone() { const b = $('boot'); if (b) b.remove(); }

  function setMode(m) {
    st.mode = m; const tf = m === 'tf';
    for (const id of ['cats', 'kinds', 'slots', 'shareBox']) $(id).classList.toggle('hidden', tf);
    if (tf) $('parts').classList.add('hidden');
    $('sim').classList.toggle('tf', tf);
    $('whoArt').classList.toggle('hidden', tf); $('whoTf').classList.toggle('hidden', !tf);
    $('hairBox').classList.toggle('hidden', tf);
  }
  function drawCellInto(box, cell, size) {
    if (!cell || !box) return;
    const im = new Image(); im.onload = () => {
      const cv = document.createElement('canvas'), f = size / Math.max(cell.w, cell.h); cv.width = Math.round(cell.w * f); cv.height = Math.round(cell.h * f);
      const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, cell.x, cell.y, cell.w, cell.h, 0, 0, cv.width, cv.height);
      box.innerHTML = ''; box.appendChild(cv);
    }; im.src = cell.url;
  }
  async function selectTransforms() {
    $('pickStatus').textContent = '불러오는 중…';
    const [tl, c] = await Promise.all([TW.loadTransforms(), TW.loadChar(0)]);
    setMode('tf');
    st.ci = 0; st.char = c; st.equip = {}; st.hidden.clear(); st.hair = -1; st.motion = 0; st.dir = 10; st.tick = 0; st.q = ''; $('search').value = '';
    st.cat = 'transform'; st.tf = (tl.items[0] || {}).id || 0;
    $('whoName').textContent = '변신 망토'; $('whoCard').title = '클릭 = 캐릭터 선택으로';
    drawCellInto($('whoTf'), TW.transformIcon(st.tf), 100);
    await tfAnimsReady(st.tf); tfMotionButtons();
    $('pick').classList.add('hidden'); $('sim').classList.remove('hidden'); $('pickStatus').textContent = '';
    if (st.tf) fitTransformMotion(st.tf);
    applyZoom(); fillGrid(); await refresh(); startPlay(); bootDone();
  }
  const drawsMotion = (it, m) => it.anims.some(a => {
    const A = TW.S.anims[a], M = A && A.m[m];
    return M && Object.values(M).some(d => d === 'M' || (d && Array.isArray(d.e) && d.e.some(e => e.length)));
  });
  function tfMotions(id) {
    const it = TW.S.tlist && TW.S.tlist.byId[id], order = TW.S.index.tf_motion_order;
    let ms = it && it.motions ? (order ? order.filter(m => it.motions.includes(m)) : it.motions) : [];
    if (it && it.anims.every(a => TW.S.anims[a] !== undefined)) { const drawn = ms.filter(m => drawsMotion(it, m)); if (drawn.length) ms = drawn; }
    return ms.length ? ms : TW.S.index.chars[0].motions;
  }
  const tfAnimsReady = id => { const it = TW.S.tlist && TW.S.tlist.byId[id]; return it ? Promise.all(it.anims.map(a => TW.loadAnim(a).catch(() => null))) : Promise.resolve(); };
  function tfMotionLabel(m) { return TW.S.index.motion_names[m] || `동작 ${m}`; }
  function tfMotionButtons() {
    const ms = tfMotions(st.tf);
    group($('motions'), ms.map(m => [m, tfMotionLabel(m)]), v => { st.motion = +v; st.tick = 0; refresh(); }, () => st.motion);
    $('motions').classList.toggle('many', ms.length > 8);
  }
  function fitTransformMotion(id) {
    const ms = tfMotions(id);
    if (ms.length && !ms.includes(st.motion)) { st.motion = ms.includes(0) ? 0 : ms.includes(1) ? 1 : ms[0]; st.tick = 0; syncGroup($('motions'), () => st.motion); }
  }

  let listReset = false;
  function resetList() {
    if (!st.full) return;
    st.full = false;
    listReset = true;
    if (!st.char) return;
    let off = false;
    for (const [k, id] of Object.entries(st.equip)) { const it = st.char.byId[id]; if (it && skipped(it)) { delete st.equip[k]; off = true; } }
    const h = st.char.hairById[st.hair]; if (h && h.alt) { st.hair = TW.S.index.chars[st.ci].default_hair; st.dye = 0; off = true; }
    TW.dropBundle(); st.more = ''; filt.hiddenOnly = false;
    if (st.cat === 'hidden') { st.cat = 'head'; syncGroup($('cats'), () => st.cat); }
    catIcons(); listBtns(); partChips(); fillGrid();
    if (off) { markSelected(); refresh(); }
  }
  function reopenList() {
    if (!listReset || st.full) return;
    listReset = false;
    loadList();
  }
  let partTypes = [];
  function partChips() {
    const el = $('parts'), on = st.mode !== 'tf' && PART_CATS.has(st.cat);
    const kind = catKind(st.cat);
    const types = on ? [...new Set(st.char.items.filter(it => it.slot === catSlot(st.cat) && (!kind || it.kind === kind) && shown(it)).map(it => it.part))].sort((a, b) => a - b) : [];
    el.classList.add('hidden'); el.innerHTML = '';
    partTypes = types.length < 2 ? [] : types;
    if (!partTypes.length || (st.part !== 'all' && !types.includes(+st.part))) st.part = 'all';
  }
  const partLabel = p => (TW.S.index.part_names[p] || ('종류 ' + p)).replace('서브', '');
  const LIVE_CAT_ICONS = ['hair', 'weapon_av', 'weapon_eq', 'sub'];
  function catIcons() {
    const ci = st.ci, c = st.char, B = 30;
    for (const k of LIVE_CAT_ICONS) {
      const b = $('cats').querySelector(`.btn[data-v="${k}"]`); if (!b) continue;
      b.classList.add('live-ic'); let box = b.querySelector('.cic');
      if (!box) { box = document.createElement('span'); box.className = 'cic'; b.prepend(box); }
      box.innerHTML = '';
      const turn = box._turn = (box._turn || 0) + 1;
      const cands = k === 'hair' ? [c.hairById[TW.S.index.chars[ci].default_hair] || c.hair[0]]
                                 : (k === 'weapon_av' ? avOrder : x => x)(c.items.filter(it => it.slot === catSlot(k) && (!catKind(k) || it.kind === catKind(k)) && shown(it))).slice(0, 6);
      (async () => {
        for (const e of cands) {
          if (!e) continue;
          let cv = null;
          try { cv = k === 'hair' ? headOnly(await TW.hairIcon(ci, e.id)) : await TW.itemIcon(ci, e.id); } catch (err) { console.warn('cat icon', k, err); }
          if (box._turn !== turn) return;
          if (!cv || st.ci !== ci) continue;
          const f = Math.min(B / cv.width, B / cv.height);
          cv.style.width = Math.round(cv.width * f) + 'px'; cv.style.height = Math.round(cv.height * f) + 'px'; box.replaceChildren(cv); return;
        }
      })();
    }
  }
  function headOnly(cv) {
    if (!cv) return null;
    const H = Math.min(42, cv.height), g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, H).data;
    let x0 = cv.width, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return cv;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, -x0, -y0); return o;
  }

  const SUGGEST_N = 10;
  function catOfItem(it) {
    for (const k of CAT_ORDER) { if (k === 'hair') continue; const sl = catSlot(k), kd = catKind(k); if (it.slot === sl && (!kd || it.kind === kd)) return k; }
    return null;
  }
  function catLabel(k) { const b = root.querySelector('#cats .btn[data-v="' + k + '"]'); return b ? b.textContent.trim() : k; }
  let sugIdx = -1;
  function suggest() {
    const box = $('suggest'), q = typedQ();
    if (!q || st.mode === 'tf' || !st.char || !squash(q)) { closeSuggest(); return; }
    const seen = new Set(), out = [];
    const add = (name, cat, extra) => { const key = cat + '|' + name; if (seen.has(key) || !nameMatch(name, q)) return; seen.add(key); out.push({ name, cat, ...extra }); };
    for (const h of st.char.hair) add(h.name, 'hair', { id: h.id });
    const have = new Set(root.querySelectorAll('#cats .btn').length ? [...root.querySelectorAll('#cats .btn')].map(b => b.dataset.v) : CAT_ORDER);
    for (const it of st.char.items) { if (!shown(it)) continue; const k = catOfItem(it); if (k && have.has(k)) add(it.name, k, { id: it.id }); }
    if (!out.length) { closeSuggest(); return; }
    const qq = squash(q), rank = r => (nameKeys(r.name)[0].startsWith(qq) ? 0 : 2) + (r.cat === st.cat ? 0 : 1);
    out.sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length);
    box.innerHTML = ''; sugIdx = -1;
    out.slice(0, SUGGEST_N).forEach((r, i) => {
      const d = document.createElement('div'); d.className = 'sug'; d.dataset.i = i;
      const n = document.createElement('span'); n.textContent = r.name; const c = document.createElement('em'); c.textContent = catLabel(r.cat);
      d.appendChild(n); d.appendChild(c);
      d.onpointerdown = ev => { ev.preventDefault(); pickSuggest(r); };
      box.appendChild(d);
    });
    box._rows = out.slice(0, SUGGEST_N);
    const a = $('search').getBoundingClientRect();
    box.style.left = a.left + 'px'; box.style.top = (a.bottom + 4) + 'px'; box.style.width = Math.max(a.width, 260) + 'px';
    box.classList.remove('hidden');
  }
  function closeSuggest() { const b = $('suggest'); if (b) { b.classList.add('hidden'); b.innerHTML = ''; b._rows = null; } sugIdx = -1; }
  function suggestKey(ev) {
    const box = $('suggest'), rows = box._rows;
    if (ev.key === 'Escape') { closeSuggest(); return; }
    if (ev.key === 'Enter' && sugIdx < 0) { ev.preventDefault(); setTimeout(applySearch, 0); return; }
    if (!rows || box.classList.contains('hidden')) return;
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault(); const n = rows.length + 1; sugIdx = ((sugIdx + 1 + (ev.key === 'ArrowDown' ? 1 : -1)) % n + n) % n - 1;
      box.querySelectorAll('.sug').forEach((d, i) => d.classList.toggle('on', i === sugIdx));
    } else if (ev.key === 'Enter' && sugIdx >= 0) { ev.preventDefault(); pickSuggest(rows[sugIdx]); }
  }
  function pickSuggest(r) {
    closeSuggest();
    if (r.cat !== st.cat) {
      st.cat = r.cat; st.part = 'all'; $('kinds').classList.toggle('hidden', NO_KIND_FILTER.has(r.cat)); partChips(); syncGroup($('cats'), () => st.cat);
    }
    const it = r.cat !== 'hair' && st.char.byId[r.id];
    if (it && st.kind !== 'all' && !catKind(r.cat) && it.kind !== st.kind) { st.kind = 'all'; syncGroup($('kinds'), () => st.kind); }
    if (it && !filtKeeps(it)) filtClear();
    $('search').value = r.name; st.q = r.name.toLowerCase(); st.searchOne = true; fillGrid(); $('search').blur();
  }
  const hairLabel = id => { const h = st.char.hairById[id]; return h ? h.name : String(id); };
  function listFor() {
    if (st.mode === 'tf') return TW.S.tlist.items.filter(it => nameMatch(it.name, st.q) || String(it.id) === st.q);
    if (st.cat === 'bg') return [{ id: '', name: '배경 없음' }, ...bgList.map(e => ({ id: e.key, name: e.name }))].filter(e => !e.id || nameMatch(e.name, st.q));
    const c = st.char;
    if (st.cat === 'hair') {
      const def = TW.S.index.chars[st.ci].default_hair;
      const hs = c.hair.filter(h => nameMatch(h.name, st.q));
      return filtApply([...hs.filter(h => h.id === def), ...hs.filter(h => h.id !== def)]);
    }
    if (isListCat(st.cat)) {
      const kd = st.kind === 'all' ? null : st.kind;
      let pool = c.items.filter(it => (st.cat === 'hidden' ? st.full && skipped(it) : shown(it) && !skipped(it)) && (!kd || it.kind === kd));
      if (st.cat === 'new') pool = newRank ? pool.filter(inNew).sort((a, b) => newRank.get(newKey(a.name)) - newRank.get(newKey(b.name)) || b.id - a.id)
                                           : pool.sort((a, b) => b.id - a.id).slice(0, NEW_N);
      else pool.sort((a, b) => b.id - a.id);
      return filtApply(pool.filter(it => nameMatch(it.name, st.q) || String(it.id) === st.q));
    }
    const slot = catSlot(st.cat), kind = catKind(st.cat) || (st.kind === 'all' ? null : st.kind);
    const part = PART_CATS.has(st.cat) && st.part !== 'all' ? +st.part : null;
    const list = c.items.filter(it => it.slot === slot && (!kind || it.kind === kind) && shown(it) && (part === null || it.part === part) &&
                                      (nameMatch(it.name, st.q) || String(it.id) === st.q));
    if (SHEET_CATS.has(st.cat) && sheetRank) return filtApply(bySheet(list));
    const ordered = st.cat === 'weapon_av' ? avOrder(list) : list;
    return filtApply(ordered.some(it => it.new) ? [...ordered.filter(it => it.new), ...ordered.filter(it => !it.new)] : ordered);
  }
  const SEARCH_ROWS = 2;
  const typedQ = () => $('search').value.trim().toLowerCase();
  const searchLive = () => st.mode === 'tf' || st.cat === 'bg';
  const searchAll = () => !!squash(st.q) && !st.searchOne && !searchLive() && !!st.char && !isListCat(st.cat);
  function applySearch() { st.q = typedQ(); st.searchOne = false; closeSuggest(); fillGrid(); }
  function searchGroups() {
    const c = st.char, q = st.q, cats = [...root.querySelectorAll('#cats .btn')].map(b => b.dataset.v).filter(k => CAT_ORDER.includes(k));
    const by = new Map(cats.map(k => [k, []]));
    if (by.has('hair')) by.set('hair', c.hair.filter(h => nameMatch(h.name, q)));
    for (const it of c.items) { if (!shown(it) || !(nameMatch(it.name, q) || String(it.id) === q)) continue; const k = catOfItem(it); if (by.has(k)) by.get(k).push(it); }
    const order = k => SHEET_CATS.has(k) && sheetRank ? bySheet(by.get(k)) : k === 'weapon_av' ? avOrder(by.get(k)) : by.get(k);
    return [st.cat, ...cats.filter(k => k !== st.cat)].filter(k => by.has(k) && by.get(k).length).map(k => ({ cat: k, list: order(k) }));
  }
  function openSearchCat(cat) {
    st.cat = cat; st.part = 'all'; st.kind = 'all'; st.searchOne = true; filtClear();
    $('kinds').classList.toggle('hidden', NO_KIND_FILTER.has(cat)); syncGroup($('kinds'), () => st.kind); syncGroup($('cats'), () => st.cat); listBtns(); partChips(); fillGrid();
  }
  function fillSearch() {
    const g = $('grid'), groups = searchGroups(), cap = pageSize() / PAGE_ROWS * SEARCH_ROWS;
    st.list = groups.flatMap(x => x.list); st.shown = st.list.length; gridSize = pageSize();
    filtRender(); pagerRender(0); g.innerHTML = ''; g.scrollTop = 0;
    $('countLabel').textContent = `${st.list.length.toLocaleString()}개`;
    if (!groups.length) { g.innerHTML = `<div class="grid-empty">${listKnown ? '어느 부위에도 그 이름이 없습니다.' : '아이템 목록을 불러오는 중…'}</div>`; return; }
    for (const { cat, list } of groups) {
      const h = document.createElement('div'); h.className = 'part-head';
      h.innerHTML = `<b>${esc(catLabel(cat))}</b><span class="muted">${list.length.toLocaleString()}개</span>`;
      if (list.length > cap) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn part-more'; b.textContent = `${(list.length - cap).toLocaleString()}개 더 보기`;
        b.onclick = () => openSearchCat(cat); h.appendChild(b);
      }
      g.appendChild(h);
      for (const e of list.slice(0, cap)) { const d = makeCard(e, cat); d.classList.toggle('with-src', srcCat(cat)); g.appendChild(d); }
    }
  }
  let srcSeen = null, srcBack = null;
  function srcOnly(k) { srcBack = { cat: st.cat, top: $('grid').scrollTop }; filt.src.add(k); fillGrid(); }
  function fillBySource() {
    const g = $('grid'), cols = pageSize() / PAGE_ROWS, lists = new Map();
    st.shown = st.list.length; gridSize = pageSize(); pagerRender(0);
    srcSeen = new IntersectionObserver(es => {
      for (const x of es) {
        if (!x.isIntersecting) continue;
        const row = x.target, { key, list } = lists.get(row), over = list.length > cols;
        srcSeen.unobserve(row);
        for (const e of over ? list.slice(0, cols - 1) : list) row.appendChild(makeCard(e, st.cat, key));
        if (!over) continue;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'card src-more'; b.textContent = `+${(list.length - cols + 1).toLocaleString()}`;
        b.title = srcName(key) + ' 모두 보기'; b.onclick = () => srcOnly(key); row.appendChild(b);
      }
    }, { root: g, rootMargin: '60px 0px' });
    for (const { g: grp, n, srcs } of srcSections(st.list)) {
      const named = !srcs.every(s => srcWhole(s.key));
      if (named) g.insertAdjacentHTML('beforeend', `<div class="src-head">${esc(srcGroupLabel(grp))}<span>${n.toLocaleString()}</span></div>`);
      for (const { key, list } of srcs) {
        const h = document.createElement('div'); h.className = 'part-head' + (named ? '' : ' src-solo');
        h.innerHTML = `<b>${esc(srcName(key))}</b><span class="muted">${list.length.toLocaleString()}개</span><button type="button" class="btn part-more">이것만 보기</button>`;
        h.lastChild.onclick = () => srcOnly(key);
        const row = document.createElement('div'); row.className = 'src-row' + (srcWhole(key) && key !== 'none|' ? ' with-src' : ''); lists.set(row, { key, list });
        g.append(h, row); srcSeen.observe(row);
      }
    }
    if (srcBack && srcBack.cat === st.cat) g.scrollTop = srcBack.top;
    srcBack = null;
  }
  function fillGrid() {
    const all = searchAll(), g = $('grid');
    if (srcSeen) { srcSeen.disconnect(); srcSeen = null; }
    g.classList.toggle('by-part', all); g.classList.toggle('by-src', bySource()); g.classList.toggle('with-src', !all && !bySource() && srcCat(st.cat)); $('kinds').classList.toggle('search-off', all); $('parts').classList.toggle('search-off', all);
    $('searchBack').classList.toggle('hidden', !(st.searchOne && squash(st.q) && !searchLive() && !isListCat(st.cat)));
    st.base = null; gridPage = 0;
    if (all) { fillSearch(); return; }
    st.list = listFor(); st.shown = 0;
    filtRender();
    g.innerHTML = ''; g.scrollTop = 0;
    const wait = (!listKnown && st.cat !== 'hair' && st.cat !== 'bg') || (sheetBusy && st.mode !== 'tf' && SHEET_CATS.has(st.cat));
    $('countLabel').textContent = wait ? '불러오는 중…' : `${st.list.length.toLocaleString()}개`;
    if (wait) { g.innerHTML = '<div class="grid-wait" role="status"><span class="spin"></span><span>아이템 목록을 불러오는 중…</span></div>'; pagerRender(0); return; }
    if (!st.list.length && filtOn() && filtActive()) { g.innerHTML = '<div class="grid-empty">조건에 맞는 아이템이 없습니다.</div>'; pagerRender(0); return; }
    if (bySource() && st.list.length) { fillBySource(); return; }
    appendCards();
  }
  const PAGE_ROWS = 3;
  let gridPage = 0, gridSize = 0;
  function pageSize() {
    const cols = getComputedStyle($('grid')).gridTemplateColumns.split(' ').filter(x => x && x !== 'none').length;
    return Math.max(1, cols) * PAGE_ROWS;
  }
  function pagerRender(pages) {
    const el = $('pager'); if (!el) return;
    if (pages <= 1) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const cur = gridPage, nums = new Set([0, pages - 1]);
    for (let i = cur - 2; i <= cur + 2; i++) if (i >= 0 && i < pages) nums.add(i);
    let html = `<button type="button" class="pg pg-step" data-p="${cur - 1}"${cur > 0 ? '' : ' disabled'} title="이전 쪽">‹</button>`, last = -1;
    for (const i of [...nums].sort((a, b) => a - b)) {
      if (i - last > 1) html += '<span class="pg-gap">…</span>';
      html += `<button type="button" class="pg${i === cur ? ' on' : ''}" data-p="${i}">${i + 1}</button>`; last = i;
    }
    html += `<button type="button" class="pg pg-step" data-p="${cur + 1}"${cur < pages - 1 ? '' : ' disabled'} title="다음 쪽">›</button>`;
    el.innerHTML = html; el.classList.remove('hidden');
  }
  function appendCards() {
    const g = $('grid'), size = pageSize(), pages = Math.max(1, Math.ceil(st.list.length / size));
    gridSize = size; gridPage = Math.min(Math.max(0, gridPage), pages - 1);
    const from = gridPage * size, rows = st.list.slice(from, from + size);
    g.innerHTML = '';
    st.shown = from + rows.length;
    pagerRender(pages);
    if (st.cat === 'bg') {
      for (const e of rows) {
        const d = document.createElement('div'); d.className = 'card bg-card' + (st.bg === e.id ? ' on' : ''); d.dataset.bg = e.id;
        d.innerHTML = `<div class="nm" title="${esc(e.name)}">${esc(e.name)}</div>` +
          (e.id ? `<div class="ic bgthumb" style="background-image:url('${bgCardUrl(e.id)}')"></div>` : '<div class="ic bgthumb none">없음</div>');
        d.onclick = () => pick(e);
        g.appendChild(d);
      }
      return;
    }
    for (const e of rows) g.appendChild(makeCard(e, st.cat));
  }
  const cardOn = (e, cat) => st.mode === 'tf' ? e.id === st.tf : cat === 'hair' ? e.id === st.hair : Object.values(st.equip).includes(e.id);
  const srcCat = cat => st.mode !== 'tf' && (SHEET_CATS.has(cat) || isListCat(cat));
  function srcLine(e, cat, head) {
    const s = srcCat(cat) && sheetById?.get(e.id);
    if (!s || !s.srcs.length || s.subs.has(head)) return '';
    const [, name] = (filtOn() && s.srcs.find(([k]) => filt.src.has(k) || filt.src.has(srcGroupOf(k) + '|'))) || s.srcs[0], more = s.srcs.length - 1;
    return `<div class="from" title="${esc(s.srcs.map(x => x[1]).join(' / '))}">${esc(name)}${more ? ' 외 ' + more : ''}</div>`;
  }
  function makeCard(e, cat, head) {
    const src = TW.S.index.src_labels;
    const d = document.createElement('div'); d.className = 'card' + (cardOn(e, cat) ? ' on' : ''); d.dataset.id = e.id; if (cat === 'hair') d.dataset.hair = '1';
    const tag = cat === 'hair' ? '' : (e.kind === 'equip' && !NO_KIND_FILTER.has(cat) ? '[장비] ' : '') + (cat === 'costume' || cat === 'transform' ? '' : (src[e.src] || ''));
    const name = cat === 'hair' ? hairLabel(e.id) : e.name;
    const ic = st.mode === 'tf' ? TW.transformIcon(e.id) : TW.iconSheet(st.ci, cat === 'hair' ? 'h' : 'i', e.id);
    const nm = `<div class="txt"><div class="nm" title="${esc(tag + name)}">${esc(tag + name)}</div>${srcLine(e, cat, head)}</div>`;
    d.innerHTML = nm + ((cat === 'hair' ? e.alt : st.full && skipped(e)) ? '<span class="new hid" title="숨긴 아이템">Hidden</span>'
                       : e.new || cat === 'new' || (cat !== 'hair' && inNew(e)) ? '<span class="new" title="최근에 추가된 아이템">NEW</span>' : '');
    const tu = st.mode !== 'tf' && tdbIcon(e.slot, e.id);
    if (cat === 'hair' && st.mode !== 'tf') { dyeDots(d, e); cardIcon(d, e); }
    else if (tu) {
      d.insertAdjacentHTML('beforeend', `<div class="ic tdbbox" style="width:76px;height:76px;left:18px;top:5px">${tdbHtml(tu)}</div>`);
      const box = d.querySelector('.ic'), img = box.querySelector('img');
      if (img) img.onerror = () => { box.remove(); if (ic) d.insertAdjacentHTML('beforeend', sheetBox(ic)); else { d.insertAdjacentHTML('beforeend', `<div class="ic live" style="width:76px;height:76px;left:18px;top:5px"></div>`); liveIcon(d.querySelector('.ic.live'), e, 76); } };
    }
    else if (ic) d.insertAdjacentHTML('beforeend', sheetBox(ic));
    else { d.insertAdjacentHTML('beforeend', `<div class="ic live" style="width:76px;height:76px;left:18px;top:5px"></div>`); liveIcon(d.querySelector('.ic'), e, 76); }
    d.onclick = () => pick(e, cat);
    return d;
  }
  const sheetBox = ic => `<div class="ic sheet" style="width:${ic.w}px;height:${ic.h}px;left:${(112 - ic.w) / 2}px;top:${5 + (76 - ic.h) / 2}px;background-image:url('${ic.url}');background-position:${-ic.x}px ${-ic.y}px"></div>`;
  function dyeDots(d, e) {
    TW.dyes(e.id).forEach(([name, sw], k) => {
      const b = document.createElement('button'); b.className = 'dye ' + (k < 3 ? 'l' : 'r'); b.dataset.k = k + 1;
      b.style.top = (13 + (k % 3) * 22) + 'px'; b.style.background = '#' + sw; b.title = `${k + 1}. ${name}`;
      b.onclick = ev => {
        ev.stopPropagation();
        st.dyeBy[e.id] = st.hair === e.id && st.dye === k + 1 ? 0 : k + 1;
        st.hair = e.id; st.hairHidden = false; st.dye = st.dyeBy[e.id];
        cardIcon(d, e); markSelected(); refresh();
      };
      d.appendChild(b);
    });
  }
  function cardIcon(d, e) {
    const k = st.dyeBy[e.id] || 0, old = d.querySelector('.ic'); if (old) old.remove();
    d.querySelectorAll('.dye').forEach(b => b.classList.toggle('on', +b.dataset.k === k));
    const ic = k ? null : TW.iconSheet(st.ci, 'h', e.id);
    if (ic) { d.insertAdjacentHTML('afterbegin', sheetBox(ic)); return; }
    const box = document.createElement('div'); box.className = 'ic live'; box.style.cssText = 'width:76px;height:76px;left:18px;top:5px';
    d.prepend(box); liveIcon(box, Object.assign({}, e, { slot: 'hair', dye: k }), 76);
  }
  async function liveIcon(box, e, size) {
    try {
      const cv = st.cat === 'hair' || e.slot === 'hair' ? await TW.hairIcon(st.ci, e.id, e.dye || 0) : await TW.itemIcon(st.ci, e.id);
      if (!cv || !box.isConnected) return;
      const f = Math.min(1, size / Math.max(cv.width, cv.height)); cv.style.width = Math.round(cv.width * f) + 'px'; cv.style.height = Math.round(cv.height * f) + 'px';
      cv.style.position = 'absolute'; cv.style.left = Math.round((size - cv.width * f) / 2) + 'px'; cv.style.top = Math.round((size - cv.height * f) / 2) + 'px';
      box.appendChild(cv);
    } catch (err) { console.warn('icon', e.id, err); }
  }
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function markSelected() {
    if (st.cat === 'bg') { root.querySelectorAll('#grid .card[data-bg]').forEach(d => d.classList.toggle('on', d.dataset.bg === st.bg)); bgButton(); return; }
    const on = new Set(st.mode === 'tf' ? [st.tf] : Object.values(st.equip));
    root.querySelectorAll('#grid .card').forEach(d => d.classList.toggle('on', d.dataset.hair ? +d.dataset.id === st.hair : on.has(+d.dataset.id)));
  }
  async function pick(e, cat = st.cat) {
    if (cat === 'bg' && st.mode !== 'tf') {
      st.bg = st.bg === e.id ? '' : e.id; st.bgAt = [0, 0];
      markSelected(); bgImage(st.bg); if (st.lastPose) anchor = viewAnchor(st.lastPose); drawNow(); saveSession(); return;
    }
    if (st.mode === 'tf') { st.tf = e.id; markSelected(); await tfAnimsReady(e.id); if (st.tf !== e.id) return; tfMotionButtons(); fitTransformMotion(e.id); refresh(); return; }
    if (cat === 'hair') { st.hair = e.id; st.hairHidden = false; st.dye = st.dyeBy[e.id] || 0; markSelected(); refresh(); return; }
    const slot = e.slot, old = st.equip[slot];
    if (old === e.id) { delete st.equip[slot]; st.hidden.delete(e.id); }
    else {
      if (old) st.hidden.delete(old);
      st.equip[slot] = e.id; st.hidden.delete(e.id);
      if (slot === 'weapon' || slot === 'sub') {
        if (st.motion === 0 && TW.S.index.chars[st.ci].motions.includes(1)) { st.motion = 1; st.tick = 0; syncGroup($('motions'), () => st.motion); status('무기 애니메이션에는 기본(0) 프레임이 없어 동작을 1(필드)로 바꿨습니다.'); }
      } else {
        if (slot === 'head') { st.hairMode = settings.hatHairModes[e.id] || 'all'; syncHair(); }
        const tr = TW.S.extras.transforms[e.id];
        if (tr) {
          const ms = Object.keys(tr.motions).map(Number);
          if (ms.length && !ms.includes(st.motion)) { const m = ms.includes(14) ? 14 : Math.min(...ms); st.motion = m; st.tick = 0; syncGroup($('motions'), () => st.motion); status(`이 변신 아이템은 동작 [${ms.join(', ')}] 에서만 적용됩니다. 동작을 ${m}(${TW.S.index.motion_names[m] || ''})로 바꿨습니다.`); }
        }
      }
    }
    markSelected(); refresh();
  }

  function buildSlots(idx) {
    const el = $('slots'); el.innerHTML = '';
    let short = { hair: '헤어', head: '투구 확장', face: '머리 확장', body: '몸 확장', back: '효과 확장', foot: '다리 확장', costume: '확장 의상', transform: '변신', weapon: '무기', sub: '보조' };
    const have = new Set(['hair', ...idx.slots.map(s => s.key)]); if (!hasSub()) have.delete('sub');
    if (SUB_LABEL[idx.chars[st.ci].name]) short = Object.assign({}, short, { sub: SUB_LABEL[idx.chars[st.ci].name] });
    for (const key of SLOT_ORDER.filter(k => have.has(k))) {
      const d = document.createElement('div'); d.className = 'slot'; d.dataset.key = key; d.dataset.short = short[key] || key;
      d.innerHTML = `<input type="checkbox" checked title="그리기 (체크를 끄면 그리지 않고, 랜덤에서도 빼 둡니다)"><div class="lb">${short[key] || key}</div><div class="ic" title="더블클릭 = 벗기"></div><div class="nm"></div>`;
      d.querySelector('.ic').ondblclick = () => { if (key === 'hair') st.hair = -1; else { const id = st.equip[key]; delete st.equip[key]; st.hidden.delete(id); } markSelected(); refresh(); };
      d.querySelector('input').onchange = ev => { randOffSet(key, !ev.target.checked); if (key === 'hair') st.hairHidden = !ev.target.checked; else { const id = st.equip[key]; if (id) { if (ev.target.checked) st.hidden.delete(id); else st.hidden.add(id); } } refresh(); };
      el.appendChild(d);
    }
    const acts = document.createElement('div'); acts.className = 'slot-acts';
    const r = document.createElement('button'); r.type = 'button'; r.className = 'slot-act';
    r.innerHTML = '<span class="sym">🎲</span><span class="t">랜덤</span>'; r.dataset.rand = '1'; syncRandBtn(r);
    r.onclick = async () => {
      if (r.disabled) return;
      r.disabled = true; const t0 = Date.now();
      try { await randomLook(); } catch (e) { console.error(e); }
      setTimeout(() => { r.disabled = false; }, Math.max(0, RAND_LOCK_MS - (Date.now() - t0)));
    };
    const c = document.createElement('button'); c.type = 'button'; c.className = 'slot-act'; c.title = '착용한 아이템을 전부 벗습니다';
    c.innerHTML = '<span class="sym">⟲</span><span>전부 해제</span>';
    c.onclick = () => {
      st.equip = {}; st.hidden.clear(); st.cdye = {}; st.bdye = {}; st.hair = TW.S.index.chars[st.ci].default_hair; st.hairHidden = false; st.hairMode = 'all';
      for (const k of [...randOff]) randOffSet(k, false);
      st.dye = 0; st.dyeBy[st.hair] = 0; const cd = root.querySelector(`#grid .card[data-id="${st.hair}"]`); if (cd && st.cat === 'hair') cardIcon(cd, st.char.hairById[st.hair]);
      syncHair(); markSelected(); refresh();
    };
    acts.append(r, c); el.appendChild(acts);
  }
  const RAND_LOCK_MS = 1200;
  const randPool = key => { const all = st.char.items.filter(it => it.slot === key && shown(it)), av = all.filter(it => it.kind === 'avatar'); return av.length ? av : all; };
  function syncRandBtn(b) {
    b = b || root.querySelector('#slots [data-rand]'); if (!b) return;
    const on = settings.randOwn === true;
    b.classList.toggle('own', on); b.querySelector('.t').textContent = on ? '보유 랜덤' : '랜덤';
    b.title = on ? '체크된 칸마다 [보유 아바타] 에 체크해 둔 것 가운데 하나를 아무거나 입힙니다' : '칸마다 아바타를 아무거나 하나씩 입힙니다';
  }
  function randomLook() {
    if (st.mode === 'tf' || !st.char) return;
    const c = st.char, any = a => a[Math.floor(Math.random() * a.length)];
    const go = [...root.querySelectorAll('#slots .slot')].filter(d => d.querySelector('input').checked).map(d => d.dataset.key);
    if (!go.length) { status('체크된 칸이 없습니다. 돌릴 칸의 체크를 켜 주세요.'); return; }
    const ownOn = settings.randOwn === true;
    if (ownOn && !own.items.size && !own.hair.size) { status('보유 아바타 목록이 비어 있습니다. [보유 아바타] 에서 가진 아바타를 체크해 주세요.'); ownOpen(); return; }
    const raws = Object.fromEntries(go.filter(k => k !== 'hair').map(k => [k, randPool(k)]));
    if (!go.includes('hair') && !Object.values(raws).some(p => p.length)) { status('아이템 목록을 받는 중입니다. 잠시 뒤에 다시 눌러 주세요.'); return; }
    const ownPool = (k, p) => (k === 'weapon' ? c.items.filter(it => it.slot === 'weapon' && shown(it)) : p).filter(it => own.items.has(it.id));
    const pools = Object.fromEntries(Object.entries(raws).map(([k, p]) => [k, ownOn ? ownPool(k, p) : p]));
    const held = k => (go.includes(k) ? (pools[k] || []).length > 0 : !!st.equip[k] && !st.hidden.has(st.equip[k]));
    let motion = st.motion;
    if (motion === 0 && (held('weapon') || held('sub')) && TW.S.index.chars[st.ci].motions.includes(1)) motion = 1;
    const fits = it => { const tr = TW.S.extras.transforms[it.id], ms = tr ? Object.keys(tr.motions).map(Number) : []; return !ms.length || ms.includes(motion); };
    for (const key of go) {
      if (key === 'hair') {
        if (ownOn && !own.hair.size) continue;
        const def = TW.S.index.chars[st.ci].default_hair;
        const h = any(ownOn ? c.hair.filter(x => own.hair.has(x.id) || x.id === def) : c.hair); if (!h) continue;
        st.hair = h.id; st.dye = Math.floor(Math.random() * (TW.dyes(h.id).length + 1)); st.dyeBy[h.id] = st.dye;
        const cd = st.cat === 'hair' && root.querySelector(`#grid .card[data-id="${h.id}"]`); if (cd) cardIcon(cd, h);
        continue;
      }
      const ok = pools[key].filter(fits), e = any(ok.length ? ok : []);
      if (e) st.equip[key] = e.id; else delete st.equip[key];
    }
    if (go.includes('head')) st.hairMode = st.equip.head ? settings.hatHairModes[st.equip.head] || 'all' : 'all';
    if (go.includes('costume')) st.rawCostume = null;
    const cos = go.includes('costume') && st.equip.costume, cparts = cos && !NO_DYE.has(cos) && !isLook(cos) ? TW.costumeDyes(cos) : [];
    if (cparts.length) {
      const hex = () => {
        const h = Math.random() * 360, sat = 0.35 + Math.random() * 0.55, l = 0.3 + Math.random() * 0.45, a = sat * Math.min(l, 1 - l);
        const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
        return f(0) + f(8) + f(4);
      };
      const cur = st.cdye[cos] || (st.cdye[cos] = {});
      cparts.forEach((part, k) => { cur[k] = hex(); });
      $('cdye').dataset.iid = '';
    }
    const drawn = k => !!st.equip[k] && !st.hidden.has(st.equip[k]);
    if (motion !== st.motion && (drawn('weapon') || drawn('sub'))) { st.motion = motion; st.tick = 0; syncGroup($('motions'), () => st.motion); }
    syncHair(); markSelected(); return refresh();
  }
  const SLOT_IC = 30;
  function refreshSlots() {
    if (st.mode === 'tf') return;
    const short = {};
    root.querySelectorAll('#slots .slot').forEach(d => {
      const key = d.dataset.key, ic = d.querySelector('.ic'), cb = d.querySelector('input'), lb = d.querySelector('.lb'), nm = d.querySelector('.nm');
      let id = key === 'hair' ? st.hair : st.equip[key], name = '';
      if (key === 'hair' && id >= 0) { const h = st.char.hairById[id], dn = st.dye ? (TW.dyes(id)[st.dye - 1] || [])[0] : ''; name = (h ? hairLabel(id) : String(id)) + (dn ? ` (${dn})` : ''); }
      else if (key !== 'hair' && id) { const it = st.char.byId[id]; name = it ? it.name : String(id); }
      d.classList.toggle('filled', !!name);
      if (!name) { ic.style.backgroundImage = ''; ic.style.clipPath = ''; ic.innerHTML = ''; ic.classList.remove('tdbbox'); ic.title = d.dataset.short + ': 비어 있음'; cb.checked = !randOff.has(key); nm.textContent = ''; nm.title = ''; return; }
      const rec = key === 'hair' ? st.char.hairById[id] : st.char.byId[id];
      const B = SLOT_IC, sh = key === 'hair' && st.dye ? null : TW.iconSheet(st.ci, key === 'hair' ? 'h' : 'i', id);
      ic.innerHTML = '';
      const tu = key !== 'hair' && tdbIcon(key, id);
      if (tu) {
        ic.style.backgroundImage = ''; ic.style.clipPath = ''; ic.classList.add('tdbbox'); ic.innerHTML = tdbHtml(tu); ic.title = name;
        cb.checked = !st.hidden.has(id); nm.textContent = name; nm.title = d.dataset.short + ': ' + name; return;
      }
      ic.classList.remove('tdbbox');
      if (!sh) { ic.style.backgroundImage = ''; ic.style.clipPath = ''; liveIcon(ic, key === 'hair' ? { id, slot: 'hair', dye: st.dye } : rec, B); cb.checked = key === 'hair' ? !st.hairHidden : !st.hidden.has(id); nm.textContent = name; nm.title = d.dataset.short + ': ' + name; return; }
      const f = B / Math.max(sh.w, sh.h);
      const sheetW = TW.S.index.icon.cols * sh.w;
      ic.style.backgroundImage = `url('${sh.url}')`; ic.style.backgroundSize = `${sheetW * f}px auto`;
      ic.style.backgroundPosition = `${-sh.x * f + (B - sh.w * f) / 2}px ${-sh.y * f + (B - sh.h * f) / 2}px`;
      ic.style.clipPath = `inset(${(B - sh.h * f) / 2}px ${(B - sh.w * f) / 2}px)`; ic.title = name;
      cb.checked = key === 'hair' ? !st.hairHidden : !st.hidden.has(id);
      nm.textContent = name; nm.title = d.dataset.short + ': ' + name;
    });
  }

  const copy = o => JSON.parse(JSON.stringify(o));
  function preset(n, save) {
    if (!save && !settings.presets[n]) save = true;
    if (save) {
      settings.presets[n] = { char: st.ci, hair: st.hair, dye: st.dye, hairMode: st.hairMode, items: Object.values(st.equip), hidden: [...st.hidden], cdye: copy(st.cdye), bdye: copy(st.bdye), eye: st.eye, eyeDye: st.eyeDye, lip: st.lip, lipDye: st.lipDye, lookOff: st.lookOff }; saveLS();
      status(`프리셋 ${n} 저장: ${TW.S.index.chars[st.ci].name}, 헤어 ${st.hair}, 아이템 ${Object.keys(st.equip).length}개`); return;
    }
    const p = settings.presets[n];
    if (!listKnown) { status('아이템 목록을 불러오는 중입니다. 잠시 뒤에 다시 눌러 주세요.'); return; }
    if (p.char !== st.ci) { status(`프리셋 ${n}은 ${TW.S.index.chars[p.char].name} 것입니다. 먼저 그 캐릭터로 바꾸세요.`); return; }
    st.equip = {}; st.hidden = lookHiddenIds(p.hidden); st.cdye = copy(p.cdye || {}); st.bdye = copy(p.bdye || {}); $('cdye').dataset.iid = '';
    st.lookOff = !!p.lookOff;
    st.eye = p.eye || 0; st.eyeDye = p.eyeDye ?? -1; st.lip = !!p.lip; st.lipDye = p.lipDye ?? -1; $('face').dataset.ci = '';
    for (const id of p.items) { const it = lookItem(id); if (it && shown(it)) st.equip[it.slot] = it.id; }
    st.hair = st.char.hairById[p.hair] ? p.hair : st.hair; st.dye = st.hair === p.hair ? p.dye || 0 : 0; st.dyeBy[st.hair] = st.dye; st.hairHidden = false; st.hairMode = p.hairMode || 'all';
    syncHair(); markSelected(); refresh(); status(`프리셋 ${n} 불러옴`);
  }

  const LOCAL_VIEW = ['localhost', '127.0.0.1'].includes(location.hostname);
  st.rawCostume = null;
  const costumeTf = () => (st.mode !== 'tf' && st.equip.costume ? TW.S.extras.transforms[st.equip.costume] : null);
  const rawCostumeOn = () => LOCAL_VIEW && st.rawCostume !== null && !!costumeTf();
  let cmotionsKey = '';
  async function costumeMotionButtons() {
    if (!LOCAL_VIEW) return;
    const tr = costumeTf(), box = $('cmotions'), title = $('cmotionsTitle');
    if (!tr) { st.rawCostume = null; cmotionsKey = ''; box.classList.add('hidden'); title.classList.add('hidden'); syncGroup($('motions'), () => st.motion); return; }
    const key = `${st.equip.costume}|${tr.anim}`;
    if (key !== cmotionsKey) {
      await TW.loadAnim(tr.anim).catch(() => null);
      const A = TW.S.anims[tr.anim], ms = A ? Object.keys(A.m).map(Number).sort((a, b) => a - b) : [];
      const names = TW.S.index.motion_names;
      group(box, ms.map(m => [m, `${m} ${names[m] || ''}`.trim(), `의상 애니메이션의 동작 ${m}을 그대로`]), v => { st.rawCostume = +v; st.tick = 0; refresh(); }, () => (rawCostumeOn() ? st.rawCostume : null));
      if (st.rawCostume !== null && !ms.includes(st.rawCostume)) st.rawCostume = null;
      cmotionsKey = key;
    }
    box.classList.remove('hidden'); title.classList.remove('hidden');
    syncGroup(box, () => (rawCostumeOn() ? st.rawCostume : null));
    syncGroup($('motions'), () => (rawCostumeOn() ? null : st.motion));
  }
  function syncWalk() {
    const b = $('motions') && $('motions').querySelector('.btn[data-v="2"]'); if (!b || st.mode === 'tf') return;
    const tr = costumeTf(), noWalk = !!tr && !tr.look;
    b.classList.toggle('hidden', noWalk);
    if (noWalk && st.motion === 2) { st.motion = 3; st.tick = 0; syncGroup($('motions'), () => (rawCostumeOn() ? null : st.motion)); }
  }
  const FOOT_GAP_UNIT = 4;
  const footGapOf = r => (FOOT_RATE_MAX + 1 - r) * FOOT_GAP_UNIT;
  const footGap = () => { const g = settings.footGap; return Number.isInteger(g) && g >= FOOT_GAP_UNIT && g <= FOOT_RATE_MAX * FOOT_GAP_UNIT && g % FOOT_GAP_UNIT === 0 ? g : TW.FOOT_STEP / 2; };
  function syncFoot() {
    const row = $('footRow'); if (!row) return;
    const X = TW.S.extras, worn = st.mode !== 'tf' && X && X.footprints && X.footprints[st.equip.foot] !== undefined;
    row.classList.toggle('hidden', !worn);
    $('footRate').value = FOOT_RATE_MAX + 1 - footGap() / FOOT_GAP_UNIT; $('footLabel').textContent = `간격 ${footGap()}px`;
  }
  function pose() {
    if (rawCostumeOn()) return { char: st.ci, motion: st.rawCostume, dir: st.dir, hair: st.hairHidden ? -1 : st.hair, dye: st.dye, items: drawItems(), hairMode: st.hairMode, hidden: drawHidden(),
             cdye: st.equip.costume && !NO_DYE.has(st.equip.costume) ? st.cdye[st.equip.costume] || null : null, eye: st.eye, eyeDye: st.eyeDye, lip: st.lip, lipDye: st.lipDye, weaponFx: settings.weaponFx !== false, footStep: footGap() * 2, lookOff: st.lookOff, decoOff: st.decoOff, raw: true };
    if (st.mode === 'tf') return { char: st.ci, motion: st.motion, dir: st.dir, hair: -1, items: st.tf ? [st.tf] : [], hairMode: 'all', hidden: new Set(), raw: true };
    return { char: st.ci, motion: st.motion, dir: st.dir, hair: st.hairHidden ? -1 : st.hair, dye: st.dye, items: drawItems(), hairMode: st.hairMode, hidden: drawHidden(),
             cdye: st.equip.costume && !NO_DYE.has(st.equip.costume) ? st.cdye[st.equip.costume] || null : null, bdye: ownOutfit() ? st.bdye : null,
             eye: st.eye, eyeDye: st.eyeDye, lip: st.lip, lipDye: st.lipDye, weaponFx: settings.weaponFx !== false, footStep: footGap() * 2, lookOff: st.lookOff, decoOff: st.decoOff };
  }
  function lookItem(id) {
    const it = st.char.byId[id], on = it && it.pair ? st.char.byId[it.pair] : null;
    if (on) st.lookOff = true;
    return on || it;
  }
  const lookHiddenIds = ids => new Set((ids || []).map(id => { const it = st.char.byId[id]; return it && it.pair && st.char.byId[it.pair] ? it.pair : id; }));
  const drawItems = () => TW.lookItems(Object.values(st.equip), st.lookOff);
  const drawHidden = () => (st.lookOff ? new Set(TW.lookItems([...st.hidden], true)) : st.hidden);
  const bodyLookFits = () => Object.values(st.equip).every(id => { const tr = st.hidden.has(id) ? null : TW.S.extras.transforms[id]; return !tr || !!tr.off; });
  function syncLook() {
    const b = $('lookBtn'); if (!b) return;
    const ix = st.mode !== 'tf' && st.ci >= 0 && TW.S.index ? TW.S.index.chars[st.ci] : null;
    const lk = ix && ix.look && (ix.look.head ? TW.headLookFits(pose()) : bodyLookFits()) ? ix.look : null;
    b.classList.toggle('hidden', !lk); if (!lk) return;
    b.textContent = `${lk.name} ${st.lookOff ? '쓰기' : '벗기'}`;
    b.title = lk.head ? '기본 헤어에 기본 의상이나 오를란느 제복일 때만 나옵니다. 투구 확장을 쓰면 가려집니다' : '기본 의상이나 쓴 그림과 벗은 그림이 따로 있는 확장 의상일 때만 나옵니다';
  }
  function syncDeco() {
    const b = $('decoBtn'); if (!b) return;
    const X = TW.S.extras || {}, has = st.mode !== 'tf' && Object.values(st.equip).some(id => { const tr = st.hidden.has(id) ? null : (X.transforms || {})[id]; return tr && (tr.deco || tr.deco_under); });
    b.classList.toggle('hidden', !has); if (!has) return;
    b.textContent = `머리 장식 ${st.decoOff ? '쓰기' : '벗기'}`;
    b.title = '확장 의상의 모자 · 리본 · 머리띠 같은 머리 장신구만 감춥니다';
  }
  function syncWeaponFx() {
    const b = $('weaponFx'); if (!b) return;
    if ($('beamBox')) $('beamBox').classList.toggle('hidden', !(st.char && st.char.name === '예프넨'));
    const on = settings.weaponFx !== false;
    b.classList.toggle('on', on); b.classList.toggle('off', !on); b.textContent = on ? '켜짐' : '꺼짐';
  }
  function setDir(d) { st.dir = d; refresh(); }
  function stepDir(s) { const o = TW.S.index.dir_order; setDir(o[(o.indexOf(st.dir) + s + o.length) % o.length]); }
  function stepMotion(s) { const ms = st.mode === 'tf' ? tfMotions(st.tf) : TW.S.index.chars[st.ci].motions; st.motion = ms[(ms.indexOf(st.motion) + s + ms.length) % ms.length]; st.tick = 0; syncGroup($('motions'), () => st.motion); refresh(); }
  const ZOOM_STEP = 1, ZOOMS = [1, 2, 3, 4, 5], ZOOM_DEFAULT = 2;
  function viewAnchor(p, z = st.zoom) {
    const a = TW.centeredAnchor(p, VIEW[0] / z, VIEW[1] / z), b = bgOn() ? st.bgAt : [0, 0];
    return [a[0] + st.pan[0] / z + b[0], a[1] + st.pan[1] / z + b[1]];
  }
  function setZoom(z, at) {
    z = Math.max(ZOOMS[0], Math.min(ZOOMS[ZOOMS.length - 1], z));
    if (z === st.zoom) return;
    if (at && anchor && st.lastPose) {
      const wx = at[0] / st.zoom - anchor[0], wy = at[1] / st.zoom - anchor[1];
      const a0 = TW.centeredAnchor(st.lastPose, VIEW[0] / z, VIEW[1] / z), b = bgOn() ? st.bgAt : [0, 0];
      st.pan = [(at[0] / z - wx - a0[0] - b[0]) * z, (at[1] / z - wy - a0[1] - b[1]) * z];
    } else st.pan = st.pan.map(v => v * z / st.zoom);
    st.zoom = z; settings.zoom = z; saveLS(); syncZoom(); applyZoom();
  }
  function resetView() { st.pan = [0, 0]; if (st.zoom !== ZOOM_DEFAULT) setZoom(ZOOM_DEFAULT); else applyZoom(); }
  function syncZoom() {
    const el = $('zoomCtl'); if (!el) return;
    el.querySelector('.lbl').textContent = st.zoom + 'x';
    el.querySelector('[data-z="-1"]').disabled = st.zoom <= ZOOMS[0];
    el.querySelector('[data-z="1"]').disabled = st.zoom >= ZOOMS[ZOOMS.length - 1];
  }
  function onFigure([x, y]) {
    if (!anchor || !st.lastPose) return false;
    const b = TW.bounds(TW.compose(st.lastPose, st.tick).filter(l => SHOT_CORE.test(l.tag)));
    if (!b) return false;
    const z = st.zoom, m = 6;
    return x >= (anchor[0] + b.minx - m) * z && x <= (anchor[0] + b.maxx + m) * z && y >= (anchor[1] + b.miny - m) * z && y <= (anchor[1] + b.maxy + m) * z;
  }
  function wireStageZoom() {
    const v = $('view');
    const at = e => { const r = v.getBoundingClientRect(); return [(e.clientX - r.left) * VIEW[0] / r.width, (e.clientY - r.top) * VIEW[1] / r.height]; };
    let lastWheel = 0;
    v.addEventListener('wheel', e => {
      e.preventDefault();
      const now = Date.now(); if (now - lastWheel < 90) return;
      lastWheel = now; setZoom(st.zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), at(e));
    }, { passive: false });
    v.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); v.setPointerCapture(e.pointerId); v.classList.add('drag');
      let last = at(e);
      const moveChar = bgOn() && onFigure(last);
      v.onpointermove = m => {
        const p = at(m);
        if (moveChar) st.bgAt = bgClamp([st.bgAt[0] + (p[0] - last[0]) / st.zoom, st.bgAt[1] + (p[1] - last[1]) / st.zoom]);
        else st.pan = [st.pan[0] + p[0] - last[0], st.pan[1] + p[1] - last[1]];
        last = p;
        if (st.lastPose) anchor = viewAnchor(st.lastPose);
        drawNow();
      };
      v.onpointerup = v.onpointercancel = () => { v.onpointermove = null; v.classList.remove('drag'); if (moveChar) saveSession(); };
    });
    let lastHover = 0;
    v.addEventListener('pointermove', e => {
      if (v.onpointermove) return;
      const now = Date.now(); if (now - lastHover < 80) return; lastHover = now;
      v.style.cursor = bgOn() && onFigure(at(e)) ? 'move' : '';
    });
    v.addEventListener('dblclick', resetView);
    $('zoomCtl').querySelectorAll('.btn').forEach(b => b.onclick = () => { const d = +b.dataset.z; if (d) setZoom(st.zoom + d * ZOOM_STEP); else resetView(); });
    syncZoom();
  }
  function applyZoom() { const v = $('view'); v.width = VIEW[0]; v.height = VIEW[1]; if (st.lastPose) anchor = viewAnchor(pose()); drawNow(); }
  let anchor = null;
  const NO_DYE = new Set([1040556,
    ...Array.from({ length: 19 }, (_, i) => 1061388 + i), 1061432]);
  const isLook = iid => !!(iid && TW.S.extras && TW.S.extras.transforms[iid] && TW.S.extras.transforms[iid].look);
  const ownOutfit = () => !st.equip.costume || isLook(st.equip.costume);
  const DYE_COPY_KEEP = 4;
  const dyeCopyList = () => (Array.isArray(settings.dyeCopy) ? settings.dyeCopy : []).filter(c => c && /^[0-9a-f]{6}$/.test(c.hex));
  const dyeCopyFor = id => dyeCopyList().find(c => c.id !== id) || null;
  const dyeCopyPut = (id, hex, name) => {
    settings.dyeCopy = [{ id, hex: hex.toLowerCase(), name }, ...dyeCopyList().filter(c => c.id !== id)].slice(0, DYE_COPY_KEEP); saveLS();
  };
  function dyePanel() {
    const box = $('cdye'), iid = st.mode !== 'tf' && st.equip.costume, parts = iid && !NO_DYE.has(iid) ? TW.costumeDyes(iid) : [];
    if (st.mode !== 'tf' && ownOutfit()) { basePanel(box); return; }
    if (!parts.length) { box.classList.add('hidden'); return; }
    const cur = st.cdye[iid] || (st.cdye[iid] = {});
    if (box.dataset.iid !== String(iid)) {
      box.dataset.iid = String(iid); box.innerHTML = '';
      dyeChrome(box, '부위별로 색을 고릅니다');
      parts.forEach(([name, , base], k) => {
        const row = document.createElement('div'); row.className = 'row'; if (name.startsWith('머리')) row.dataset.hairPart = '1';
        const sw = document.createElement('button'); sw.className = 'sw'; sw.title = name;
        const show = () => { sw.style.background = '#' + (cur[k] || 'ffffff'); sw.classList.toggle('unset', !cur[k]); };
        show();
        sw.onclick = () => {
          const before = cur[k], id = `c${iid}.${k}`; let last = 0;
          colorPicker(sw, cur[k] || 'ffffff',
            hex => { if (hex) cur[k] = hex; else delete cur[k]; show(); const now = Date.now(); if (now - last > 120) { last = now; drawNow(); } },
            hex => {
              if (hex) { cur[k] = hex; dyeCopyPut(id, hex, name); } else if (hex === '' || !before) delete cur[k]; else cur[k] = before;
              show(); refresh();
            },
            { dye: { copy: dyeCopyFor(id), unset: !before } });
        };
        const nm = document.createElement('span'); nm.textContent = name; nm.title = name;
        const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = '이 부위 염색 지우기';
        x.onclick = () => { delete cur[k]; show(); refresh(); };
        row.appendChild(sw); row.appendChild(nm); row.appendChild(x); box.appendChild(row);
      });
      box.appendChild(findButton());
      const all = document.createElement('button'); all.className = 'btn foot'; all.textContent = '전부 지우기';
      all.onclick = () => { st.cdye[iid] = {}; box.dataset.iid = ''; dyePanel(); refresh(); }; box.appendChild(all);
    }
    const hairOn = st.hair >= 0 && !st.hairHidden;
    box.querySelectorAll('.row[data-hair-part]').forEach(r => { r.classList.toggle('off', hairOn); r.title = hairOn ? '헤어를 골라서 의상의 머리 대신 그 헤어가 보입니다. 헤어를 벗기면 이 염색이 적용됩니다' : ''; });
    box.classList.remove('hidden'); placeDye();
  }
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  function winRange(box, w, h) {
    const S = box.parentElement.getBoundingClientRect(), H = root.host.getBoundingClientRect();
    return { S, x0: H.left - S.left, x1: H.right - S.left - w, y0: H.top - S.top, y1: H.bottom - S.top - h };
  }
  function dyeChrome(box, title) {
    box.classList.toggle('closed', !st.cdyeOpen);
    const head = document.createElement('button'); head.className = 'btn head'; head.textContent = '염색'; head.title = title;
    head.onclick = () => { st.cdyeOpen = true; box.classList.remove('closed'); placeDye(); }; box.appendChild(head);
    const bar = document.createElement('div'); bar.className = 'bar'; bar.title = '끌어서 옮기기';
    const ttl = document.createElement('span'); ttl.textContent = '염색';
    const cls = document.createElement('button'); cls.className = 'close'; cls.textContent = '×'; cls.title = '닫기';
    cls.onclick = () => { st.cdyeOpen = false; box.classList.add('closed'); placeDye(); st.findOpen = false; findPanel(); };
    bar.onpointerdown = ev => {
      if (ev.button !== 0 || ev.target === cls) return;
      ev.preventDefault(); bar.setPointerCapture(ev.pointerId);
      const B = box.getBoundingClientRect(), dx = ev.clientX - B.left, dy = ev.clientY - B.top;
      const R = winRange(box, B.width, B.height);
      bar.onpointermove = e => {
        st.cdyePos = { x: lim(e.clientX - R.S.left - dx, R.x0, R.x1), y: lim(e.clientY - R.S.top - dy, R.y0, R.y1) };
        placeDye();
      };
      bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; };
    };
    bar.appendChild(ttl); bar.appendChild(cls); box.appendChild(bar);
  }
  const presetSwatch = ramp => { const ks = Object.keys(ramp).map(Number).sort((a, b) => a - b); return ramp[ks[Math.floor(ks.length * 0.45)]] || 'ffffff'; };
  function basePanel(box) {
    const parts = TW.baseDyes(st.ci).map((p, k) => [p, k]);
    if (!parts.length) { box.classList.add('hidden'); box.dataset.iid = ''; return; }
    if (box.dataset.iid !== 'base' + st.ci) {
      box.dataset.iid = 'base' + st.ci; box.innerHTML = '';
      dyeChrome(box, '부위별로 색을 고릅니다');
      for (const [[name, , presets, order, names], k] of parts) {
        const pre = (order || presets.map((_, j) => j)).filter(j => presets[j])
          .map((j, pos) => ({ value: j, hex: presetSwatch(presets[j]), title: (names && names[j]) || `${pos + 1}번 색` }));
        const row = document.createElement('div'); row.className = 'row'; row.dataset.k = k;
        const sw = document.createElement('button'); sw.className = 'sw';
        row.show = () => {
          const v = st.bdye[k], p = pre.find(q => q.value === v);
          sw.style.background = '#' + (typeof v === 'string' ? v : p ? p.hex : 'ffffff'); sw.classList.toggle('unset', v === undefined);
          sw.title = v === undefined ? name : `${name} · ${typeof v === 'string' ? '#' + v : p ? p.title : ''}`;
        };
        sw.onclick = () => {
          const before = st.bdye[k], p = pre.find(q => q.value === before), id = `b${st.ci}.${k}`; let last = 0;
          const set = (hex, preset) => { if (preset !== undefined) st.bdye[k] = preset; else if (hex) st.bdye[k] = hex; else delete st.bdye[k]; row.show(); };
          colorPicker(sw, typeof before === 'string' ? before : p ? p.hex : 'ffffff',
            (hex, preset) => { set(hex, preset); const now = Date.now(); if (now - last > 120) { last = now; drawNow(); } },
            (hex, preset) => {
              if (hex !== null) set(hex, preset); else if (before !== undefined) st.bdye[k] = before; else delete st.bdye[k];
              if (hex) dyeCopyPut(id, preset !== undefined ? pre.find(q => q.value === preset).hex : hex, name);
              if (hex && name === '머리') st.dye = 0;
              row.show(); refresh();
            },
            { presets: pre, preset: p ? before : undefined, dye: { copy: dyeCopyFor(id), unset: before === undefined } });
        };
        const nm = document.createElement('span'); nm.textContent = name; nm.title = name;
        const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.title = '이 부위 염색 지우기';
        x.onclick = () => { delete st.bdye[k]; row.show(); refresh(); };
        row.appendChild(sw); row.appendChild(nm); row.appendChild(x); box.appendChild(row);
      }
      box.appendChild(findButton());
      const all = document.createElement('button'); all.className = 'btn foot'; all.textContent = '전부 지우기';
      all.onclick = () => { st.bdye = {}; refresh(); }; box.appendChild(all);
    }
    box.querySelectorAll('.row').forEach(r => r.show());
    box.classList.remove('hidden'); placeDye();
  }
  const FIND_NEAR = 4;
  function whyFar(got, want) {
    const a = oklab(hex2rgb(got)), b = oklab(hex2rgb(want));
    const dl = a[0] - b[0], dc = Math.hypot(a[1] - b[1], a[2] - b[2]);
    if (Math.abs(dl) < dc * 1.5) return '그 색까지는 못 갑니다.';
    return dl < 0 ? '이 부위는 어두운 명암만 써서 더 밝아지지 않습니다.' : '이 부위는 밝은 명암만 써서 더 어두워지지 않습니다.';
  }
  const eun = w => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '은' : '는'); };
  function findButton() {
    const b = document.createElement('button'); b.className = 'btn foot findbtn'; b.textContent = '색상 찾기';
    b.title = '원하는 색을 내려면 어느 부위에 무엇을 넣어야 하는지 찾습니다 (다시 누르면 닫힙니다)';
    b.classList.toggle('on', !!st.findOpen);
    b.onclick = () => { st.findOpen = !st.findOpen; if (st.findOpen) st.findPos = null; findPanel(); };
    return b;
  }
  function dyeParts() {
    if (st.mode !== 'tf' && ownOutfit()) {
      const list = [];
      TW.baseDyes(st.ci).forEach(([name, , presets], k) => {
        if (name !== '머리') list.push({ name, k, shades: baseShades(st.ci, k) });
      });
      return list.length ? { kind: 'b', list } : null;
    }
    const iid = st.mode !== 'tf' && st.equip.costume, cs = iid && !NO_DYE.has(iid) ? TW.costumeDyes(iid) : [];
    return cs.length ? { kind: 'c', iid, list: cs.map(([name, , base], k) => ({ name, k, shades: costumeShades(base) })) } : null;
  }
  function shadeWeights(parts) {
    const probe = {}, map = new Map();
    const w = parts.list.map((part, n) => {
      const hex = rgb2hex([(n * 37) % 80 + 90, (n * 53 + 27) % 80 + 90, (n * 71 + 54) % 80 + 90]);
      probe[part.k] = hex;
      const sh = part.shades(hex);
      sh.forEach((c, i) => { if (!map.has(c)) map.set(c, [n, i]); });
      return new Array(sh.length).fill(0);
    });
    try {
      const cv = document.createElement('canvas'); cv.width = VIEW[0]; cv.height = VIEW[1];
      TW.render(cv, Object.assign({}, pose(), parts.kind === 'b' ? { bdye: probe } : { cdye: probe }), st.tick, { anchor, scale: st.zoom });
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        const hit = map.get(rgb2hex([d[i], d[i + 1], d[i + 2]]));
        if (hit) w[hit[0]][hit[1]]++;
      }
    } catch (e) {  }
    return w.map(c => (c.some(v => v) ? c : c.map(() => 1)));
  }
  const shadeLook = (shades, w) => hex => {
    const l = shades(hex).map(hex2rgb);
    let sum = [0, 0, 0], tot = 0;
    l.forEach((c, i) => { const q = w[i] || 0; tot += q; sum = sum.map((v, j) => v + c[j] * q); });
    return rgb2hex(sum.map(v => v / (tot || 1)));
  };
  function applyFound(parts, k, hex) {
    if (parts.kind === 'b') st.bdye[k] = hex;
    else { st.cdye[parts.iid] = st.cdye[parts.iid] || {}; st.cdye[parts.iid][k] = hex; $('cdye').dataset.iid = ''; }
    refresh();
  }
  function findPanel() {
    const box = $('findc'), parts = dyeParts();
    root.querySelectorAll('.findbtn').forEach(b => b.classList.toggle('on', !!(st.findOpen && parts)));
    if (!st.findOpen || !parts) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden'); box.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'bar';
    const ttl = document.createElement('span'); ttl.textContent = '색상 찾기';
    const cls = document.createElement('button'); cls.className = 'close'; cls.textContent = '×'; cls.title = '닫기';
    cls.onclick = () => { st.findOpen = false; findPanel(); };
    bar.title = '끌어서 옮기기';
    bar.onpointerdown = ev => {
      if (ev.button !== 0 || ev.target === cls) return;
      ev.preventDefault(); bar.setPointerCapture(ev.pointerId);
      const B = box.getBoundingClientRect(), dx = ev.clientX - B.left, dy = ev.clientY - B.top;
      const R = winRange(box, B.width, B.height);
      bar.onpointermove = e => {
        st.findPos = { x: lim(e.clientX - R.S.left - dx, R.x0, R.x1), y: lim(e.clientY - R.S.top - dy, R.y0, R.y1) };
        placeFind();
      };
      bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; };
    };
    bar.appendChild(ttl); bar.appendChild(cls); box.appendChild(bar);
    const row = document.createElement('div'); row.className = 'row';
    const lb = document.createElement('span'); lb.textContent = '목표 색';
    const sw = document.createElement('button'); sw.className = 'sw';
    const hex = document.createElement('b');
    const show = () => { sw.style.background = '#' + (st.findTarget || 'c3c3c3'); hex.textContent = rgbText(st.findTarget || 'c3c3c3'); };
    sw.title = '눌러서 색을 고릅니다 (스포이드로 화면에서 집어 올 수 있습니다)';
    sw.onclick = () => colorPicker(sw, st.findTarget || 'c3c3c3',
      v => { st.findTarget = v; show(); list(); },
      v => { if (v) st.findTarget = v; show(); list(); });
    row.appendChild(lb); row.appendChild(sw); row.appendChild(hex); box.appendChild(row);
    const res = document.createElement('div'); box.appendChild(res);
    const weights = shadeWeights(parts);
    const note = document.createElement('p'); note.className = 'hint';
    note.textContent = '가장 비슷한 색상 찾아줌';
    box.appendChild(note);
    const warn = document.createElement('p'); warn.className = 'hint warn'; warn.hidden = true;
    warn.textContent = '≈ 표시 : 구현이 불가능한 색상';
    box.appendChild(warn);
    function list() {
      const target = st.findTarget || 'c3c3c3';
      res.innerHTML = ''; warn.hidden = true;
      parts.list.forEach((part, n) => {
        const look = shadeLook(part.shades, weights[n]), r = fitInput(look, target);
        const far = r.diff > FIND_NEAR, got = look(r.hex);
        if (far) warn.hidden = false;
        const line = document.createElement('div'); line.className = 'row';
        const nm = document.createElement('span'); nm.textContent = part.name; nm.title = part.name;
        const same = !far && r.hex === target;
        const b = document.createElement('button'); b.className = 'btn ap' + (far ? ' bad' : '');
        b.innerHTML = `<i style="background:#${r.hex}"></i>${far ? '≈' : ''}${rgbText(r.hex)}${same ? '<em>그대로</em>' : ''}`;
        b.title = far ? `${part.name}: ${whyFar(got, target)} 이 색이 가장 가깝습니다 (보이는 색 ${rgbText(got)}, 차이 ${r.diff})`
                      : same ? `${eun(part.name)} 목표 색을 그대로 넣으면 됩니다`
                      : `${part.name}에 이 색을 넣으면 ${rgbText(got)} 로 보입니다 (차이 ${r.diff})`;
        b.onclick = () => applyFound(parts, part.k, r.hex);
        const lk = document.createElement('i'); lk.className = 'look'; lk.style.background = '#' + got;
        lk.title = `넣었을 때 보이는 색 (${rgbText(got)})`;
        line.appendChild(nm); line.appendChild(b); line.appendChild(lk); res.appendChild(line);
      });
    }
    show(); list(); placeFind();
  }
  function placeFind() {
    const box = $('findc'), dye = $('cdye');
    let p = st.findPos;
    if (!p && st.cdyePos && !dye.classList.contains('hidden')) {
      p = { x: dye.offsetLeft + dye.offsetWidth - box.offsetWidth, y: dye.offsetTop + dye.offsetHeight + 4 };
    }
    Object.assign(box.style, p ? { left: p.x + 'px', top: p.y + 'px', right: 'auto', bottom: 'auto' } : { left: '', top: '', right: '', bottom: '' });
    if (!p) return;
    const R = winRange(box, box.offsetWidth, box.offsetHeight);
    box.style.left = lim(p.x, R.x0, R.x1) + 'px';
    box.style.top = lim(p.y, R.y0, R.y1) + 'px';
  }
  function facePanel() {
    const box = $('face'), fa = TW.faceAnims(st.ci);
    if (st.mode === 'tf' || !fa) { box.classList.add('hidden'); return; }
    box.classList.toggle('closed', !st.faceOpen);
    if (box.dataset.ci !== String(st.ci)) {
      box.dataset.ci = String(st.ci); box.innerHTML = '';
      const head = document.createElement('button'); head.className = 'btn head'; head.textContent = '꾸미기'; head.title = '컬러렌즈 · 립 (게임에는 아직 없는 기능)';
      head.onclick = () => { st.faceOpen = true; facePanel(); }; box.appendChild(head);
      const bar = document.createElement('div'); bar.className = 'bar';
      const ttl = document.createElement('span'); ttl.textContent = '꾸미기'; ttl.title = '정면 쪽에서만 보입니다';
      const cls = document.createElement('button'); cls.className = 'close'; cls.textContent = '×'; cls.title = '닫기';
      cls.onclick = () => { st.faceOpen = false; facePanel(); }; bar.appendChild(ttl); bar.appendChild(cls); box.appendChild(bar);
      const styles = (TW.S.face && TW.S.face.styles) || {};
      const part = (label, opts, getOn, setOn, dyes, getDye, setDye) => {
        const row = document.createElement('div'); row.className = 'row fchoice';
        const lb = document.createElement('b'); lb.textContent = label; row.appendChild(lb);
        const btns = opts.map(([v, text, title]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = text; b.title = title || text;
          b.onclick = () => { setOn(v); sync(); refresh(); }; row.appendChild(b); return [v, b]; });
        const nm = document.createElement('div'); nm.className = 'row fname';
        const dots = document.createElement('div'); dots.className = 'row fdots';
        const sync = () => {
          btns.forEach(([v, b]) => b.classList.toggle('on', v === getOn()));
          const list = getOn() ? dyes() : []; dots.innerHTML = ''; nm.textContent = getOn() ? (opts.find(o => o[0] === getOn()) || [])[2] || '' : '';
          nm.classList.toggle('hidden', !nm.textContent);
          list.forEach(([n, sw], k) => {
            const b = document.createElement('button'); b.className = 'fdot'; b.style.background = '#' + sw; b.title = n;
            const val = k === list.length - 1 && n === '기본색' ? -1 : k;
            b.classList.toggle('on', getDye() === val); b.onclick = () => { setDye(val); sync(); refresh(); }; dots.appendChild(b);
          });
        };
        box.appendChild(row); box.appendChild(nm); box.appendChild(dots); sync();
      };
      part('눈', [[0, '없음', '캐릭터 원래 눈'], ...Object.keys(fa.eyes).map(Number).sort((a, b) => a - b).map((k, n) => [k, String(n + 1), styles[k] || ''])],
        () => st.eye, v => { if (v !== st.eye) st.eyeDye = -1; st.eye = v; }, () => TW.faceDyes('lens', st.eye), () => st.eyeDye, v => { st.eyeDye = v; });
      if (fa.lip) part('립', [[false, '없음', ''], [true, '켜기', '립스틱']], () => st.lip, v => { st.lip = v; }, () => TW.faceDyes('lip'), () => st.lipDye, v => { st.lipDye = v; });
    }
    box.classList.remove('hidden');
  }
  let pickerClose = null;
  const hsv2rgb = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); }; return [f(5), f(3), f(1)]; };
  const rgb2hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    const h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx]; };
  const hex2rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const rgb2hex = rgb => rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const srgb2lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  function oklab(rgb) {
    const r = srgb2lin(rgb[0]), g = srgb2lin(rgb[1]), b = srgb2lin(rgb[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  const colorDist = (a, b) => { const p = oklab(a), q = oklab(b); return Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100); };
  const costumeShades = base => hex => { const c = hex2rgb(hex), b0 = hex2rgb(base[0] || '000000');
    return base.map(e => { const b = hex2rgb(e || 'ffffff'); return rgb2hex(TW.q565(c.map((x, j) => lim(x + b[j] - b0[j], 0, 255)))); }); };
  const baseShades = (ci, k) => hex => { const r = TW.partRamp(ci, k, hex); return Object.keys(r).map(Number).sort((a, b) => a - b).map(i => rgb2hex(TW.q565(hex2rgb(r[i])))); };
  const mainShade = n => Math.floor(n * 0.45);
  const rgbText = hex => hex2rgb(hex).join(', ');
  function fitInput(at, target) {
    const t = hex2rgb(target);
    let lo = [0, 0, 0], hi = [255, 255, 255];
    for (let n = 0; n < 9; n++) {
      const mid = lo.map((v, j) => (v + hi[j]) >> 1), got = hex2rgb(at(rgb2hex(mid)));
      got.forEach((g, j) => { if (g < t[j]) lo[j] = mid[j] + 1; else hi[j] = mid[j]; });
    }
    let best = null;
    for (const c of [lo, hi, lo.map(v => v - 1), hi.map(v => v + 1)]) {
      const rgb = c.map(v => lim(v, 0, 255)), hex = rgb2hex(rgb), d = colorDist(hex2rgb(at(hex)), t);
      if (!best || d < best.diff) best = { hex, rgb, diff: d };
    }
    for (let step = 16; step >= 1; step >>= 1) {
      for (let pass = 0; pass < 8; pass++) {
        let moved = false;
        for (let j = 0; j < 3; j++) for (const d of [-step, step]) {
          const rgb = best.rgb.slice(); rgb[j] = lim(rgb[j] + d, 0, 255);
          const hex = rgb2hex(rgb), q = colorDist(hex2rgb(at(hex)), t);
          if (q < best.diff) { best = { hex, rgb, diff: q }; moved = true; }
        }
        if (!moved) break;
      }
    }
    return best;
  }
  function colorPicker(anchor, hex, onLive, onDone, opt = {}) {
    if (pickerClose) pickerClose(null);
    let [h, s, v] = rgb2hsv(...hex2rgb(hex)), pv = opt.preset, cleared = !!(opt.dye && opt.dye.unset), fixed = null;
    const el = document.createElement('div'); el.className = 'cpick';
    el.innerHTML = `<div class="sv"><canvas width="200" height="132"></canvas><i></i></div>
      <div class="mid">${window.EyeDropper ? '<button class="eye" title="화면에서 색 가져오기"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M19.4 3.6a2.1 2.1 0 0 0-3 0l-2.6 2.6-1.1-1.1-1.4 1.4 1.1 1.1-7.2 7.2V18h3.2l7.2-7.2 1.1 1.1 1.4-1.4-1.1-1.1 2.6-2.6a2.1 2.1 0 0 0 0-3zM7.6 16H6v-1.6l7-7 1.6 1.6z" fill="currentColor"/></svg></button>' : ''}
        <span class="now"></span><div class="hue"><i></i></div></div>
      <div class="rgb"><div class="fields"></div></div>
      <div class="modes" role="radiogroup" aria-label="입력 방식">${['RGB', 'HSB', 'HSL', 'HEX'].map(m => `<button type="button" role="radio" data-m="${m}">${m}</button>`).join('')}</div>
      ${(opt.presets && opt.presets.length) || opt.dye ? '<div class="pre"></div>' : ''}`;
    root.appendChild(el);
    const sv = el.querySelector('.sv'), cv = sv.querySelector('canvas'), dot = sv.querySelector('i'), hue = el.querySelector('.hue'), knob = hue.querySelector('i');
    const now = el.querySelector('.now'), fieldBox = el.querySelector('.rgb .fields'), modeBtns = [...el.querySelectorAll('.modes button')];
    const MODES = { RGB: [['R', 255], ['G', 255], ['B', 255]], HSB: [['H', 360], ['S', 100], ['B', 100]], HSL: [['H', 360], ['S', 100], ['L', 100]], HEX: [['HEX']] };
    let mode = MODES[settings.pickMode] ? settings.pickMode : 'RGB', nums = [];
    const fieldValues = () => {
      if (mode === 'RGB') return hsv2rgb(h, s, v);
      if (mode === 'HSB') return [Math.round(h) % 360, Math.round(s * 100), Math.round(v * 100)];
      if (mode === 'HSL') { const l = v * (1 - s / 2), sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l); return [Math.round(h) % 360, Math.round(sl * 100), Math.round(l * 100)]; }
      return [rgb2hex(hsv2rgb(h, s, v)).toUpperCase()];
    };
    const buildFields = () => {
      modeBtns.forEach(b => { const on = b.dataset.m === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      fieldBox.innerHTML = MODES[mode].map(([c, max]) => max
        ? `<label><input type="number" min="0" max="${max}" step="1">${c}</label>`
        : `<label class="hex"><input type="text" maxlength="7" spellcheck="false">${c}</label>`).join('');
      nums = [...fieldBox.querySelectorAll('input')];
      fieldValues().forEach((x, i) => { nums[i].value = x; });
      nums.forEach(n => n.oninput = () => {
        if (mode === 'HEX') {
          let t = n.value.trim().replace(/^#/, '');
          if (/^[0-9a-f]{3}$/i.test(t)) t = t.replace(/./g, c => c + c);
          if (!/^[0-9a-f]{6}$/i.test(t)) return;
          [h, s, v] = rgb2hsv(...hex2rgb(t.toLowerCase()));
        } else if (mode === 'HSB') {
          const [H, S, B] = nums.map((i, j) => lim(+i.value || 0, 0, MODES.HSB[j][1]));
          h = Math.min(359.9, H); s = S / 100; v = B / 100;
        } else if (mode === 'HSL') {
          const [H, S, L] = nums.map((i, j) => lim(+i.value || 0, 0, MODES.HSL[j][1])), sl = S / 100, l = L / 100;
          const vv = l + sl * Math.min(l, 1 - l);
          h = Math.min(359.9, H); v = vv; s = vv ? 2 * (1 - l / vv) : 0;
        } else {
          [h, s, v] = rgb2hsv(...nums.map(i => lim(+i.value || 0, 0, 255)));
        }
        live(true);
      });
    };
    modeBtns.forEach(b => b.onclick = () => { mode = b.dataset.m; settings.pickMode = mode; saveLS(); buildFields(); });
    const paint = (fromNums) => {
      const g = cv.getContext('2d'), W = cv.width, H = cv.height;
      g.fillStyle = `hsl(${h}, 100%, 50%)`; g.fillRect(0, 0, W, H);
      let gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      dot.style.left = s * 100 + '%'; dot.style.top = (1 - v) * 100 + '%'; knob.style.left = h / 360 * 100 + '%';
      const out = fixed || rgb2hex(hsv2rgb(h, s, v)); now.style.background = '#' + out;
      if (!fromNums) fieldValues().forEach((x, i) => { if (nums[i]) nums[i].value = x; });
      return out;
    };
    const boxes = (opt.presets || []).map(p => {
      const b = document.createElement('button'); b.className = 'p'; b.style.background = '#' + p.hex; b.title = p.title;
      b.onclick = () => { [h, s, v] = rgb2hsv(...hex2rgb(p.hex)); pv = p.value; cleared = false; fixed = null; mark(); onLive(paint(), pv); };
      el.querySelector('.pre').appendChild(b); return b;
    });
    let cpB = null, orgB = null;
    if (opt.dye) {
      const c = opt.dye.copy;
      cpB = document.createElement('button'); cpB.className = 'p cp';
      cpB.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12"><path d="M5 1.5h8.5V10H11V4H5z M2.5 5H10v9.5H2.5z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
      if (c) {
        cpB.style.background = '#' + c.hex; cpB.title = `복사한 색 · #${c.hex} (${c.name})`;
        cpB.onclick = () => { [h, s, v] = rgb2hsv(...hex2rgb(c.hex)); pv = undefined; cleared = false; fixed = c.hex; mark(); onLive(paint(), pv); };
      } else { cpB.disabled = true; cpB.title = '복사한 색 · 다른 부위에 색을 넣으면 여기에 담깁니다'; }
      orgB = document.createElement('button'); orgB.className = 'p org'; orgB.title = '원본 색으로';
      orgB.onclick = () => { [h, s, v] = rgb2hsv(...hex2rgb('ffffff')); pv = undefined; cleared = true; fixed = null; mark(); paint(); onLive('', pv); };
      el.querySelector('.pre').append(cpB, orgB);
    }
    const mark = () => {
      boxes.forEach((b, i) => b.classList.toggle('on', opt.presets[i].value === pv));
      if (cpB) cpB.classList.toggle('on', !!fixed);
      if (orgB) orgB.classList.toggle('on', cleared);
      now.classList.toggle('unset', cleared);
    };
    const live = fromNums => { pv = undefined; cleared = false; fixed = null; mark(); onLive(paint(fromNums), pv); };
    const drag = (target, set) => target.onpointerdown = ev => {
      if (ev.button !== 0) return; ev.preventDefault(); target.setPointerCapture(ev.pointerId);
      const at = e => { const b = target.getBoundingClientRect(); set(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))); live(); };
      at(ev); target.onpointermove = at; target.onpointerup = target.onpointercancel = () => { target.onpointermove = null; };
    };
    drag(sv, (x, y) => { s = x; v = 1 - y; });
    drag(hue, x => { h = Math.min(359.9, x * 360); });
    buildFields();
    const eye = el.querySelector('.eye');
    if (eye) eye.onclick = async () => { try { const r = await new window.EyeDropper().open(); [h, s, v] = rgb2hsv(...hex2rgb(r.sRGBHex.slice(1))); live(); } catch (e) {  } };
    const a = anchor.getBoundingClientRect(), P = el.getBoundingClientRect();
    const W = ((anchor.closest && anchor.closest('.ov-dye')) || anchor).getBoundingClientRect();
    let x = W.left - P.width - 8; if (x < 8) x = Math.min(W.right + 8, innerWidth - P.width - 8);
    el.style.left = Math.max(8, x) + 'px'; el.style.top = Math.max(8, Math.min(a.top - 40, innerHeight - P.height - 8)) + 'px';
    const close = result => {
      pickerClose = null; el.remove(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true);
      onDone(result, result ? pv : undefined);
    };
    const kept = () => cleared ? '' : paint();
    const outside = ev => { if (!ev.composedPath().includes(el)) close(kept()); };
    const key = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(null); } else if (ev.key === 'Enter') close(kept()); };
    setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true); });
    pickerClose = close;
    mark(); paint();
  }
  function placeDye() {
    const box = $('cdye'), p = !box.classList.contains('closed') && st.cdyePos;
    Object.assign(box.style, p ? { left: p.x + 'px', top: p.y + 'px', right: 'auto', bottom: 'auto' } : { left: '', top: '', right: '', bottom: '' });
    if (!p) return;
    const R = winRange(box, box.offsetWidth, box.offsetHeight);
    box.style.left = lim(p.x, R.x0, R.x1) + 'px';
    box.style.top = lim(p.y, R.y0, R.y1) + 'px';
  }
  async function refresh() {
    refreshSlots(); dyePanel(); facePanel(); findPanel(); syncWeaponFx(); syncWalk(); syncFoot(); syncLook(); syncDeco(); await costumeMotionButtons();
    const p = pose(); st.loading++; status('불러오는 중…');
    try { await TW.prepare(p, (n, t) => status(`텍스처 ${n}/${t}`)); }
    catch (e) { status('불러오기 실패: ' + e.message); }
    st.loading--;
    if (st.loading) return;
    syncHair();
    st.maxT = TW.maxDuration(p); if (st.tick > st.maxT) st.tick = 0;
    $('tick').max = st.maxT; $('tick').value = st.tick;
    anchor = viewAnchor(p); st.lastPose = p;
    drawNow(); status(`${TW.S.index.chars[st.ci].name}: 아이템 ${Object.keys(st.equip).length}개, ${st.maxT + 1}틱`);
    saveSession();
  }
  function drawNow() {
    if (st.ci < 0 || !TW.S.chars[st.ci]) return;
    try { TW.render($('view'), pose(), st.tick, { anchor, scale: st.zoom, under: bgOn() ? bgImage(st.bg) : null, underOff: bgOff() }); } catch (e) { console.error(e); }
    $('tickLabel').textContent = `${st.tick} / ${st.maxT}`;
  }
  const TICK_MS = 45;
  function startPlay() { stopPlay(); st.playing = true; $('btnPlay').textContent = '⏸ 정지'; st.timer = setInterval(() => { if (st.loading || !st.maxT) return; st.tick = (st.tick + 1) % (st.maxT + 1); $('tick').value = st.tick; drawNow(); }, TICK_MS); }
  function stopPlay() { if (st.timer) clearInterval(st.timer); st.timer = null; st.playing = false; $('btnPlay').textContent = '▶ 재생'; }
  function togglePlay() { if (st.timer) stopPlay(); else startPlay(); }

  function download(canvas, name) { canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); }
  function baseName() { return `${TW.S.index.chars[st.ci].name}_m${st.motion}_d${st.dir}`; }
  function savePng() { const cv = document.createElement('canvas'); cv.width = VIEW[0]; cv.height = VIEW[1]; TW.render(cv, pose(), st.tick, { anchor, scale: st.zoom }); download(cv, baseName() + `_t${st.tick}_x${st.zoom}.png`); }
  function saveSheet() {
    const w = 220, h = 240, cv = document.createElement('canvas'); cv.width = w * 8; cv.height = h; const g = cv.getContext('2d');
    const p = pose();
    TW.S.index.dir_order.forEach((d, i) => { const c = document.createElement('canvas'); c.width = w; c.height = h; TW.render(c, Object.assign({}, p, { dir: d }), st.tick, {}); g.drawImage(c, w * i, 0); });
    download(cv, `${TW.S.index.chars[st.ci].name}_m${st.motion}_sheet.png`);
  }
  function saveFrames() {
    const p = pose(), times = TW.frameTimes(p), w = VIEW[0], h = VIEW[1];
    const cv = document.createElement('canvas'); cv.width = w * times.length; cv.height = h; const g = cv.getContext('2d');
    times.forEach((t, i) => { const c = document.createElement('canvas'); c.width = w; c.height = h; TW.render(c, p, t, { anchor, scale: st.zoom }); g.drawImage(c, w * i, 0); });
    download(cv, baseName() + `_frames_${times.join('-')}.png`);
  }

  const MOBILE = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent) ||
                 (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) ||
                 (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);

  function mount(host, opts = {}) {
    if (root) return;
    root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const dir = u => String(u).replace(/\/?$/, '/');
    DATA_BASE = dir(opts.data || window.TW_DATA_BASE || 'data/');
    TDB_BASE = opts.tdb ? dir(opts.tdb) : '';
    ART_BASE = opts.art ? dir(opts.art) : '';
    if (opts.embed) host.classList.add('embed');
    if (opts.share && typeof opts.share.onClick === 'function') shareOpt = opts.share;
    root.innerHTML = '<style>:host { display: block; visibility: hidden; } .hidden { display: none !important; } :host { position: relative; } .boot { position: absolute; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: 320px; background: #fff; border-radius: 14px; color: #5d6b66; font: 600 14px/1.4 "IBM Plex Sans KR", "Noto Sans KR", "Malgun Gothic", sans-serif; visibility: visible; } .grid-wait { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; width: 100%; min-height: 260px; color: #5d6b66; font-weight: 600; } .spin { width: 38px; height: 38px; border-radius: 50%; border: 4px solid rgba(120, 140, 170, .25); border-top-color: #127a68; animation: boot-spin .8s linear infinite; } @keyframes boot-spin { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2.4s; } }</style>' +
                     `<link rel="stylesheet" href="${esc(opts.css || 'css/app.css')}">` + MARKUP +
                     '<div id="boot" class="boot" role="status"><span class="spin"></span><span>아바타 시뮬레이터를 불러오는 중…</span></div>';
    const link = root.querySelector('link');
    cssReady = new Promise(res => { link.onload = link.onerror = res; });
    if (MOBILE && !opts.allowMobile) {
      $('pick').classList.add('hidden'); $('sim').classList.add('hidden');
      const n = document.createElement('div'); n.className = 'mobile-block';
      n.innerHTML = '<b>아바타 시뮬레이터는 PC에서만 이용할 수 있습니다.</b><span>PC 브라우저로 접속해 주세요.</span>';
      bootDone(); root.appendChild(n); return;
    }
    addEventListener('pagehide', resetList);
    addEventListener('pageshow', e => { if (e.persisted) reopenList(); });
    if (window.ResizeObserver) new ResizeObserver(es => { for (const e of es) if (!e.contentRect.width && !e.contentRect.height) resetList(); else reopenList(); }).observe(host);
    main().catch(e => { bootDone(); $('pickStatus').textContent = '데이터를 읽지 못했습니다: ' + e.message; $('pick').classList.remove('hidden'); console.error(e); });
  }
  const SHOT = { zoom: 2, thumb: 3, big: 4, pad: 10, reach: 0.45 };
  async function shot(p, zoom, tight, under = null, tick = st.tick) {
    const cv = document.createElement('canvas');
    let at;
    const b = tight ? TW.bounds(TW.compose(p, tick)) : null;
    if (b) {
      const pad = SHOT.pad;
      const w = Math.ceil(b.maxx - b.minx) + pad * 2, h = Math.ceil(b.maxy - b.miny) + pad * 2;
      cv.width = w * zoom; cv.height = h * zoom;
      at = [pad - b.minx, pad - b.miny];
    } else {
      const f = zoom / SHOT.zoom;
      cv.width = Math.round(VIEW[0] * f); cv.height = Math.round(VIEW[1] * f);
      at = TW.centeredAnchor(p, cv.width / zoom, cv.height / zoom);
    }
    TW.render(cv, p, tick, { anchor: at, scale: zoom, under: b ? null : under, underOff: bgOff() });
    let limit = null;
    if (b) {
      const core = TW.bounds(TW.compose(p, tick).filter(l => SHOT_CORE.test(l.tag)));
      if (core) {
        const e = (core.maxy - core.miny) * SHOT.reach;
        limit = { x0: (core.minx - e + at[0]) * zoom, y0: (core.miny - e + at[1]) * zoom, x1: (core.maxx + e + at[0]) * zoom, y1: (core.maxy + e + at[1]) * zoom };
      }
    }
    let out = b ? trimToPixels(cv, SHOT.pad * zoom, limit) : cv;
    if (b && under) {
      const o = document.createElement('canvas'), pz = SHOT.pad * zoom, x0 = out.trimX ?? pz, y0 = out.trimY ?? pz;
      o.width = out.width; o.height = out.height;
      TW.render(o, p, tick, { anchor: [at[0] - (x0 - pz) / zoom, at[1] - (y0 - pz) / zoom], scale: zoom, under, underOff: bgOff() });
      out = o;
    }
    return new Promise(res => out.toBlob(res, 'image/png'));
  }
  const SHOT_CORE = /^(body|hair|eye|lip|face)|_(rider|vehicle)$/;
  function trimToPixels(cv, pad, limit = null) {
    const { width: w, height: h } = cv, px = cv.getContext('2d').getImageData(0, 0, w, h).data;
    const lx0 = limit ? Math.max(0, Math.floor(limit.x0)) : 0, ly0 = limit ? Math.max(0, Math.floor(limit.y0)) : 0;
    const lx1 = limit ? Math.min(w - 1, Math.ceil(limit.x1)) : w - 1, ly1 = limit ? Math.min(h - 1, Math.ceil(limit.y1)) : h - 1;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = ly0; y <= ly1; y++) for (let x = lx0; x <= lx1; x++) {
      if (px[(y * w + x) * 4 + 3] <= 8) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return cv;
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1 + pad * 2; out.height = y1 - y0 + 1 + pad * 2;
    out.getContext('2d').drawImage(cv, x0, y0, x1 - x0 + 1, y1 - y0 + 1, pad, pad, x1 - x0 + 1, y1 - y0 + 1);
    out.trimX = x0; out.trimY = y0;
    return out;
  }
  const wearingSkipped = () => Object.values(st.equip).some(id => { const it = st.char && st.char.byId[id]; return it && skipped(it); });
  function shareBlocked() {
    if (st.ci < 0 || !TW.S.chars[st.ci]) return '아직 캐릭터를 불러오는 중입니다.';
    if (st.mode === 'tf') return '변신 망토 화면은 코디 게시판에 올릴 수 없습니다.';
    if (wearingSkipped()) return '아직 나오지 않은 아이템이 있어 코디 게시판에 올릴 수 없습니다.';
    return '';
  }

  async function snapshot(opts = {}) {
    if (shareBlocked()) return null;
    if (st.ci < 0 || !TW.S.chars[st.ci] || st.loading) return null;
    const p = Object.assign({}, pose()), tick = st.tick;
    try { await TW.prepare(p, () => {}); } catch (e) { return null; }
    const under = opts.bg === false ? null : await bgLoaded(st.bg);
    const [thumb, big] = await Promise.all([shot(p, SHOT.thumb, true, under, tick), shot(p, SHOT.big, false, under, tick)]);
    return thumb && big ? { thumb, big, name: TW.S.index.chars[st.ci].name } : null;
  }

  function getLook() {
    if (st.ci < 0 || !TW.S.index || shareBlocked()) return null;
    return lookNow();
  }
  function lookNow() {
    return {
      v: 1, char: TW.S.index.chars[st.ci].name,
      hair: st.hair, dye: st.dye, hairMode: st.hairMode, hairHidden: st.hairHidden,
      items: Object.values(st.equip), hidden: [...st.hidden],
      cdye: copy(st.cdye), bdye: copy(st.bdye),
      eye: st.eye, eyeDye: st.eyeDye, lip: st.lip, lipDye: st.lipDye,
      ...(st.lookOff ? { lookOff: true } : {}),
      motion: st.motion, dir: st.dir,
      ...(st.bg ? { bg: st.bg } : {}),
      ...(st.bg && (st.bgAt[0] || st.bgAt[1]) ? { bgAt: [...st.bgAt] } : {}),
      ...(!st.playing && st.tick > 0 ? { tick: st.tick } : {}),
    };
  }

  const SESSION_KEY = 'tw_avatar_session';
  function saveSession() {
    if (st.ci < 0 || st.mode === 'tf' || !TW.S.index || !TW.S.chars[st.ci]) return;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(lookNow())); } catch (e) {  }
  }
  function sessionLook() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
  }

  async function setLook(look) {
    if (!look || !look.char) return false;
    for (let i = 0; i < 150 && !(TW.S.index && TW.S.index.chars); i++) await new Promise(res => setTimeout(res, 100));
    if (!(TW.S.index && TW.S.index.chars)) return false;
    await listReady;
    const want = TW.charName(look.char);
    const ci = TW.S.index.chars.findIndex(c => c.name === want);
    if (ci < 0) return false;
    await selectChar(ci);
    st.hidden = lookHiddenIds(look.hidden);
    st.cdye = copy(look.cdye || {}); st.bdye = copy(look.bdye || {});
    $('cdye').dataset.iid = ''; $('face').dataset.ci = '';
    st.eye = look.eye || 0; st.eyeDye = look.eyeDye ?? -1; st.lip = !!look.lip; st.lipDye = look.lipDye ?? -1;
    st.lookOff = !!look.lookOff;
    st.equip = {};
    for (const id of look.items || []) { const it = lookItem(id); if (it && !skipped(it)) st.equip[it.slot] = it.id; }
    if (st.char.hairById[look.hair]) { st.hair = look.hair; st.dye = look.dye || 0; st.dyeBy[st.hair] = st.dye; }
    st.hairHidden = !!look.hairHidden; st.hairMode = look.hairMode || 'all';
    if (TW.S.index.chars[ci].motions.includes(look.motion)) st.motion = look.motion;
    if (TW.S.index.dir_order.includes(look.dir)) st.dir = look.dir;
    st.bg = BG_KEY.test(look.bg || '') ? look.bg : '';
    st.bgAt = st.bg && Array.isArray(look.bgAt) && look.bgAt.length === 2 && look.bgAt.every(Number.isFinite) ? bgClamp(look.bgAt) : [0, 0];
    bgImage(st.bg);
    st.tick = Number.isInteger(look.tick) && look.tick > 0 ? look.tick : 0;
    if (st.tick) stopPlay(); else if (!st.playing) startPlay();
    syncHair(); markSelected(); bgButton(); syncGroup($('motions'), () => st.motion);
    await refresh();
    return true;
  }

  const MY_LS = 'tw_avatar_mylooks', MY_MAX = 200;
  let myLooks = null;
  const myLoad = () => { if (!myLooks) { try { const a = JSON.parse(localStorage.getItem(MY_LS) || '[]'); myLooks = Array.isArray(a) ? a.filter(e => e && e.look && e.look.char) : []; } catch (e) { myLooks = []; } } return myLooks; };
  const mySave = () => { try { localStorage.setItem(MY_LS, JSON.stringify(myLooks)); return true; } catch (e) { return false; } };
  const myStatus = t => { const el = $('myStatus'); if (el) el.textContent = t || ''; };
  const lookHidden = look => (look.items || []).some(id => skipIds.has(id));
  const myDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
  function myRender() {
    const list = myLoad(), io = !!window.TWPack;
    root.querySelectorAll('[data-my="file"], [data-my="paste"]').forEach(b => b.classList.toggle('hidden', !io));
    $('myList').innerHTML = list.length ? list.map(e => {
      const secret = e.secret || lookHidden(e.look);
      return `<div class="my-item" data-id="${esc(e.id)}">
        <div class="my-info"><b>${esc(e.name)}</b><span class="muted">${esc(TW.charName(e.look.char))} · ${myDate(e.at)}${secret ? ' · 미출시 아이템' : ''}</span></div>
        <div class="my-acts"><button class="btn" data-my="wear" type="button">입기</button><button class="btn" data-my="overwrite" type="button" title="지금 입은 모습으로 이 코디를 바꿉니다 (이름은 그대로)">덮어쓰기</button>${io ? `<button class="btn" data-my="export" type="button"${secret ? ' disabled title="아직 나오지 않은 아이템을 입어 내보낼 수 없습니다"' : ''}>파일</button><button class="btn" data-my="code" type="button"${secret ? ' disabled title="아직 나오지 않은 아이템을 입어 내보낼 수 없습니다"' : ''}>코드 복사</button>` : ''}<button class="btn" data-my="del" type="button">지우기</button></div>
      </div>`;
    }).join('') : '<p class="muted my-empty">저장한 코디가 없습니다. 지금 입은 모습을 저장해 보세요.</p>';
  }
  function myOpen() { myRender(); myStatus(''); $('myPaste').classList.add('hidden'); $('my').classList.remove('hidden'); }
  function myClose() { $('my').classList.add('hidden'); }
  function myUniqueName(name, list) {
    const taken = new Set(list.map(e => e.name));
    if (!taken.has(name)) return name;
    for (let n = 2; ; n++) { const tail = ` ${n}`, cand = name.slice(0, 40 - tail.length) + tail; if (!taken.has(cand)) return cand; }
  }
  function myAdd(name, look, secret) {
    const list = myLoad();
    const want = String(name || '').trim().slice(0, 40) || `${TW.charName(look.char)} 코디`;
    const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: myUniqueName(want, list), at: new Date().toISOString(), secret: !!secret, look };
    list.unshift(entry); if (list.length > MY_MAX) list.length = MY_MAX;
    if (!mySave()) { list.shift(); myStatus('브라우저 저장 공간에 쓸 수 없습니다 (사이트 데이터 저장이 막혀 있거나 가득 찼습니다).'); return null; }
    return entry;
  }
  function mySaveNow() {
    if (st.ci < 0 || !TW.S.chars[st.ci]) return myStatus('아직 캐릭터를 불러오는 중입니다.');
    if (st.mode === 'tf') return myStatus('변신 망토 화면은 저장할 수 없습니다.');
    const e = myAdd($('myName').value, lookNow(), wearingSkipped());
    if (!e) return;
    $('myName').value = ''; myRender(); myStatus(`'${e.name}' 을(를) 저장했습니다.`);
  }
  function myOverwrite(e) {
    if (st.ci < 0 || !TW.S.chars[st.ci]) return myStatus('아직 캐릭터를 불러오는 중입니다.');
    if (st.mode === 'tf') return myStatus('변신 망토 화면은 저장할 수 없습니다.');
    if (!confirm(`'${e.name}' 을(를) 지금 입은 모습으로 덮어쓸까요?`)) return;
    const list = myLoad(), i = list.indexOf(e), keep = { look: e.look, at: e.at, secret: e.secret };
    e.look = lookNow(); e.at = new Date().toISOString(); e.secret = !!wearingSkipped();
    list.splice(i, 1); list.unshift(e);
    if (!mySave()) {
      list.shift(); list.splice(i, 0, e); Object.assign(e, keep);
      return myStatus('브라우저 저장 공간에 쓸 수 없습니다 (사이트 데이터 저장이 막혀 있거나 가득 찼습니다).');
    }
    myRender(); myStatus(`'${e.name}' 을(를) 지금 입은 모습으로 덮어썼습니다.`);
  }
  async function myWear(e) {
    myStatus('입히는 중…');
    const ok = await setLook(e.look);
    if (ok) { myClose(); status(`'${e.name}' 을(를) 입었습니다.`); } else myStatus('이 코디를 입히지 못했습니다. 잠시 후 다시 눌러 주세요.');
  }
  async function myPack(e) {
    if (e.secret || lookHidden(e.look)) throw new Error('아직 나오지 않은 아이템을 입은 코디는 내보낼 수 없습니다.');
    return window.TWPack.pack('cody', { name: e.name, look: e.look });
  }
  async function myImport(text) {
    const d = await window.TWPack.unpack(text, 'cody');
    if (!d || !d.look || !d.look.char) throw new Error('코디 정보가 없는 파일입니다.');
    const e = myAdd(d.name, d.look, lookHidden(d.look));
    if (!e) return;
    myRender(); await myWear(e);
  }
  function wireMy() {
    $('btnBg').onclick = () => { if (st.char) openListCat(st.cat === 'bg' ? 'head' : 'bg'); };
    $('btnMy').onclick = myOpen;
    $('myClose').onclick = myClose;
    $('my').onclick = ev => { if (ev.target === $('my')) myClose(); };
    $('myName').onkeydown = ev => { if (ev.key === 'Enter') mySaveNow(); };
    $('my').addEventListener('click', async ev => {
      const b = ev.target.closest('[data-my]'); if (!b || b.disabled) return;
      const act = b.dataset.my, id = b.closest('.my-item')?.dataset.id, e = id && myLoad().find(x => x.id === id);
      try {
        if (act === 'save') mySaveNow();
        else if (act === 'wear' && e) await myWear(e);
        else if (act === 'overwrite' && e) myOverwrite(e);
        else if (act === 'del' && e) { if (confirm(`'${e.name}' 을(를) 지울까요?`)) { myLooks = myLoad().filter(x => x.id !== id); mySave(); myRender(); myStatus('지웠습니다.'); } }
        else if (act === 'export' && e) { window.TWPack.download(await myPack(e), `${window.TWPack.safeName(e.name)}${window.TWPack.kinds.cody.ext}`); myStatus('파일로 내려받았습니다.'); }
        else if (act === 'code' && e) {
          const long = await myPack(e);
          const r = window.TWPack.shorten ? await window.TWPack.shorten('cody', long) : { text: long, short: false };
          await navigator.clipboard.writeText(r.text);
          myStatus(r.short ? `코드 ${r.text} 를 복사했습니다. 받는 사람은 [코드 붙여 넣기] 로 불러옵니다.` : `${r.note ? r.note + ' ' : ''}긴 코드를 복사했습니다. 받는 사람은 [코드 붙여 넣기] 로 불러옵니다.`);
        }
        else if (act === 'file') { const f = await window.TWPack.pickFile(window.TWPack.kinds.cody.ext); if (f) await myImport(f.text); }
        else if (act === 'paste') { $('myPaste').classList.toggle('hidden'); $('myCode').focus(); }
        else if (act === 'pasteGo') { await myImport($('myCode').value); $('myCode').value = ''; $('myPaste').classList.add('hidden'); }
      } catch (err) { myStatus(err.message || '처리하지 못했습니다.'); }
    });
  }

  const OWN_LS = 'tw_avatar_owned', OWN_MAX = 30000, OWN_AUTO_OPEN = 400;
  const OWN_SLOTS = ['head', 'face', 'body', 'back', 'foot', 'hair', 'costume', 'weapon_av', 'weapon_eq', 'sub'];
  const OWN_TOP = ['hair', 'costume', 'weapon_av', 'weapon_eq', 'sub'];
  const OWN_LABEL = { head: '투구 확장', face: '머리 확장', body: '몸 확장', back: '효과 확장', foot: '다리 확장', costume: '확장 의상', weapon_av: '확장 무기', weapon_eq: '일반 무기', sub: '보조', hair: '헤어' };
  const OWN_SHORT = { head: '투구', face: '머리', body: '몸', back: '효과', foot: '다리', costume: '의상', weapon_av: '확장', weapon_eq: '일반', sub: '보조', hair: '헤어' };
  const packIds = ids => {
    const a = [...new Set(ids)].filter(n => Number.isInteger(n) && n >= 0).sort((x, y) => x - y), out = [];
    let prev = 0;
    for (let i = 0; i < a.length;) {
      let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++;
      out.push((a[i] - prev).toString(36) + (j > i ? '-' + (j - i).toString(36) : ''));
      prev = a[j]; i = j + 1;
    }
    return out.join(',');
  };
  const unpackIds = text => {
    const out = []; let prev = 0;
    for (const tok of String(text || '').split(',')) {
      const m = tok.match(/^([0-9a-z]{1,8})(?:-([0-9a-z]{1,4}))?$/); if (!m) continue;
      const start = prev + parseInt(m[1], 36), run = m[2] ? parseInt(m[2], 36) : 0;
      if (!Number.isSafeInteger(start) || out.length + run + 1 > OWN_MAX) break;
      for (let k = 0; k <= run; k++) out.push(start + k);
      prev = start + run;
    }
    return out;
  };
  const own = { items: new Set(), hair: new Set() };
  const ownSave = () => { try { localStorage.setItem(OWN_LS, JSON.stringify({ v: 1, i: packIds(own.items), h: packIds(own.hair) })); return true; } catch (e) { return false; } };
  try {
    const j = JSON.parse(localStorage.getItem(OWN_LS) || '{}');
    const put = o => { if (!o) return; for (const id of unpackIds(o.i)) own.items.add(id); for (const id of unpackIds(o.h)) own.hair.add(id); };
    if (j.c && typeof j.c === 'object') { Object.values(j.c).forEach(put); ownSave(); } else put(j);
  } catch (e) { }
  const ownHas = e => (e.k === 'h' ? own.hair : own.items).has(e.id);
  const ownStatus = t => { const el = $('ownStatus'); if (el) el.textContent = t || ''; };
  const ownUi = { slot: 'all', group: 'all', q: '', only: false, open: new Set(), shut: new Set(), data: null, vis: [] };
  const ownSlotLabel = k => k === 'sub' ? SUB_LABEL[TW.S.index.chars[st.ci].name] || OWN_LABEL.sub : OWN_LABEL[k];
  function ownBuild() {
    const c = st.char, secs = new Map(), ents = [];
    const weapons = c.items.filter(it => it.slot === 'weapon' && shown(it)), wAv = avOrder(weapons.filter(it => it.kind === 'avatar')), wEq = weapons.filter(it => it.kind !== 'avatar');
    const eqTypes = new Set(wEq.map(it => it.part)).size;
    const sec = (key, label, g, order) => { let s = secs.get(key); if (!s) { s = { key, label, g, order, list: [] }; secs.set(key, s); } return s; };
    const add = e => {
      ents.push(e);
      const s = e.k === 'i' && SHEET_CATS.has(e.slot) && sheetById ? sheetById.get(e.id) : null;
      let n = 0;
      if (s) SRC_GROUPS.forEach(([g, label], gi) => {
        if (!s.groups.has(g)) return;
        const subs = [...s.subs].filter(k => k.startsWith(g + '|'));
        if (!subs.length) { sec(g + '|', label, g, [gi, 0, '']).list.push(e); n++; }
        for (const k of subs) { sec(k, label + ' · ' + k.slice(g.length + 1), g, [gi, subNum(k), k]).list.push(e); n++; }
      });
      if (n) return;
      const part = SHEET_CATS.has(e.slot), ty = e.slot === 'weapon_eq' && eqTypes > 1 ? e.it.part : null;
      sec((part ? 'none|' : 'etc|') + e.slot + (ty === null ? '' : '|' + ty), ownSlotLabel(e.slot) + (ty === null ? '' : ' · ' + partLabel(ty)) + (part ? ' (획득처 정보 없음)' : ''), part ? 'none' : 'etc',
          [part ? SRC_GROUPS.length : -1, (part ? OWN_SLOTS : OWN_TOP).indexOf(e.slot), ty === null ? '' : String(ty).padStart(5, '0')]).list.push(e);
    };
    for (const slot of OWN_SLOTS) {
      if (slot === 'hair') for (const h of c.hair) add({ k: 'h', id: h.id, slot, name: h.name, it: h });
      else for (const it of slot === 'weapon_av' ? wAv : slot === 'weapon_eq' ? wEq : randPool(slot)) add({ k: 'i', id: it.id, slot, name: it.name, it });
    }
    const cmp = (a, b) => a.order[0] - b.order[0] || (a.order[1] - b.order[1]) || a.order[2].localeCompare(b.order[2], 'ko');
    return { ci: st.ci, ents, secs: [...secs.values()].sort(cmp) };
  }
  function ownIcon(e) {
    const tu = e.k === 'i' && tdbIcon(e.slot, e.id);
    if (tu) return tdbHtml(tu);
    const sh = TW.iconSheet(st.ci, e.k === 'h' ? 'h' : 'i', e.id); if (!sh) return '';
    const B = 30, f = B / Math.max(sh.w, sh.h), sheetW = TW.S.index.icon.cols * sh.w, px = (B - sh.w * f) / 2, py = (B - sh.h * f) / 2;
    return `<span class="sh" style="background-image:url('${sh.url}');background-size:${sheetW * f}px auto;background-position:${-sh.x * f + px}px ${-sh.y * f + py}px;clip-path:inset(${py}px ${px}px)"></span>`;
  }
  function ownChip(e) {
    const hid = e.k === 'h' ? !!e.it.alt : st.full && skipped(e.it);
    return `<label class="own-it${hid ? ' hid' : ''}" data-k="${e.k}" data-id="${e.id}" title="${esc(e.name)}"><input type="checkbox"><span class="own-ic">${ownIcon(e)}</span><span class="own-nm">${esc(e.name)}</span><em>${OWN_SHORT[e.slot]}</em></label>`;
  }
  const ownTab = (v, label, n, of, on) => `<button type="button" class="own-tab${on ? ' on' : ''}${of ? '' : ' zero'}" data-v="${esc(v)}">${esc(label)}<em>${n.toLocaleString()}/${of.toLocaleString()}</em></button>`;
  function ownTabs() {
    const d = ownUi.data; if (!d) return;
    const cnt = list => { let n = 0; for (const e of list) if (ownHas(e)) n++; return n; };
    const slots = OWN_SLOTS.filter(k => d.ents.some(e => e.slot === k));
    $('ownSlots').innerHTML = ownTab('all', '전체', cnt(d.ents), d.ents.length, ownUi.slot === 'all') +
      slots.map(k => { const l = d.ents.filter(e => e.slot === k); return ownTab(k, ownSlotLabel(k), cnt(l), l.length, ownUi.slot === k); }).join('');
    const inSlot = e => ownUi.slot === 'all' || e.slot === ownUi.slot, by = new Map();
    for (const s of d.secs) { let m = by.get(s.g); if (!m) by.set(s.g, m = new Map()); for (const e of s.list) if (inSlot(e)) m.set(e.k + e.id, e); }
    const all = d.ents.filter(inSlot);
    $('ownGroups').innerHTML = ownTab('all', '전체', cnt(all), all.length, ownUi.group === 'all') +
      [['etc', '헤어 · 의상 · 무기'], ...SRC_GROUPS.map(([g, label]) => [g, label]), ['none', '그 밖']].filter(([g]) => by.has(g) && (by.get(g).size || ownUi.group === g))
        .map(([g, label]) => { const l = [...by.get(g).values()]; return ownTab(g, label, cnt(l), l.length, ownUi.group === g); }).join('');
    const ni = own.items.size, nh = own.hair.size;
    $('ownTotal').textContent = `선택 : 아바타 ${ni.toLocaleString()}개 헤어 ${nh.toLocaleString()}개`;
  }
  function ownRender(keep) {
    const box = $('ownList'), d = ownUi.data; if (!box || !d) return;
    const y = box.scrollTop;
    if (!listKnown) { box.innerHTML = '<div class="grid-wait" role="status"><span class="spin"></span><span>아이템 목록을 불러오는 중…</span></div>'; ownUi.vis = []; ownTabs(); return; }
    const q = ownUi.q, base = e => (ownUi.slot === 'all' || e.slot === ownUi.slot) && (!ownUi.only || ownHas(e)), vis = [];
    for (const s of d.secs) {
      if (ownUi.group !== 'all' && s.g !== ownUi.group) continue;
      const whole = !!q && nameMatch(s.label, q);
      const list = s.list.filter(e => base(e) && (!q || whole || nameMatch(e.name, q)));
      if (list.length) vis.push({ s, list });
    }
    ownUi.vis = vis;
    const seen = new Set(); for (const v of vis) for (const e of v.list) seen.add(e.k + e.id);
    $('ownCount').textContent = `${seen.size.toLocaleString()}개`;
    const auto = vis.length <= 2 || ((!!q || ownUi.only) && seen.size <= OWN_AUTO_OPEN);
    box.innerHTML = vis.length ? vis.map((v, i) => {
      const open = ownUi.shut.has(v.s.key) ? false : ownUi.open.has(v.s.key) || auto;
      return `<div class="own-sec${open ? ' open' : ''}" data-sec="${i}"><input type="checkbox" data-secchk title="이 묶음에 보이는 것을 모두 체크 / 해제"><button type="button" class="own-sec-t" data-toggle title="펼치기 / 접기"><span class="tw">▸</span><b>${esc(v.s.label)}</b><em></em></button></div>` +
        (open ? `<div class="own-items">${v.list.map(ownChip).join('')}</div>` : '');
    }).join('') : `<div class="grid-empty">${d.ents.length ? '조건에 맞는 아바타가 없습니다.' : '이 캐릭터의 목록이 비어 있습니다.'}</div>`;
    box.scrollTop = keep ? y : 0;
    ownSync();
  }
  function ownSync() {
    const box = $('ownList');
    box.querySelectorAll('.own-it').forEach(l => { const on = ownHas({ k: l.dataset.k, id: +l.dataset.id }); l.classList.toggle('on', on); l.querySelector('input').checked = on; });
    box.querySelectorAll('.own-sec').forEach(h => {
      const v = ownUi.vis[+h.dataset.sec]; if (!v) return;
      let n = 0; for (const e of v.list) if (ownHas(e)) n++;
      const cb = h.querySelector('input'); cb.checked = n === v.list.length; cb.indeterminate = n > 0 && n < v.list.length;
      h.classList.toggle('has', n > 0); h.querySelector('em').textContent = `${n} / ${v.list.length}`;
    });
    ownTabs(); ownBadge();
  }
  function ownBadge() {
    const b = $('btnOwn'); if (!b) return;
    const n = own.items.size + own.hair.size;
    b.querySelector('.ownic').textContent = n ? (n > 999 ? '999+' : String(n)) : '✔';
    b.classList.toggle('worn', settings.randOwn === true);
  }
  function ownSet(list, on) {
    for (const e of list) { const set = e.k === 'h' ? own.hair : own.items; if (on) set.add(e.id); else set.delete(e.id); }
    ownStatus(ownSave() ? '' : '브라우저 저장 공간에 쓸 수 없습니다 (사이트 데이터 저장이 막혀 있거나 가득 찼습니다). 창을 닫으면 사라집니다.');
    ownSync();
  }
  function ownOpen() {
    if (!st.char || st.mode === 'tf') { status('보유 아바타는 캐릭터 화면에서 엽니다.'); return; }
    ownUi.data = ownBuild(); ownStatus('');
    $('ownRand').checked = settings.randOwn === true; $('ownPaste').classList.add('hidden');
    const io = !!window.TWPack;
    root.querySelectorAll('#own [data-own="code"], #own [data-own="paste"], #own [data-own="export"], #own [data-own="file"]').forEach(b => b.classList.toggle('hidden', !io));
    $('own').classList.remove('hidden'); ownRender();
  }
  function ownClose() { $('own').classList.add('hidden'); }
  function ownRefresh() { const el = $('own'); if (!el || el.classList.contains('hidden') || !st.char || st.mode === 'tf') return; ownUi.data = ownBuild(); ownRender(true); }
  function ownData() {
    const hb = st.char ? st.char.hairById : null;
    return { v: 1, i: packIds([...own.items].filter(id => !skipIds.has(id))), h: packIds([...own.hair].filter(id => hb && hb[id] && !hb[id].alt)) };
  }
  async function ownPack() {
    const d = ownData(); if (!d.i && !d.h) throw new Error('체크한 아바타가 없습니다.');
    return window.TWPack.pack('own', d);
  }
  async function ownImport(text, merge) {
    const d = await window.TWPack.unpack(text, 'own');
    if (!d || typeof d.i !== 'string') throw new Error('보유 아바타 목록이 없는 파일입니다.');
    const items = unpackIds(d.i), hair = unpackIds(d.h);
    if (!merge) { own.items.clear(); own.hair.clear(); }
    for (const id of items) own.items.add(id);
    for (const id of hair) own.hair.add(id);
    const ok = ownSave();
    ownRender(true);
    ownStatus(`아바타 ${items.length.toLocaleString()}개 · 헤어 ${hair.length.toLocaleString()}개를 ${merge ? '합쳤습니다' : '불러왔습니다'}.` + (ok ? '' : ' (브라우저에 저장하지는 못했습니다)'));
  }
  function wireOwn() {
    $('btnOwn').onclick = ownOpen;
    $('ownClose').onclick = ownClose;
    $('own').onclick = ev => { if (ev.target === $('own')) ownClose(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('own').classList.contains('hidden')) ownClose(); });
    $('ownRand').onchange = e => { settings.randOwn = e.target.checked; saveLS(); syncRandBtn(); ownBadge(); };
    const ownSearch = () => { ownUi.q = $('ownQ').value.trim(); ownRender(); };
    $('ownQ').oninput = () => { if (!$('ownQ').value.trim()) ownSearch(); };
    $('ownQ').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); setTimeout(ownSearch, 0); } };
    $('ownOnly').onchange = e => { ownUi.only = e.target.checked; ownRender(); };
    $('ownSlots').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { ownUi.slot = b.dataset.v; ownRender(); } };
    $('ownGroups').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { ownUi.group = b.dataset.v; ownRender(); } };
    $('ownList').addEventListener('change', e => {
      const t = e.target, h = t.closest('.own-sec'), it = t.closest('.own-it');
      if (h) { const v = ownUi.vis[+h.dataset.sec]; if (v) ownSet(v.list, t.checked); }
      else if (it) ownSet([{ k: it.dataset.k, id: +it.dataset.id }], t.checked);
    });
    $('ownList').addEventListener('click', e => {
      const b = e.target.closest('[data-toggle]'); if (!b) return;
      const h = b.closest('.own-sec'), v = ownUi.vis[+h.dataset.sec]; if (!v) return;
      const key = v.s.key;
      if (h.classList.contains('open')) { ownUi.shut.add(key); ownUi.open.delete(key); } else { ownUi.open.add(key); ownUi.shut.delete(key); }
      ownRender(true);
    });
    $('own').addEventListener('click', async ev => {
      const b = ev.target.closest('[data-own]'); if (!b || b.disabled) return;
      const act = b.dataset.own;
      try {
        if (act === 'all' || act === 'none') {
          const m = new Map(); for (const v of ownUi.vis) for (const e of v.list) m.set(e.k + e.id, e);
          if (!m.size) return;
          if (m.size >= 200 && !confirm(`보이는 ${m.size.toLocaleString()}개를 모두 ${act === 'all' ? '체크' : '해제'}할까요?`)) return;
          ownSet([...m.values()], act === 'all');
        }
        else if (act === 'clear') {
          if (!own.items.size && !own.hair.size) return;
          if (!confirm('체크한 보유 아바타를 전부 지울까요? (다른 캐릭터에서 체크한 무기 · 보조도 함께 지워집니다)')) return;
          own.items.clear(); own.hair.clear(); ownSave(); ownRender(true); ownStatus('전부 지웠습니다.');
        }
        else if (act === 'code') {
          const long = await ownPack();
          const r = window.TWPack.shorten ? await window.TWPack.shorten('own', long) : { text: long, short: false };
          await navigator.clipboard.writeText(r.text);
          ownStatus(r.short ? `코드 ${r.text} 를 복사했습니다. [코드 붙여 넣기] 로 불러옵니다.` : `${r.note ? r.note + ' ' : ''}긴 코드를 복사했습니다. [코드 붙여 넣기] 로 불러옵니다.`);
        }
        else if (act === 'export') { window.TWPack.download(await ownPack(), `보유 아바타${window.TWPack.kinds.own.ext}`); ownStatus('파일로 내려받았습니다.'); }
        else if (act === 'file') {
          const f = await window.TWPack.pickFile(window.TWPack.kinds.own.ext); if (!f) return;
          if (!own.items.size && !own.hair.size) await ownImport(f.text, false);
          else { $('ownCode').value = f.text.trim(); $('ownPaste').classList.remove('hidden'); ownStatus('파일을 읽었습니다. 지금 목록을 바꾸려면 [바꾸기], 더하려면 [합치기] 를 눌러 주세요.'); }
        }
        else if (act === 'paste') { $('ownPaste').classList.toggle('hidden'); $('ownCode').focus(); }
        else if (act === 'pasteGo' || act === 'pasteAdd') {
          if (!$('ownCode').value.trim()) return ownStatus('코드를 붙여 넣어 주세요.');
          await ownImport($('ownCode').value, act === 'pasteAdd'); $('ownCode').value = ''; $('ownPaste').classList.add('hidden');
        }
      } catch (err) { ownStatus(err.message || '처리하지 못했습니다.'); }
    });
    ownBadge();
  }

  async function exportFile() {
    if (!window.TWPack) throw new Error('이 페이지에서는 파일로 저장할 수 없습니다.');
    if (st.ci < 0 || !TW.S.chars[st.ci]) throw new Error('아직 캐릭터를 불러오는 중입니다.');
    if (st.mode === 'tf') throw new Error('변신 망토 화면은 저장할 수 없습니다.');
    if (wearingSkipped()) throw new Error('아직 나오지 않은 아이템을 입은 코디는 파일로 저장할 수 없습니다.');
    const look = lookNow(), name = `${look.char} 코디`;
    window.TWPack.download(await window.TWPack.pack('cody', { name, look }), `${window.TWPack.safeName(name)}${window.TWPack.kinds.cody.ext}`);
  }
  async function importFile() {
    if (!window.TWPack) throw new Error('이 페이지에서는 파일을 불러올 수 없습니다.');
    const f = await window.TWPack.pickFile(window.TWPack.kinds.cody.ext);
    if (f) await myImport(f.text);
  }

  window.TWAvatarSim = { mount, snapshot, getLook, setLook, shareBlocked, openMyLooks: myOpen, openOwned: ownOpen, exportFile, importFile };
})();
