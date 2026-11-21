/* GIF 조립기 — 디지몬 진화 트리 (비공식 팬 사이트)

   캔버스로 구운 컷 여러 장을 움직이는 GIF 한 장으로 잇는다.
   APNG 로도 만들어 봤지만 브라우저 밖(윈도 사진 앱·탐색기 미리보기·메신저)에서
   첫 컷만 보여 주는 곳이 많았다. 움짤은 어디서든 움직여야 뜻이 있어서 GIF 로 왔다.

   GIF 는 한 장에 256색까지만 담을 수 있어 세 가지를 손수 해야 한다.
     1. 팔레트 고르기   — 중앙값 절단(median cut)
     2. 색 → 번호 붙이기 — 15비트(5·5·5) 표를 미리 만들어 픽셀마다 한 번만 찾는다
     3. LZW 압축       — GIF 가 쓰는 그 압축

   두 번째 컷부터는 바뀌는 네모 한 칸만 담는다. 카드에서 움직이는 것은 도트 여섯뿐이라
   머리글과 이름이 앉은 자리까지 매 컷 다시 넣을 까닭이 없다. */
window.GIFEnc = (() => {
  'use strict';

  /* ── 비트 쓰기 (LZW 는 낮은 자리부터 채운다) ── */
  function BitWriter() {
    const out = [];
    let cur = 0;
    let n = 0;
    return {
      write(code, size) {
        cur |= code << n;
        n += size;
        while (n >= 8) { out.push(cur & 255); cur >>= 8; n -= 8; }
      },
      end() { if (n > 0) out.push(cur & 255); return out; },
    };
  }

  /* ── LZW ──
     사전이 4096칸을 다 쓰면 비우고 처음부터 다시 쌓는다(clear).
     그러지 않으면 코드가 12비트를 넘어 파일이 깨진다. */
  function lzw(minCodeSize, idx) {
    const CLEAR = 1 << minCodeSize;
    const EOI = CLEAR + 1;
    const w = BitWriter();
    let size = minCodeSize + 1;
    let next = EOI + 1;
    let dict = new Map();
    w.write(CLEAR, size);
    let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i];
      const key = prefix * 4096 + k;
      const found = dict.get(key);
      if (found !== undefined) { prefix = found; continue; }
      w.write(prefix, size);
      if (next < 4096) {
        dict.set(key, next);
        next++;
        if (next > (1 << size) && size < 12) size++;
      } else {
        w.write(CLEAR, size);
        dict = new Map();
        next = EOI + 1;
        size = minCodeSize + 1;
      }
      prefix = k;
    }
    w.write(prefix, size);
    w.write(EOI, size);
    return w.end();
  }

  /* 255바이트씩 잘라 담는다 — GIF 의 자료는 이 마디로만 실린다 */
  function subBlocks(bytes) {
    const out = [];
    for (let p = 0; p < bytes.length; p += 255) {
      const part = bytes.slice(p, p + 255);
      out.push(part.length, ...part);
    }
    out.push(0);
    return out;
  }

  /* ── 팔레트 고르기 (중앙값 절단) ──
     색이 넓게 퍼진 축을 골라 가운데서 자르기를 되풀이한다. 픽셀이 많은 색일수록
     칸을 많이 차지하므로, 넓이를 대부분 차지하는 카드 바탕의 그라데이션이
     저절로 여러 칸을 받아 띠가 지지 않는다. */
  function palette(samples, want) {
    let boxes = [samples];
    while (boxes.length < want) {
      /* 자를 수 있는 상자 가운데 가장 넓게 퍼진 것을 고른다 */
      let bi = -1;
      let best = -1;
      let axis = 0;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.length < 2) continue;
        const lo = [255, 255, 255];
        const hi = [0, 0, 0];
        for (const c of b) {
          for (let a = 0; a < 3; a++) {
            const v = (c >> (a * 8)) & 255;
            if (v < lo[a]) lo[a] = v;
            if (v > hi[a]) hi[a] = v;
          }
        }
        for (let a = 0; a < 3; a++) {
          const span = hi[a] - lo[a];
          if (span > best) { best = span; bi = i; axis = a; }
        }
      }
      if (bi < 0 || best <= 0) break;
      const b = boxes[bi];
      b.sort((p, q) => ((p >> (axis * 8)) & 255) - ((q >> (axis * 8)) & 255));
      const mid = b.length >> 1;
      boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
    }
    return boxes.filter((b) => b.length).map((b) => {
      let r = 0, g = 0, bl = 0;
      for (const c of b) { r += c & 255; g += (c >> 8) & 255; bl += (c >> 16) & 255; }
      return [Math.round(r / b.length), Math.round(g / b.length), Math.round(bl / b.length)];
    });
  }

  /* 15비트(5·5·5)로 뭉친 색마다 가장 가까운 팔레트 번호를 미리 적어 둔다.
     32768칸을 한 번 채워 두면 픽셀 140만 개를 한 번씩 찾아보기만 하면 된다
     (픽셀마다 256색을 견주면 3억 번이 넘어 화면이 멎는다). */
  function buildLUT(pal) {
    const lut = new Uint8Array(32768);
    for (let i = 0; i < 32768; i++) {
      const r = ((i >> 10) & 31) << 3;
      const g = ((i >> 5) & 31) << 3;
      const b = (i & 31) << 3;
      let bestI = 0;
      let bestD = Infinity;
      for (let p = 0; p < pal.length; p++) {
        const dr = r - pal[p][0];
        const dg = g - pal[p][1];
        const db = b - pal[p][2];
        /* 눈이 초록에 가장 밝게 반응한다 — 그 비중대로 견준다 */
        const d = dr * dr * 3 + dg * dg * 6 + db * db;
        if (d < bestD) { bestD = d; bestI = p; }
      }
      lut[i] = bestI;
    }
    return lut;
  }

  const key15 = (r, g, b) => (((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));

  const u16 = (n) => [n & 255, (n >> 8) & 255];

  /* frames: [{ data: Uint8ClampedArray(RGBA), w, h, x, y, delayMs }]
       첫 컷은 판 전체(x=y=0), 그 뒤는 바뀐 네모만 담아도 된다.
     colors: 팔레트 칸 수 (2~256) */
  function build(frames, { colors = 256, plays = 0, width, height } = {}) {
    if (!frames.length) throw new Error('컷이 없습니다');
    const W = width || frames[0].w;
    const H = height || frames[0].h;

    /* 팔레트는 모든 컷에서 함께 뽑는다 — 컷마다 따로 뽑으면 색이 미세하게 달라져
       가만히 있어야 할 바탕이 깜빡인다 */
    const seen = new Set();
    for (const f of frames) {
      const d = f.data;
      /* 다 훑을 것 없이 걸러 본다 — 고유한 색을 찾는 데는 이만해도 넉넉하다 */
      for (let i = 0; i < d.length; i += 4 * 7) {
        seen.add((d[i + 2] << 16) | (d[i + 1] << 8) | d[i]);
      }
    }
    const pal = palette([...seen], colors);
    while (pal.length < 2) pal.push([0, 0, 0]);
    const lut = buildLUT(pal);

    /* 색 표는 2의 제곱수 칸이라야 한다 */
    let bits = 1;
    while ((1 << bits) < pal.length) bits++;
    const slots = 1 << bits;

    const out = [];
    out.push(...[...'GIF89a'].map((c) => c.charCodeAt(0)));
    out.push(...u16(W), ...u16(H));
    out.push(0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0);   // 전역 색 표 있음
    for (let i = 0; i < slots; i++) {
      const c = pal[i] || [0, 0, 0];
      out.push(c[0], c[1], c[2]);
    }
    /* 끝없이 되풀이 — 넷스케이프 시절의 약속이 그대로 표준이 되었다 */
    out.push(0x21, 0xff, 0x0b, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)),
      0x03, 0x01, ...u16(plays), 0x00);

    const minCodeSize = Math.max(2, bits);
    for (const f of frames) {
      const cs = Math.max(1, Math.round((f.delayMs || 200) / 10));   // GIF 는 1/100초로 센다
      out.push(0x21, 0xf9, 0x04, 0x04, ...u16(cs), 0x00, 0x00);      // 지우지 않고 그대로 둔다
      out.push(0x2c, ...u16(f.x || 0), ...u16(f.y || 0), ...u16(f.w), ...u16(f.h), 0x00);

      const px = f.data;
      const idx = new Uint8Array(f.w * f.h);
      for (let i = 0, p = 0; p < idx.length; i += 4, p++) {
        idx[p] = lut[key15(px[i], px[i + 1], px[i + 2])];
      }
      /* 한 번에 펼쳐 넣지 않는다. 컷 하나가 수십만 바이트면 push 의 인자가 그만큼이 되어
         호출 스택이 넘친다(RangeError: Maximum call stack size exceeded). 바탕에 그림을
         깔자 색이 많아지며 실제로 터졌고, 그러면 카드는 조용히 멈춘 그림으로 물러났다. */
      const blocks = subBlocks(lzw(minCodeSize, idx));
      out.push(minCodeSize);
      for (let i = 0; i < blocks.length; i += 4096) out.push(...blocks.slice(i, i + 4096));
    }
    out.push(0x3b);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  }

  return { build };
})();
