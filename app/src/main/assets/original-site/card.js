/* 파티 카드 굽기 — 디지몬 진화 트리 (비공식 팬 사이트)

   고른 여섯 마리(주력 3 · 보조 3)와 테이머 이름을 한 장의 PNG 로 굽는다.
   app.js 는 화면(고르는 칸·미리보기)만 맡고, 실제 그림은 전부 여기서 그린다.
   화면에 보이는 미리보기도 이 함수가 그린 캔버스 그대로다 — 미리보기와 저장본이
   따로 놀지 않게 하려고 DOM 으로 흉내 내지 않고 같은 코드를 두 번 돌린다.

   색은 styles.css 의 :root 토큰을 실행 중에 읽어 온다. 팔레트를 고치면
   카드도 따라 바뀐다 (여기에 hex 를 두 벌 적어 두면 반드시 어긋난다). */
window.DigiCard = (() => {
  'use strict';

  /* 판 크기 — 4:5 는 그대로, 9:16 은 같은 판을 줄여 가운데 얹는다 (아래 png 참고) */
  const W = 1080;
  const H = 1350;
  const PAD = 72;

  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, "Malgun Gothic", sans-serif';
  const f = (size, weight = 500) => `${weight} ${size}px ${FONT}`;

  /* ── 색 ──
     getPropertyValue 는 :root 에 적힌 그대로(hex)를 준다. 캔버스가 못 읽는 표기가
     섞여 들어올 때를 대비해 1×1 캔버스에 한 번 칠해 보고 rgb 로 확정한다. */
  let probe = null;
  function rgb(v) {
    if (!probe) probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    try {
      probe.fillStyle = '#000';
      probe.fillStyle = v;
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      return `rgb(${d[0]} ${d[1]} ${d[2]})`;
    } catch { return '#888'; }
  }
  const tokenCache = new Map();
  function token(name) {
    if (tokenCache.has(name)) return tokenCache.get(name);
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const v = rgb(raw || '#888');
    tokenCache.set(name, v);
    return v;
  }
  /* app.js 가 넘겨주는 색은 'var(--g3)' 꼴이다 — 껍데기를 벗겨 토큰으로 읽는다 */
  function colorOf(v, fallback = '--a-unknown') {
    if (!v) return token(fallback);
    const m = /^var\(\s*(--[\w-]+)\s*\)$/.exec(String(v).trim());
    return m ? token(m[1]) : rgb(v);
  }
  /* 세대색 위에 얹는 옅은 바탕 — 색마다 따로 알파를 섞기보다 그릴 때 alpha 를 준다 */
  const withAlpha = (ctx, a, fn) => { const o = ctx.globalAlpha; ctx.globalAlpha = a; fn(); ctx.globalAlpha = o; };

  /* ── 글자 유틸 ── */
  function ellip(ctx, text, max) {
    const s = String(text ?? '');
    if (ctx.measureText(s).width <= max) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(`${s.slice(0, mid)}…`).width <= max) lo = mid; else hi = mid - 1;
    }
    return `${s.slice(0, lo)}…`;
  }
  /* 이름은 두 줄까지 흘린다. 영문은 낱말로, 한글·일본어는 글자로 끊는다
     (일본어에 공백이 없어 낱말로만 끊으면 한 줄이 통째로 넘쳐 흘렀다) */
  function wrap(ctx, text, max, lines = 2) {
    const s = String(text ?? '').trim();
    if (!s) return [''];
    if (ctx.measureText(s).width <= max) return [s];
    const out = [];
    let cur = '';
    const words = s.includes(' ') ? s.split(/\s+/) : [...s];
    const glue = s.includes(' ') ? ' ' : '';
    for (const w of words) {
      const next = cur ? cur + glue + w : w;
      if (ctx.measureText(next).width <= max || !cur) { cur = next; continue; }
      out.push(cur); cur = w;
      if (out.length === lines - 1) break;
    }
    out.push(cur);
    const rest = words.slice(out.join(glue).split(glue).length).join(glue);
    if (rest) out[out.length - 1] = `${out[out.length - 1]}${glue}${rest}`;
    if (out.length > lines) out.length = lines;
    out[out.length - 1] = ellip(ctx, out[out.length - 1], max);
    return out;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  /* ── 그림 불러오기 ──
     도트는 16×16 네 컷 움짤 webp 다. 캔버스에 얹으면 첫 컷만 남는다(그래도 된다).
     같은 그림을 여섯 칸이 나눠 쓰는 일이 잦아 한 번 받은 것은 들고 있는다. */
  const imgCache = new Map();
  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);   // 빠진 그림 한 장 때문에 카드 전체를 접지는 않는다
      im.src = src;
    });
    imgCache.set(src, p);
    return p;
  }
  /* ── 움짤의 컷 뜯기 ──
     도트는 16×16 짜리 네 컷 움짤이다. <img> 로는 흐르는 것을 볼 수만 있고 한 컷을
     집어낼 수 없어, ImageDecoder(WebCodecs)로 컷을 하나씩 꺼낸다.
     이 API 가 없는 브라우저에서는 null 을 돌려주고 카드는 첫 컷으로 멈춘 채 그려진다. */
  const FRAME_MS = 200;                 // 460장 모두 컷당 200ms 로 같다 (재어 보고 박았다)
  const frameCache = new Map();
  function loadFrames(src) {
    if (!src || !/\/dot\//.test(src)) return Promise.resolve(null);   // 원화(DLC)는 움직이지 않는다
    if (frameCache.has(src)) return frameCache.get(src);
    const p = (async () => {
      try {
        if (typeof ImageDecoder === 'undefined') return null;
        if (!(await ImageDecoder.isTypeSupported('image/webp'))) return null;
        const buf = await (await fetch(src)).arrayBuffer();
        const dec = new ImageDecoder({ data: buf, type: 'image/webp' });
        await dec.tracks.ready;
        const t = dec.tracks.selectedTrack;
        if (!t || !t.animated || t.frameCount < 2) { dec.close(); return null; }
        await dec.completed;
        const out = [];
        for (let i = 0; i < t.frameCount; i++) {
          const r = await dec.decode({ frameIndex: i });
          /* VideoFrame 은 close 하면 못 쓴다 — 캔버스에 얹을 수 있는 것으로 옮겨 둔다 */
          out.push(await createImageBitmap(r.image));
          r.image.close();
        }
        dec.close();
        return out;
      } catch { return null; }        // 못 뜯으면 멈춘 카드로 간다 — 카드 자체는 나와야 한다
    })();
    frameCache.set(src, p);
    return p;
  }

  /* 카드가 가진 컷 수. 한 마리라도 움짤이면 그 수만큼 돈다. */
  function frameCount(data) {
    const all = [...(data.main || []), ...(data.sub || [])].filter(Boolean);
    return all.reduce((n, m) => Math.max(n, (m._frames || []).length || 1), 1);
  }

  /* 카드가 쓰는 그림을 미리 다 받아 둔다 — 그리는 도중에 비동기로 기다리면
     캔버스에 반쯤 그린 상태가 한 번 스쳐 보인다 */
  /* ── 카드 바탕 그림 ──
     갖춰 둔 여덟 장 가운데 하나, 또는 쓰는 이가 올린 그림 한 장. 컷마다 다시 쓰므로 한 번
     받아 두고, 받아 오기 전에 그리면 첫 컷만 바탕 없이 나가기 때문에 도트와 함께
     preload 에서 기다린다.
     그림은 어느 판 크기에도 cover 로 채운다. 키아트 둘은 원화 그대로라 비율에 따라
     잘리는 자리가 다르지만, 뒤에 더한 여섯 장은 1080×1920 — 9:16 과 똑같은 비율로
     구워 두었다. 그래서 9:16 은 딱 맞고 4:5 는 위아래만 잘리며 좌우는 잘리지 않는다.
     로고와 사람은 4:5 로 남는 띠 안에 앉혀 두어 어느 비율에서도 온전하다. */
  const BGS = {
    none: null,
    keyart: '/images/card-bg/keyart.webp',      // 키아트 #1
    heroes: '/images/card-bg/heroes.webp',      // 키아트 #2 (같은 그림의 왼쪽 인물)
    logo: '/images/card-bg/logo.webp',          // 로고 #1 DIGITALMONSTER
    logo2: '/images/card-bg/logo2.webp',        // 로고 #2 DIGIMON STORY TIME STRANGER
    temple: '/images/card-bg/temple.webp',      // 시작의 신전
    palace: '/images/card-bg/palace.webp',      // 수호자의 궁전
    dan: '/images/card-bg/dan.webp',            // 유키 단
    kanan: '/images/card-bg/kanan.webp',        // 유키 카난
    upload: null,                               // 올린 그림 — 주소는 data.bgSrc 로 온다
  };
  const BG_DEFAULT = 'keyart';
  const BG_ALPHA = 0.3;
  const bgKey = (d) => (d && Object.prototype.hasOwnProperty.call(BGS, d.bg) ? d.bg : BG_DEFAULT);
  let bgNow = null;                       // 지금 그릴 그림 (ground 가 읽는다)
  const bgCache = new Map();
  function loadBg(key, custom) {
    const src = key === 'upload' ? (custom || null) : BGS[key];
    if (!src) return Promise.resolve(null);
    /* 올린 그림은 마지막 한 장만 들고 있는다 — 여러 장 갈아 끼우면 통째로 쌓인다 */
    if (key === 'upload') {
      for (const k of [...bgCache.keys()]) if (k !== src && k.startsWith('data:')) bgCache.delete(k);
    }
    if (!bgCache.has(src)) {
      bgCache.set(src, new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => res(null);      // 못 받으면 그냥 바탕 없이 그린다
        im.src = src;
      }));
    }
    return bgCache.get(src);
  }

  async function preload(data) {
    const all = [...(data.main || []), ...(data.sub || [])].filter(Boolean);
    const [bg, imgs, frames] = await Promise.all([
      loadBg(bgKey(data), data.bgSrc),
      Promise.all(all.map((m) => loadImage(m.src))),
      Promise.all(all.map((m) => loadFrames(m.src))),
    ]);
    bgNow = bg;
    all.forEach((m, i) => { m._img = imgs[i]; m._frames = frames[i]; });
    try {
      await Promise.all([400, 500, 650, 750, 800].map((w) => document.fonts.load(`${w} 40px "Pretendard Variable"`)));
      await document.fonts.ready;
    } catch { /* 폰트를 못 받아도 기본 글꼴로 그린다 */ }
  }

  /* ── 바탕 ──
     사이트와 같은 밤하늘. 위쪽만 살짝 밝혀 글자가 앉을 자리를 만들고,
     배경 회로 무늬(--trace)를 아주 옅게 깔아 민 화면처럼 보이지 않게 한다. */
  function ground(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, w * 0.35, h);
    g.addColorStop(0, token('--surface'));
    g.addColorStop(0.55, token('--bg'));
    g.addColorStop(1, token('--bg'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    /* 바탕 그림 — 격자·어둠막보다 아래에 깔아야 그 위의 글씨와 칩이 안 죽는다.
       가로 그림이라 세로 카드에는 cover 로 채우고 가운데를 쓴다. */
    const bg = bgNow;
    if (bg && bg.complete && bg.naturalWidth) {
      const sc = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      const dw = bg.naturalWidth * sc, dh = bg.naturalHeight * sc;
      withAlpha(ctx, BG_ALPHA, () => ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh));
    }

    ctx.strokeStyle = token('--trace');
    ctx.lineWidth = 2;
    withAlpha(ctx, 0.55, () => {
      const step = 90;
      ctx.beginPath();
      for (let x = step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
    });
    /* 격자 교차점 몇 군데만 점을 찍는다 — 전부 찍으면 무늬가 앞으로 튀어나온다 */
    ctx.fillStyle = token('--trace-node');
    withAlpha(ctx, 0.9, () => {
      for (let x = 90, i = 0; x < w; x += 90) {
        for (let y = 90; y < h; y += 90, i++) {
          if (i % 7) continue;
          ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    /* 위쪽에서 아래로 어둠을 덧씌워 아래 절반의 무늬를 가라앉힌다 */
    const veil = ctx.createLinearGradient(0, h * 0.15, 0, h);
    veil.addColorStop(0, 'rgb(6 11 26 / 0)');
    veil.addColorStop(1, 'rgb(6 11 26 / 0.75)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, w, h);
  }

  /* ── 디지몬 한 칸 ──
     도트는 16×16 이라 그대로 늘리면 뭉갠 것처럼 흐려진다. 스무딩을 끄고
     정수배로 키워 픽셀 모서리를 살린다. 도트가 없는 DLC 16마리는 원화가 오는데,
     그건 640×640 사진이므로 스무딩을 도로 켜서 줄인다. */
  function pixelArt(ctx, im, x, y, frame, lg) {
    if (!im) return;
    const cx = x + frame / 2;
    const cy = y + frame / 2;
    /* <img> 는 naturalWidth, 움짤에서 뜯어낸 컷(ImageBitmap)은 width 로 크기를 말한다 */
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;

    if (iw <= 64) {
      const box = frame - (lg ? 56 : 40);
      const k = Math.max(1, Math.floor(box / iw));   // 16 → 정수배라야 모서리가 산다
      const w = iw * k;
      const h = ih * k;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
      ctx.restore();
      return;
    }

    /* 도트가 없는 DLC 16마리는 원화로 대신하는데, 그건 흰 바탕이 붙은 640×640 사진이다.
       그대로 얹으면 밤하늘 위에 흰 정사각이 하나 튀어나온다. 둥글게 잘라 넣고
       바탕색을 옅게 덮어 옆 칸의 도트와 같은 자리에 있어 보이게 한다. */
    const pad = lg ? 20 : 14;
    const box = frame - pad * 2;
    const s = box / Math.max(iw, ih);
    const w = iw * s;
    const h = ih * s;
    ctx.save();
    roundRect(ctx, x + pad, y + pad, box, box, lg ? 18 : 14);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = token('--bg');
    withAlpha(ctx, 0.32, () => ctx.fillRect(x + pad, y + pad, box, box));
    ctx.restore();
  }

  /* 세대·속성 두 쪽으로 갈린 알약. 왼쪽이 세대, 오른쪽이 속성이다.
     보조 칸은 자리가 좁아 글자를 한 단계씩 줄여 두 알약을 다 넣는다 (fitChipFont). */
  const chipPad = (fs) => Math.round(fs * 0.57);

  /* 세 칸이 같은 크기로 읽히도록, 그 줄에서 가장 긴 조합에 글자를 맞춘다.
     칸마다 따로 줄이면 크기가 들쭉날쭉해 한 줄로 안 읽힌다. */
  function fitChipFont(ctx, mons, maxW, base, min) {
    const list = (mons || []).filter(Boolean);
    if (!list.length) return base;
    for (let fs = base; fs > min; fs--) {
      ctx.font = f(fs, 650);
      const pad = chipPad(fs);
      const fits = list.every((m) => ctx.measureText(m.gen || '').width
        + ctx.measureText(m.attr || '').width + pad * 4 + 8 <= maxW);
      if (fits) return fs;
    }
    return min;
  }

  function chips(ctx, m, cx, y, size, maxW, fs) {
    const lg = size === 'lg';
    const cf = fs || (lg ? 26 : 21);
    const padX = chipPad(cf);
    const h = Math.round(cf * 1.62);
    const gap = 8;
    ctx.font = f(cf, 650);
    /* 두 알약의 폭은 저마다 다르다 — 칸을 절반씩 나눠 주면 「초궁극Ⅱ」처럼 긴 쪽만
       애먼 데서 잘린다. 둘을 합쳐 칸에 들어가는지는 fitChipFont 가 이미 봐 두었으므로,
       여기서는 한 알약이 칸을 통째로 넘는 극단만 막는다. */
    const room = Math.max(36, maxW - padX * 2);
    const gLab = ellip(ctx, m.gen || '', room);
    const aLab = ellip(ctx, m.attr || '', room);
    const gW = gLab ? ctx.measureText(gLab).width + padX * 2 : 0;
    const aW = aLab ? ctx.measureText(aLab).width + padX * 2 : 0;
    const total = gW + aW + (gW && aW ? gap : 0);
    let x = cx - total / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (const [lab, w, col] of [[gLab, gW, m.genColor], [aLab, aW, m.attrColor]]) {
      if (!lab) continue;
      const c = colorOf(col);
      ctx.fillStyle = c;
      withAlpha(ctx, 0.16, () => { roundRect(ctx, x, y, w, h, h / 2); ctx.fill(); });
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      withAlpha(ctx, 0.5, () => { roundRect(ctx, x, y, w, h, h / 2); ctx.stroke(); });
      ctx.fillStyle = c;
      ctx.fillText(lab, x + w / 2, y + h / 2 + 1);
      x += w + gap;
    }
    return h;
  }

  /* 지금 컷에서 이 디지몬이 보일 그림. 도트는 네 컷이라 돌려 가며 쓰고,
     원화(DLC)나 컷을 못 뜯은 경우에는 늘 같은 한 장이 온다. */
  function imgFor(m, fi) {
    if (!m) return null;
    const fr = m._frames;
    if (fr && fr.length) return fr[fi % fr.length];
    return m._img || null;
  }

  /* size: 'lg' 주력 · 'sm' 보조 */
  function slot(ctx, m, x, y, w, size, fi = 0, chipFs = 0) {
    const lg = size === 'lg';
    const frame = lg ? w : w;              // 칸은 정사각
    const accent = colorOf(m && m.genColor);
    const r = lg ? 28 : 22;

    /* 그림 칸 */
    ctx.fillStyle = token('--img-bg');
    roundRect(ctx, x, y, frame, frame, r);
    ctx.fill();
    ctx.strokeStyle = m ? accent : token('--line');
    ctx.lineWidth = m ? 3 : 2;
    withAlpha(ctx, m ? 0.55 : 0.8, () => { roundRect(ctx, x + 1, y + 1, frame - 2, frame - 2, r); ctx.stroke(); });

    if (!m) {
      /* 빈 칸 — 점선 자리표시. 여섯 칸을 다 채우지 않아도 카드 모양은 유지된다 */
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = token('--line-strong');
      ctx.lineWidth = 2;
      withAlpha(ctx, 0.7, () => { roundRect(ctx, x + 14, y + 14, frame - 28, frame - 28, r - 8); ctx.stroke(); });
      ctx.restore();
      ctx.fillStyle = token('--text-3');
      ctx.font = f(lg ? 46 : 34, 500);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x + frame / 2, y + frame / 2);
      return;
    }

    /* 세대색 후광 — 칸 아래쪽에서 옅게 올라온다 */
    ctx.save();
    roundRect(ctx, x, y, frame, frame, r);
    ctx.clip();
    const glow = ctx.createRadialGradient(x + frame / 2, y + frame * 0.72, 0, x + frame / 2, y + frame * 0.72, frame * 0.62);
    glow.addColorStop(0, accent);
    glow.addColorStop(1, 'rgb(0 0 0 / 0)');
    withAlpha(ctx, 0.2, () => { ctx.fillStyle = glow; ctx.fillRect(x, y, frame, frame); });
    pixelArt(ctx, imgFor(m, fi), x, y, frame, lg);
    ctx.restore();

    /* 도감 번호 — 칸 왼쪽 위 모서리 */
    ctx.font = f(lg ? 22 : 18, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = token('--text-3');
    ctx.fillText(`No.${String(m.no).padStart(3, '0')}`, x + 16, y + 14);

    /* 이름은 칸 바로 아래에서 시작하지만, 칩은 이름이 한 줄이든 두 줄이든 늘 같은 높이에 놓는다.
       한 줄짜리 옆에 두 줄짜리가 서면 칩이 층지고, 아래 보조 줄까지 그만큼 밀려나기 때문이다.
       (그래서 이 칸의 총 높이는 NAME_H 로 정해져 있다 — inner() 의 세로 계산이 이 값에 기댄다) */
    const gapN = lg ? 26 : 20;
    const lineH = lg ? 44 : 33;
    let ny = y + frame + gapN;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = f(lg ? 38 : 28, 750);
    ctx.fillStyle = token('--text');
    for (const line of wrap(ctx, m.name, frame + (lg ? 16 : 10), 2)) {
      ctx.fillText(line, x + frame / 2, ny);
      ny += lineH;
    }
    chips(ctx, m, x + frame / 2, y + frame + gapN + lineH * 2 + (lg ? 8 : 5), size, frame, chipFs);
  }

  /* ── 카드 한 장 (바탕을 뺀 알맹이) ──
     바탕과 나눠 둔 것은 9:16 때문이다. 그쪽은 바탕을 판 전체에 깔고 알맹이만
     가운데로 내려 그린다 — 줄여서 얹으면 둘레에 남는 띠가 액자처럼 보였다. */
  /* ── 여섯 칸의 자리 ──
     그리는 쪽과 「움직이는 네모」를 재는 쪽(animBox)이 같은 수를 봐야 해서 따로 뽑아 둔다.
     214 = 이름 두 줄 + 칩(164) + 라벨이 앉을 자리(50). slot() 이 칩을 고정 높이에 두므로
     이름이 짧든 길든 이 값 하나로 아래가 결정된다. */
  function layout() {
    const gapL = 46;
    const wL = (W - PAD * 2 - gapL * 2) / 3;
    const yL = 376;
    const gapS = 24;
    const wS = 190;                                   // 주력의 3분의 2 — 한눈에 곁딸린 자리로 읽힌다
    const sInset = (W - PAD * 2 - (wS * 3 + gapS * 2)) / 2;
    const ySecLab = yL + wL + 214;
    return { gapL, wL, yL, gapS, wS, sInset, ySecLab, yS: ySecLab + 32 };
  }

  function body(ctx, d, fi = 0) {
    /* 머리글 */
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = f(26, 800);
    ctx.fillStyle = colorOf('var(--accent)');
    ctx.save();
    /* letterSpacing 은 못 받는 브라우저가 있다 — 없으면 그냥 붙여 그린다 */
    try { ctx.letterSpacing = '4px'; } catch { /* noop */ }
    ctx.fillText(d.brand || 'MY DIGIMON PARTY', PAD, 100);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.font = f(24, 500);
    ctx.fillStyle = token('--text-3');
    ctx.fillText(d.site || '', W - PAD, 100);

    /* 테이머 */
    ctx.textAlign = 'left';
    ctx.font = f(24, 650);
    ctx.fillStyle = token('--text-3');
    ctx.fillText(d.tamerLabel || 'TAMER', PAD, 168);

    ctx.font = f(72, 800);
    ctx.fillStyle = token('--text');
    const tamer = ellip(ctx, d.tamer || '—', W - PAD * 2);
    ctx.fillText(tamer, PAD, 244);

    ctx.strokeStyle = token('--line-strong');
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD, 288); ctx.lineTo(W - PAD, 288); ctx.stroke();

    /* 주력 3 ·  보조 3
       세로 자리는 「이름이 두 줄로 흐르는 최악의 경우」를 재서 잡았다. 이름이 길어지면
       칩이 아래로 밀리는데, 그때도 보조 줄의 칩이 꼬리말 선(H-112)을 넘지 않아야 한다.
       주력 두 줄 + 보조 두 줄이 겹쳐 와도 30px 남는다. */
    const L = layout();
    ctx.textAlign = 'left';
    ctx.font = f(26, 750);
    ctx.fillStyle = colorOf('var(--accent)');
    ctx.fillText(d.mainLabel || '주력', PAD, 344);

    const mainFs = fitChipFont(ctx, d.main, L.wL, 26, 17);
    for (let i = 0; i < 3; i++) slot(ctx, (d.main || [])[i], PAD + (L.wL + L.gapL) * i, L.yL, L.wL, 'lg', fi, mainFs);

    ctx.textAlign = 'left';
    ctx.font = f(26, 750);
    ctx.fillStyle = token('--text-2');
    ctx.fillText(d.subLabel || '보조', PAD, L.ySecLab);

    const subFs = fitChipFont(ctx, d.sub, L.wS, 21, 13);
    for (let i = 0; i < 3; i++) slot(ctx, (d.sub || [])[i], PAD + L.sInset + (L.wS + L.gapS) * i, L.yS, L.wS, 'sm', fi, subFs);

    /* 꼬리말 — 바닥에서 재어 올린다. 위쪽이 조금 늘어도 여기는 안 흔들린다 */
    ctx.strokeStyle = token('--line');
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD, H - 112); ctx.lineTo(W - PAD, H - 112); ctx.stroke();

    /* 주소는 머리글 오른쪽에 한 번이면 된다 — 꼬리말에 또 적으면 같은 줄이 두 번 읽힌다 */
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = f(24, 500);
    ctx.fillStyle = token('--text-3');
    ctx.fillText(d.footer || '', PAD, H - 68);
  }

  /* 캔버스 하나에 다 그린다. 미리보기도 저장본도 이 함수를 부른다. */
  function draw(ctx, d, fi = 0) { ground(ctx, W, H); body(ctx, d, fi); }

  /* ── 굽기 ──
     9:16 도 알맹이의 배치는 4:5 와 똑같다. 레이아웃을 두 벌 관리하면
     한쪽만 고치고 잊어버리기 때문이다. 다른 것은 바탕의 크기와 알맹이가 앉는 높이뿐인데,
     위아래로 남는 285px 은 스토리에서 앱 UI 가 덮는 자리라 오히려 안전한 여백이 된다. */
  const SIZES = {
    '4:5': { w: 1080, h: 1350 },
    '9:16': { w: 1080, h: 1920 },
  };
  function paint(canvas, d, size = '4:5', fi = 0) {
    const s = SIZES[size] || SIZES['4:5'];
    if (canvas.width !== s.w || canvas.height !== s.h) { canvas.width = s.w; canvas.height = s.h; }
    const ctx = canvas.getContext('2d');
    ground(ctx, s.w, s.h);
    if (s.h === H) { body(ctx, d, fi); return canvas; }
    ctx.save();
    ctx.translate(0, (s.h - H) / 2);
    body(ctx, d, fi);
    ctx.restore();
    return canvas;
  }

  /* 컷마다 바뀌는 네모 — 여섯 칸을 다 감싸는 한 칸이다.
     APNG 은 컷마다 네모 하나만 갈아 끼울 수 있어서, 흩어진 여섯을 하나로 묶는다.
     그래도 머리글·이름·꼬리말이 앉은 위쪽과 아래쪽은 첫 컷에 한 번만 담긴다. */
  function animBox(size = '4:5') {
    const s = SIZES[size] || SIZES['4:5'];
    const off = (s.h - H) / 2;
    const L = layout();
    const top = Math.floor(L.yL + off);
    const bottom = Math.ceil(L.yS + L.wS + off);
    return { x: PAD, y: top, w: W - PAD * 2, h: bottom - top };
  }

  const toBlob = (c) => new Promise((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
  });

  async function png(d, size = '4:5') {
    await preload(d);
    return toBlob(paint(document.createElement('canvas'), d, size, 0));
  }

  /* 컷마다 판을 굽는다. 첫 컷은 판 전체, 그 뒤는 바뀐 네모만 —
     파일이 컷 수만큼 그대로 불어나지 않게 한다. */
  async function eachFrame(d, size, n, take) {
    const box = animBox(size);
    const full = document.createElement('canvas');
    const part = document.createElement('canvas');
    part.width = box.w;
    part.height = box.h;
    const pctx = part.getContext('2d', { willReadFrequently: true });
    const out = [];
    for (let i = 0; i < n; i++) {
      paint(full, d, size, i);
      let src = full;
      if (i > 0) {
        pctx.clearRect(0, 0, box.w, box.h);
        pctx.drawImage(full, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
        src = part;
      }
      out.push(await take(src, i, box));
    }
    return out;
  }

  /* 움직이는 카드 (GIF).
     APNG 로도 만들어 봤지만 브라우저 밖에서 첫 컷만 보이는 뷰어가 많아 GIF 로 왔다.
     움직일 것이 하나도 없으면(원화뿐이거나 컷을 못 뜯었으면) 그냥 멈춘 그림을 준다. */
  async function gif(d, size = '4:5') {
    await preload(d);
    const n = frameCount(d);
    if (n < 2 || !window.GIFEnc) return png(d, size);
    const frames = await eachFrame(d, size, n, (src, i, box) => {
      const g = src.getContext('2d', { willReadFrequently: true });
      return {
        data: g.getImageData(0, 0, src.width, src.height).data,
        w: src.width, h: src.height,
        x: i === 0 ? 0 : box.x, y: i === 0 ? 0 : box.y,
        delayMs: FRAME_MS,
      };
    });
    const s = SIZES[size] || SIZES['4:5'];
    try {
      return window.GIFEnc.build(frames, { width: s.w, height: s.h });
    } catch {
      return png(d, size);            // 엮다 실패하면 멈춘 그림이라도 손에 쥐여 준다
    }
  }

  /* 이 브라우저에서 움짤을 만들 수 있는가 (버튼을 내밀지 말지 정한다) */
  const canAnimate = () => typeof ImageDecoder !== 'undefined' && !!window.GIFEnc;

  /* 파일 이름 — 이름에 파일명으로 못 쓰는 글자가 섞여 오면 걷어낸다.
     움짤은 .gif — 어디서든 움직이는 것이 확장자로도 분명해야 한다 */
  function fileName(d, size = '4:5', anim = false) {
    const raw = String(d.tamer || '').trim().replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '');
    const who = raw ? `-${raw.slice(0, 24)}` : '';
    return `digimon-party${who}${size === '9:16' ? '-story' : ''}${anim ? '-anim.gif' : '.png'}`;
  }

  /* 파일 공유가 되는 기기인지 미리 본다 — 안 되면 버튼을 아예 안 내민다 */
  function hasSheet() {
    try {
      if (!navigator.canShare || !navigator.share) return false;
      const probeFile = new File([new Blob(['x'])], 'x.png', { type: 'image/png' });
      return navigator.canShare({ files: [probeFile] });
    } catch { return false; }
  }

  return {
    draw, paint, png, gif, preload, frameCount, animBox, canAnimate,
    fileName, hasSheet, SIZES, FRAME_MS, W, H,
    BGS, BG_DEFAULT,
  };
})();
