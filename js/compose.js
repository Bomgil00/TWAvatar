'use strict';
const TW = (() => {
  const S = { base: '', ver: 0, verP: null, index: null, extras: null, chars: {}, anims: {}, texs: {}, tm: {}, pending: {}, dye: { styles: {}, tex: [] }, dyeTex: new Set(), cdye: { items: {}, tex: [] },
              tdb: null, tdbSheet: null,
              alt: '', altAnims: new Set(), altTexs: new Set(), altKeys: [], generic: new Set(),
              sign: '', passP: null, passAt: 0, passTimer: 0 };
  const v = () => '?v=' + S.ver;
  const CHAR_RENAME = { '아나벨': '아나이스' };
  const charName = name => CHAR_RENAME[name] || name;
  const ext = () => (S.index && S.index.img_ext) || '.png';

  const bust = url => url;
  function pass() { return Promise.resolve(); }
  const setSign = q => { S.sign = String(q || '').replace(/^[?&]+/, ''); };
  const signed = url => (S.sign ? url + (url.includes('?') ? '&' : '?') + S.sign : url);
  function getJSON(url) { return window.__twJSON(url); }
  function once(key, fn) {
    if (!S.pending[key]) S.pending[key] = fn().finally(() => { delete S.pending[key]; });
    return S.pending[key];
  }

  function setBase(base) {
    const b = base.replace(/\/?$/, '/');
    if (b !== S.base || !S.verP) { S.base = b; S.verP = getJSON(b + 'version.json').then(j => (S.ver = j.stamp || 0)).catch(() => 0); }
  }
  const ver = () => S.verP || Promise.resolve(0);
  async function load(base) {
    setBase(base);
    const vv = await ver();
    const boot = vv ? await getJSON(S.base + 'boot.json?v=' + vv).catch(() => null) : null;
    const [index, extras, dye, cdye, bdye, fdye] = boot && boot.index && boot.extras ? [boot.index, boot.extras, boot.hairdye, boot.costumedye, boot.basedye, boot.facedye] : await Promise.all([
      getJSON(S.base + 'index.json'), getJSON(S.base + 'extras.json'),
      getJSON(S.base + 'hairdye.json').catch(() => null), getJSON(S.base + 'costumedye.json').catch(() => null),
      getJSON(S.base + 'basedye.json').catch(() => null), getJSON(S.base + 'facedye.json').catch(() => null)]);
    if (boot) { S.tdb = boot.tdbicons || null; S.tdbSheet = boot.tdbsheet || null; }
    if (S.tdb && S.tdb.icons) {
      const seen = new Set();
      for (const id of Object.keys(S.tdb.icons).sort((a, b) => a - b)) {
        const p = S.tdb.icons[id];
        if (!seen.has(p)) { seen.add(p); continue; }
        delete S.tdb.icons[id];
        if (S.tdbSheet && S.tdbSheet.d) delete S.tdbSheet.d[id];
      }
    }
    for (const c of index.chars || []) c.name = charName(c.name);
    S.index = index; S.extras = extras; S.generic = new Set(index.generic_anims || []);
    if (dye) { S.dye = dye; S.dyeTex = new Set(dye.tex); }
    if (cdye) { S.cdye = cdye; for (const t of cdye.tex) S.dyeTex.add(t); }
    if (bdye) { S.bdye = bdye; for (const t of bdye.tex) S.dyeTex.add(t); }
    S.face = fdye || null; if (fdye) for (const t of fdye.tex) S.dyeTex.add(t);
    return S.index;
  }
  async function loadChar(ci) {
    if (S.chars[ci]) return S.chars[ci];
    return once('char' + ci, async () => {
      const vv = await ver();
      const c = await getJSON(S.base + 'chars/' + ci + '.json' + (vv ? '?v=' + vv : ''));
      const map = c.iconMap || await getJSON(S.base + 'icons/' + ci + '/map.json').catch(() => null);
      c.iconMap = map || { i: {}, h: {}, stamp: 0 };
      c.pairItems = c.items.filter(it => it.pair); c.items = c.items.filter(it => !it.pair); indexItems(c);
      c.hairById = {}; c.hair.forEach((h, i) => { h.index = i; c.hairById[h.id] = h; });
      S.chars[ci] = c; return c;
    });
  }
  async function loadAnim(id) {
    if (S.anims[id] !== undefined) return S.anims[id];
    return once('anim' + id, async () => {
      await ver(); await pass(); let a = null;
      const alt = S.alt, urls = [signed(S.base + 'anim/' + id + '.json' + v()), alt ? alt + 'anim/' + id + '.json' : null].filter(Boolean);
      if (alt && S.altAnims.has(+id)) urls.reverse();
      let from = '';
      for (const u of urls) { try { a = await getJSON(u); from = u; break; } catch (e) { a = null; } }
      if (a && a.t) {
        if (alt && from.startsWith(alt)) for (const tid in a.t) S.altTexs.add(+tid);
        for (const tid in a.t) Object.assign(S.tm[tid] || (S.tm[tid] = {}), a.t[tid]); delete a.t;
      }
      if (a) unmirror(a);
      S.anims[id] = a; return a;
    });
  }
  const FX_FIXED_DIR = new Set([4449]);
  const FX_LAYER_SWAP = new Set([115652]);
  const MIRROR_PAIRS = [['0', '4'], ['14', '6'], ['12', '8']];
  function unmirror(a) {
    for (const m of Object.values(a.m)) for (const [l, r] of MIRROR_PAIRS) {
      if (m[r] !== 'M') continue;
      const src = m[l];
      m[r] = { mt: src.mt, e: src.e.map(el => el.map(k => k[0] === 0 ? [0, k[1], k[2], k[3], k[4] ^ 8, -k[5], k[6], k[7]].concat(k.slice(8)) : k)) };
    }
  }
  function loadImage(url) {
    return window.__twImg(url).then(d => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(url)); im.src = d; }));
  }
  async function loadTex(tid) {
    if (S.texs[tid] !== undefined) return S.texs[tid];
    return once('tex' + tid, async () => {
      await ver(); await pass(); let t = null;
      const known = S.tm[tid] && Object.keys(S.tm[tid]).length;
      const bases = [[S.base, v()], S.alt ? [S.alt, ''] : null].filter(Boolean);
      if (S.alt && S.altTexs.has(+tid)) bases.reverse();
      for (const [base, vv] of bases) {
        const sg = base === S.base ? signed : u => u;
        try {
          const [meta, img, idx] = await Promise.all([known ? { f: S.tm[tid] } : getJSON(sg(base + 'tex/' + tid + '.json' + vv)), loadImage(sg(base + 'tex/' + tid + ext() + vv)),
                                                      S.dyeTex.has(+tid) ? loadImage(sg(base + 'tex/' + tid + '.idx' + ext() + vv)).catch(() => null) : null]);
          if (!known) S.tm[tid] = Object.assign(meta.f, S.tm[tid] || {});
          t = { id: +tid, meta, img, idx, lum: null, dyed: {} }; break;
        } catch (e) { t = null; }
      }
      S.texs[tid] = t; return t;
    });
  }
  function tinted(tex, cur, fr) {
    const tint = cur[8];
    if (tint === undefined) return [tex.img, fr[0], fr[1], tex];
    const key = cur[3] + ':' + tint; tex.tints = tex.tints || {};
    let t = tex.tints[key];
    if (!t) {
      const cv = document.createElement('canvas'); cv.width = fr[2]; cv.height = fr[3];
      const g = cv.getContext('2d');
      g.drawImage(tex.img, fr[0], fr[1], fr[2], fr[3], 0, 0, fr[2], fr[3]);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${((tint >> 8) & 15) * 17},${((tint >> 4) & 15) * 17},${(tint & 15) * 17})`; g.fillRect(0, 0, fr[2], fr[3]);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(tex.img, fr[0], fr[1], fr[2], fr[3], 0, 0, fr[2], fr[3]);
      const a = (tint >> 12) & 15;
      if (a < 15) { g.globalAlpha = a / 15; g.fillRect(0, 0, fr[2], fr[3]); }
      t = tex.tints[key] = { id: tex.id, img: cv, lum: null };
    }
    return [t.img, 0, 0, t];
  }
  function lumImage(t) {
    if (t.lum) return t.lum;
    const cv = document.createElement('canvas'); cv.width = t.img.width; cv.height = t.img.height;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(t.img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const a = p[i + 3] / 255, r = p[i] * a, gg = p[i + 1] * a, b = p[i + 2] * a, m = Math.max(r, gg, b);
      if (m > 0) { p[i] = r * 255 / m; p[i + 1] = gg * 255 / m; p[i + 2] = b * 255 / m; }
      p[i + 3] = m;
    }
    g.putImageData(d, 0, 0); t.lum = cv; return cv;
  }

  function dyes(sid) { return S.dye.styles[sid] || []; }
  const q565 = c => { const r = c[0] >> 3, g = c[1] >> 2, b = c[2] >> 3; return [r << 3 | r >> 2, g << 2 | g >> 4, b << 3 | b >> 2]; };
  function lutImage(t, key, lut) {
    if (t.dyed[key]) return t.dyed[key];
    if (!t.idx) return (t.dyed[key] = t.img);
    lut = lut.map(c => c && q565(c));
    const w = t.img.width, h = t.img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(t.idx, 0, 0);
    const ix = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(t.img, 0, 0);
    const d = g.getImageData(0, 0, w, h), p = d.data;
    for (let k = 0; k < p.length; k += 4) {
      if (!p[k + 3]) continue; const c = lut[ix[k]]; if (c) { p[k] = c[0]; p[k + 1] = c[1]; p[k + 2] = c[2]; }
    }
    g.putImageData(d, 0, 0); return (t.dyed[key] = cv);
  }
  function dyedImage(t, sid, dye) {
    const key = sid + ':' + dye; if (t.dyed[key]) return t.dyed[key];
    const ramp = (dyes(sid)[dye - 1] || [])[2]; if (!ramp || !Object.keys(ramp).length) return (t.dyed[key] = t.img);
    const lut = new Array(256).fill(null);
    for (const i in ramp) { const c = parseInt(ramp[i], 16); lut[+i] = [c >> 16 & 255, c >> 8 & 255, c & 255]; }
    return lutImage(t, key, lut);
  }
  function costumeDyes(iid) { return (S.cdye.items || {})[iid] || []; }
  function costumeImage(t, iid, colours) {
    const parts = costumeDyes(iid), ks = Object.keys(colours || {}).filter(k => colours[k] && parts[k]).sort();
    if (!ks.length) return t.img;
    const key = 'c' + iid + ':' + ks.map(k => k + '=' + colours[k]).join(','); if (t.dyed[key]) return t.dyed[key];
    const old = Object.keys(t.dyed).filter(k => k[0] === 'c'); if (old.length > 24) for (const k of old.slice(0, 12)) delete t.dyed[k];
    const lut = new Array(256).fill(null);
    for (const k of ks) {
      const c = parseInt(colours[k].replace('#', ''), 16), cr = c >> 16 & 255, cg = c >> 8 & 255, cb = c & 255, [, idx, base] = parts[k];
      const b0 = parseInt(base[0] || '000000', 16), cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
      idx.forEach((pi, i) => { const b = parseInt(base[i] || 'ffffff', 16); lut[pi] = [cl(cr + (b >> 16 & 255) - (b0 >> 16 & 255)), cl(cg + (b >> 8 & 255) - (b0 >> 8 & 255)), cl(cb + (b & 255) - (b0 & 255))]; });
    }
    return lutImage(t, key, lut);
  }

  function baseDyes(ci) { return ((S.bdye || {}).chars || {})[ci] || []; }
  const BASE_RAMP = {"0":{"16":"431b3a 5c3649 7e5160 986b79 b98792 d3a3af edbfc6 ffe3e3 ffffe7","32":"150021 150021 33163f 492f52 5f4866 756179 8b7a8d a193a0 b7acb4 cdc5c7 e6e2e3","48":"233854 314c61 456475 5d7d85 7ba39f a1c4b5 c7dfcb e7f3e7","80":"a63d69 bd4d78 db658c f081a3 ffa1b8 ffbdc8 ffd9dc ffeeed ffffff"},"1":{"16":"232e42 35434e 47585b 5a6d67 6c8274 7f9881 93ad93 a7c3a5 bbd4b8 d0e5cb e7f2e5 ffffff","32":"472f27 644f48 826f69 472f27 644f48 826f69 93837e a59793 b7aba8 c9bfbe dad2d1 eae4e4 fbf7f7","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da"},"2":{"16":"1f022b 33163f 492f52 5f4866 756179 8b7a8d a193a0 b7acb4 cdc5c7","32":"362924 594d52 807277 a49696 c8bbb5 f4e8d8 a6743f cdae8b f4e8d8","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da fff9f2"},"3":{"16":"172b0d 2f4521 485f35 617949 7a935d 93ad72 a1b680 afc08f c1cda7 d3dabf e5e7d7 f8f4f0 f8f4f0 f8f4f0 f8f4f0 f8f4f0","32":"172b0d 314523 4b603a 667a50 809567 9aaf7d b5ca94","48":"172b0d 2f4521 485f35 617949 7a935d 93ad72 a1b680 afc08f c1cda7 d3dabf e5e7d7 f8f4f0 f8f4f0 f8f4f0 f8f4f0"},"4":{"16":"78480d 915811 a76e25 be843a d49a4e ebb063 facc75 ffe5af fff4d9","32":"362924 594d52 807277 a49696 c8bbb5 f4e8d8 a6743f cdae8b f4e8d8","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da fff9f2","64":"632626 8c4e3b b57651 d9af7f ffebba","80":"42372d 5b4c3f 755c52 8f7764 a98d77 ccb89f f0e4c7 fff8e8 b57651 ffc29e ffe6d5 6b5c4f 887a6f a6988f c3b7af e1d5cf"},"5":{"32":"9e80a6 ab8fb5 b9a3c4 cfb6e0 d8cef2 e9deff ffe8ff ffffff ffffff ffffff","16":"362924 594d52 807277 a49696 c8bbb5 f4e8d8 ded2c8","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da","64":"594557 755a6c 8c7089 a387a1 bfa3b4 d6bcd0 f0d8ec","80":"544161 694d75 7d5e8f 917099 b28daa d1abca f0c5e1","96":"38476b 4a66bd 5280ff 629bd9 a6e6ff e8fcff ffffff"},"6":{"16":"78480d 915811 a76e25 be843a d49a4e ebb063 facc75 ffe5af fff4d9","32":"362924 594d52 807277 a49696 c8bbb5 f4e8d8 a6743f cdae8b f4e8d8","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da fff9f2","64":"632626 8c4e3b b57651 d9af7f ffebba","80":"42372d 5b4c3f 755c52 8f7764 a98d77 ccb89f f0e4c7 fff8e8 b57651 ffc29e ffe6d5 6b5c4f 887a6f a6988f c3b7af e1d5cf"},"7":{"16":"43533f 536b53 6b836f 7f9b83 93b393 abcba7 c7e7bb efffe3","32":"1f1017 2f2b29 3c3e38 4a5147 576455 697b67 7c9279 8faa8c 9dbc9a adcda7 c7e7bb e3f3dd ffffff","48":"333f2b 43533f 5a6d57 71886f 89a488 a8c5a1 dbfbcf","64":"333f2b 43533f 5a6d57 71886f 89a488 a8c5a1 bdddb1"},"8":{"16":"43533f 546550 657861 768b72 879e83 9cb596 b9cda9 d7e6bc f5ffcf","32":"533733 674943 7b5b53 977b6f af9387 c5a99f dbbfb7 f3d7cf f8e6e0 fdf6f2 fbf7f7","48":"15210d 3b3f27 615d42 887c5d ae9a78 d4b893 fbd7ae"},"9":{"16":"8c2952 a63d69 bd4d78 db658c f081a3 ffa1b8 ffacc0 ffb7c9 ffc2d2 ffcedb ffd9e4 ffe4ed ffeff6 fffbff","32":"362924 594d52 807277 a49696 c8bbb5 f4e8d8 a6743f cdae8b f4e8d8 f081a3 ffa1b8 ffbdc8 ffbdc8 fffbff","48":"53234a 683851 7d4d59 936361 b38775 d3ac89","64":"7d4d59 936361 a87869 bd9279 d3ac89 e9c699 ffe1a9 fff0d4 ffffff"},"10":{"16":"465957 566a62 667b6e 778d7a 879e86 98b092 a8bd9f b8caac c8d7b9 d8e5c6","32":"8b3334 aa5340 c9734c e99459 f0af6d f7cb82 ffe797 fff7bf","48":"1f2b17 2f3e29 3f513b 4f644d 5a7159 667e65 728c72 7e997e 89a588 95b292 a0bf9c b0ccac c1d9bc d2e6cc e3f3dd ffffff","64":"3f231f 533733 674943 7b5b53 977b6f af9387 c3a79f dbbfb7 f3d7cf fff5ed fbf7f7"},"11":{"32":"644d6a 855580 9e6d96","16":"6b4a48 78524f 8c5f53 a16d58 b2785b c28767 d6926b dea67e e8b590 ffc099 ffd8b5 fff4eb 5c1e20 6e2e2f 863b37 9e493f c26e65 dc9084 fac6b7 fffcfe ffffff","48":"9c6e96 aa7ca0 b88aaa c997b7 d8aac4 e7bed2 f2d6e3 fdeef5 ffffff","64":"443824 645834 4d1a1c 5c1e20 6e2e2f 863b37 9e493f c26e65 dc9084","80":"9e6494 b076a2 bf87ae cf99bb dbabc5 e6b8cd f1cbde f8dbe8 ffebf3 fff5f9 fffafc ffffff"},"12":{"16":"78405b a2537a cc6699 de97ab f0c9bd","32":"362924 594d52 807277 a49696 c8bbb5 f4e8d8","48":"423432 423332 695654 907977 ae9592 ccb1ad dcc8c3 ede0da","64":"683b51 894968 aa5780 cc6699 e0759c ff65d1 ffe4db c99e99 c99e99 ffc1ba ffd6d1","80":"42372d 5b4c3f 755c52 8f7764 a98d77 ccb89f f0e4c7 fff8e8"},"13":{"16":"646464 72706d 807c77 8e8881 9c948b aaa095 b8ac9f c6b8a9 d4c4b3 e2d0bd f0dcc7 ffe9d1","32":"6e6e6e 7c7976 8a857f 948b82 a99d91 beb0a1 d4c3b1 e9d6c1 ffe9d1","112":"646464 777471 8a857f 9e958c b1a69a c4b7a8 d8c7b5 ebd8c3 ffe9d1","48":"646464 837e79 a2998f c0b3a5 e0cebb ffe9d1","64":"6e6e6e 7a7673 908983 a69c92 bcafa2 d2c3b1 e8d5c1 ffe9d1","80":"646464 7d7a76 979088 b1a69a cbbcac e5d2be ffe9d1"},"14":{"32":"8f8ea2 aaaac0 bebed2 d2d3e4 e0e0ea e8ebf5 f1f6ff f5ffff","16":"6b776e 7d8781 8f9894 a1a8a7 b3b9ba c5cacd d7dae0 e9ebf3 fcfcff 6b776e 808a84 959d9a aab1b0 bfc4c6 d4d7dc e9ebf3","48":"62606c 787581 8e8a97 a49fad bab4c3 d0c9d9 e6deef fdf3ff","64":"51545d 686975 7f7f8d 9695a5 aeaabd c5c0d5 dcd6ed f4ecff","80":"3e424a 646670 8b8b96 b1b0bc d8d5e2"},"15":{"16":"351d2d 44303c 54474b 635b5b 756d66 847c74 938b7b 9d9d8c aaaa96","208":"200030 301438 402448 483850 584860 685c70 706c78 806878 1c0414 1c1424 24203c 39354c 4e4a5c 625e6c 77737c 8c888c","32":"381c50 502c60 683878 884490 984ca0 a858b0 d078c8 d890d0","48":"301c30 402838 503448 684450 805458 986460 b88480 382438 483040 603c50 704050 a85c48 c87458 f8b468 f8dc78","64":"682c28 804038 a85c48 c87458 f08c68 f8b468 f8dc78 f8fcc0","80":"200030 301438 402448 483850 682c28 804038 a85c48 c87458 f08c68 f8b468 f8dc78"},"16":{"16":"875852 a66853 ba7b54 ce8e56 e3a259 f0b762 fad27e ffe587 fdf1b9 fcfcec","32":"0f0d0d 181717 212020 2e2a2a 3d3939 4a4646 6b5f5f 7a7272","48":"524952 635c63 827d82 a19da1 c1bec1 e0dee0 ffffff","64":"251b19 342724 423230 54413d 685653 7b6864 641414 8c281c a43824 bc5034 d47454 ba7b54 ce8e56 e1a765 f4c074 ffe587","96":"344d8a 3c659e 457cb1 579dcb 68bde5 8fe3ff","112":"261d1d 362c2c 463c3b 564b4a 665b59 766a68 867a77 968986"},"17":{"16":"101010 161616 222222 2d2d2d 393939 454545 505050 5c5c5c 676767 787878 848787 989898","32":"1e1e1e 303030 363636 3c3c3c 484848 585858 686868 787878 878787 9b9b9b","48":"797979 878787 989898 a9a9a9 bababa c8c8c8 d7d7d7 e0e0e0 f0f0f0 ffffff","64":"242424 383838 404040 505050 686868 919191 aaaaaa f8f4f0","80":"242424 303030 404040 585858 6e6e6e 7d7d7d 8c8c8c a0a0a0 242424 363636 444444 525252 606060 6e6e6e c4c4c4","96":"282828 383838 484848 585858 696969 787878 878787 a0a0a0"},"18":{"176":"7f7f7f 929292 a4a4a4 b8b8b8 c8c8c8 d8d8d8 e8e8e8 f2f2f2 f9f9f9 fafafa 5b5b5b 6c6c6c 858585 9f9f9f","32":"171717 2b2b2b 3f3f3f 535353 6c6c6c 909090 b4b4b4 cecece f5f5f5 191421 29283a 423d4a 52515a 6b6973","48":"262626 373737 474747 585858 737373 939393 5c5957 807c7b a39f9e cdcbce f7f7ff 171717 2b2b2b 3f3f3f 535353 6c6c6c","64":"111111 212121 323232 434343 535353 636363 737373 363636 494949 5c5c5c 757575","80":"111111 1f1f1f 2d2d2d 3c3c3c 4b4b4b 5a5a5a 686868 767676","96":"1d1d1d 2a2a2a 373737 4a4a4a 636363 818181 acacac d9d9d9"}};
  function baseRampOf(ci, k) {
    const p = baseDyes(ci)[k]; if (!p) return null;
    if (Array.isArray(p[5]) && p[5].length) return p[5];
    const r = p[1] && (BASE_RAMP[ci] || {})[p[1][0]];
    return r ? r.split(' ') : null;
  }
  const luma = c => 0.299 * (c >> 16 & 255) + 0.587 * (c >> 8 & 255) + 0.114 * (c & 255);
  const KNEE = 178;
  const softL = l => (l <= KNEE ? l : KNEE + (255 - KNEE) * (1 - Math.exp(-(l - KNEE) / (255 - KNEE))));
  function toneRGB(rgb) {
    const l = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
    if (l >= 255) return [255, 255, 255];
    let s = 1;
    for (const v of rgb) if (v > l) s = Math.min(s, (255 - l) / (v - l));
    return rgb.map(v => Math.round(Math.max(0, Math.min(255, l + (v - l) * s))));
  }
  function partRamp(ci, k, hex) {
    const p = baseDyes(ci)[k], base = baseRampOf(ci, k);
    if (!p) return {};
    if (!base) return customRamp(p[2], hex);
    const c = parseInt(hex, 16), rgb = [c >> 16 & 255, c >> 8 & 255, c & 255], b0 = parseInt(base[0], 16), ramp = {};
    const cl = v => (v < 0 ? 0 : v > 255 ? 255 : v);
    p[1].forEach((pi, i) => {
      if (base[i] === undefined) return;
      const b = parseInt(base[i], 16);
      ramp[pi] = [16, 8, 0].map((s, j) => cl(rgb[j] + (b >> s & 255) - (b0 >> s & 255)).toString(16).padStart(2, '0')).join('');
    });
    return ramp;
  }
  function customRamp(presets, hex) {
    const ks = Object.keys(presets[0] || {}).map(Number).sort((a, b) => a - b), c = parseInt(hex, 16), rgb = [c >> 16 & 255, c >> 8 & 255, c & 255];
    const L = k => { const v = presets.filter(r => r && r[k]).map(r => luma(parseInt(r[k], 16))); return v.reduce((a, b) => a + b, 0) / (v.length || 1); };
    const ref = Math.max(1, L(ks[Math.floor(ks.length * 0.45)])), ramp = {};
    for (const k of ks) {
      const want = rgb.map(v => v * L(k) / ref), lw = 0.299 * want[0] + 0.587 * want[1] + 0.114 * want[2];
      const f = lw > 0 && L(k) > ref ? softL(lw) / lw : 1;
      ramp[k] = toneRGB(want.map(v => v * f)).map(v => v.toString(16).padStart(2, '0')).join('');
    }
    return ramp;
  }
  function baseImage(t, ci, choice) {
    const parts = baseDyes(ci), ks = Object.keys(choice || {}).filter(k => parts[k] && (typeof choice[k] === 'string' || parts[k][2][choice[k]])).sort();
    if (!ks.length) return t.img;
    const key = 'b' + ci + ':' + ks.map(k => k + '=' + choice[k]).join(','); if (t.dyed[key]) return t.dyed[key];
    const old = Object.keys(t.dyed).filter(k => k[0] === 'b'); if (old.length > 24) for (const k of old.slice(0, 12)) delete t.dyed[k];
    const lut = new Array(256).fill(null);
    for (const k of ks) {
      const ramp = typeof choice[k] === 'string' ? partRamp(ci, +k, choice[k]) : parts[k][2][choice[k]];
      for (const i in ramp) { const c = parseInt(ramp[i], 16); lut[+i] = [c >> 16 & 255, c >> 8 & 255, c & 255]; }
    }
    return lutImage(t, key, lut);
  }

  function faceAnims(ci) { return ((S.face || {}).chars || {})[ci] || null; }
  function faceDyes(kind, style) { const f = S.face || {}; return (kind === 'lip' ? f.lip : (f.lens || {})[style]) || []; }
  function faceImage(t, kind, style, k) {
    const ramp = k >= 0 ? (faceDyes(kind, style)[k] || [])[2] : null; if (!ramp || !Object.keys(ramp).length) return t.img;
    const key = 'f' + kind + style + ':' + k; if (t.dyed[key]) return t.dyed[key];
    const lut = new Array(256).fill(null);
    for (const i in ramp) { const c = parseInt(ramp[i], 16); lut[+i] = [c >> 16 & 255, c >> 8 & 255, c & 255]; }
    return lutImage(t, key, lut);
  }
  function faceParts(pose) {
    const f = faceAnims(pose.char); if (!f) return [];
    const out = [];
    if (pose.eye && f.eyes[pose.eye]) out.push([f.eyes[pose.eye], 'eye']);
    if (pose.lip && f.lip) out.push([f.lip, 'lip']);
    return out;
  }

  function motionsOf(a) { return a ? Object.keys(a.m).map(Number) : []; }
  const rideCache = new Map();
  function ridesOnWeapon(a) {
    if (rideCache.has(a)) return rideCache.get(a);
    const ids = motionsOf(a); let fr = 0, att = 0;
    if (ids.length === 1 && ids[0] === 0) for (const d of Object.values(a.m[0])) if (d !== 'M') for (const e of d.e) for (const k of e) if (k[0] === 0) { fr++; if (k[7]) att++; }
    const r = fr > 0 && att * 2 >= fr;
    rideCache.set(a, r); return r;
  }
  function resolveMotion(a, ...wanted) {
    const ids = motionsOf(a);
    for (const m of wanted) {
      if (m === 'any') { if (ids.length) return ids[0]; }
      else if (m !== null && m !== undefined && ids.includes(m)) return m;
    }
    return null;
  }
  function dirData(a, motion, dir) {
    const m = a && a.m[motion]; if (!m) return null;
    if (m[dir]) return m[dir];
    if (a.anyDir === undefined) a.anyDir = Object.values(a.m).every(x => Object.keys(x).length === 1);
    return a.anyDir ? Object.values(m)[0] : null;
  }
  function duration(a, motion, dir) { const d = dirData(a, motion, dir); return d ? d.mt : 0; }

  function elementAlpha(akeys, tt) {
    const seg = {};
    const at = (s, t) => s[3] <= 0 ? s[1] : s[0] + (s[1] - s[0]) * Math.min(1, Math.max(0, t - s[2]) / s[3]);
    for (const k of akeys.slice().sort((a, b) => (a[3] || 0) - (b[3] || 0))) {
      const t0 = k[3] || 0; if (t0 > tt) break;
      const dur = k[4] === undefined ? 255 : k[4];
      const start = k[5] === 1 ? 0 : (seg[k[1]] ? at(seg[k[1]], t0) : 255);
      seg[k[1]] = [start, k[2], t0, dur >= 255 ? 0 : dur];
    }
    const out = {}; for (const c in seg) out[c] = Math.round(at(seg[c], tt)); return out;
  }

  const ROT_SIGN = 1;
  const pv0 = attr => attr ? attr.p[0] : 0, pv1 = attr => attr ? attr.p[1] : 0;
  function spinBox(w, h, pv, deg, scx, scy) {
    const cx = -pv[0], cy = -pv[1], t = deg * ROT_SIGN * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    const xs = [], ys = [];
    for (const x of [0, w]) for (const y of [0, h]) { const X = (x - cx) * scx, Y = (y - cy) * scy; xs.push(X * c - Y * s); ys.push(X * s + Y * c); }
    const minx = Math.floor(Math.min(...xs)), miny = Math.floor(Math.min(...ys));
    return { minx, miny, w: Math.max(1, Math.ceil(Math.max(...xs)) - minx), h: Math.max(1, Math.ceil(Math.max(...ys)) - miny), cx, cy, scx, scy };
  }
  function animLayers(a, motion, dir, t, parent, attachOut, loose, onClock) {
    const d = dirData(a, motion, dir); if (!d) return [];
    const out = []; let layer = 1; const blend = {}, akeys = [];
    for (const e of d.e) for (const k of e) { if (k[0] === 6) layer = k[1]; else if (k[0] === 10) blend[k[1]] = k[2]; else if (k[0] === 9) akeys.push(k); }
    const tt = onClock !== undefined ? onClock : d.mt > 0 ? t % (d.mt + 1) : 0;
    const alpha = elementAlpha(akeys, tt);
    const own = new Set();
    d.e.forEach((e, ei) => {
      let cur = null;
      for (const k of e) {
        if (k[0] === 0 && k[1] <= tt) cur = k;
        else if (k[0] === 12 && k[1] <= tt) cur = null;
      }
      if (!cur) return;
      const hidden = alpha[ei] === 0;
      const tex = S.texs[cur[2]]; if (!tex) return;
      const fr = tex.meta.f[cur[3]]; if (!fr) return;
      let ux = fr[4], uy = fr[5], ox = cur[5], oy = cur[6];
      const attr = fr[6] || null;
      let rot = null, rotDeg = 0, hungOn = null;
      const [timg, tsx, tsy, ttex] = tinted(tex, cur, fr);
      if (cur[7]) {
        const name = attr ? attr.n : '';
        if (parent && parent[name]) {
          hungOn = name;
          const p = parent[name], pv = attr ? attr.p : [0, 0]; uy = p[1] + pv[1]; ox = p[2]; oy = p[3];
          ux = cur[4] & 64 ? p[0] - pv[0] - fr[2] : p[0] + pv[0];
          const ang = p[4] || 0, scx = p[5] || 1, scy = p[6] || 1;
          if (ang || scx !== 1 || scy !== 1) { rot = spinBox(fr[2], fr[3], pv, ang, scx, scy); rotDeg = ang * ROT_SIGN; }
        }
        else if (!loose || name.startsWith('Effect')) return;
      }
      if (attachOut && attr && attr.s) for (const n in attr.s) { if (own.has(n) || n === hungOn) continue; own.add(n); const s = attr.s[n]; attachOut[n] = [ux + s[0], uy + s[1], ox, oy, s[2] || 0, s[3] || 1, s[4] || 1]; }
      if (hidden) return;
      if (rot) {
        const flip = (cur[4] & 8) !== 0, bx = ux - pv0(attr) + rot.minx;
        const x = flip ? -(bx + rot.w) + ox : bx + ox;
        out.push({ img: timg, tex: ttex, sx: tsx, sy: tsy, w: rot.w, h: rot.h, x, y: uy - pv1(attr) + rot.miny + oy, flip, layer, ei,
                   blend: blend[ei] || 0, alpha: alpha[ei] !== undefined ? alpha[ei] / 255 : 1,
                   rot: { deg: rotDeg, scx: rot.scx, scy: rot.scy, cx: rot.cx, cy: rot.cy, px: (flip ? -(ux - pv0(attr)) : ux - pv0(attr)) + ox, py: uy - pv1(attr) + oy, fw: fr[2], fh: fr[3] } });
        return;
      }
      const about = (cur[4] & 8) !== 0, flip = about !== ((cur[4] & 64) !== 0);
      const x = about ? -(ux + fr[2]) + ox : ux + ox;
      out.push({ img: timg, tex: ttex, sx: tsx, sy: tsy, w: fr[2], h: fr[3], x, y: uy + oy, flip, layer, ei, blend: blend[ei] || 0, alpha: alpha[ei] !== undefined ? alpha[ei] / 255 : 1 });
    });
    return out;
  }

  function hairLayersOf(a) {
    const keys = new Set();
    for (const m in a.m) for (const dv in a.m[m]) for (const e of a.m[m][dv].e) for (const k of e) if (k[0] === 6) keys.add(k[1]);
    const F = S.index.hair_front_layers, B = S.index.hair_back_layers;
    if (keys.size && [...keys].every(k => F.includes(k))) return 'front';
    if (keys.size && [...keys].every(k => B.includes(k))) return 'back';
    return 'mixed';
  }
  function headLookFits(pose) {
    const X = S.extras, items = (pose.items || []).filter(i => !(pose.hidden && pose.hidden.has(i)));
    if (pose.hair !== S.index.chars[pose.char].default_hair || items.some(i => X.vehicles[i])) return false;
    const tr = items.map(i => X.transforms[i]).find(Boolean);
    return !tr || !!(tr.look || (tr.costume && tr.hat));
  }
  function plan(pose) {
    const c = S.chars[pose.char], ix = S.index.chars[pose.char], X = S.extras;
    const items = (pose.items || []).filter(i => !(pose.hidden && pose.hidden.has(i)));
    const lk = ix.look || {}, hatOn = !pose.lookOff && pose.hair === ix.default_hair;
    let body = pose.lookOff && lk.body ? lk.body : ix.body, bm = pose.motion, drawBody = true;
    const wb12 = c.weapon_body && c.weapon_body['12'];
    if (wb12 && wb12 !== 65535 && wb12 !== ix.body && items.some(i => (c.byId[i] || {}).slot === 'weapon')) body = wb12;
    const hairRec = pose.hair >= 0 ? c.hairById[pose.hair] : null;
    let drawHair = !!hairRec; let rest = items.slice(); const extra = [];
    const tf = items.map(i => [i, X.transforms[i]]).find(([i, tr]) => tr && (pose.raw || tr.motions[pose.motion] !== undefined));
    const veh = items.map(i => [i, X.vehicles[i]]).find(([i, v]) => v);
    if (tf) {
      const [iid, tr] = tf;
      body = tr.anim; bm = pose.raw ? pose.motion : tr.motions[pose.motion];
      if (tr.costume && tr.hair_baked && drawHair && tr.bald && !(tr.hat && hatOn)) body = tr.bald;
      else if (!tr.costume || (tr.hair_baked && !(tr.deco_hair && pose.decoOff))) drawHair = false;
      rest = !tr.costume ? [] : rest.filter(i => i !== iid && ['head', 'face', 'body', 'back', 'foot', 'weapon', 'sub'].includes((c.byId[i] || {}).slot));
      if (tr.effect) extra.push([tr.effect, [bm], 3, 'transform' + iid + '_fx']);
      if (tr.under) extra.push([tr.under, [bm], 3, 'transform' + iid + '_fx']);
      if (tr.deco && !pose.decoOff) extra.push([tr.deco, [bm], 3, 'transform' + iid + '_fx']);
      if (tr.deco_under && !pose.decoOff) extra.push([tr.deco_under, [bm], 3, 'transform' + iid + '_fx']);
    } else if (veh) {
      let [iid, v] = veh;
      const alt = v.alt && v.alt[pose.char]; if (alt) v = X.vehicles[alt];
      const gi = Math.min(S.index.vehicle_group[pose.motion] || 0, v.groups.length - 1), g = v.groups[gi];
      if (g.vehicle[0] === 65535) drawBody = drawHair = false;
      else if (g.motion) bm = g.motion;
      else if (motionsOf(S.anims[body]).includes(14)) bm = 14;
      for (const key of ['rider', 'vehicle', 'effect']) { const [a, m] = g[key]; if (a && a !== 65535) extra.push([a, [m, bm, 0, 'any'], 3, 'vehicle' + iid + '_' + key]); }
      rest = rest.filter(i => i !== iid);
    }
    const out = [[body, drawBody ? [bm] : null, 0, 'body']];
    if (drawHair && pose.hairMode !== 'none') {
      for (const a of hairRec.anims) {
        const A = S.anims[a]; if (!A) continue;
        const part = hairLayersOf(A);
        if (pose.hairMode === 'front' && part === 'back') continue;
        if (pose.hairMode === 'back' && part === 'front') continue;
        out.push([a, [bm, 0], 2, 'hair']);
      }
    }
    if (drawBody && (!tf || tf[1].costume)) for (const [a, tag] of faceParts(pose)) out.push([a, [bm], 2, tag]);
    out.push(...extra);
    if (lk.head && hatOn && drawBody && !veh && (!tf || tf[1].look) && !items.some(i => (c.byId[i] || {}).slot === 'head'))
      for (const a of lk.head) out.push([a, [bm, 0], 4, 'head_default']);
    rest.forEach((iid, n) => {
      const it = c.byId[iid]; if (!it) return;
      if (X.footprints[iid]) { out.push([X.footprints[iid], 'foot', 4 + n, 'foot' + iid]); return; }
      if (it.src === 'transform' || it.src === 'vehicle') return;
      const wpn = it.slot === 'weapon' || it.slot === 'sub';
      it.anims.forEach((a, k) => out.push([a, it.fxm ? [it.fxm[k], 'any'] : (S.generic.has(+a) ? [bm] : wpn ? [bm, 'ride'] : [bm, 0]), 4 + n, 'item' + iid, !!(it.fxh && it.fxh[k]), it.fxd ? it.fxd[k] : null, it.fxl ? it.fxl[k] : null]));
    });
    return out.map(([a, want, pri, tag, head, fd, fl]) => {
      const A = S.anims[a];
      let m = null;
      if (want === 'foot') m = 'foot';
      else if (want && A && want[1] === 'ride') {
        m = resolveMotion(A, want[0]);
        if (m === null && ridesOnWeapon(A) && (pose.weaponFx !== false || !WEAPON_BEAM.has(+a))) m = 0;
      }
      else if (want && A) m = resolveMotion(A, ...want);
      return { a, m, pri, tag, head: !!head, fd: fd ?? null, fl: fl ?? null };
    });
  }
  function animIds(pose) {
    const c = S.chars[pose.char], ix = S.index.chars[pose.char], X = S.extras, ids = new Set([ix.body]);
    if (c.weapon_body && c.weapon_body['12'] && c.weapon_body['12'] !== 65535) ids.add(c.weapon_body['12']);
    const h = pose.hair >= 0 ? c.hairById[pose.hair] : null; if (h) h.anims.forEach(a => ids.add(a));
    if (ix.look) { if (ix.look.body) ids.add(ix.look.body); for (const a of ix.look.head || []) ids.add(a); }
    for (const [a] of faceParts(pose)) ids.add(a);
    for (const i of pose.items || []) {
      const it = c.byId[i]; if (it) it.anims.forEach(a => ids.add(a));
      const tr = X.transforms[i]; if (tr) { ids.add(tr.anim); if (tr.bald) ids.add(tr.bald); if (tr.effect) ids.add(tr.effect); if (tr.under) ids.add(tr.under); if (tr.deco) ids.add(tr.deco); if (tr.deco_under) ids.add(tr.deco_under); }
      let v = X.vehicles[i]; if (v && v.alt && v.alt[pose.char]) v = X.vehicles[v.alt[pose.char]];
      if (v) for (const g of v.groups) for (const k of ['rider', 'vehicle', 'effect']) if (g[k][0] && g[k][0] !== 65535) ids.add(g[k][0]);
      if (X.footprints[i]) ids.add(X.footprints[i]);
    }
    return [...ids];
  }
  function animBottom(A, motion, dir) {
    const d = dirData(A, motion, dir); let low = 0;
    if (d) for (const e of d.e) for (const k of e) { if (k[0] !== 0) continue; const t = S.texs[k[2]], fr = t && t.meta.f[k[3]]; if (fr) low = Math.max(low, fr[5] + k[6] + fr[3]); }
    return low;
  }
  function texIds(animList) {
    const t = new Set();
    for (const a of animList) { const A = S.anims[a]; if (!A) continue; for (const m in A.m) for (const dv in A.m[m]) for (const e of A.m[m][dv].e) for (const k of e) if (k[0] === 0) t.add(k[2]); }
    return [...t];
  }
  async function prepare(pose, onProgress) {
    await loadChar(pose.char);
    const ids = animIds(pose);
    await Promise.all(ids.map(loadAnim));
    const tids = texIds(ids); let n = 0;
    await Promise.all(tids.map(t => loadTex(t).then(() => { n++; if (onProgress) onProgress(n, tids.length); })));
  }

  const BODY_Z = 0;
  function z(a) { if (S.index.marker_layers.includes(a)) return -1000; return S.index.layer_pos[a] || 0; }
  function keyLayer(a, motion, dir) {
    const d = dirData(a, motion, dir); if (!d) return null; let l = null;
    for (const e of d.e) for (const k of e) if (k[0] === 6) l = k[1];
    return l;
  }
  const WEAPON_BEAM = new Set([108892, 113556]);
  const onWeapon = a => WEAPON_BEAM.has(a) || (!!S.anims[a] && ridesOnWeapon(S.anims[a]));
  function weaponLayers(pose, P) {
    const c = S.chars[pose.char], out = {};
    for (const p of P) {
      if (p.m === null || !String(p.tag).startsWith('item') || out[p.tag] !== undefined || onWeapon(p.a)) continue;
      const it = c && c.byId[+p.tag.slice(4)]; if (!it || (it.slot !== 'weapon' && it.slot !== 'sub')) continue;
      const l = keyLayer(S.anims[p.a], p.m, pose.dir); if (l !== null) out[p.tag] = l;
    }
    return out;
  }
  const texSets = {};
  function texSetOf(a) {
    if (!a || !S.anims[a]) return new Set();
    if (texSets[a]) return texSets[a];
    const o = new Set();
    for (const m of Object.values(S.anims[a].m)) for (const d of Object.values(m)) if (d !== 'M') for (const e of d.e) for (const k of e) if (k[0] === 0) o.add(k[2]);
    return (texSets[a] = o);
  }
  const headAgree = new Map();
  function headAgreement(costA, baseA, m, dir) {
    const key = `${costA}|${baseA}|${m}|${dir}`;
    if (headAgree.has(key)) return headAgree.get(key);
    const dc = dirData(S.anims[costA], m, dir), db = dirData(S.anims[baseA], m, dir);
    let same = 0, n = 0;
    if (dc && db && dc.mt === db.mt) {
      const times = new Set();
      for (const e of dc.e) for (const k of e) if (k[0] === 0) times.add(k[1]);
      for (const tt of times) {
        const a = {}, b = {};
        animLayers(S.anims[costA], m, dir, tt, null, a, true); animLayers(S.anims[baseA], m, dir, tt, null, b, true);
        if (!a.Head || !b.Head) continue;
        n++; if (a.Head[0] === b.Head[0] && a.Head[1] === b.Head[1]) same++;
      }
    }
    const r = n ? same / n : 0;
    headAgree.set(key, r);
    return r;
  }
  function compose(pose, t) {
    const P = plan(pose), body = P[0], layers = [], attach = {}, WL = weaponLayers(pose, P);
    const pieceAt = {}, pieceLayer = new Map();
    const cdi = pose.cdye && Object.keys(pose.cdye).length ? (pose.items || []).find(i => S.extras.transforms[i] && [S.extras.transforms[i].anim, S.extras.transforms[i].bald].includes(body.a) && costumeDyes(i).length) : undefined;
    let cdye = pose.cdye;
    if (cdi !== undefined && body.a !== S.extras.transforms[cdi].anim) {
      cdye = {}; costumeDyes(cdi).forEach(([n], k) => { if (pose.cdye[k] && !n.startsWith('머리')) cdye[k] = pose.cdye[k]; });
    }
    const lookBody = (pose.items || []).some(i => { const tr = S.extras.transforms[i]; return tr && tr.look && tr.anim === body.a; });
    const cb = S.chars[pose.char], ownBody = cb && (lookBody || body.a === S.index.chars[pose.char].body || body.a === (S.index.chars[pose.char].look || {}).body || Object.values(cb.weapon_body || {}).includes(body.a));
    const bdye = ownBody && pose.bdye && Object.keys(pose.bdye).length ? pose.bdye : null;
    const hairB = bdye;
    const dyeTex = cdi !== undefined ? new Set([...texSetOf(body.a), ...texSetOf(S.extras.transforms[cdi].effect)]) : bdye ? texSetOf(body.a) : null;
    if (body.m !== null) for (const L of animLayers(S.anims[body.a], body.m, pose.dir, t, null, attach, true)) {
      if (cdi !== undefined) L.img = costumeImage(L.tex, cdi, cdye);
      else if (bdye) L.img = baseImage(L.tex, pose.char, bdye);
      layers.push(Object.assign(L, { z: BODY_Z, pri: 0, tag: 'body' }));
    }
    const baseBody = S.index.chars[pose.char].body;
    if (body.m !== null && !pose.raw && body.a !== baseBody && dirData(S.anims[baseBody], body.m, pose.dir)
        && (pose.items || []).some(i => { const tr = S.extras.transforms[i]; return tr && tr.costume && !tr.hair_baked && tr.anim === body.a; })
        && headAgreement(body.a, baseBody, body.m, pose.dir) >= 0.7) {
      const own = {}; animLayers(S.anims[baseBody], body.m, pose.dir, t, null, own, true);
      for (const n in attach) {
        if (!/^(Head|Hair)/.test(n) || !own[n]) continue;
        if (Math.abs(own[n][0] - attach[n][0]) <= 3 && Math.abs(own[n][1] - attach[n][1]) <= 3) attach[n] = own[n];
      }
    }
    const ixc = S.index.chars[pose.char], wb = cb && cb.weapon_body && cb.weapon_body['12'];
    if (body.m !== null && !pose.raw && wb && wb !== 65535 && body.a !== wb && body.a !== ixc.body
        && (pose.items || []).some(i => !(pose.hidden && pose.hidden.has(i)) && (cb.byId[i] || {}).slot === 'weapon')) {
      const sl = shaftLayer(cb, ixc, pose.motion, pose.dir, t);
      if (sl) layers.push(Object.assign(sl, { z: BODY_Z, pri: 0.5, tag: 'body' }));
    }
    for (const p of P.slice(1)) {
      if (p.m === null) continue;
      if (p.m === 'foot') { layers.push(...footprintLayers(p, body.m, pose.dir, t, pose.footStep)); continue; }
      const zv = p.tag.endsWith('_vehicle') ? 40 : p.tag.endsWith('_rider') ? -40 : null;
      const dye = p.tag === 'hair' && pose.dye > 0 ? pose.dye : 0;
      let dx = 0, dy = 0;
      if (p.head && attach.Head) { dx = attach.Head[0]; dy = attach.Head[1] - 8 - animBottom(S.anims[p.a], p.m, pose.dir); }
      const F = S.index.hair_front_layers, B = S.index.hair_back_layers;
      const split = P.some(q => q !== p && q.tag === p.tag && q.m !== null && q.m !== 'foot' && dirData(S.anims[q.a], q.m, pose.dir));
      const dv = p.fd !== null && dirData(S.anims[p.a], p.m, p.fd) && (FX_FIXED_DIR.has(p.a) || (!split && !dirData(S.anims[p.a], p.m, pose.dir))) ? p.fd : pose.dir;
      const dd = p.fl !== null ? dirData(S.anims[p.a], p.m, dv) : null;
      let fl = dd && !dd.e.some(e => e.some(k => k[0] === 6)) ? p.fl : null;
      const wit = String(p.tag).startsWith('item') ? S.chars[pose.char].byId[+p.tag.slice(4)] : null;
      const isWpn = !!wit && (wit.slot === 'weapon' || wit.slot === 'sub');
      const lit = isWpn && onWeapon(p.a);
      const wl = fl === null && lit ? WL[p.tag] : undefined;
      let onClock;
      if (p.tag === 'eye' || p.tag === 'lip') { const bd = body.m !== null && dirData(S.anims[body.a], body.m, pose.dir); onClock = bd && bd.mt > 0 ? t % (bd.mt + 1) : 0; }
      const piece = isWpn && !lit ? {} : null;
      let parents = [attach];
      if (lit && pieceAt[p.tag] && pieceAt[p.tag].length > 1) {
        const seen = new Set(); parents = [];
        for (const q of pieceAt[p.tag]) {
          const key = Object.keys(q).filter(n => n.startsWith('Effect')).sort().map(n => n + ':' + Math.round(q[n][0]) + ',' + Math.round(q[n][1])).join(' ');
          if (!key || seen.has(key)) continue;
          seen.add(key); parents.push(q);
        }
        if (!parents.length) parents = [attach];
      }
      const drawn = [];
      for (const par of parents) {
        const got = animLayers(S.anims[p.a], p.m, dv, t, par, piece || attach, false, onClock);
        const pl = !lit || fl !== null ? undefined : par !== attach && pieceLayer.has(par) ? pieceLayer.get(par) : wl ?? pieceLayer.get(par);
        if (pl !== undefined) for (const L of got) L.layer = pl;
        drawn.push(...got);
      }
      if (piece) {
        Object.assign(attach, piece); (pieceAt[p.tag] = pieceAt[p.tag] || []).push(piece);
        if (drawn.length) { pieceLayer.set(piece, drawn[drawn.length - 1].layer); pieceLayer.set(attach, drawn[drawn.length - 1].layer); }
      }
      for (const L of drawn) {
        if (fl !== null) L.layer = fl;
        else if (FX_LAYER_SWAP.has(+p.a) && (L.layer === 0 || L.layer === 1)) L.layer = 1 - L.layer;
        if (p.tag === 'hair' && ((pose.hairMode === 'front' && B.includes(L.layer)) || (pose.hairMode === 'back' && F.includes(L.layer)))) continue;
        if (dye) L.img = dyedImage(L.tex, pose.hair, dye);
        else if (p.tag === 'hair' && hairB) L.img = baseImage(L.tex, pose.char, hairB);
        else if (p.tag === 'eye') L.img = faceImage(L.tex, 'lens', pose.eye, pose.eyeDye ?? -1);
        else if (p.tag === 'lip') L.img = faceImage(L.tex, 'lip', 0, pose.lipDye ?? -1);
        else if (dyeTex && dyeTex.has(L.tex.id)) L.img = cdi !== undefined ? costumeImage(L.tex, cdi, cdye) : baseImage(L.tex, pose.char, bdye);
        L.x += dx; L.y += dy;
        const fz = p.tag === 'eye' || p.tag === 'lip' ? S.index.layer_pos[L.layer] || 4 : null;
        layers.push(Object.assign(L, { z: zv ?? fz ?? z(L.layer), pri: lit ? p.pri + (WEAPON_BEAM.has(+p.a) ? -0.1 : 0.1) : p.pri, tag: p.tag }));
      }
    }
    const worn = (pose.items || []).filter(i => !(pose.hidden && pose.hidden.has(i))).map(i => cb && cb.byId[i]).filter(Boolean);
    if (ownBody && !pose.raw && body.m === 0 && !BACK_DIRS.has(pose.dir) && GESTURE_CHARS.has(S.index.chars[pose.char].name)) {
      const headTags = new Set(worn.filter(it => it.slot === 'head').map(it => 'item' + it.id));
      const heads = layers.filter(L => headTags.has(L.tag));
      if (heads.length) {
        const g = gestureLayer(body.a, pose.dir, t, heads);
        if (g) layers.push(Object.assign(g, { z: Math.max(...heads.map(L => L.z)), pri: 99, tag: 'body' }));
      }
    }
    const robes = new Set(worn.filter(it => it.slot === 'body' && COVER_BACK.test(it.name)).map(it => 'item' + it.id));
    const wItems = worn.filter(it => it.slot === 'weapon' || it.slot === 'sub');
    const sleeved = new Set(wItems.filter(it => SLEEVE_PARTS.test(S.index.part_names[it.part] || '')).map(it => 'item' + it.id));
    if (robes.size) for (const L of layers) if (sleeved.has(L.tag)) L.z = Math.min(L.z, -41);
    const wTags = new Set(wItems.map(it => 'item' + it.id).filter(t => !sleeved.has(t)));
    if (robes.size && wTags.size && BACK_DIRS.has(pose.dir)) {
      for (const L of layers) if (wTags.has(L.tag)) L.z = Math.min(L.z, -41);
    }
    else if (robes.size && wTags.size) {
      const bodyL = layers.filter(L => L.tag === 'body'), robeL = layers.filter(L => robes.has(L.tag) && L.z > BODY_Z), wL = layers.filter(L => wTags.has(L.tag));
      if (bodyL.length && robeL.length && wL.length) {
        const rz = Math.max(...robeL.map(L => L.z));
        const g = gripLayer(bodyL, robeL, wL);
        if (g) layers.push(Object.assign(g, { z: rz, pri: 98, tag: 'body' }));
        const behind = wL.filter(L => L.z < rz);
        if (behind.length) {
          const lo = Math.min(...behind.map(L => L.z));
          const occ = layers.filter(L => !robes.has(L.tag) && !wTags.has(L.tag) && L.pri !== 98 && L.z > lo && L.z <= rz);
          const o = outLayer(behind, occ);
          if (o) layers.push(Object.assign(o, { z: rz, pri: 99, tag: behind[0].tag }));
        }
      }
    }
    layers.sort((A, B) => (A.z - B.z) || (A.pri - B.pri) || (A.ei - B.ei));
    return layers;
  }
  const GESTURE_CHARS = new Set(['루시안']);
  const BACK_DIRS = new Set([0, 2, 4]);
  const COVER_BACK = /곤룡포/;
  const SLEEVE_PARTS = /^(카라|클로)$/;
  const GRIP_R = 5;
  const gripCache = new Map();
  const outCache = new Map();
  function outLayer(wL, occ) {
    const sig = l => [l.tex && l.tex.id, l.sx, l.sy, l.w, l.h, l.x, l.y, l.flip ? 1 : 0, l.rot ? JSON.stringify(l.rot) : '', l.img && l.img.width, l.blend, l.alpha].join(',');
    const key = wL.map(sig).join(';') + '|' + occ.map(sig).join(';');
    if (outCache.has(key)) { const hit = outCache.get(key); return hit && Object.assign({}, hit); }
    const b = bounds(wL), w = Math.max(1, b.maxx - b.minx), h = Math.max(1, b.maxy - b.miny);
    const cw = document.createElement('canvas'); cw.width = w; cw.height = h; drawLayers(cw.getContext('2d'), wL, -b.minx, -b.miny);
    const co = document.createElement('canvas'); co.width = w; co.height = h; drawLayers(co.getContext('2d'), occ.map(l => Object.assign({}, l, { alpha: 1 })), -b.minx, -b.miny);
    const gw = cw.getContext('2d'), dw = gw.getImageData(0, 0, w, h), p = dw.data, q = co.getContext('2d').getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 3; i < p.length; i += 4) { if (q[i]) p[i - 3] = p[i - 2] = p[i - 1] = p[i] = 0; else if (p[i]) n++; }
    let made = null;
    if (n) { gw.putImageData(dw, 0, 0); made = { img: cw, sx: 0, sy: 0, w, h, x: b.minx, y: b.miny, flip: false, layer: 0, ei: -1, blend: 0, alpha: 1 }; }
    if (outCache.size > 400) outCache.clear();
    outCache.set(key, made);
    return made && Object.assign({}, made);
  }
  function gripLayer(bodyL, robeL, wL) {
    const sig = l => [l.tex && l.tex.id, l.sx, l.sy, l.w, l.h, l.x, l.y, l.flip ? 1 : 0, l.rot ? JSON.stringify(l.rot) : '', l.img && l.img.width].join(',');
    const key = [bodyL, robeL, wL].map(a => a.map(sig).join(';')).join('|');
    if (gripCache.has(key)) { const hit = gripCache.get(key); return hit && Object.assign({}, hit); }
    const b = bounds(bodyL), w = Math.max(1, b.maxx - b.minx), h = Math.max(1, b.maxy - b.miny);
    const draw = L => { const c = document.createElement('canvas'); c.width = w; c.height = h; drawLayers(c.getContext('2d'), L.map(l => Object.assign({}, l, { alpha: 1 })), -b.minx, -b.miny); return c; };
    const cb = draw(bodyL), gb = cb.getContext('2d'), db = gb.getImageData(0, 0, w, h), p = db.data;
    const r = draw(robeL).getContext('2d').getImageData(0, 0, w, h).data, q = draw(wL).getContext('2d').getImageData(0, 0, w, h).data;
    const near = new Uint8Array(w * h), tmp = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (q[(y * w + x) * 4 + 3]) for (let k = Math.max(0, x - GRIP_R); k <= Math.min(w - 1, x + GRIP_R); k++) tmp[y * w + k] = 1;
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (tmp[y * w + x]) for (let k = Math.max(0, y - GRIP_R); k <= Math.min(h - 1, y + GRIP_R); k++) near[k * w + x] = 1;
    let n = 0;
    for (let i = 0, j = 0; j < w * h; i += 4, j++) { if (p[i + 3] && r[i + 3] && near[j]) n++; else p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; }
    let made = null;
    if (n) { gb.putImageData(db, 0, 0); made = { img: cb, sx: 0, sy: 0, w, h, x: b.minx, y: b.miny, flip: false, layer: 0, ei: -1, blend: 0, alpha: 1 }; }
    if (gripCache.size > 400) gripCache.clear();
    gripCache.set(key, made);
    return made && Object.assign({}, made);
  }
  const gestureCache = new Map();
  function gestureLayer(bodyA, dir, t, heads) {
    const A = S.anims[bodyA], d = dirData(A, 0, dir); if (!d || d.mt <= 0) return null;
    const ac = {}, ar = {};
    const cur = animLayers(A, 0, dir, t, {}, ac, true).map(l => Object.assign(l, { tag: '' }));
    const rest = animLayers(A, 0, dir, 0, {}, ar, true).map(l => Object.assign(l, { tag: '' }));
    if (ac.Head && ar.Head) { const mx = ac.Head[0] - ar.Head[0], my = ac.Head[1] - ar.Head[1]; const mir = d.e.some(e => e.some(k => k[0] === 0 && (k[4] & 8)));
      for (const l of rest) { l.x += mir ? -mx : mx; l.y += my; } }
    if (!cur.length || !rest.length) return null;
    const sig = l => [l.tex && l.tex.id, l.sx, l.sy, l.w, l.h, l.x, l.y, l.flip ? 1 : 0, l.rot ? JSON.stringify(l.rot) : ''].join(',');
    const sc = cur.map(sig).join(';'), sr = rest.map(sig).join(';');
    if (sc === sr) return null;
    const key = sc + '|' + sr + '|' + heads.map(sig).join(';');
    if (gestureCache.has(key)) { const hit = gestureCache.get(key); return hit && Object.assign({}, hit); }
    const hs = heads.map(l => Object.assign({}, l, { tag: '' }));
    const b = bounds(cur), w = Math.max(1, b.maxx - b.minx), h = Math.max(1, b.maxy - b.miny);
    const draw = L => { const c = document.createElement('canvas'); c.width = w; c.height = h; drawLayers(c.getContext('2d'), L, -b.minx, -b.miny); return c; };
    const ca = draw(cur), ga = ca.getContext('2d'), da = ga.getImageData(0, 0, w, h), p = da.data;
    const q = draw(rest).getContext('2d').getImageData(0, 0, w, h).data, m = draw(hs).getContext('2d').getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 0; i < p.length; i += 4) {
      const same = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]), Math.abs(p[i + 3] - q[i + 3])) <= 8;
      if (same || !p[i + 3] || !m[i + 3]) p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; else n++;
    }
    let made = null;
    if (n) { ga.putImageData(da, 0, 0); made = { img: ca, sx: 0, sy: 0, w, h, x: b.minx, y: b.miny, flip: false, layer: 0, ei: -1, blend: 0, alpha: 1 }; }
    if (gestureCache.size > 400) gestureCache.clear();
    gestureCache.set(key, made);
    return made && Object.assign({}, made);
  }
  const shownName = n => String(n || '').replace(/\s+E$/, '');
  function indexItems(c) {
    c.byId = {}; c.items.forEach((it, i) => { it.index = i; it.name = shownName(it.name); c.byId[it.id] = it; });
    for (const it of c.pairItems || []) c.byId[it.id] = it;
  }
  const lookItems = (ids, off) => off ? ids.map(i => { const tr = S.extras.transforms[i]; return tr && tr.off ? tr.off : i; }) : ids;
  const FOOT_STEP = 176, FOOT_FADE_TICKS = 40, FOOT_MAX = 40;
  function footprintLayers(p, bodyMotion, dir, t, stepPx) {
    const WM = S.index.walk_motions[bodyMotion]; if (!WM) return [];
    const A = S.anims[p.a]; if (!A) return [];
    const ms = motionsOf(A).filter(m => m === 0 || m === 1); const out = [];
    const [dx, dy] = S.index.move_dir[dir] || [0, 1];
    for (const m of ms) {
      const dur = duration(A, m, 2), step = stepPx > 0 ? stepPx : FOOT_STEP, speed = WM[1], fade = speed * FOOT_FADE_TICKS;
      const phase = (t * speed + (m === 1 ? step / 2 : 0)) % step;
      const n = Math.min(FOOT_MAX, Math.floor((dur > 8 ? dur * speed : fade) / step) + 2);
      for (let k = 0; k < n; k++) {
        const dist = phase + k * step, age = Math.floor(dist / speed); let frames, alpha = 1;
        if (dur > 8) { if (age > dur) continue; frames = animLayers(A, m, 2, age, null, null, true); }
        else { frames = animLayers(A, m, 2, Math.min(age, dur), null, null, true); alpha = Math.max(0, Math.min(1, 3 * (1 - dist / fade))); if (alpha <= 0.05) continue; }
        for (const L of frames) out.push(Object.assign(L, { z: -999, pri: p.pri, ei: L.ei * 10 + k, x: Math.round(L.x - dx * dist), y: Math.round(L.y - dy * dist), tag: p.tag, alpha: alpha * (L.alpha ?? 1) }));
      }
    }
    return out;
  }
  function maxDuration(pose) {
    let mx = 0;
    for (const p of plan(pose)) { if (p.m === null || p.m === 'foot') continue; mx = Math.max(mx, duration(S.anims[p.a], p.m, pose.dir)); }
    return mx;
  }
  function frameTimes(pose) {
    const times = new Set([0]);
    for (const p of plan(pose)) {
      if (p.m === null || p.m === 'foot') continue;
      const d = dirData(S.anims[p.a], p.m, pose.dir); if (!d) continue;
      for (const e of d.e) for (const k of e) if (k[0] === 0 || k[0] === 12) times.add(k[1]);
    }
    return [...times].sort((a, b) => a - b);
  }
  function bounds(layers) {
    const L = layers.filter(l => !l.tag.startsWith('foot'));
    if (!L.length) return null;
    return { minx: Math.min(...L.map(l => l.x)), maxx: Math.max(...L.map(l => l.x + l.w)), miny: Math.min(...L.map(l => l.y)), maxy: Math.max(...L.map(l => l.y + l.h)) };
  }
  const CORE_TAG = /^(body|hair|eye|lip|face)|_(rider|vehicle)$/;
  const coreBoxes = new Map();
  function coreBox(pose) {
    const key = JSON.stringify([pose.char, pose.motion, pose.items, pose.hair, pose.hairMode, pose.raw ? 1 : 0]);
    if (coreBoxes.has(key)) return coreBoxes.get(key);
    let b = null;
    const dirs = (S.index && S.index.dir_order) || [pose.dir];
    for (const dir of dirs.includes(pose.dir) ? dirs : [...dirs, pose.dir]) {
      const all = compose(Object.assign({}, pose, { dir }), 0), core = all.filter(l => CORE_TAG.test(l.tag));
      const d = bounds(core.length ? core : all); if (!d) continue;
      b = b ? { minx: Math.min(b.minx, d.minx), maxx: Math.max(b.maxx, d.maxx), miny: Math.min(b.miny, d.miny), maxy: Math.max(b.maxy, d.maxy) } : d;
    }
    const ids = animIds(pose);
    if (ids.every(a => S.anims[a]) && texIds(ids).every(t => S.texs[t] !== undefined)) {
      if (coreBoxes.size > 200) coreBoxes.clear();
      coreBoxes.set(key, b);
    }
    return b;
  }
  function centeredAnchor(pose, w, h) {
    const b = coreBox(pose);
    if (!b) return [w >> 1, h - 40];
    return [(w >> 1) - ((b.minx + b.maxx) >> 1), (h >> 1) - ((b.miny + b.maxy) >> 1)];
  }
  function coreCenter(pose) {
    const b = coreBox(pose);
    return b ? [(b.minx + b.maxx) >> 1, (b.miny + b.maxy) >> 1] : [0, -40];
  }
  function drawLayers(ctx, layers, ax, ay) {
    for (const L of layers) {
      ctx.save();
      if (L.alpha !== undefined && L.alpha < 1) ctx.globalAlpha = L.alpha;
      let img = L.img;
      if (L.blend === 1) { ctx.globalCompositeOperation = 'lighter'; img = lumImage(L.tex); }
      const x = ax + L.x, y = ay + L.y;
      if (L.rot) {
        const r = L.rot; ctx.translate(ax + r.px, ay + r.py); if (L.flip) ctx.scale(-1, 1);
        ctx.rotate(r.deg * Math.PI / 180); ctx.scale(r.scx, r.scy); ctx.drawImage(img, L.sx, L.sy, r.fw, r.fh, -r.cx, -r.cy, r.fw, r.fh);
      }
      else if (L.flip) { ctx.translate(x + L.w, y); ctx.scale(-1, 1); ctx.drawImage(img, L.sx, L.sy, L.w, L.h, 0, 0, L.w, L.h); }
      else ctx.drawImage(img, L.sx, L.sy, L.w, L.h, x, y, L.w, L.h);
      ctx.restore();
    }
  }
  function render(canvas, pose, t, opts = {}) {
    const ctx = canvas.getContext('2d'); const sc = opts.scale || 1;
    const w = canvas.width / sc, h = canvas.height / sc;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    let bg = opts.bg;
    if (!bg && canvas.isConnected) { const c = getComputedStyle(canvas).backgroundColor; if (c && !/rgba\(.*,\s*0\)|transparent/.test(c)) bg = c; }
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.imageSmoothingEnabled = false; ctx.scale(sc, sc);
    const [ax, ay] = opts.anchor || centeredAnchor(pose, w, h);
    const u = opts.under;
    if (u && u.naturalWidth) {
      const [cx, cy] = coreCenter(pose), [ox, oy] = opts.underOff || [0, 0];
      ctx.drawImage(u, Math.round(ax + cx + ox - u.naturalWidth / 2), Math.round(ay + cy + oy - u.naturalHeight / 2));
    }
    drawLayers(ctx, compose(pose, t), ax, ay);
    return [ax, ay];
  }

  function iconSheet(ci, kind, id) {
    const c = S.chars[ci]; if (!c) return null;
    if (kind === 'i' && c.altIcons && c.altIcons[id]) return c.altIcons[id];
    return sheetCell(c.iconMap, String(ci), kind, id);
  }
  async function mergeBundle(ci, base) {
    base = base.replace(/\/?$/, '/');
    if (S.alt && S.alt !== base) dropBundle();
    S.alt = base;
    const c = await loadChar(ci);
    if (c.altFrom === base) return [...c.items, ...c.pairItems].filter(it => it.alt).map(it => it.id);
    const first = S.altExtras === undefined;
    const [b, ext_, cd, tl, hd, gm] = await Promise.all([getJSON(base + 'chars/' + ci + '.json'), first ? getJSON(base + 'extras.json').catch(() => null) : null,
                                                 first ? getJSON(base + 'costumedye.json').catch(() => null) : null,
                                                 first ? getJSON(base + 'transforms.json').catch(() => null) : null,
                                                 first ? getJSON(base + 'hairdye.json').catch(() => null) : null,
                                                 first ? getJSON(base + 'icons/g/map.json').catch(() => null) : null]);
    if (first) {
      S.altGame = gm && gm.g ? gm : null;
      S.altExtras = ext_ || {};
      S.altTlist = tl && tl.items ? tl : null;
      for (const it of (S.altTlist ? S.altTlist.items : [])) for (const a of it.anims || []) S.altAnims.add(+a);
      mergeAltTransforms();
      for (const key of ['transforms', 'footprints']) for (const k in (S.altExtras[key] || {})) {
        if (!S.extras[key]) S.extras[key] = {};
        if (!(k in S.extras[key])) { S.extras[key][k] = S.altExtras[key][k]; S.altKeys.push([key, k]); }
        const t = S.altExtras[key][k];
        for (const a of typeof t === 'object' ? [t.anim, t.effect, t.bald, t.under, t.deco, t.deco_under].concat(t.alt || []) : [t]) if (a > 0) S.altAnims.add(+a);
      }
      for (const k in ((cd && cd.items) || {})) if (!(k in S.cdye.items)) { S.cdye.items[k] = cd.items[k]; S.altKeys.push(['cdye', k]); }
      for (const t of (cd && cd.tex) || []) if (!S.dyeTex.has(t)) { S.dyeTex.add(t); S.altKeys.push(['dyeTex', t]); }
      for (const k in ((hd && hd.styles) || {})) if (!(k in S.dye.styles)) { S.dye.styles[k] = hd.styles[k]; S.altKeys.push(['hdye', k]); }
      for (const t of (hd && hd.tex) || []) if (!S.dyeTex.has(t)) { S.dyeTex.add(t); S.altKeys.push(['dyeTex', t]); }
    }
    const m = b.iconMap || { i: {}, stamp: 0 }, per = S.index.icon.per_sheet, cols = S.index.icon.cols, size = S.index.icon.size;
    c.altIcons = c.altIcons || {};
    const ids = [];
    for (const it of b.items || []) {
      if (c.byId[it.id]) continue;
      it.alt = true; c.byId[it.id] = it; ids.push(it.id);
      if (it.pair) c.pairItems.push(it); else { it.index = c.items.length; it.name = shownName(it.name); c.items.push(it); }
      for (const a of it.anims || []) S.altAnims.add(+a);
      const k = m.i[String(it.id)];
      if (k !== undefined) c.altIcons[it.id] = { url: base + 'icons/' + ci + '/i' + Math.floor(k / per) + ext() + '?v=' + (m.stamp || 0), x: (k % per % cols) * size, y: Math.floor(k % per / cols) * size, w: size, h: size };
    }
    for (const h of b.hair || []) {
      if (c.hairById[h.id]) continue;
      const x = Object.assign({}, h, { alt: true, index: c.hair.length }); c.hair.push(x); c.hairById[h.id] = x;
      for (const a of h.anims || []) S.altAnims.add(+a);
    }
    c.altFrom = base;
    return ids;
  }
  function dropBundle() {
    for (const c of Object.values(S.chars)) {
      if (!c.altFrom) continue;
      c.items = c.items.filter(it => !it.alt); c.pairItems = c.pairItems.filter(it => !it.alt); indexItems(c);
      if (c.hair.some(h => h.alt)) { c.hair = c.hair.filter(h => !h.alt); c.hairById = {}; c.hair.forEach((h, i) => { h.index = i; c.hairById[h.id] = h; }); }
      delete c.altIcons; delete c.altFrom;
    }
    for (const [key, k] of S.altKeys) {
      if (key === 'cdye') delete S.cdye.items[k];
      else if (key === 'hdye') delete S.dye.styles[k];
      else if (key === 'dyeTex') S.dyeTex.delete(k);
      else if (S.extras && S.extras[key]) delete S.extras[key][k];
    }
    for (const a of S.altAnims) { delete S.anims[a]; delete S.pending['anim' + a]; }
    for (const t of S.altTexs) { delete S.texs[t]; delete S.pending['tex' + t]; }
    if (S.tlist && S.tlist.items.some(it => it.alt)) {
      S.tlist.items = S.tlist.items.filter(it => !it.alt); S.tlist.byId = {}; S.tlist.items.forEach((it, i) => { it.index = i; S.tlist.byId[it.id] = it; });
    }
    S.altKeys = []; S.altAnims = new Set(); S.altTexs = new Set(); S.alt = ''; delete S.altExtras; delete S.altTlist; delete S.altGame;
  }
  function mergeAltTransforms() {
    const t = S.tlist, a = S.altTlist; if (!t || !a) return;
    for (const it of a.items) {
      if (t.byId[it.id]) continue;
      const x = Object.assign({}, it, { alt: true, slot: 'transform', index: t.items.length, name: shownName(it.name) }); t.items.push(x); t.byId[it.id] = x;
    }
  }
  function sheetCell(map, dir, kind, id, base = S.base) {
    const m = map && map[kind]; const index = m ? m[id] : undefined;
    if (index === undefined) return null;
    const per = S.index.icon.per_sheet, cols = S.index.icon.cols, cell = kind === 'h' ? S.index.icon.hair : [S.index.icon.size, S.index.icon.size];
    const k = Math.floor(index / per), i = index % per;
    return { url: base + 'icons/' + dir + '/' + kind + k + ext() + '?v=' + (map.stamp || 0), x: (i % cols) * cell[0], y: Math.floor(i / cols) * cell[1], w: cell[0], h: cell[1] };
  }
  async function loadTransforms() {
    if (S.tlist) return S.tlist;
    return once('tlist', async () => {
      const [t, map] = await Promise.all([getJSON(S.base + 'transforms.json' + v()), getJSON(S.base + 'icons/t/map.json' + v()).catch(() => null)]);
      t.iconMap = map || { i: {}, stamp: 0 };
      t.byId = {}; t.items.forEach((it, i) => { it.index = i; it.slot = 'transform'; it.name = shownName(it.name); t.byId[it.id] = it; });
      S.tlist = t; mergeAltTransforms(); return t;
    });
  }
  function transformIcon(id) {
    const it = S.tlist && S.tlist.byId[id];
    if (it && it.alt && S.altTlist) return sheetCell(S.altTlist.iconMap, 't', 'i', id, S.alt);
    return S.tlist ? sheetCell(S.tlist.iconMap, 't', 'i', id) : null;
  }
  function tdbCell(id) {
    const m = S.tdbSheet, c = m && m.d && m.d[id];
    if (c) return { url: S.base + 'icons/d/d' + c[0] + ext() + '?v=' + (m.stamp || 0), x: (c[1] % m.cols) * m.cell, y: Math.floor(c[1] / m.cols) * m.cell, w: m.cell, h: m.cell };
    const g = S.altGame, e = g && S.alt && g.g[id]; if (!e) return null;
    return { url: S.alt + 'icons/g/g' + e[0] + ext() + '?v=' + (g.stamp || 0), x: (e[1] % g.cols) * g.cell, y: Math.floor(e[1] / g.cols) * g.cell, w: g.cell, h: g.cell };
  }
  async function hairIcon(ci, sid, dye = 0) {
    const pose = { char: ci, motion: 0, dir: 10, hair: sid, dye, items: [], hairMode: 'all', lookOff: !!(S.index.chars[ci].look || {}).head }; await prepare(pose);
    const layers = compose(pose, 0); if (!layers.some(l => l.tag === 'hair')) return null;
    const body = layers.filter(l => l.tag !== 'hair'); const top = Math.min(...(body.length ? body : layers).map(l => l.y)) - 12;
    const [w, h] = S.index.icon.hair, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    drawLayers(cv.getContext('2d'), layers.filter(l => !(l.y + l.h < top || l.y > top + h)), w >> 1, -top); return cv;
  }

  function trimCanvas(cv) {
    const g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return cv;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, -x0, -y0); return o;
  }
  const shaftCache = new Map();
  function shaftLayer(c, ix, motion, dir, t) {
    const wb = c.weapon_body && c.weapon_body['12']; if (!wb || wb === 65535 || wb === ix.body) return null;
    const A = S.anims[wb], B = S.anims[ix.body]; if (!A || !B || !dirData(A, motion, dir) || !dirData(B, motion, dir)) return null;
    const la = animLayers(A, motion, dir, t, {}, {}, true).map(l => Object.assign(l, { tag: '' }));
    const lb = animLayers(B, motion, dir, t, {}, {}, true).map(l => Object.assign(l, { tag: '' }));
    if (!la.length || !lb.length) return null;
    const sig = l => [l.tex && l.tex.id, l.sx, l.sy, l.w, l.h, l.x, l.y, l.flip ? 1 : 0, l.rot ? JSON.stringify(l.rot) : ''].join(',');
    const key = wb + '|' + la.map(sig).join(';') + '|' + lb.map(sig).join(';');
    if (shaftCache.has(key)) { const hit = shaftCache.get(key); return hit && Object.assign({}, hit); }
    const made = shaftDiff(la, lb);
    if (shaftCache.size > 400) shaftCache.clear();
    shaftCache.set(key, made);
    return made && Object.assign({}, made);
  }
  function shaftDiff(la, lb) {
    const b = bounds(la.concat(lb)), w = Math.max(1, b.maxx - b.minx), h = Math.max(1, b.maxy - b.miny);
    const ca = document.createElement('canvas'), cb = document.createElement('canvas'); ca.width = cb.width = w; ca.height = cb.height = h;
    drawLayers(ca.getContext('2d'), la, -b.minx, -b.miny); drawLayers(cb.getContext('2d'), lb, -b.minx, -b.miny);
    const ga = ca.getContext('2d'), da = ga.getImageData(0, 0, w, h), p = da.data, q = cb.getContext('2d').getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 0; i < p.length; i += 4) {
      const same = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]), Math.abs(p[i + 3] - q[i + 3])) <= 8;
      if (same || !p[i + 3]) p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0; else n++;
    }
    if (!n) return null;
    ga.putImageData(da, 0, 0);
    return { img: ca, sx: 0, sy: 0, w, h, x: b.minx, y: b.miny, flip: false, layer: 0, ei: -1, blend: 0, alpha: 1, tag: '' };
  }
  async function itemIcon(ci, iid) {
    const c = await loadChar(ci); const it = c.byId[iid] || (S.tlist && S.tlist.byId[iid]); if (!it) return null;
    const tc = S.extras.transforms[iid];
    if (tc && tc.costume && (!tc.hair_baked || tc.hat) && it.slot === 'costume') {
      const pose = { char: ci, motion: 0, dir: 10, hair: S.index.chars[ci].default_hair, items: [iid], hairMode: 'all', lookOff: !!tc.hat }; await prepare(pose);
      const L = compose(pose, 0); if (L.length) {
        const b = bounds(L.map(l => Object.assign(l, { tag: '' }))), cv = document.createElement('canvas');
        cv.width = Math.max(1, b.maxx - b.minx); cv.height = Math.max(1, b.maxy - b.miny); drawLayers(cv.getContext('2d'), L, -b.minx, -b.miny); return trimCanvas(cv);
      }
    }
    await Promise.all(it.anims.map(loadAnim)); await Promise.all(texIds(it.anims).map(loadTex));
    const ix = S.index.chars[ci], wb = it.slot === 'weapon' && c.weapon_body && c.weapon_body['12'];
    const shaft = wb && wb !== 65535 && wb !== ix.body;
    if (shaft) { await Promise.all([wb, ix.body].map(loadAnim)); await Promise.all(texIds([wb, ix.body]).map(loadTex)); }
    const tr = S.extras.transforms[iid], want = [...(tr && tr.motions[0] !== undefined ? [tr.motions[0]] : []), 0, 1, 14];
    for (const a of it.anims) for (const m of motionsOf(S.anims[a])) if (!want.includes(m)) want.push(m);
    const draw = layers => {
      const b = bounds(layers.map(l => Object.assign(l, { tag: '' }))), cv = document.createElement('canvas');
      cv.width = Math.max(1, b.maxx - b.minx); cv.height = Math.max(1, b.maxy - b.miny);
      drawLayers(cv.getContext('2d'), layers, -b.minx, -b.miny);
      return trimCanvas(cv);
    };
    const visible = cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 24) n++; return n; };
    for (const m0 of want) {
      let best = null;
      for (const dv of [10, 2, 12, 8]) {
        const attach = {}; let layers = [], pose = null;
        for (const [k, a] of it.anims.entries()) {
          const A = S.anims[a]; if (!A) continue; const m = it.fxm ? resolveMotion(A, it.fxm[k], 'any') : resolveMotion(A, m0, ...want); if (m === null) continue;
          const dd = dirData(A, m, dv), ts = dd ? dd.e.flat().filter(k => k[0] === 0).map(k => k[1]) : [];
          const t = ts.length ? Math.min(...ts) : 0; if (!pose) pose = [m, t];
          const got = animLayers(A, m, dv, t, attach, attach, true);
          if (WEAPON_BEAM.has(+a)) layers.unshift(...got); else layers.push(...got);
        }
        if (!layers.length) continue;
        if (shaft) { const sl = shaftLayer(c, ix, pose[0], dv, pose[1]); if (sl) layers.unshift(sl); }
        const cv = draw(layers);
        if (it.slot !== 'sub') return cv;
        const n = visible(cv); if (!best || n > best[0]) best = [n, cv];
      }
      if (best) return best[1];
    }
    return null;
  }

  return { S, setBase, setSign, pass, bust, getJSON, baseDyes, customRamp, partRamp, q565, load, loadChar, loadAnim, loadTex, mergeBundle, dropBundle, prepare, plan, compose, render, drawLayers, centeredAnchor, coreCenter, bounds,
           maxDuration, frameTimes, faceAnims, faceDyes, iconSheet, itemIcon, hairIcon, dyes, costumeDyes, loadTransforms, transformIcon, tdbCell, resolveMotion, motionsOf,
           charName, FOOT_STEP, lookItems, headLookFits };
})();
