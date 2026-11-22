/* 디지몬 진화 트리 — 디지몬 스토리 타임 스트레인저 (비공식 팬 사이트) */
(() => {
'use strict';

/* ── 데이터 하이드레이션 ──
   저장 포맷(v2)은 사전 + 인덱스 참조로 압축되어 있다.
   화면에서 쓰기 좋게 한 번만 펼쳐 둔다. */
const DATA = window.DIGIMON_DATA;
const META = DATA.meta;
const DICT = DATA.dict;
const SKILLS = DATA.sk.map((s) => ({
  name: s.n, cat: s.c || '', elem: s.e || '-', range: s.r || '', type: s.t || '',
  sp: s.sp ?? '', pow: s.p ?? '', desc: s.d || '',
  nameE: s.nE || '', nameJ: s.nJ || '', descE: s.dE || '', descJ: s.dJ || '',
}));
const SKILL = new Map(SKILLS.map((s) => [s.name, s]));
const RES = DICT.res;

/* 검색 색인용 정적 페이지(/d/<slug>/)의 주소표 — tools/build-pages.mjs 가 생성한다.
   없으면(생성 전) 관련 링크만 조용히 빠진다. */
const SLUGS = window.DIGIMON_SLUG || null;

const LIST = DATA.mon.map((m, mi) => ({
  no: m.no,
  mi,                      // mon 인덱스 — 도감 프로필(profile.<lang>.js) 배열을 찾을 때 쓴다
  ref: m.rf || null,       // 공식 도감 directory_name
  slug: SLUGS ? SLUGS[mi] || null : null,
  name: m.n,
  en: m.e || null,
  nameE: m.eE || null,
  nameJ: m.eJ || null,
  img: m.i || null,
  imgNote: m.iN || null,
  heart: !!m.h,
  gen: DICT.gen[m.g],
  attr: DICT.attr[m.a],
  type: DICT.type[m.t] || '',
  traits: (m.tr || []).map((i) => DICT.trait[i]),
  reqs: m.r || [],
  pers: m.p != null ? DICT.pers[m.p] : '',
  modeReq: m.mr || '',
  dlc: m.dlc || '',
  ride: m.rd || '',
  habitats: (m.hb || []).map((i) => DICT.area[i]),
  gn: m.gn || null,        // 유명 그룹 소속 — [그룹 3개 국어, 대응 3개 국어]
  ares: (m.ar || [0, 0, 0]).map((i) => RES[i]),
  eres: (m.er || []).map((i) => RES[i]),
  rank: (m.r || []).find((r) => r.k === 'rank')?.v || 0,
  _ev: m.ev, _pr: m.pr, _mc: m.mc || [], _sk: m.sk || [], _at: m.at || [],
}));
const nameOf = (i) => LIST[i].name;
for (const d of LIST) {
  d.evo = d._ev.map(nameOf);
  d.pre = d._pr.map(nameOf);
  d.mode = d._mc.map(nameOf);
  d.skill = d._sk.map((i) => (typeof i === 'number' ? SKILLS[i].name : i));
  d.attach = d._at.map(([i, lv]) => ({ name: typeof i === 'number' ? SKILLS[i].name : i, lv }));
  delete d._ev; delete d._pr; delete d._mc; delete d._sk; delete d._at;
}
const byName = new Map(LIST.map((d) => [d.name, d]));
const byNo = new Map(LIST.map((d) => [d.no, d]));
/* URL 해시는 영문 슬러그(#starmon)로 쓴다. 예전 한글 해시(#스타몬) 링크도 계속 받는다 */
const BY_SLUG = new Map();
for (const d of LIST) if (d.slug) BY_SLUG.set(d.slug, d.name);
const nameFromHash = (h) => {
  const raw = decodeURIComponent((h || '').slice(1));
  if (!raw) return null;
  return BY_SLUG.get(raw.toLowerCase()) || (byName.has(raw) ? raw : null);
};

/* ── 모드 체인지 ──
   진화가 아니라 형태 전환이라 별도 간선으로 둔다. 원본은 한쪽에만 적어 둔 경우가
   있어 양방향으로 맞춘다. 이 관계가 없으면 황제드라몬 FM 처럼 진화로는 닿지 않는
   11마리가 그래프에서 고립되므로, 탐색에는 포함하되 그릴 때 구분한다. */
const MODE_KEY = new Set();
for (const d of LIST) {
  for (const m of d.mode) {
    if (!byName.has(m)) continue;
    MODE_KEY.add(`${d.name},${m}`);
    MODE_KEY.add(`${m},${d.name}`);
  }
}
for (const d of LIST) d.mode = [];
for (const k of MODE_KEY) {
  const [a, b] = k.split(',');
  byName.get(a).mode.push(b);
}
for (const d of LIST) {
  d.mode.sort((x, y) => byName.get(x).no - byName.get(y).no);
  d.evoAll = d.mode.length ? [...d.evo, ...d.mode] : d.evo;
  d.preAll = d.mode.length ? [...d.pre, ...d.mode] : d.pre;
  // 경로 찾기용 무방향 이웃: 진화 + 역진화(하위 단계 경유)까지 모두 고려한다
  d.all = [...new Set([...d.evoAll, ...d.preAll])];
  d.evoSet = new Set(d.evo);
}
const isModeEdge = (a, b) => MODE_KEY.has(`${a},${b}`);

const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

const ATTR_COLOR = {
  백신: 'var(--a-vaccine)', 데이터: 'var(--a-data)', 바이러스: 'var(--a-virus)',
  프리: 'var(--a-free)', 배리어블: 'var(--a-variable)', 불명: 'var(--a-unknown)', 'NO DATA': 'var(--a-unknown)',
};
const GEN_RANK = new Map(DICT.gen.map((g, i) => [g, i]));
const GEN_SHORT = {
  '유년기Ⅰ': '유년Ⅰ', '유년기Ⅱ': '유년Ⅱ', 성장기: '성장기', 성숙기: '성숙기',
  아머체: '아머체', 하이브리드체: '하이브리드', 완전체: '완전체', 궁극체: '궁극체', 초궁극체: '초궁극체',
  '초궁극체Ⅱ': '초궁극Ⅱ',
};
/* 세대별 색 — 진화가 진행될수록 파랑→보라→주황→빨강 계열로 뜨거워진다 */
const GEN_COLOR = {
  '유년기Ⅰ': 'var(--g1)', '유년기Ⅱ': 'var(--g2)', 성장기: 'var(--g3)', 성숙기: 'var(--g4)',
  아머체: 'var(--g-armor)', 하이브리드체: 'var(--g-hybrid)',
  완전체: 'var(--g5)', 궁극체: 'var(--g6)', 초궁극체: 'var(--g7)', '초궁극체Ⅱ': 'var(--g7)',
};
const genColor = (g) => GEN_COLOR[g] || 'var(--a-unknown)';

/* ══════════ 다국어 (한/영/일) ══════════
   내부 키(이름·세대·속성 등)는 전부 한국어 원본을 유지하고,
   화면에 그릴 때만 현재 언어로 바꿔 표시한다. */
const LANGS = ['ko', 'en', 'ja'];
/* 표준 언어 코드는 ja 이지만, jp 로 찾아오는 사람도 있어 ?lang=jp 도 같이 받는다
   (주소는 ja 로 정리하고, /jp/… 경로는 worker.js 가 /ja/… 로 넘긴다) */
const langOfCode = (c) => (c === 'jp' ? 'ja' : c);
/* 브라우저(운영체제) 언어로 첫 언어를 고른다 — 한국어면 ko, 일본어면 ja, 그 밖에는 en.
   navigator.languages 는 선호 순서대로라, 앞에서부터 우리가 가진 언어를 먼저 만나는 쪽을 쓴다.
   값을 못 읽거나 셋 중 아무것도 없으면 영어로 떨어진다. */
function langOfBrowser() {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const t of tags) {
    const base = langOfCode(String(t || '').toLowerCase().split('-')[0]);
    if (LANGS.includes(base)) return base;
  }
  return 'en';
}
/* /en/ · /ja/ 는 그 언어로 된 HTML 이 서빙되는 색인용 홈이다(build-pages.mjs 가 만든다).
   내려온 문서와 화면의 언어가 어긋나면 안 되니 주소의 ?lang= 이나 저장된 선택보다 앞선다. */
const PATH_LANG = langOfCode((location.pathname.match(/^\/(en|ja|jp)\/$/) || [])[1] || '');
/* 그다음이 URL ?lang= (검색엔진이 언어별 URL 을 색인할 수 있도록), 그 뒤가 저장된 선택,
   셋 다 없는 첫 방문이면 브라우저 언어 */
const URL_LANG = langOfCode(new URLSearchParams(location.search).get('lang'));
const SAVED_LANG = localStorage.getItem('lang');
const langPinned = (LANGS.includes(PATH_LANG) && PATH_LANG)
  || (LANGS.includes(URL_LANG) && URL_LANG)
  || (LANGS.includes(SAVED_LANG) && SAVED_LANG);
let LANG = langPinned || langOfBrowser();
/* 주소로도 저장된 선택으로도 정해지지 않은 = 브라우저 언어로 고른 상태.
   이때는 주소도 canonical 도 건드리지 않아 루트(/)가 언어 자동 대응 입구로 남는다.
   (사용자가 언어를 직접 고르면 그때부터 false) */
let LANG_AUTO = !langPinned;
/* 지금 주소가 그 언어 전용 홈인가 (/en/ 에서 영어를 보고 있는 상태) */
const onLangHome = () => location.pathname === `/${LANG}/`;
function syncLangURL() {
  const u = new URL(location);
  // 언어 전용 홈에서 다른 언어를 골랐으면 그 경로를 떠난다 (그대로 두면 새로고침 때 언어가 되돌아간다)
  if (PATH_LANG && LANG !== PATH_LANG) u.pathname = '/';
  if (LANG === 'ko' || u.pathname === `/${LANG}/`) u.searchParams.delete('lang');
  else u.searchParams.set('lang', LANG);
  if (u.href !== location.href) history.replaceState(null, '', u);
}
/* 예전 주소(?lang=ja)나 잘못된 값으로 들어왔으면 주소 표기만 새 코드로 정리한다 */
if (URL_LANG && new URLSearchParams(location.search).get('lang') !== LANG) syncLangURL();
const li = () => (LANG === 'en' ? 0 : 1);
const pick = (kr, en, ja) => (LANG === 'ko' ? kr : LANG === 'en' ? (en || kr) : (ja || en || kr));
const mkTr = (kArr, eArr, jArr) => { const m = new Map(); kArr.forEach((k, i) => m.set(k, [eArr[i], jArr[i]])); return m; };
const GEN_TR = mkTr(DICT.gen, DATA.dictE.gen, DATA.dictJ.gen);
const ATTR_TR = mkTr(DICT.attr, DATA.dictE.attr, DATA.dictJ.attr);
const TYPE_TR = mkTr(DICT.type, DATA.dictE.type, DATA.dictJ.type);
const TRAIT_TR = mkTr(DICT.trait, DATA.dictE.trait, DATA.dictJ.trait);
const AREA_TR = mkTr(DICT.area || [], (DATA.dictE.area || []), (DATA.dictJ.area || []));
const PERS_TR = mkTr(DICT.pers || [], (DATA.dictE.pers || []), (DATA.dictJ.pers || []));
(DATA.persSk || []).forEach((g) => g.pers.forEach((p) => PERS_TR.set(p.name, [p.nE, p.nJ])));
const trK = (map, k) => { if (LANG === 'ko' || !k) return k; const p = map.get(k); return (p && p[li()]) || k; };
const genL = (g) => trK(GEN_TR, g);
const attrLabel = (a) => trK(ATTR_TR, a);
const typeL = (tp) => trK(TYPE_TR, tp);
const traitL = (tr) => trK(TRAIT_TR, tr);
/* 로얄 나이츠·올림포스 12신·7대 마왕은 무리(소속)로 갈라 다룬다.
   게임 내부에서는 이들도 인자지만 이 셋을 노리는 스킬은 없다 — 반면 타이탄족은
   「인자 「타이탄족」 대미지 증가」 스킬이 실재하므로 인자 쪽에 남긴다.
   3대 천사는 게임 데이터에 무리 표시가 없어 gn 주석으로만 온다. */
const CLAN_SET = new Set(['로얄 나이츠', '올림포스 12신', '7대 마왕']);
const BELONG_TR = { '3대 천사': ['Three Great Angels', '三大天使'] };
const belongL = (b) => (TRAIT_TR.has(b) ? traitL(b) : (LANG === 'ko' ? b : (BELONG_TR[b] || [b, b])[li()]));
const belongList = (d) => {   // [{k: 한국어 키, l: 표시명, d: 대응(죄악·신·천사위)}]
  const out = d.traits.filter((x) => CLAN_SET.has(x)).map((x) => ({ k: x, l: traitL(x), d: '' }));
  if (d.gn) {
    const g = d.gn[0][0], hit = out.find((o) => o.k === g);
    const det = pick(...d.gn[1]);
    if (hit) hit.d = det; else out.push({ k: g, l: pick(...d.gn[0]), d: det });
  }
  return out;
};
const persL = (p) => trK(PERS_TR, p);
const areaL = (a) => trK(AREA_TR, a);
/* 성격 → 문장(분면) 매핑: 아이콘·색상 */
const PERS_SK = DATA.persSk || [];
const PERS_GROUP = new Map();
PERS_SK.forEach((g) => g.pers.forEach((p) => PERS_GROUP.set(p.name, g)));
const QUAD_COLOR = { 박애: '#cf4f8d', 용맹: '#b8960c', 지계: '#8a5fd6', 우호: '#3d87e0' };
/* 에이전트 랭크는 지금까지 쓴 AP 누적으로 자동으로 오른다.
   임계값은 게임 데이터(tamer_ranks)에서 온 값이고, 랭크 10의 8,610은
   에이전트 스킬 209종의 코스트 총합과 정확히 같다 — 즉 랭크 10 = 전부 습득. */
const AGENT_RANKS = [
  { r: 1, need: 0, gate: '' },
  { r: 2, need: 10, gate: '' },
  { r: 3, need: 160, gate: '성숙기' },
  { r: 4, need: 460, gate: '' },
  { r: 5, need: 960, gate: '완전체' },
  { r: 6, need: 1710, gate: '' },
  { r: 7, need: 2710, gate: '궁극체' },
  { r: 8, need: 3960, gate: '초궁극체' },
  { r: 9, need: 5460, gate: '' },
  { r: 10, need: 8610, gate: '' },
];
const AP_TOTAL = AGENT_RANKS.at(-1).need;
const AP_RANK_MAX = AGENT_RANKS.at(-1).r;
const agRankOf = (ap) => {
  let r = 1;
  for (const x of AGENT_RANKS) if (ap >= x.need) r = x.r;
  return r;
};
const agNextRank = (ap) => AGENT_RANKS.find((x) => x.need > ap) || null;
const quadL = (g) => pick(g.group, g.gE, g.gJ);
const persIco = (p) => { const g = PERS_GROUP.get(p); return g ? `<img class="pers-ico" src="icons/${g.icon}.webp" alt="">` : ''; };
const persTag = (p, cls = '') => {
  if (!p) return '';
  const g = PERS_GROUP.get(p);
  return `<span class="tag pers${cls ? ` ${cls}` : ''}"${g ? ` style="--pc:${QUAD_COLOR[g.group]}"` : ''} title="${esc(T('kPers'))}${g ? ` · ${esc(quadL(g))}` : ''}">${persIco(p)}${esc(persL(p))}</span>`;
};
const GEN_SHORT_EN = {
  '유년기Ⅰ': 'In-Tr.Ⅰ', '유년기Ⅱ': 'In-Tr.Ⅱ', 성장기: 'Rookie', 성숙기: 'Champ.',
  아머체: 'Armor', 하이브리드체: 'Hybrid', 완전체: 'Ultimate', 궁극체: 'Mega',
  초궁극체: 'Mega+', '초궁극체Ⅱ': 'Mega+Ⅱ', '초궁극체Ⅲ': 'Mega+Ⅲ',
};
const GEN_SHORT_JA = {
  '유년기Ⅰ': '幼年Ⅰ', '유년기Ⅱ': '幼年Ⅱ', 성장기: '成長期', 성숙기: '成熟期',
  아머체: 'アーマー', 하이브리드체: 'ハイブリッド', 완전체: '完全体', 궁극체: '究極体',
  초궁극체: '超究極体', '초궁극체Ⅱ': '超究極Ⅱ', '초궁극체Ⅲ': '超究極Ⅲ',
};
const genShort = (g) => (LANG === 'ko' ? (GEN_SHORT[g] || g) : LANG === 'en' ? (GEN_SHORT_EN[g] || genL(g)) : (GEN_SHORT_JA[g] || genL(g)));
const dn = (d) => pick(d.name, d.nameE, d.nameJ);
const dnBy = (name) => { const d = byName.get(name); return d ? dn(d) : (name || '—'); };
/* 검색은 언어와 무관하게 한/영/일 이름 모두에서 찾는다.
   종족명(마왕형·마신형 등)도 잡는다 — 원문(한국어)과 지금 언어 표기 양쪽으로. */
const matchName = (d, q) =>
  d.name.toLowerCase().includes(q) || (d.en || '').toLowerCase().includes(q) ||
  (d.nameE || '').toLowerCase().includes(q) || (d.nameJ || '').includes(q) ||
  (!!d.type && (d.type.toLowerCase().includes(q) || typeL(d.type).toLowerCase().includes(q)));
const matchPos = (d, q) => {
  const c = [d.name, d.en, d.nameE, d.nameJ]
    .map((s) => (s ? s.toLowerCase().indexOf(q) : -1)).filter((i) => i >= 0);
  return c.length ? Math.min(...c) : 999;
};
const skName = (s) => pick(s.name, s.nameE, s.nameJ);
const skDesc = (s) => pick(s.desc, s.descE, s.descJ);
const SKELEM_TR = {
  불: ['Fire', '火炎'], 물: ['Water', '水流'], 풀: ['Plant', '自然'], 얼음: ['Ice', '氷結'],
  전기: ['Electric', '電気'], 땅: ['Earth', '地面'], 강철: ['Steel', '鋼鉄'], 바람: ['Wind', '風'],
  빛: ['Light', '光'], 어둠: ['Dark', '闇'], 무: ['Neutral', '無'],
  회복: ['Recovery', '回復'], 강화: ['Buff', '強化'], 약화: ['Debuff', '弱体'],
};
const skElemL = (e2) => (LANG === 'ko' ? e2 : (SKELEM_TR[e2] ? SKELEM_TR[e2][li()] : e2));
const SKCAT_TR = { 스페셜: ['Special', 'スペシャル'], 어태치먼트: ['Attachment', 'アタッチメント'] };
const skCatL = (c) => (LANG === 'ko' ? c : (SKCAT_TR[c] ? SKCAT_TR[c][li()] : c));
const SKTYPE_TR = { 물리: ['Physical', '物理'], 마법: ['Magic', '魔法'], 비율: ['Percent', '割合'], 고정: ['Fixed', '固定'] };
const skTypeL = (tp) => (LANG === 'ko' ? tp : (SKTYPE_TR[tp] ? SKTYPE_TR[tp][li()] : tp));
/* 스킬을 무엇에 쓰는가 — 대상(단일·전체) × 성격(공격·버프·디버프·회복).
   속성 칸이 강화/약화/회복이면 그 자체가 성격이고, 나머지는 공격 스킬이다. */
const SK_ROLE_TR = {
  atk1: ['단일 공격', 'Single attack', '単体攻撃'], atkA: ['전체 공격', 'AoE attack', '全体攻撃'],
  buff1: ['단일 버프', 'Single buff', '単体強化'], buffA: ['전체 버프', 'Party buff', '全体強化'],
  deb1: ['단일 디버프', 'Single debuff', '単体弱体'],
  debA: ['전체 디버프', 'AoE debuff', '全体弱体'],
  heal1: ['단일 회복', 'Single heal', '単体回復'], healA: ['전체 회복', 'Party heal', '全体回復'],
};
const SK_ROLES = Object.keys(SK_ROLE_TR);
const skRoleL = (k) => (SK_ROLE_TR[k] ? SK_ROLE_TR[k][LANG === 'ko' ? 0 : li() + 1] : k);
function skRole(s) {
  if (!s.range) return '';
  const all = s.range.includes('전체') ? 'A' : '1';
  const kind = s.elem === '강화' ? 'buff' : s.elem === '약화' ? 'deb' : s.elem === '회복' ? 'heal' : 'atk';
  return kind + all;
}
/* 타입 칸이 비어 있는 스킬은 대미지가 없는 상태 변화 계열이다 — '버프'로 묶어 고른다 */
const skTypeKey = (s) => s.type || (s.range ? '버프' : '');
const SK_TYPE_TR = { 버프: ['Buff', '強化・弱体'] };
const skTypeKeyL = (t) => (t === '버프'
  ? (LANG === 'ko' ? '버프' : SK_TYPE_TR[t][li()])
  : skTypeL(t));
/* 정렬 칩은 세 번 눌러 한 바퀴 — 오름차순 → 내림차순 → 해제. 모두 해제면 사전순으로 둔다 */
const SK_SORTS = ['abc', 'elem', 'pow', 'users'];
/* 위력 정렬용 수치 — '30×2' 는 곱해서 60으로, 위력 없는 스킬은 -1 로 뒤로 보낸다 */
const powVal = (s) => {
  const p = s.pow;
  if (p === '' || p == null || p === '-') return -1;
  if (typeof p === 'number') return p;
  const m = String(p).match(/^(\d+)(?:[×x*](\d+))?/);
  return m ? +m[1] * (m[2] ? +m[2] : 1) : -1;
};
const skSortLabel = (key, dir) => T('skSort_' + key + (dir < 0 ? '_r' : ''));
const rangeL = (r) => (LANG === 'ko' ? r : (META.rangeI18n && META.rangeI18n[r] ? META.rangeI18n[r][li()] : r));
const reqT = (r) => pick(r.t, r.tE, r.tJ);
const reqF = (r) => pick(r.f, r.fE, r.fJ);
const elemResL = (l) => { const i = META.elem.indexOf(l); return i < 0 || LANG === 'ko' ? l : (LANG === 'en' ? META.elemE : META.elemJ)[i]; };
const attrResL = (l) => { const i = META.attrRes.indexOf(l); return i < 0 || LANG === 'ko' ? l : (LANG === 'en' ? META.attrResE : META.attrResJ)[i]; };
const LOCALE = () => LANG;
const UI = {
  title: { ko: '디지몬 타임 스트레인저 진화 트리 · 진화 조건', en: 'Digimon Time Stranger Evolution Tree · Digivolution Guide', ja: 'デジモン タイムストレンジャー 進化ツリー・進化条件' },
  metaDesc: {
    ko: '디지몬 스토리 타임 스트레인저(디지몬 타임스트레인저)의 디지몬 476마리 진화 트리·진화 조건·기술 833종·성격 스킬을 그래프로 탐색하는 비공식 팬 사이트. 디지몬별 진화 정보 문서도 한국어·English·日本語로 제공합니다.',
    en: 'Interactive evolution tree for Digimon Story: Time Stranger — all 476 Digimon, evolution requirements, 833 skills and personality skills. Available in English, Korean and Japanese.',
    ja: 'デジモンストーリー タイムストレンジャーの全476体の進化ツリー・進化条件・スキル833種・性格スキルをグラフで探索できる非公式ファンサイト。日本語・英語・韓国語対応。',
  },
  brandTitle: { ko: '디지몬 진화 트리', en: 'Digimon Evolution Tree', ja: 'デジモン進化ツリー' },
  brandSub: { ko: '디지몬 스토리 타임 스트레인저', en: 'Digimon Story: Time Stranger', ja: 'デジモンストーリー タイムストレンジャー' },
  searchPh: { ko: '디지몬 이름 검색 (예: 아구몬)', en: 'Search Digimon (e.g. Agumon)', ja: 'デジモン名で検索（例: アグモン）' },
  viewHome: { ko: '홈', en: 'Home', ja: 'ホーム' },
  /* 홈 가격 패널 */
  hpTitle: { ko: '지금 가격', en: 'Current prices', ja: '現在の価格' },
  hpSub: {
    ko: 'Steam · Nintendo Switch · PlayStation · Xbox. 본편 다음에는 할인 중인 것부터 보입니다.',
    en: 'Steam · Nintendo Switch · PlayStation · Xbox. After the base game, discounted items come first.',
    ja: 'Steam・Nintendo Switch・PlayStation・Xbox。本編の次にセール中のものが並びます。',
  },
  hpLoading: { ko: '가격을 불러오는 중…', en: 'Loading prices…', ja: '価格を読み込み中…' },
  hpFail: { ko: '가격을 불러오지 못했습니다. 스토어 링크로 직접 확인해 주세요.', en: 'Could not load prices. Use the store links instead.', ja: '価格を取得できませんでした。ストアのリンクからご確認ください。' },
  hpErr: { ko: '불러오지 못함', en: 'unavailable', ja: '取得失敗' },
  hpStale: { ko: (h) => `${h}시간 전 값`, en: (h) => `${h}h old`, ja: (h) => `${h}時間前の値` },
  hpBase: { ko: '본편', en: 'Base game', ja: '本編' },
  hpDemo: { ko: '체험판', en: 'Demo', ja: '体験版' },
  hpFree: { ko: '무료', en: 'Free', ja: '無料' },
  hpCur: { ko: (r) => ({ KR: '한화', US: '미화', JP: '일화' })[r], en: (r) => ({ KR: 'KRW', US: 'USD', JP: 'JPY' })[r], ja: (r) => ({ KR: 'ウォン', US: 'ドル', JP: '円' })[r] },
  hpMore: { ko: (n) => `DLC ${n}종 더 보기`, en: (n) => `Show ${n} more DLC`, ja: (n) => `DLC をあと${n}件表示` },
  hpLess: { ko: '접기', en: 'Show less', ja: '閉じる' },
  hpUpdated: { ko: (t) => `${t} 갱신`, en: (t) => `Updated ${t}`, ja: (t) => `${t}更新` },
  hpJustNow: { ko: '방금', en: 'just now', ja: 'たった今' },
  hpMinAgo: { ko: (n) => `${n}분 전`, en: (n) => `${n} min ago`, ja: (n) => `${n}分前` },
  hpHourAgo: { ko: (n) => `${n}시간 전`, en: (n) => `${n}h ago`, ja: (n) => `${n}時間前` },
  hpNote: {
    ko: '스토어에 표시된 가격을 그대로 옮긴 것이라 실제 결제 금액과 다를 수 있습니다. 줄을 누르면 그 스토어의 상품 페이지가 열립니다.',
    en: 'Prices are copied from each store and may differ from what you pay. Click a row to open that store page.',
    ja: '各ストアの表示価格です。実際の支払額と異なる場合があります。行を押すとストアへ移動します。',
  },
  viewGraph: { ko: '진화 트리', en: 'Evolution Tree', ja: '進化ツリー' },
  viewList: { ko: '목록', en: 'List', ja: '一覧' },
  viewColl: { ko: '모아 보기', en: 'Collections', ja: 'まとめ' },
  viewCard: { ko: '파티 카드', en: 'Party Card', ja: 'パーティカード' },
  cdHint: {
    ko: '주력 셋과 보조 셋을 골라 나만의 파티 카드를 만듭니다. 도트 그림으로 그려지고, 그림 파일로 내려받을 수 있습니다.',
    en: 'Pick three main and three support Digimon to build your own party card. It is drawn in pixel art and can be saved as an image.',
    ja: 'メイン3体とサポート3体を選んで自分だけのパーティカードを作ります。ドット絵で描かれ、画像として保存できます。',
  },
  cdMain: { ko: '주력', en: 'Main', ja: 'メイン' },
  cdSub: { ko: '보조', en: 'Support', ja: 'サポート' },
  cdMainNote: { ko: '크게 그려집니다', en: 'Drawn large', ja: '大きく描かれます' },
  cdSubNote: { ko: '작게 그려집니다', en: 'Drawn small', ja: '小さく描かれます' },
  cdTamer: { ko: '테이머 이름', en: 'Tamer name', ja: 'テイマー名' },
  cdTamerCap: { ko: '테이머', en: 'TAMER', ja: 'テイマー' },
  /* 비워 두면 카드에 이 이름이 새겨진다. 입력칸의 힌트 글씨도 같은 말이라, 비워 둔 채로
     무엇이 찍힐지 그 자리에서 보인다 (파일 이름 칸과 같은 방식). */
  cdNoName: { ko: '테이머', en: 'Tamer', ja: 'テイマー' },
  cdPickHere: { ko: '비어 있음', en: 'Empty', ja: '空き' },
  cdRemove: { ko: '빼기', en: 'Remove', ja: '外す' },
  cdSearchPh: { ko: '디지몬 이름으로 찾기', en: 'Search by name', ja: '名前で検索' },
  cdRandom: { ko: '무작위', en: 'Random', ja: 'ランダム' },
  cdReset: { ko: '비우기', en: 'Clear', ja: 'クリア' },
  cdSave: { ko: '멈춘 그림', en: 'Still image', ja: '静止画' },
  cdSaveAnim: { ko: '움짤', en: 'Animated', ja: 'アニメ' },
  cdSaveCap: { ko: '내려받기', en: 'Download', ja: 'ダウンロード' },
  cdAnimNote: {
    ko: '움짤은 도트 네 컷이 그대로 움직이는 GIF 입니다.',
    en: 'The animated card keeps all four sprite frames, saved as a GIF.',
    ja: 'アニメはドットの4コマがそのまま動く GIF です。',
  },
  cdAnimNone: {
    ko: '이 브라우저에서는 움짤을 만들 수 없어 멈춘 그림만 받을 수 있습니다.',
    en: 'This browser cannot build the animation, so only the still image is available.',
    ja: 'このブラウザではアニメを作れないため、静止画のみ保存できます。',
  },
  cdBakingAnim: { ko: '움짤 굽는 중…', en: 'Building animation…', ja: 'アニメを作成中…' },
  cdAskTitle: { ko: '이 카드를 저장할까요?', en: 'Save this card?', ja: 'このカードを保存しますか？' },
  cdAskAnim: { ko: '움짤 GIF · 도트 네 컷이 움직입니다', en: 'Animated GIF · four sprite frames', ja: 'アニメ GIF・ドット4コマ' },
  cdAskStill: { ko: '멈춘 그림 PNG', en: 'Still image PNG', ja: '静止画 PNG' },
  cdAskFile: { ko: '파일 이름', en: 'File name', ja: 'ファイル名' },
  cdAskOk: { ko: '저장', en: 'Save', ja: '保存' },
  cdAskNo: { ko: '취소', en: 'Cancel', ja: 'キャンセル' },
  cdShare: { ko: '공유', en: 'Share', ja: '共有' },
  cdSizeCap: { ko: '카드 비율', en: 'Card ratio', ja: 'カードの比率' },
  cdBgCap: { ko: '카드 바탕', en: 'Card background', ja: 'カードの背景' },
  cdBgKeyart: { ko: '키아트 #1', en: 'Key art #1', ja: 'キーアート #1' },
  cdBgKeyart2: { ko: '키아트 #2', en: 'Key art #2', ja: 'キーアート #2' },
  cdBgLogo: { ko: '로고 #1', en: 'Logo #1', ja: 'ロゴ #1' },
  cdBgLogo2: { ko: '로고 #2', en: 'Logo #2', ja: 'ロゴ #2' },
  cdBgTemple: { ko: '시작의 신전', en: 'Temple of Beginnings', ja: '始まりの神殿' },
  cdBgPalace: { ko: '수호자의 궁전', en: 'Guardian Palace', ja: '守護者の宮殿' },
  cdBgDan: { ko: '유키 단', en: 'Yuki Dan', ja: '結城ダン' },
  cdBgKanan: { ko: '유키 카난', en: 'Yuki Kanan', ja: '結城カナン' },
  cdBgNone: { ko: '없음', en: 'None', ja: 'なし' },
  cdBgUp: { ko: '그림 올리기', en: 'Upload image', ja: '画像を選ぶ' },
  cdBgBad: { ko: '그림을 읽지 못했습니다.', en: "Couldn't read that image.", ja: '画像を読み込めませんでした。' },
  cdSizeSq: { ko: '4:5', en: '4:5', ja: '4:5' },
  cdSizeStory: { ko: '9:16', en: '9:16', ja: '9:16' },
  cdPreviewAlt: { ko: '파티 카드 미리보기', en: 'Party card preview', ja: 'パーティカードのプレビュー' },
  cdBaking: { ko: '그리는 중…', en: 'Rendering…', ja: '描画中…' },
  cdSaved: { ko: '저장했습니다.', en: 'Saved.', ja: '保存しました。' },
  cdFailed: { ko: '저장하지 못했습니다.', en: 'Could not save.', ja: '保存できませんでした。' },
  viewSkill: { ko: '스킬', en: 'Skills', ja: 'スキル' },
  viewPers: { ko: '성격', en: 'Personality', ja: '性格' },
  viewCraft: { ko: '제작', en: 'Crafting', ja: '製作' },
  viewMission: { ko: '미션', en: 'Missions', ja: 'ミッション' },
  viewJogress: { ko: '조그레스', en: 'Jogress', ja: 'ジョグレス' },
  jgHint: {
    ko: '두 디지몬을 합쳐야 하는 진화만 모았습니다. 디지몬을 누르면 그래프로 이동합니다.',
    en: 'Evolutions that need two Digimon combined. Click a Digimon to jump to the graph.',
    ja: '2体のデジモンを合わせる進化だけを集めました。デジモンを押すとグラフに移動します。',
  },
  jgSecJog: { ko: '조그레스 진화', en: 'Jogress Evolutions', ja: 'ジョグレス進化' },
  jgSecX: { ko: 'X항체 특수 진화', en: 'X-Antibody Evolutions', ja: 'X抗体の特殊進化' },
  jgXNote: {
    ko: '베이스 디지몬에서 전환되는 X항체 형태입니다. DLC 팩 3 「Anti-ParadoX」가 필요합니다.',
    en: 'X-Antibody forms converted from the base Digimon. Requires DLC Pack 3 "Anti-ParadoX".',
    ja: 'ベースのデジモンから切り替わるX抗体形態です。DLCパック3「Anti-ParadoX」が必要です。',
  },
  jgCond: { ko: '조건', en: 'Conditions', ja: '条件' },
  viewAgent: { ko: '에이전트', en: 'Agent', ja: 'エージェント' },
  agHint: {
    ko: '에이전트 스킬 트리 전체입니다. 유대 5계통 · 208종의 효과와 코스트, 전제 스킬을 볼 수 있습니다.',
    en: 'The full agent skill tree — 5 bonds, 208 skills with effects, costs and prerequisites.',
    ja: 'エージェントスキルツリーの全体です。5つの絆・208種の効果とコスト、前提スキルを確認できます。',
  },
  agCost: { ko: '코스트', en: 'Cost', ja: 'コスト' },
  agModeTree: { ko: '스킬 트리', en: 'Skill tree', ja: 'スキルツリー' },
  agModeInfo: { ko: '목록', en: 'List', ja: '一覧' },
  agHintTree: {
    ko: '전제 스킬을 이어 그린 실제 스킬 트리입니다. 스킬을 누르면 그것을 찍는 데 필요한 전제 전부와 합계 코스트를 보여줍니다.',
    en: 'The actual skill tree, drawn from each skill’s prerequisites. Click a skill to light up everything needed to reach it, with the total cost.',
    ja: '前提スキルをつないで描いた実際のスキルツリーです。スキルを押すと、習得に必要な前提すべてと合計コストを表示します。',
  },
  agInfoPh: {
    ko: '스킬에 마우스를 올리거나(모바일은 길게 눌러) 설명을 봅니다. 누르면 전제 사슬과 총 코스트가 고정됩니다.',
    en: 'Hover a skill — or long-press on touch — to read it. Tap to pin its prerequisite chain and total cost.',
    ja: 'スキルにカーソルを合わせる（スマホは長押し）と説明が出ます。押すと前提の連なりと合計コストが固定されます。',
  },
  agZoomIn: { ko: '크게 보기', en: 'Zoom in', ja: '拡大' },
  agZoomOut: { ko: '작게 보기', en: 'Zoom out', ja: '縮小' },
  agZoomFit: { ko: '전체 보기', en: 'Fit to view', ja: '全体表示' },
  agChain: { ko: '필요한 스킬', en: 'Skills needed', ja: '必要なスキル' },
  agTotal: { ko: '여기까지 드는 총 코스트', en: 'Total cost to unlock', ja: 'ここまでの合計コスト' },
  agModeSim: { ko: '시뮬레이션', en: 'Simulator', ja: 'シミュレーション' },
  /* 탭 전체가 「에이전트」라 「에이전트 스킬」이면 무엇이 다른지 알 수 없다.
     실제로 여기 모이는 것은 크로스아츠 계열의 전투 기술이므로 그 이름으로 부른다. */
  agModeEff: { ko: '크로스아츠', en: 'Cross Arts', ja: 'クロスアーツ' },
  agBase: { ko: '기본 습득', en: 'Learned by default', ja: '初期習得' },
  agKindArt: { ko: '기술', en: 'Art', ja: '技' },
  agKindRoot: { ko: '유대', en: 'Bond', ja: '絆' },
  agKindBond: { ko: '유대 강화', en: 'Bond boost', ja: '絆強化' },
  agKindPassive: { ko: '특성', en: 'Passive', ja: '特性' },
  agAllDone: { ko: '모두 개방 →', en: 'fully unlocked →', ja: '全開放 →' },
  effLearned: { ko: '새로 배우는 기술', en: 'Newly learned arts', ja: '新たに習得する技' },
  simHint: {
    ko: '스킬을 눌러 찍어 보세요. 전제 스킬은 함께 찍히고, 풀면 그 스킬에 기대던 것도 함께 풀립니다. 아래에 코스트·에이전트 랭크·능력치 상승분이 쌓입니다.',
    en: 'Click skills to take them — prerequisites come along, and undoing one also frees what depended on it. Cost, Agent Rank and stat gains add up below.',
    ja: 'スキルを押して取得してみましょう。前提スキルも一緒に取得され、外すとそれに依存するスキルも外れます。下にコスト・エージェントランク・能力上昇がたまります。',
  },
  simCost: { ko: '총 코스트', en: 'Total cost', ja: '合計コスト' },
  simPicked: { ko: '찍은 스킬', en: 'Skills taken', ja: '取得スキル' },
  simReset: { ko: '초기화', en: 'Reset', ja: 'リセット' },
  simByPers: { ko: '성격별 능력치 상승', en: 'Stat gains by personality', ja: '性格ごとの能力上昇' },
  simPers: { ko: '성격', en: 'Personality', ja: '性格' },
  simByGen: { ko: '세대별 고정 상승', en: 'Flat gains by stage', ja: '世代ごとの固定上昇' },
  simEmpty: { ko: '스킬을 찍으면 능력치 상승분이 여기에 쌓입니다.', en: 'Take a skill and the gains show up here.', ja: 'スキルを取得すると能力上昇がここに表示されます。' },
  simApUsed: { ko: '소비 AP', en: 'AP spent', ja: '消費AP' },
  simRank: { ko: '에이전트 랭크', en: 'Agent Rank', ja: 'エージェントランク' },
  simApNote: {
    ko: '에이전트 랭크는 지금까지 소비한 AP 총합으로 자동 상승합니다. 랭크 10에 필요한 8,610은 에이전트 스킬 전체의 코스트 합과 같습니다 — 즉 전부 찍으면 랭크 10입니다.',
    en: 'Agent Rank rises automatically with your total AP spent. The 8,610 needed for Rank 10 equals the cost of every agent skill combined — max the trees and you are Rank 10.',
    ja: 'エージェントランクは消費APの累計で自動的に上がります。ランク10に必要な8,610はエージェントスキル全体のコスト合計と同じ — つまり全取得でランク10です。',
  },
  simToNext: {
    ko: (r, n) => `랭크 ${r}까지 ${n}`,
    en: (r, n) => `${n} to Rank ${r}`,
    ja: (r, n) => `ランク${r}まで${n}`,
  },
  simRankTable: { ko: '에이전트 랭크별 필요 AP', en: 'AP needed per Agent Rank', ja: 'エージェントランク別の必要AP' },
  simRankSrc: { ko: '누적 기준', en: 'cumulative', ja: '累計' },
  rkNeed: { ko: '누적 AP', en: 'Cumulative', ja: '累計AP' },
  rkStep: { ko: '증분', en: 'Step', ja: '増分' },
  rkGate: { ko: '해금 진화', en: 'Unlocks', ja: '解放進化' },
  simPerRank: { ko: '랭크 1당 상승치', en: 'per Agent Rank', ja: 'ランク1ごとの上昇値' },
  simRankX: { ko: '/랭크', en: '/rank', ja: '/ランク' },
  simAtMax: { ko: (n) => `랭크 ${AP_RANK_MAX}이면 +${n}`, en: (n) => `+${n} at Rank ${AP_RANK_MAX}`, ja: (n) => `ランク${AP_RANK_MAX}で+${n}` },
  simAllStats: { ko: '모든 스테이터스', en: 'All stats', ja: '全ステータス' },
  effHint: {
    ko: '유대 스킬로 새로 배우는 기술만 모았습니다. 코스트는 그 기술 노드 자체의 값이고, 아래 합계는 전제까지 포함해 실제로 드는 총량입니다.',
    en: 'Every battle art the bond skills grant. The chip shows the node’s own cost; the total below includes all its prerequisites.',
    ja: '絆スキルで新たに習得する技だけを集めました。コストはそのノード自体の値で、下の合計は前提を含めて実際にかかる総量です。',
  },
  effEmpty: {
    ko: '기술을 주는 스킬이 없습니다.',
    en: 'No skills grant a battle art.',
    ja: '技を習得するスキルはありません。',
  },
  st_hp: { ko: 'HP', en: 'HP', ja: 'HP' },
  st_sp: { ko: 'SP', en: 'SP', ja: 'SP' },
  st_atk: { ko: '공격', en: 'ATK', ja: '攻撃' },
  st_def: { ko: '방어', en: 'DEF', ja: '防御' },
  st_int: { ko: '지력', en: 'INT', ja: '知力' },
  st_spi: { ko: '정신', en: 'SPI', ja: '精神' },
  st_spd: { ko: '민첩', en: 'SPD', ja: '敏捷' },
  agReq: { ko: '전제', en: 'Requires', ja: '前提' },
  agCount: { ko: (n) => `${n}종`, en: (n) => `${n} skills`, ja: (n) => `${n}種` },
  agSearchPh: { ko: '스킬·효과 검색', en: 'Search skills & effects', ja: 'スキル・効果を検索' },
  agEmpty: { ko: '조건에 맞는 스킬이 없습니다.', en: 'No skills match.', ja: '条件に合うスキルがありません。' },
  msName: { ko: '미션', en: 'Mission', ja: 'ミッション' },
  msArea: { ko: '장소', en: 'Location', ja: '場所' },
  msWhen: { ko: '시기', en: 'Unlock', ja: '時期' },
  msReward: { ko: '보상', en: 'Rewards', ja: '報酬' },
  msNo: { ko: '#', en: '#', ja: '#' },
  msNoHint: {
    ko: '게임 내 번호가 아니라, 해금 순서대로 이 사이트가 매긴 순번입니다',
    en: 'Not an in-game number — our own ordering by unlock',
    ja: 'ゲーム内番号ではなく、解放順に当サイトが振った通し番号です',
  },
  msAp: { ko: '어노멀리 P', en: 'Anomaly P', ja: 'アノマリーP' },
  msYen: { ko: '보수금', en: 'Money', ja: '報酬金' },
  msSortHint: { ko: '눌러서 정렬 (다시 누르면 역순)', en: 'Click to sort (click again to reverse)', ja: '押して並べ替え（もう一度で逆順）' },
  msCount: { ko: (n) => `${n}건`, en: (n) => `${n} missions`, ja: (n) => `${n}件` },
  msEmpty: { ko: '조건에 맞는 미션이 없습니다.', en: 'No missions match.', ja: '条件に合うミッションがありません。' },
  msSearchPh: { ko: '미션·보상 검색', en: 'Search missions & rewards', ja: 'ミッション・報酬を検索' },
  msNote: {
    ko: '사이드 미션에는 게임 내 번호가 없습니다. # 은 해금되는 순서(메인 미션 진행 순)로 이 사이트가 매긴 순번이며, 다른 공략 사이트의 나열 순서와 같습니다. 미션명·보상은 위키(AppMedia · Game8 · gamecap) 자료 기준이고, 한국어 표기는 일부 비공식 번역일 수 있습니다.',
    en: 'Side missions have no in-game numbers. The # column is our own ordering by unlock (main-mission progress) — the same order the other wikis list them in. Mission names and rewards are compiled from AppMedia / Game8 / gamecap; some Korean names are unofficial translations.',
    ja: 'サイドミッションにゲーム内番号はありません。#は解放される順（メインミッション進行順）に当サイトが振った通し番号で、他の攻略サイトの並び順と同じです。ミッション名・報酬はAppMedia・Game8・gamecap準拠、韓国語表記は一部非公式訳です。',
  },
  cfWhere: { ko: '제작소', en: 'Where to craft', ja: '製作所' },
  cfItem: { ko: '제작품', en: 'Item', ja: 'アイテム' },
  tocCraft: { ko: '제작 아이템', en: 'Items', ja: 'アイテム' },
  tocJg: { ko: '조그레스 결과', en: 'Results', ja: 'ジョグレス結果' },
  tocColl: { ko: '이 무리의 디지몬', en: 'Digimon here', ja: 'このまとめのデジモン' },
  clHint: {
    ko: '무리 하나를 골라 그 디지몬을 한 화면에 늘어놓습니다. 어디에서 진화해 오는지와 진화 조건, 인게임 화면을 함께 봅니다. 카드를 누르면 진화 트리로 이동합니다.',
    en: 'Pick a group to lay its Digimon out on one screen — what each evolves from, what it takes and how it looks in game. Click a card to jump to the evolution tree.',
    ja: '集団を1つ選ぶと、そのデジモンが1画面に並びます。何から進化するのか、進化条件、ゲーム内画面を一緒に見られます。カードを押すと進化ツリーに移動します。',
  },
  clPre: { ko: '진화 전', en: 'Evolves from', ja: '進化前' },
  clReq: { ko: '진화 조건', en: 'Requirements', ja: '進化条件' },
  clShots: { ko: '인게임 화면', en: 'In-game screens', ja: 'ゲーム内画面' },
  clOpen: { ko: '진화 트리에서 보기', en: 'Open in the evolution tree', ja: '進化ツリーで見る' },
  clNone: { ko: '없음', en: 'None', ja: 'なし' },
  clNoCond: { ko: '진화 조건 없음', en: 'No requirements', ja: '進化条件なし' },
  collFemale: { ko: '여성형', en: 'Female', ja: '女性型' },
  collSuper: { ko: '초궁극체', en: 'Mega+', ja: '超究極体' },
  collRoyal: { ko: '로얄 나이츠', en: 'Royal Knights', ja: 'ロイヤルナイツ' },
  collOlympus: { ko: '올림포스 12신', en: 'Olympos XII', ja: 'オリンポス十二神族' },
  collDemon: { ko: '7대 마왕', en: 'Demon Lords', ja: '七大魔王' },
  cfGear: { ko: '장비', en: 'Gear', ja: '装備' },
  cfStat: { ko: '올리는 능력치', en: 'Stat', ja: '上がる能力' },
  cfEvo: { ko: '진화', en: 'Evolution', ja: '進化' },
  cfMat: { ko: '재료', en: 'Materials', ja: '材料' },
  cfSrc: { ko: '획득처', en: 'Where to get', ja: '入手先' },
  cfUnknown: { ko: '조사 중', en: 'Unconfirmed', ja: '調査中' },
  cfNoLearner: { ko: '습득 디지몬 데이터 없음', en: 'No known learner in the data', ja: 'データに習得デジモンなし' },
  cfWip: { ko: '작성 중…', en: 'Work in progress…', ja: '作成中…' },
  psCommon: { ko: '문장 공통 스킬', en: 'Emblem Skills', ja: '紋章共通スキル' },
  psStrike: { ko: '스트라이크 플러스 보너스', en: 'Strike Plus Bonus', ja: 'ストライクプラスボーナス' },
  psEquip: { ko: '고유 장비 효과', en: 'Equip Effect', ja: '固有装備効果' },
  psChart: { ko: '디지몬의 성격 타입', en: 'Digimon Personality Type', ja: 'デジモンの性格タイプ' },
  axLove: { ko: '사랑', en: 'Affection', ja: '愛' },
  axFriend: { ko: '친구', en: 'Companionship', ja: '友' },
  axBrain: { ko: '두뇌', en: 'Understanding', ja: '頭脳' },
  axHeart: { ko: '마음', en: 'Heart', ja: '心' },
  psHint: {
    ko: '성격은 4개 문장(박애·용맹·지계·우호)으로 나뉘며, 문장 공통 스킬과 성격별 스킬을 함께 얻습니다. 성격은 대화·특훈으로 바뀔 수 있습니다.',
    en: 'Personalities fall under four emblems (Philanthropy · Valor · Wisdom · Amicability). A Digimon gains the emblem\'s shared skills plus its own personality skills. Personalities can change via talking or special training.',
    ja: '性格は4つの紋章(博愛・勇壮・知啓・友好)に分かれ、紋章共通スキルと性格別スキルを合わせて習得します。性格は会話・特訓で変わることがあります。',
  },
  preDepth: { ko: '진화 전', en: 'Before', ja: '進化前' },
  postDepth: { ko: '진화 후', en: 'After', ja: '進化後' },
  from: { ko: '출발', en: 'From', ja: '出発' },
  to: { ko: '도착', en: 'To', ja: '到着' },
  reset: { ko: '초기화', en: 'Reset', ja: 'リセット' },
  dirH: { ko: '↔ 가로형', en: '↔ Horizontal', ja: '↔ 横型' },
  dirV: { ko: '↕ 세로형', en: '↕ Vertical', ja: '↕ 縦型' },
  pathFind: { ko: '경로 찾기', en: 'Find Path', ja: '経路検索' },
  treeView: { ko: '트리 보기', en: 'Tree View', ja: 'ツリー表示' },
  showReq: { ko: '진화 조건', en: 'Conditions', ja: '進化条件' },
  fit: { ko: '화면 맞춤', en: 'Fit', ja: '画面フィット' },
  hintTree: { ko: '드래그로 이동 · 휠로 확대/축소 · 노드를 클릭하면 그 디지몬이 중심이 됩니다', en: 'Drag to pan · wheel/pinch to zoom · click a node to center it', ja: 'ドラッグで移動・ホイールやピンチで拡大縮小・ノードをクリックで中心に' },
  hintReady: { ko: '노드를 클릭하면 활성 슬롯(출발/도착)이 바뀝니다', en: 'Clicking a node fills the active slot (from/to)', ja: 'ノードをクリックすると出発/到着スロットに設定されます' },
  hintPick: { ko: (s) => `${s} 디지몬을 검색하거나 노드에서 선택하세요`, en: (s) => `Search or click a node to set the "${s}" Digimon`, ja: (s) => `${s}デジモンを検索するかノードから選択してください` },
  statPath: { ko: (l, c, e2) => `${l}단계 · 경유 ${c}마리 · 간선 ${e2}`, en: (l, c, e2) => `${l} steps · ${c} Digimon · ${e2} edges`, ja: (l, c, e2) => `${l}段階・経由${c}体・辺${e2}` },
  statTree: { ko: (n, e2) => `노드 ${n} · 간선 ${e2}`, en: (n, e2) => `${n} nodes · ${e2} edges`, ja: (n, e2) => `ノード${n}・辺${e2}` },
  pathNone: { ko: '경로 없음', en: 'No path', ja: '経路なし' },
  graphMsgSub: { ko: '방향을 바꾸거나 다른 디지몬을 골라 보세요.', en: 'Try the other direction or a different Digimon.', ja: '方向を変えるか別のデジモンを選んでください。' },
  graphMsgNone: { ko: ' 로 이어지는 진화 경로가 없습니다.', en: ': no evolution path found.', ja: ' への進化経路がありません。' },
  reqNone: { ko: '진화 조건 없음', en: 'No conditions', ja: '進化条件なし' },
  fGen: { ko: '세대', en: 'Gen', ja: '世代' },
  fAttr: { ko: '속성', en: 'Attr', ja: '属性' },
  fType: { ko: '종족', en: 'Type', ja: '種族' },
  fSize: { ko: '크기', en: 'Size', ja: 'サイズ' },
  fSort: { ko: '정렬', en: 'Sort', ja: '並び順' },
  fSearch: { ko: '검색', en: 'Search', ja: '検索' },
  fCat: { ko: '분류', en: 'Category', ja: '分類' },
  fRole: { ko: '효과', en: 'Effect', ja: '効果' },
  fSkType: { ko: '타입', en: 'Type', ja: 'タイプ' },
  comboPh: { ko: '검색…', en: 'Search…', ja: '検索…' },
  comboNone: { ko: '결과 없음', en: 'No matches', ja: '該当なし' },
  kBelong: { ko: '소속', en: 'Group', ja: '所属' },
  belongAll: { ko: '소속 전체', en: 'All groups', ja: '所属すべて' },
  fArea: { ko: '출현 장소', en: 'Habitat', ja: '出現場所' },
  fFx: { ko: '부가', en: 'Extra', ja: '付加' },
  fFact: { ko: '인자', en: 'Factor', ja: '因子' },
  skMore: { ko: '상세 필터', en: 'More filters', ja: '詳細フィルター' },
  skFxRes: { ko: '내성 감소', en: 'Resistance down', ja: '耐性減少' },
  skSort_abc: { ko: '사전순', en: 'A → Z', ja: '辞書順' },
  skSort_abc_r: { ko: '사전 역순', en: 'Z → A', ja: '辞書逆順' },
  skSort_elem: { ko: '속성순', en: 'By element', ja: '属性順' },
  skSort_elem_r: { ko: '속성 역순', en: 'Element ↓', ja: '属性逆順' },
  skSort_users: { ko: '습득 많은 순', en: 'Most learners', ja: '習得が多い順' },
  skSort_users_r: { ko: '습득 적은 순', en: 'Fewest learners', ja: '習得が少ない順' },
  skSort_pow: { ko: '위력 높은 순', en: 'Highest power', ja: '威力が高い順' },
  skSort_pow_r: { ko: '위력 낮은 순', en: 'Lowest power', ja: '威力が低い順' },
  powShort: { ko: (v) => `위력 ${v}`, en: (v) => `POW ${v}`, ja: (v) => `威力${v}` },
  all: { ko: '전체', en: 'All', ja: 'すべて' },
  typeAll: { ko: '종족 전체', en: 'All types', ja: '種族すべて' },
  traitAll: { ko: '인자 전체', en: 'All factors', ja: '因子すべて' },
  areaAll: { ko: '출현 장소 전체', en: 'All wild areas', ja: '出現場所すべて' },
  sizeS: { ko: '작게', en: 'S', ja: '小' },
  sizeM: { ko: '보통', en: 'M', ja: '中' },
  sizeL: { ko: '크게', en: 'L', ja: '大' },
  sortGen: { ko: '세대 · 이름', en: 'Gen · Name', ja: '世代・名前' },
  sortNo: { ko: '도감 번호', en: 'No.', ja: '図鑑番号' },
  sortName: { ko: '이름', en: 'Name', ja: '名前' },
  sortRank: { ko: '에이전트 랭크', en: 'Agent Rank', ja: 'エージェントランク' },
  listEmpty: { ko: '조건에 맞는 디지몬이 없습니다.', en: 'No Digimon match the filters.', ja: '条件に合うデジモンがいません。' },
  skillEmpty: { ko: '조건에 맞는 기술이 없습니다.', en: 'No skills match the filters.', ja: '条件に合うスキルがありません。' },
  skPh: { ko: '기술명 · 효과 · 배우는 디지몬 이름', en: 'Skill · effect · learner name', ja: 'スキル名・効果・習得デジモン名' },
  brief: { ko: '간략히', en: 'Brief', ja: '簡略' },
  full: { ko: '자세히', en: 'Detailed', ja: '詳細' },
  countSuffix: { ko: (n) => `${n}종`, en: (n) => `${n} skills`, ja: (n) => `${n}種` },
  usersSuffix: { ko: (n) => `${n}마리`, en: (n) => `${n}`, ja: (n) => `${n}体` },
  exclusive: { ko: '전용', en: 'Sig.', ja: '専用' },
  lvLearn: { ko: (lv) => ` · Lv.${lv} 습득`, en: (lv) => ` · learned at Lv.${lv}`, ja: (lv) => ` ・Lv.${lv}習得` },
  sigSkill: { ko: ' · 전용 기술', en: ' · signature skill', ja: ' ・専用スキル' },
  skillNoDetail: { ko: '상세 정보가 원본 자료에 없습니다.', en: 'No details in the source data.', ja: '元データに詳細がありません。' },
  noLearners: { ko: '배우는 디지몬이 없습니다.', en: 'No Digimon learn this skill.', ja: '習得するデジモンがいません。' },
  top400: { ko: '상위 400종만 표시했습니다. 검색어를 좁혀 보세요.', en: 'Showing top 400 only. Narrow your search.', ja: '上位400種のみ表示。検索を絞ってください。' },
  searchEmpty: { ko: '검색 결과가 없습니다.', en: 'No results.', ja: '検索結果がありません。' },
  pickerTitle: { ko: (s) => `${s} 디지몬 선택`, en: (s) => `Select "${s}" Digimon`, ja: (s) => `${s}デジモンを選択` },
  notConnected: { ko: (o) => `${o} 와(과) 이어지는 디지몬이 없습니다.`, en: (o) => `Nothing connects to ${o}.`, ja: (o) => `${o}とつながるデジモンがいません。` },
  stepSuffix: { ko: (n) => `${n}단계`, en: (n) => `${n} steps`, ja: (n) => `${n}段階` },
  selectPrompt: { ko: '디지몬을 선택하세요.', en: 'Select a Digimon.', ja: 'デジモンを選択してください。' },
  femaleTitle: { ko: '여성형 디지몬', en: 'Female Digimon', ja: '女性型デジモン' },
  pinFrom: { ko: '출발지로', en: 'Set as From', ja: '出発に設定' },
  pinTo: { ko: '도착지로', en: 'Set as To', ja: '到着に設定' },
  secReq: { ko: '진화 조건', en: 'Evolution Conditions', ja: '進化条件' },
  noCond: { ko: '별도의 조건이 없습니다.', en: 'No special conditions.', ja: '特別な条件はありません。' },
  secGet: { ko: '입수', en: 'How to Get', ja: '入手' },
  secPre: { ko: (n) => `진화 전 (${n})`, en: (n) => `Devolves from (${n})`, ja: (n) => `進化前 (${n})` },
  secPost: { ko: (n) => `진화 후 (${n})`, en: (n) => `Evolves to (${n})`, ja: (n) => `進化後 (${n})` },
  secMode: { ko: '모드 체인지', en: 'Mode Change', ja: 'モードチェンジ' },
  secBasic: { ko: '기본 정보', en: 'Basic Info', ja: '基本情報' },
  kType: { ko: '종족', en: 'Type', ja: '種族' },
  kTraits: { ko: '인자', en: 'Factors', ja: '因子' },
  kPers: { ko: '초기 성격', en: 'Personality', ja: '初期性格' },
  kRide: { ko: '디지라이드', en: 'Digiride', ja: 'デジライド' },
  rideYes: { ko: '가능', en: 'Available', ja: '可能' },
  secWild: { ko: '야생 출현 장소', en: 'Wild Locations', ja: '野生の出現場所' },
  secAttrRes: { ko: '속성 상성', en: 'Attribute Matchups', ja: '属性相性' },
  secElemRes: { ko: '원소 상성', en: 'Elemental Matchups', ja: '元素相性' },
  legend: { ko: '◎ 매우 약함 · ○ 약함 · △ 저항 · × 무효 (표기 없는 항목은 보통)', en: '◎ very weak · ○ weak · △ resist · × immune (unlisted = normal)', ja: '◎大弱点・○弱点・△耐性・×無効（表記なしは普通）' },
  noMatchups: { ko: '특별한 상성이 없습니다.', en: 'No notable matchups.', ja: '特別な相性はありません。' },
  none: { ko: '없음', en: 'None', ja: 'なし' },
  secSig: { ko: '전용 기술', en: 'Signature Skills', ja: '専用スキル' },
  secLearn: { ko: '습득 기술', en: 'Learnable Skills', ja: '習得スキル' },
  rankShort: { ko: (r) => `랭크 ${r}`, en: (r) => `Rank ${r}`, ja: (r) => `ランク${r}` },
  supportTitle: { ko: '이 사이트가 도움이 되셨다면', en: 'If this site helped you', ja: 'このサイトが役に立ったら' },
  disclaimer: { ko: '본 사이트는 반다이 남코와 무관한 비공식 팬 사이트입니다. 모든 디지몬 명칭·이미지와 프로필 설명문의 권리는 각 권리자에게 있습니다.', en: 'This is an unofficial fan site not affiliated with Bandai Namco. All Digimon names, images and profile texts belong to their respective owners.', ja: '当サイトはバンダイナムコとは無関係の非公式ファンサイトです。デジモンの名称・画像・プロフィール文の権利は各権利者に帰属します。' },
  visits: { ko: '방문', en: 'Visits', ja: '訪問' },
  visitsToday: { ko: '오늘', en: 'Today', ja: '今日' },
  creditHead: { ko: '진화·조건 데이터: 디지몬 스토리 타임 스트레인저 · 프로필·이미지 출처: ', en: 'Evolution & condition data: Digimon Story Time Stranger · Profiles & images: ', ja: '進化・条件データ: デジモンストーリー タイムストレンジャー ・プロフィール・画像: ' },
  creditShots: { ko: ' · 인게임 화면 제공: ', en: ' · In-game screens by: ', ja: ' · ゲーム内画面提供: ' },
  creditDots: { ko: ' · 도트 모델: ', en: ' · Dot sprites: ', ja: ' · ドットモデル: ' },
  artTitle: { ko: '그림 방식', en: 'Artwork', ja: '画像の種類' },
  artDot: { ko: '도트', en: 'Dot', ja: 'ドット' },
  artIllust: { ko: '일러스트', en: 'Illustration', ja: 'イラスト' },
  privacy: { ko: '개인정보처리방침', en: 'Privacy Policy', ja: 'プライバシーポリシー' },
  contact: { ko: '문의', en: 'Contact', ja: 'お問い合わせ' },
  about: { ko: '사이트 소개', en: 'About', ja: 'サイトについて' },
  guideLink: { ko: '해설 · 진화 조건의 규칙', en: 'Guides · how evolution requirements work', ja: '解説・進化条件のルール' },
  docLink: { ko: (n) => `${n} 정보 문서 열기`, en: (n) => `Open the ${n} page`, ja: (n) => `${n}の情報ページを開く` },
  secProfile: { ko: '프로필', en: 'Profile', ja: 'プロフィール' },
  profileSrc: { ko: '디지몬 공식 도감에서 인용', en: 'Quoted from the Digimon Reference Book', ja: 'デジモン図鑑より引用' },
  profileOpen: { ko: '상세 보기', en: 'Read more', ja: '詳しく見る' },
  profileClose: { ko: '접기', en: 'Collapse', ja: '閉じる' },
  dexLink: { ko: '디지몬 도감 · 전체 476마리 목록', en: 'Digimon Index · all 476 Digimon', ja: 'デジモン図鑑・全476体リスト' },
  patchTitle: { ko: '패치노트', en: 'Patch Notes', ja: 'パッチノート' },
  patchOpen: { ko: '패치노트 보기', en: 'View patch notes', ja: 'パッチノートを見る' },
  patchLatest: { ko: '최신', en: 'Latest', ja: '最新' },
  patchAll: { ko: (n) => `지난 패치노트 ${n}개 모두 보기`, en: (n) => `See all ${n} releases`, ja: (n) => `過去のパッチノート${n}件をすべて見る` },
  patchMore: { ko: (n) => `이 버전의 변경 ${n}건 더`, en: (n) => `${n} more change${n > 1 ? 's' : ''} in this release`, ja: (n) => `このバージョンの変更あと${n}件` },
  kNew: { ko: '추가', en: 'New', ja: '追加' },
  kImp: { ko: '개선', en: 'Improved', ja: '改善' },
  kFix: { ko: '수정', en: 'Fixed', ja: '修正' },

  /* ── 인게임 캡처 ── */
  secShot: { ko: '인게임 도감', en: 'Field Guide screen', ja: 'ゲーム内図鑑' },
  shotDex: { ko: '도감 화면', en: 'Field Guide screen', ja: '図鑑画面' },
  shotSkill: { ko: '시전 장면', en: 'In-game clip', ja: '演出' },
  secClips: { ko: '시전 장면', en: 'Skill animations', ja: 'スキル演出' },
  skShot: { ko: '스킬샷 (스페셜 스킬)', en: 'Skill shots (signature)', ja: 'スキル演出（専用）' },
  skHeartTitle: { ko: '♥ 표시된 디지몬이 익히는 기술만', en: 'Only skills learned by ♥ Digimon', ja: '♥ が付いたデジモンが覚えるスキルだけ' },
  skShotTitle: { ko: '시전 장면이 있는 기술에 그 장면을 함께 보입니다 (장면은 스페셜 스킬에만 있습니다)',
    en: 'Show the in-game animation on skills that have one (only signature skills do)',
    ja: '演出のあるスキルにその演出を表示します（演出は専用スキルにのみあります）' },
  shotSrc: { ko: '화면 제공', en: 'Screens by', ja: '画面提供' },
  skPlay: { ko: '시전 장면 보기', en: 'Watch in-game clip', ja: '演出を見る' },
  skHide: { ko: '시전 장면 접기', en: 'Hide clip', ja: '演出を閉じる' },

  /* ── 검색 칩 ── */
  sugAll: { ko: '전체', en: 'All', ja: 'すべて' },

  /* ── 요청 게시판 ── */
  viewBoard: { ko: '요청', en: 'Requests', ja: 'リクエスト' },
  bdTitle: { ko: '요청 게시판', en: 'Request Board', ja: 'リクエスト掲示板' },
  bdLead: {
    ko: '데이터가 틀렸거나 빠진 곳, 있었으면 하는 기능을 남겨 주세요. 가입 없이 이름과 글 비밀번호만으로 씁니다.',
    en: 'Report wrong or missing data, or ask for a feature. No account — just a name and a post password.',
    ja: 'データの誤りや不足、ほしい機能を書き込んでください。登録は不要で、名前と記事パスワードだけで投稿できます。',
  },
  bdWrite: { ko: '요청 작성', en: 'Write a request', ja: 'リクエストを書く' },
  bdRefresh: { ko: '새로 고침', en: 'Refresh', ja: '再読み込み' },
  bdEmpty: { ko: '아직 등록된 요청이 없습니다.', en: 'No requests yet.', ja: 'まだリクエストはありません。' },
  bdOff: {
    ko: '요청 게시판은 지금 이 환경에서 열 수 없습니다 (서버가 없는 미리보기).',
    en: 'The request board is unavailable in this environment (static preview, no server).',
    ja: 'この環境ではリクエスト掲示板を開けません（サーバーのないプレビュー）。',
  },
  bdNo: { ko: '번호', en: '#', ja: '番号' },
  bdSubject: { ko: '제목', en: 'Title', ja: 'タイトル' },
  bdKind: { ko: '분류', en: 'Type', ja: '分類' },
  bdWho: { ko: '작성자', en: 'Author', ja: '投稿者' },
  bdWhen: { ko: '등록일', en: 'Date', ja: '投稿日' },
  bdStatus: { ko: '상태', en: 'Status', ja: 'ステータス' },
  bdKindData: { ko: '데이터 수정', en: 'Data fix', ja: 'データ修正' },
  bdKindBug: { ko: '오류 신고', en: 'Bug report', ja: '不具合報告' },
  bdKindFeat: { ko: '기능 요청', en: 'Feature request', ja: '機能リクエスト' },
  bdKindEtc: { ko: '기타', en: 'Other', ja: 'その他' },
  bdStOpen: { ko: '접수', en: 'Open', ja: '受付' },
  bdStDoing: { ko: '확인 중', en: 'In progress', ja: '確認中' },
  bdStDone: { ko: '반영됨', en: 'Done', ja: '反映済み' },
  bdStNo: { ko: '보류', en: 'Won’t fix', ja: '見送り' },
  bdSecret: { ko: '비공개', en: 'Private', ja: '非公開' },
  bdSecretHint: {
    ko: '비공개로 두면 본문은 글쓴이와 운영자만 볼 수 있습니다 (제목·상태는 목록에 보입니다).',
    en: 'Private posts show their body only to you and the site owner (title and status stay in the list).',
    ja: '非公開にすると本文は投稿者と管理者だけが見られます（タイトルと状態は一覧に出ます）。',
  },
  bdLocked: { ko: '비공개 글입니다. 글 비밀번호를 넣으면 열립니다.', en: 'Private post. Enter the post password to open it.', ja: '非公開の投稿です。記事パスワードを入力すると開きます。' },
  bdName: { ko: '이름', en: 'Name', ja: '名前' },
  bdPw: { ko: '글 비밀번호', en: 'Post password', ja: '記事パスワード' },
  bdPwHint: { ko: '나중에 이 글을 열거나 지울 때 씁니다. 4자 이상.', en: 'Used later to open or delete this post. At least 4 characters.', ja: 'あとでこの記事を開いたり消したりするのに使います。4文字以上。' },
  bdBody: { ko: '내용', en: 'Details', ja: '内容' },
  bdBodyPh: {
    ko: '어느 화면의 무엇이 어떻게 틀렸는지 적어 주세요. 디지몬 이름·기술 이름이 있으면 찾기 쉽습니다.',
    en: 'Tell us which screen, what is wrong and what it should be. Digimon or skill names help a lot.',
    ja: 'どの画面の何がどう違うかを書いてください。デジモン名やスキル名があると探しやすいです。',
  },
  bdSubmit: { ko: '등록', en: 'Submit', ja: '登録' },
  bdCancel: { ko: '취소', en: 'Cancel', ja: 'キャンセル' },
  bdDelete: { ko: '삭제', en: 'Delete', ja: '削除' },
  bdOpen: { ko: '열기', en: 'Open', ja: '開く' },
  bdClose: { ko: '닫기', en: 'Close', ja: '閉じる' },
  bdReply: { ko: '운영자 답변', en: 'Reply from the site owner', ja: '管理者の返信' },
  bdNoReply: { ko: '아직 답변이 없습니다.', en: 'No reply yet.', ja: 'まだ返信はありません。' },
  bdSent: { ko: '등록했습니다. 비밀번호는 잃어버리면 되찾을 수 없으니 적어 두세요.', en: 'Posted. Keep your password — it cannot be recovered.', ja: '登録しました。パスワードは復元できないので控えてください。' },
  bdDeleted: { ko: '삭제했습니다.', en: 'Deleted.', ja: '削除しました。' },
  bdErrPw: { ko: '비밀번호가 맞지 않습니다.', en: 'Wrong password.', ja: 'パスワードが違います。' },
  bdErrReq: { ko: '이름 · 비밀번호 · 제목 · 내용을 모두 채워 주세요.', en: 'Name, password, title and details are all required.', ja: '名前・パスワード・タイトル・内容をすべて入力してください。' },
  bdErrRate: { ko: '잠시 뒤에 다시 시도해 주세요 (연속 등록 제한).', en: 'Please try again shortly (posting rate limit).', ja: 'しばらくしてからもう一度お試しください（連続投稿の制限）。' },
  bdErrLocked: { ko: '비밀번호를 여러 번 틀렸습니다. 10분 뒤에 다시 시도해 주세요.', en: 'Too many wrong passwords. Please try again in 10 minutes.', ja: 'パスワードを何度も間違えました。10分後にもう一度お試しください。' },
  bdErr: { ko: '처리하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.', en: 'Something went wrong. Please try again shortly.', ja: '処理できませんでした。しばらくしてからお試しください。' },
  bdAdmin: { ko: '운영자', en: 'Owner', ja: '管理者' },
  bdAdminIn: { ko: '운영자 로그인', en: 'Owner sign-in', ja: '管理者ログイン' },
  bdAdminOut: { ko: '로그아웃', en: 'Sign out', ja: 'ログアウト' },
  bdAdminPw: { ko: '운영자 비밀번호', en: 'Owner password', ja: '管理者パスワード' },
  bdSaveReply: { ko: '답변 저장', en: 'Save reply', ja: '返信を保存' },
  bdMore: { ko: '더 보기', en: 'Load more', ja: 'もっと見る' },
  bdCount: { ko: (n) => `요청 ${n}건`, en: (n) => `${n} request${n === 1 ? '' : 's'}`, ja: (n) => `リクエスト${n}件` },
};
const T = (k, ...args) => {
  const e2 = UI[k];
  if (!e2) return k;
  const v = e2[LANG] ?? e2.ko;
  return typeof v === 'function' ? v(...args) : v;
};
/* 백신·데이터·바이러스 등 속성 공식 아이콘 (site/icons/attr-*.png) */
const ATTR_ICON = {
  백신: 'vaccine', 데이터: 'data', 바이러스: 'virus',
  프리: 'free', 배리어블: 'variable', 불명: 'unknown',
};
const attrIcon = (a) => (ATTR_ICON[a]
  ? `<img class="attr-ico" src="icons/attr-${ATTR_ICON[a]}.png" alt="" loading="lazy" decoding="async">` : '');
/* 원소 상성용 아이콘·색 클래스 */
const ELEM_UI = {
  화염: ['🔥', 'e-fire'], 수류: ['💧', 'e-water'], 자연: ['🌿', 'e-plant'], 얼음: ['❄️', 'e-ice'],
  전기: ['⚡', 'e-elec'], 대지: ['⛰️', 'e-earth'], 강철: ['⚙️', 'e-steel'], 바람: ['🌪️', 'e-wind'],
  빛: ['✨', 'e-light'], 어둠: ['🌑', 'e-dark'], 무: ['◽', 'e-none'],
};
/* 카드 좌상단 마커 — config.markImage 가 있으면 이미지, 없으면 ♥ */
const MARK_SRC = (window.SITE_CONFIG && window.SITE_CONFIG.markImage) || '';
const MARK_LABEL = (window.SITE_CONFIG && window.SITE_CONFIG.markLabel) || '표시';
const heartHTML = (cls) => `<span class="${cls}" title="${esc(MARK_LABEL)}">\u2665</span>`;
const markHTML = (cls = 'node-heart') => (MARK_SRC
  ? `<img class="${cls} is-img" src="${esc(MARK_SRC)}" alt="${esc(MARK_LABEL)}" title="${esc(MARK_LABEL)}" loading="lazy" decoding="async">`
  : heartHTML(cls));
/* \ub9c8\ucee4 \uc774\ubbf8\uc9c0\uac00 \uc5c6\uac70\ub098 \uae68\uc9c0\uba74 \u2665 \ub85c \ub300\uccb4 (\ucea1\ucc98 \ub2e8\uacc4 \uc704\uc784) */
document.addEventListener('error', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'IMG' || !t.classList.contains('is-img')) return;
  t.outerHTML = heartHTML(t.classList.contains('d-heart') ? 'd-heart' : 'node-heart');
}, true);

/* 이미지는 640px WebP 한 벌 — 그래프·목록·상세·확대 모두 같은 파일을 쓴다 */
/* 정적 문서 페이지 주소 — 언어별로 경로가 갈린다 (/d/…, /en/d/…, /ja/d/…) */
const docURL = (d) => (d.slug ? `${LANG === 'ko' ? '' : `/${LANG}`}/d/${d.slug}/` : null);
const dexURL = () => (LANG === 'ko' ? '/d/' : `/${LANG}/d/`);
/* 개인정보처리방침은 한 페이지에서 ?lang= 로 번역된다 */
const privacyURL = () => (LANG === 'ko' ? '/privacy' : `/privacy?lang=${LANG}`);
/* 소개·문의는 언어별 정적 페이지가 따로 있다 (build-pages.mjs 가 생성) */
const aboutURL = () => (LANG === 'ko' ? '/about/' : `/${LANG}/about/`);
const contactURL = () => (LANG === 'ko' ? '/contact/' : `/${LANG}/contact/`);
const CONTACT_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdTjDt4OcTi1lHEIJyi3ysACGeRZ4J-ecs0RYP0A5Kxrjaibw/viewform';
/* ── 그림 방식 (도트 · 일러스트) ──
   같은 디지몬을 두 가지로 볼 수 있다.
     dot     게임 백과사전의 16×16 도트 모델 (네 컷 움짤 · 460마리)
     illust  위키몬 공식 원화 (기본값 · 476마리 전부)
   도트가 없는 디지몬(DLC 16마리)은 조용히 일러스트로 돌아간다.
   (DOT 은 아래에서 선언하지만, 이 함수는 첫 그림을 그릴 때 비로소 불린다) */
const ART_KINDS = ['dot', 'illust'];
function artURL(d) {
  if (!d) return null;
  if (state.art === 'dot' && DOT && DOT.have[d.no]) return `images/dot/${d.no}.webp`;
  return d.img ? `images/${d.img}` : null;
}
const thumb = artURL;
const full = artURL;

/* 테마는 다크 한 벌뿐이다 — styles.css 의 :root 가 전부이고 고를 것이 없다.
   예전에 남겨 둔 localStorage 의 theme 값은 이제 아무 일도 하지 않는다. */

/* ── 텍스트 드래그 차단 (기본 차단, 좌상단 토글로 해제) ── */
/* ══════════ 상태 ══════════ */
/* 새로고침해도 현재 탭이 유지되도록 URL ?view= 에 저장한다 */
const VIEWS = ['home', 'graph', 'list', 'coll', 'card', 'skill', 'pers', 'craft', 'mission', 'jogress', 'agent', 'board'];
/* 모아 보기 탭에서 지금 보고 있는 무리 (COLLS 는 그 뷰 곁에서 자세히 적는다) */
const COLL_KEYS = ['female', 'super', 'royal', 'olympus', 'demon'];
const URL_VIEW = new URLSearchParams(location.search).get('view');
/* 첫 화면: ?view= 가 있으면 그 탭, 없으면 해시(#아구몬)가 있을 때만 그래프 — 맨 / 는 홈.
   (디지몬 링크로 들어온 사람은 바로 그래프를, 처음 온 사람은 사이트 소개를 본다) */
/* 해시(#디지몬)나 경로 주소(?from=&to=)로 들어오면 그래프, 맨 주소면 홈 */
const hasPathQuery = () => { const q = new URLSearchParams(location.search); return !!(q.get('from') && q.get('to')); };
const defaultView = () => (location.hash || hasPathQuery() ? 'graph' : 'home');
const state = {
  mode: 'tree',        // 'tree' | 'path'
  dir: localStorage.getItem('dir') === 'v' ? 'v' : 'h',  // 'h' 가로형 | 'v' 세로형
  center: '아구몬',
  from: null, to: null, slot: 'from',
  up: 2, down: 2,
  showReq: true,
  view: VIEWS.includes(URL_VIEW) ? URL_VIEW : defaultView(),
  filterGen: new Set(), filterAttr: new Set(),
  filterType: '', filterTrait: '', filterBelong: '', filterArea: '', filterHeart: false, filterRide: false,
  cardSize: ['s', 'm', 'l'].includes(localStorage.getItem('cardSize')) ? localStorage.getItem('cardSize') : 'm',
  sort: 'gen', sortDir: 1, query: '',
  tx: 0, ty: 0, scale: 1,
  // 그림 방식 — 'dot' | 'illust' | 'model'
  art: ART_KINDS.includes(localStorage.getItem('art')) ? localStorage.getItem('art') : 'illust',
  coll: (() => {
    const q = new URLSearchParams(location.search).get('coll');
    const v = q || localStorage.getItem('coll');
    return COLL_KEYS.includes(v) ? v : COLL_KEYS[0];
  })(),
};

/* ══════════ 그래프 사양 ══════════ */
// 우상단에 성격+종족 2줄이 들어가므로 이름 영역 확보를 위해 폭을 넉넉히 잡는다
// 이름은 두 줄까지, 조건 칩(.rq)은 네 줄까지 들어간다. 글자를 키우면 그만큼 칸도 넓히고
// 높여야 눌리거나 잘리지 않는다 (476마리 이름 전부가 두 줄에 들어가는 폭으로 재서 잡았다)
const SIZE = { on: { w: 305, h: 221 }, off: { w: 305, h: 102 } };
const nodeW = () => (state.showReq ? SIZE.on.w : SIZE.off.w);
const nodeH = () => (state.showReq ? SIZE.on.h : SIZE.off.h);
const GAP_MAIN = 84;   // 진화 단계(주축) 간격
const GAP_CROSS = 14;  // 같은 단계 안(교차축) 간격
const MIN_FIT = 0.5;
const isVert = () => state.dir === 'v';
// 세로형은 단계 이름을 왼쪽에 두므로 여백을 더 준다
const padX = () => (isVert() ? 112 : 60);
const padY = () => (isVert() ? 34 : 52);

/** 중심에서 앞뒤로 펼치는 트리 */
function treeSpec() {
  const col = new Map([[state.center, 0]]);
  let front = [state.center];
  for (let d = 1; d <= state.down && front.length; d++) {
    const next = [];
    for (const n of front) for (const t of byName.get(n).evoAll) if (!col.has(t)) { col.set(t, d); next.push(t); }
    front = next;
  }
  front = [state.center];
  for (let d = 1; d <= state.up && front.length; d++) {
    const next = [];
    for (const n of front) for (const p of byName.get(n).preAll) if (!col.has(p)) { col.set(p, -d); next.push(p); }
    front = next;
  }
  const edges = [];
  for (const [name] of col) for (const t of byName.get(name).evoAll) if (col.has(t)) edges.push([name, t]);
  return { col, edges, highlight: new Set(), center: state.center };
}

/* ── 캐시: 최근 사용분만 남기는 LRU ── */
function lru(limit) {
  const m = new Map();
  return {
    has: (k) => m.has(k),
    get(k) { if (!m.has(k)) return undefined; const v = m.get(k); m.delete(k); m.set(k, v); return v; },
    set(k, v) { if (m.has(k)) m.delete(k); m.set(k, v); if (m.size > limit) m.delete(m.keys().next().value); return v; },
    get size() { return m.size; },
  };
}
const distCache = lru(200);   // `evo|아구몬` → Map(이름 → 거리)
const pathCache = lru(400);   // `아구몬>오메가몬` → 경로 결과

/** 너비 우선 탐색: start 에서 각 노드까지의 최소 진화 단계 수 */
function bfsDist(start, key) {
  const ck = `${key}|${start}`;
  const hit = distCache.get(ck);
  if (hit) return hit;
  const dist = new Map([[start, 0]]);
  const q = [start];
  for (let head = 0; head < q.length; head++) {
    const n = q[head], d = dist.get(n);
    for (const t of byName.get(n)[key]) if (!dist.has(t)) { dist.set(t, d + 1); q.push(t); }
  }
  return distCache.set(ck, dist);
}

/** A → B 최단 경로(길이가 같은 경로는 모두 포함) */
function findPaths(a, b) {
  const ck = `${a}>${b}`;
  if (pathCache.has(ck)) return pathCache.get(ck);
  let out = null;
  if (a === b) {
    out = { len: 0, nodes: new Set([a]), edges: [], dist: new Map([[a, 0]]) };
  } else {
    // 진화만이 아니라 역진화(하위 단계로 되돌아가기)도 허용하는 무방향 최단 경로.
    // 예) 오로치몬 → (역진화) 델타몬 → 스컬벌키몬
    const dA = bfsDist(a, 'all');
    if (dA.has(b)) {
      const L = dA.get(b);
      const dB = bfsDist(b, 'all'); // 각 노드에서 b 까지 남은 거리
      const nodes = new Set();
      for (const [n, da] of dA) {
        const db = dB.get(n);
        if (db !== undefined && da + db === L) nodes.add(n);
      }
      const edges = [];
      for (const n of nodes) {
        for (const t of byName.get(n).all) {
          if (nodes.has(t) && dA.get(n) + 1 === dA.get(t)) edges.push([n, t]);
        }
      }
      out = { len: L, nodes, edges, dist: dA };
    }
  }
  return pathCache.set(ck, out);
}

/* ── 유휴 시간 선계산 ── */
const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 1));
const warmQ = [];
let warming = false;
function warm(tasks) {
  for (const t of tasks) warmQ.push(t);
  if (warming) return;
  warming = true;
  idle(function step(dl) {
    while (warmQ.length && (dl.timeRemaining() > 3 || dl.didTimeout)) {
      const [start, key] = warmQ.shift();
      if (byName.has(start)) bfsDist(start, key);
    }
    if (warmQ.length) idle(step); else warming = false;
  }, { timeout: 900 });
}
/** 출발·도착 후보 주변 거리표를 미리 만들어 둔다 */
function warmAround(name) {
  const d = byName.get(name);
  if (!d) return;
  warm([[name, 'all'], [name, 'evoAll'], [name, 'preAll']]);
  warm(d.all.map((n) => [n, 'all']));
}

function pathSpec() {
  const { from, to } = state;
  const res = findPaths(from, to);
  if (!res) return { error: true };
  const col = new Map();
  for (const n of res.nodes) col.set(n, res.dist ? res.dist.get(n) : 0);
  return { col, edges: res.edges, highlight: new Set([from, to]), center: from, len: res.len, count: res.nodes.size };
}

/* ══════════ 레이아웃 ══════════ */
function layout(spec) {
  const NW = nodeW(), NH = nodeH();
  // 열은 "중심에서의 거리"가 아니라 세대로 나눈다.
  // 합체 진화(궁극체+완전체 → 초궁극체)처럼 단계가 어긋나는 경우에도
  // 완전체는 완전체 열에, 궁극체는 궁극체 열에만 놓이도록 하기 위함이다.
  const colOf = (name) => GEN_RANK.get(byName.get(name).gen) ?? 99;
  const cols = new Map();
  for (const name of spec.col.keys()) {
    const c = colOf(name);
    if (!cols.has(c)) cols.set(c, []);
    cols.get(c).push(name);
  }
  const keys = [...cols.keys()].sort((a, b) => a - b);
  for (const k of keys) cols.get(k).sort((a, b) => byName.get(a).no - byName.get(b).no);
  const pos = new Map();
  const reindex = () => { for (const k of keys) cols.get(k).forEach((n, i) => pos.set(n, i)); };
  reindex();
  const bary = (name, side) => {
    const rel = byName.get(name)[side === 'prev' ? 'preAll' : 'evoAll'];
    const v = rel.filter((r) => pos.has(r)).map((r) => pos.get(r));
    return v.length ? v.reduce((x, y) => x + y, 0) / v.length : pos.get(name);
  };
  for (let pass = 0; pass < 5; pass++) {
    for (const k of (pass % 2 ? [...keys].reverse() : keys)) {
      const side = pass % 2 ? 'next' : 'prev';
      const arr = cols.get(k);
      const w = new Map(arr.map((n) => [n, bary(n, side)]));
      arr.sort((a, b) => (w.get(a) - w.get(b)) || (byName.get(a).no - byName.get(b).no));
      reindex();
    }
  }
  // 주축 = 진화 단계 방향, 교차축 = 같은 단계 안에서 늘어서는 방향
  const vert = isVert();
  const mainStep = (vert ? NH : NW) + GAP_MAIN;
  const crossSize = vert ? NW : NH;
  const crossStep = crossSize + GAP_CROSS;
  const maxRows = Math.max(...keys.map((k) => cols.get(k).length));
  const crossTotal = maxRows * crossStep - GAP_CROSS;

  const place = new Map();
  const heads = [];
  keys.forEach((k, ci) => {
    const arr = cols.get(k);
    const c0 = (crossTotal - (arr.length * crossStep - GAP_CROSS)) / 2;
    const main = ci * mainStep;
    arr.forEach((n, i) => {
      const cross = c0 + i * crossStep;
      place.set(n, vert ? { x: cross, y: main, col: k } : { x: main, y: cross, col: k });
    });
    // 열 하나 = 세대 하나
    heads.push({ main, label: byName.get(arr[0]).gen });
  });
  const mainTotal = keys.length * mainStep - GAP_MAIN;
  return {
    place, keys, cols, heads, vert,
    width: vert ? crossTotal : mainTotal,
    height: vert ? mainTotal : crossTotal,
  };
}

/* ══════════ 렌더 ══════════ */
const stage = $('#stage'), canvas = $('#canvas'), svg = $('#edges'), nodesEl = $('#nodes');
const SVG_NS = 'http://www.w3.org/2000/svg';
let currentLayout = null;

function nodeHTML(d, cls) {
  const t = thumb(d);
  const reqs = state.showReq ? d.reqs : [];
  const shown = reqs.slice(0, 4), rest = reqs.length - shown.length;
  return `<span class="node-type">${esc(typeL(d.type) || '-')}</span>${persTag(d.pers, 'node-pers')}${d.heart ? markHTML('node-heart') : ''}<div class="node-top">
      ${t ? `<img class="node-img" src="${t}" alt="" loading="lazy" decoding="async">`
          : `<div class="node-img ph">?</div>`}
      ${d.ride ? `<span class="node-ride" title="${esc(T('kRide') + ' ' + T('rideYes'))}">🐎</span>` : ''}
      <div class="node-body">
        <div class="node-name">${esc(dn(d))}</div>
        <div class="node-meta">
          <span class="tag gen" style="--gc:${genColor(d.gen)}">${esc(genShort(d.gen))}</span>
          <span class="tag attr">${attrIcon(d.attr)}${esc(attrLabel(d.attr))}</span>
        </div>
      </div>
    </div>` +
    (state.showReq
      ? `<div class="node-req">${
          reqs.length
            ? shown.map((r) => `<span class="rq rq-${r.k}" title="${esc(reqF(r))}">${esc(reqT(r))}</span>`).join('') +
              (rest > 0 ? `<span class="rq rq-more" title="${esc(reqs.slice(4).map((r) => reqF(r)).join('\n'))}">+${rest}</span>` : '')
            : `<span class="rq rq-none">${T('reqNone')}</span>`
        }</div>`
      : '');
}

function renderGraph(fit = true) {
  const spec = state.mode === 'path' ? pathSpec() : treeSpec();
  if (spec.error) {
    svg.innerHTML = '';
    nodesEl.innerHTML = `<div class="graph-msg">
      <strong>${esc(dnBy(state.from))} → ${esc(dnBy(state.to))}</strong>${esc(T('graphMsgNone'))}
      <span>${esc(T('graphMsgSub'))}</span></div>`;
    canvas.style.transform = 'none';
    canvas.style.width = canvas.style.height = 'auto';
    $('#graph-stat').textContent = T('pathNone');
    currentLayout = null;
    headsEl.innerHTML = '';
    return;
  }

  const NW = nodeW(), NH = nodeH();
  const PX = padX(), PY = padY(), vert = isVert();
  const lay = layout(spec);
  currentLayout = lay;

  svg.setAttribute('width', lay.width + PX * 2);
  svg.setAttribute('height', lay.height + PY * 2);
  svg.innerHTML = `<defs>
    <marker id="ar" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" class="arrow"/></marker>
    <marker id="ar-hot" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" class="arrow hot"/></marker>
    <marker id="ar-mode" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" class="arrow mchg"/></marker>
    <marker id="ar-mode-s" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 Z" class="arrow mchg"/></marker>
    <marker id="ar-back" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M0,0 L10,5 L0,10 Z" class="arrow back"/></marker>
  </defs>`;
  canvas.style.width = `${lay.width + PX * 2}px`;
  canvas.style.height = `${lay.height + PY * 2}px`;

  const edgeMap = new Map();
  let drawn = 0;
  for (const [a, b] of spec.edges) {
    const mode = isModeEdge(a, b);
    // 모드 체인지는 양방향 관계라 한 번만 그리고 화살표를 양 끝에 단다
    if (mode && edgeMap.has(`${b} ${a}`)) continue;
    const back = !mode && !byName.get(a).evoSet.has(b); // 역진화(하위 단계로 되돌아가기)
    const A = lay.place.get(a), B = lay.place.get(b);
    const p = document.createElementNS(SVG_NS, 'path');
    let d;
    if (B.col > A.col) {
      // 다음 단계로: 가로형은 오른쪽, 세로형은 아래쪽으로 뻗는다
      if (vert) {
        const x1 = PX + A.x + NW / 2, y1 = PY + A.y + NH;
        const x2 = PX + B.x + NW / 2, y2 = PY + B.y;
        const dy = Math.max(30, (y2 - y1) * 0.55);
        d = `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
      } else {
        const x1 = PX + A.x + NW, y1 = PY + A.y + NH / 2;
        const x2 = PX + B.x, y2 = PY + B.y + NH / 2;
        const dx = Math.max(34, (x2 - x1) * 0.55);
        d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
      }
    } else if (B.col < A.col) {
      // 이전 단계로(역진화): 진행 방향만 반대인 같은 모양의 곡선
      if (vert) {
        const x1 = PX + A.x + NW / 2, y1 = PY + A.y;
        const x2 = PX + B.x + NW / 2, y2 = PY + B.y + NH;
        const dy = Math.max(30, (y1 - y2) * 0.55);
        d = `M${x1},${y1} C${x1},${y1 - dy} ${x2},${y2 + dy} ${x2},${y2}`;
      } else {
        const x1 = PX + A.x, y1 = PY + A.y + NH / 2;
        const x2 = PX + B.x + NW, y2 = PY + B.y + NH / 2;
        const dx = Math.max(34, (x1 - x2) * 0.55);
        d = `M${x1},${y1} C${x1 - dx},${y1} ${x2 + dx},${y2} ${x2},${y2}`;
      }
    } else if (vert) {
      // 같은 단계 안 — 세로형은 같은 행이 옆으로 늘어서므로 아래로 부풀려 카드를 피한다
      const sx = PX + A.x + NW / 2, sy = PY + A.y + NH;
      const ex = PX + B.x + NW / 2, ey = PY + B.y + NH;
      const sag = 34 + Math.abs(ex - sx) * 0.12;
      d = `M${sx},${sy} C${sx},${sy + sag} ${ex},${ey + sag} ${ex},${ey}`;
    } else {
      // 가로형은 같은 열이 위아래로 쌓이므로 오른쪽으로 부풀려 카드를 피한다
      const sx = PX + A.x + NW, sy = PY + A.y + NH / 2;
      const ex = PX + B.x + NW, ey = PY + B.y + NH / 2;
      const sag = 34 + Math.abs(ey - sy) * 0.12;
      d = `M${sx},${sy} C${sx + sag},${sy} ${ex + sag},${ey} ${ex},${ey}`;
    }
    p.setAttribute('d', d);
    if (mode) {
      p.classList.add('mchg');
      p.setAttribute('marker-end', 'url(#ar-mode)');
      p.setAttribute('marker-start', 'url(#ar-mode-s)');
    } else if (back) {
      p.classList.add('back');
      p.setAttribute('marker-end', 'url(#ar-back)');
    } else {
      p.setAttribute('marker-end', 'url(#ar)');
    }
    if (state.mode === 'path') p.classList.add('hot');
    svg.appendChild(p);
    drawn++;
    // 이름에 공백이 들어가는 디지몬("오메가몬 즈왈트" 등)이 있어
    // 이름에 절대 안 나오는 쉼표를 구분자로 쓴다 (전 476마리 확인)
    edgeMap.set(`${a},${b}`, p);
    if (mode) edgeMap.set(`${b},${a}`, p); // 반대쪽 카드 호버에서도 같은 간선이 켜지도록
  }

  nodesEl.innerHTML = '';
  const frag = document.createDocumentFragment();
  renderHeads(lay);
  for (const [name, p] of lay.place) {
    const d = byName.get(name);
    let cls = 'node';
    if (state.mode === 'path') {
      if (name === state.from) cls += ' center pin-from';
      else if (name === state.to) cls += ' center pin-to';
    } else if (name === state.center) cls += ' center';
    const btn = el('button', cls);
    btn.type = 'button';
    btn.dataset.name = name;
    btn.style.left = `${PX + p.x}px`;
    btn.style.top = `${PY + p.y}px`;
    btn.style.width = `${NW}px`;
    btn.style.height = `${NH}px`;
    btn.style.setProperty('--nc', ATTR_COLOR[d.attr] || 'var(--a-unknown)');
    btn.innerHTML = nodeHTML(d, cls);
    frag.appendChild(btn);
  }
  nodesEl.appendChild(frag);

  $('#graph-stat').textContent = state.mode === 'path'
    ? T('statPath', spec.len, spec.count, drawn)
    : T('statTree', lay.place.size, drawn);

  // 연결 강조 — 모드 체인지 간선은 전용 마커(보라)를 유지한다
  const restMarker = (path) => path.classList.contains('mchg') ? 'url(#ar-mode)'
    : path.classList.contains('back') ? 'url(#ar-back)' : 'url(#ar)';
  nodesEl.onpointerover = (e) => {
    const n = e.target.closest('.node');
    if (!n) return;
    const name = n.dataset.name, keep = new Set([name]);
    for (const [k, path] of edgeMap) {
      const [a, b] = k.split(',');
      const on = a === name || b === name;
      path.classList.toggle('hot', on);
      path.classList.toggle('dim', !on);
      path.setAttribute('marker-end', on ? (path.classList.contains('mchg') ? 'url(#ar-mode)' : 'url(#ar-hot)') : restMarker(path));
      if (on) { keep.add(a); keep.add(b); }
    }
    for (const nd of nodesEl.children) if (nd.classList.contains('node')) nd.classList.toggle('dim', !keep.has(nd.dataset.name));
  };
  nodesEl.onpointerout = (e) => {
    if (e.relatedTarget && nodesEl.contains(e.relatedTarget)) return;
    for (const path of edgeMap.values()) {
      path.classList.remove('dim');
      path.classList.toggle('hot', state.mode === 'path');
      path.setAttribute('marker-end', restMarker(path));
    }
    for (const nd of nodesEl.children) nd.classList.remove('dim');
  };

  if (fit) fitView(); else applyTransform();
}

function fitView() {
  if (!currentLayout) return;
  const w = canvas.offsetWidth, h = canvas.offsetHeight;
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const raw = Math.min(sw / w, sh / h, 1);
  // 조건까지 표시하는 큰 카드는 더 작게 줄여도 읽을 수 있다
  const floor = sw < 700 ? 0.3 : (state.showReq ? 0.38 : MIN_FIT);
  const s = Math.max(raw, floor);
  state.scale = s;
  if (raw >= floor) {
    state.tx = (sw - w * s) / 2;
    state.ty = (sh - h * s) / 2;
  } else {
    const anchor = state.mode === 'path' ? state.from : state.center;
    const p = currentLayout.place.get(anchor);
    const PX = padX(), PY = padY();
    state.tx = w * s <= sw ? (sw - w * s) / 2 : sw / 2 - (PX + (p ? p.x : 0) + nodeW() / 2) * s;
    state.ty = h * s <= sh ? (sh - h * s) / 2 : sh / 2 - (p ? PY + p.y + nodeH() / 2 : h / 2) * s;
  }
  applyTransform();
}
function applyTransform() {
  canvas.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
  placeHeads();
}

/* 세대 머리말은 캔버스 바깥에 두어 확대·이동해도 늘 같은 크기로 가장자리에 붙어 있게 한다 */
const headsEl = $('#heads');
function renderHeads(lay) {
  headsEl.className = lay.vert ? 'heads vert' : 'heads';
  headsEl.innerHTML = lay.heads
    .map((h) => `<div class="col-head"><span>${esc(genL(h.label))}</span></div>`).join('');
  placeHeads();
}
function placeHeads() {
  if (!currentLayout) { headsEl.innerHTML = ''; return; }
  const { vert, heads } = currentLayout;
  const s = state.scale, PX = padX(), PY = padY(), NW = nodeW(), NH = nodeH();
  headsEl.childNodes.forEach((n, i) => {
    const h = heads[i];
    if (!h) return;
    if (vert) {
      n.style.top = `${state.ty + (PY + h.main + NH / 2) * s - 11}px`;
      n.style.left = '0px';
      n.style.width = `${Math.max(94, (PX - 14) * s)}px`;
    } else {
      n.style.left = `${state.tx + (PX + h.main) * s}px`;
      n.style.top = '0px';
      n.style.width = `${NW * s}px`;
    }
  });
}

/* 팬 & 줌 — 터치는 두 손가락 핀치로 확대/축소 */
const pointers = new Map();   // 활성 포인터 추적 (노드 위에서 시작한 손가락도 핀치에 참여)
let drag = null, pinch = null;
stage.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
      scale: state.scale, tx: state.tx, ty: state.ty,
    };
    drag = null;
    stage.classList.add('dragging');
    return;
  }
  if (e.target.closest('.node')) return;   // 노드 위 한 손가락은 탭(선택)으로 남겨둔다
  if (e.target.closest('.zoom-pad')) return;   // 확대·축소 단추도 끌기로 치지 않는다
  drag = { x: e.clientX, y: e.clientY, tx: state.tx, ty: state.ty, id: e.pointerId };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('dragging');
});
stage.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (p) { p.x = e.clientX; p.y = e.clientY; }
  if (pinch && pointers.size >= 2) {
    const r = stage.getBoundingClientRect();
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (!dist) return;
    const next = Math.min(3, Math.max(0.15, pinch.scale * (dist / pinch.dist)));
    const k = next / pinch.scale;
    const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    state.tx = mx - (pinch.mx - r.left - pinch.tx) * k;
    state.ty = my - (pinch.my - r.top - pinch.ty) * k;
    state.scale = next;
    applyTransform();
    return;
  }
  if (!drag || e.pointerId !== drag.id) return;
  state.tx = drag.tx + (e.clientX - drag.x);
  state.ty = drag.ty + (e.clientY - drag.y);
  applyTransform();
});
const endDrag = (e) => {
  if (e) pointers.delete(e.pointerId);
  if (pinch && pointers.size < 2) {
    pinch = null;
    // 한 손가락이 남았으면 그 손가락으로 자연스럽게 팬을 이어간다
    const rest = [...pointers.entries()][0];
    if (rest) drag = { x: rest[1].x, y: rest[1].y, tx: state.tx, ty: state.ty, id: rest[0] };
  }
  if (drag && e && e.pointerId === drag.id) drag = null;
  if (!pointers.size) { drag = null; pinch = null; stage.classList.remove('dragging'); }
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
/* 가리킨 자리를 붙든 채 배율만 바꾼다 — 휠도 단추도 이 길을 쓴다 */
function graphZoom(next, mx, my) {
  next = Math.min(3, Math.max(0.15, next));
  const k = next / state.scale;
  state.tx = mx - (mx - state.tx) * k;
  state.ty = my - (my - state.ty) * k;
  state.scale = next;
  applyTransform();
}
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  graphZoom(state.scale * Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
/* 빈 자리를 두 번 두드리면 그 지점을 붙든 채 확대 — 이미 확대돼 있으면 전체 보기로 되돌린다.
   (노드 위는 제외 — 거기 두드리기는 「그 디지몬 선택」이다) */
let tapDown = null, lastTap = null;
stage.addEventListener('pointerdown', (e) => {
  tapDown = e.pointerType !== 'mouse' && pointers.size === 1 ? { x: e.clientX, y: e.clientY } : null;
});
stage.addEventListener('pointerup', (e) => {
  const d = tapDown; tapDown = null;
  if (!d || pointers.size || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
  if (e.target.closest('.node') || e.target.closest('.zoom-pad')) return;
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 32) {
    lastTap = null;
    if (state.scale >= 1.6) fitView();
    else graphZoom(state.scale * 1.8, x, y);
    return;
  }
  lastTap = { t: e.timeStamp, x, y };
});

$('#graph-zoom').addEventListener('click', (e) => {
  const b = e.target.closest('[data-grzoom]');
  if (!b) return;
  const k = b.dataset.grzoom;
  if (k === '0') fitView();
  else graphZoom(state.scale * (k === '+' ? 1.25 : 0.8), stage.clientWidth / 2, stage.clientHeight / 2);
});

nodesEl.addEventListener('click', (e) => {
  const n = e.target.closest('.node');
  if (n) select(n.dataset.name);
});

/* ══════════ 상세 패널 ══════════ */
const detail = $('#detail');

/* ── 패널 폭 ──
   패널과 본문 사이의 띠를 끌어 넓힌다. 인게임 화면·시전 장면이 패널 폭을 그대로
   받아 커지므로 크게 보고 싶으면 여기를 넓히면 된다. 정한 값은 기억한다.
   폭은 인라인 스타일(--detail-w)로 얹으므로 좁은 화면용 기본값보다 늘 세다. */
const dResize = $('#detail-resize');
const DW_MIN = 300, DW_MAX = 900;
const dwCap = () => Math.max(DW_MIN, Math.min(DW_MAX, window.innerWidth - 380));
const dwNow = () => detail.getBoundingClientRect().width;
function setDetailW(px, save) {
  const w = Math.round(Math.max(DW_MIN, Math.min(dwCap(), px)));
  document.documentElement.style.setProperty('--detail-w', `${w}px`);
  if (dResize) dResize.setAttribute('aria-valuenow', String(w));
  if (save) localStorage.setItem('detailW', String(w));
  return w;
}
function resetDetailW() {
  document.documentElement.style.removeProperty('--detail-w');
  localStorage.removeItem('detailW');
}
if (Number(localStorage.getItem('detailW'))) setDetailW(Number(localStorage.getItem('detailW')), false);
if (dResize) {
  const dragging = () => dResize.classList.contains('dragging');
  dResize.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    dResize.setPointerCapture(e.pointerId);
    dResize.classList.add('dragging');
    document.body.classList.add('resizing');
    e.preventDefault();
  });
  dResize.addEventListener('pointermove', (e) => {
    if (dragging()) setDetailW(window.innerWidth - e.clientX - 3, false);
  });
  const drop = (e) => {
    if (!dragging()) return;
    dResize.classList.remove('dragging');
    document.body.classList.remove('resizing');
    try { dResize.releasePointerCapture(e.pointerId); } catch { /* 이미 놓였다 */ }
    localStorage.setItem('detailW', String(Math.round(dwNow())));
  };
  dResize.addEventListener('pointerup', drop);
  dResize.addEventListener('pointercancel', drop);
  dResize.addEventListener('dblclick', resetDetailW);
  /* 키보드로도 — 화살표 16px(Shift 48px), Home 은 기본값 */
  dResize.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === 'ArrowLeft') setDetailW(dwNow() + step, true);
    else if (e.key === 'ArrowRight') setDetailW(dwNow() - step, true);
    else if (e.key === 'Home') resetDetailW();
    else return;
    e.preventDefault();
  });
}
/* 창이 좁아지면 그래프가 사라지지 않게 다시 가둔다 (바텀시트로 바뀌는 좁은 화면은 그대로 둔다) */
window.addEventListener('resize', () => {
  if (window.innerWidth > 860 && document.documentElement.style.getPropertyValue('--detail-w')) {
    setDetailW(dwNow(), false);
  }
});
const resClass = (s) => ({ '◎': 'w2', '○': 'w1', '△': 'r1', '×': 'r2' }[s] || '');
function resBlock(labels, syms, kind) {
  const items = labels.map((l, i) => [l, syms[i]]).filter(([, s]) => s && s !== '-');
  if (!items.length) return `<div class="d-note">${T('noMatchups')}</div>`;
  return `<div class="res-grid">${items.map(([l, s]) => {
    const ui = kind === 'elem' ? ELEM_UI[l] : null;
    const ico = kind === 'attr' ? attrIcon(l) : (ui ? `<span class="res-ico">${ui[0]}</span>` : '');
    const lab = kind === 'elem' ? elemResL(l) : attrResL(l);
    return `<span class="res ${resClass(s)}${ui ? ` ${ui[1]}` : ''}"><b>${s}</b>${ico}${esc(lab)}</span>`;
  }).join('')}</div>`;
}
function linkChips(names) {
  if (!names.length) return `<div class="d-note">${T('none')}</div>`;
  return `<div class="d-links">${names.map((n) => {
    const d = byName.get(n);
    if (!d) return '';
    const t2 = thumb(d);
    return `<button class="d-link" type="button" data-goto="${esc(n)}">${
      t2 ? `<img src="${t2}" alt="" loading="lazy">` : '<span class="dot">?</span>'
    }${esc(dn(d))}</button>`;
  }).join('')}</div>`;
}
const ELEM_CLASS = {
  불: 'e-fire', 물: 'e-water', 풀: 'e-plant', 얼음: 'e-ice', 전기: 'e-elec', 땅: 'e-earth',
  강철: 'e-steel', 바람: 'e-wind', 빛: 'e-light', 어둠: 'e-dark', 무: 'e-none',
  회복: 'e-heal', 강화: 'e-buff', 약화: 'e-debuff', '-': 'e-none',
};
/* clip 이 있으면 카드째 눌러 그 기술의 시전 장면을 편다.
   움짤이 200KB 씩이라 처음 펼 때 비로소 받는다(src 를 그때 넣는다). */
function skClip(clip, title) {
  if (!clip) return '';
  const cr = shotCredit();
  return `<figure class="sk-clip">
      <img data-src="images/ingame/${clip.no}-s${clip.i}.webp" alt="${esc(title)} ${esc(T('shotSkill'))}" decoding="async">
      <figcaption><b>${esc(clip.label || title)}</b>${cr ? ` · ${cr}` : ''}</figcaption>
    </figure>`;
}
function skPlayBtn(clip) {
  return clip
    ? `<button class="sk-play" type="button" data-clip="1" aria-expanded="false" title="${esc(T('skPlay'))}"><span>▶</span></button>`
    : '';
}
function skillCard(name, lv, clip) {
  const s = SKILL.get(name);
  const cls = `skill${clip ? ' has-clip' : ''}`;
  if (!s) {
    return `<div class="${cls}"><div class="sk-head"><b>${esc(name)}</b><span class="sk-right">${
      lv != null ? `<span class="sk-lv">Lv.${lv}</span>` : ''}${skPlayBtn(clip)}</span></div>
      <div class="sk-desc">${T('skillNoDetail')}</div>${skClip(clip, name)}</div>`;
  }
  const meta = [skTypeL(s.type), rangeL(s.range)].filter(Boolean).map(esc).join(' · ');
  return `<div class="${cls}">
    <div class="sk-head"><b>${esc(skName(s))}</b>
      <span class="sk-right">${lv != null ? `<span class="sk-lv">Lv.${lv}</span>` : ''}<span class="sk-sp">SP ${s.sp}</span>${skPlayBtn(clip)}</span></div>
    <div class="sk-meta"><span class="sk-elem ${ELEM_CLASS[s.elem] || 'e-none'}">${esc(skElemL(s.elem))}</span>${meta ? `<span>${meta}</span>` : ''}${
      s.pow !== '' && s.pow != null && s.pow !== '-' ? `<span class="sk-pow">${esc(T('powShort', s.pow))}</span>` : ''}</div>
    ${s.desc ? `<div class="sk-desc">${esc(skDesc(s))}</div>` : ''}
    ${skClip(clip, skName(s))}
  </div>`;
}

/* ── 공식 도감(digimon.net) 프로필 ──
   설명문은 3개 국어를 합치면 1MB 가 넘어 digimon.js 에 싣지 않는다. 상세 패널을
   처음 열 때 현재 언어 파일 하나만 늦게 받고, 다 받으면 열려 있던 디지몬을 다시 그린다.
   file:// 로 열어도 동작해야 하므로 fetch 가 아니라 <script> 태그를 붙인다. */
const DATA_BASE = (() => {
  const s = [...document.scripts].find((x) => /data\/digimon\.js(\?|$)/.test(x.getAttribute('src') || ''));
  return s ? s.src.replace(/digimon\.js(\?.*)?$/, '') : 'data/';
})();
let PROFILE = null;          // mon 인덱스 순 배열
let profileState = 'idle';   // idle → loading → done | fail
/* 이미 실려 있는 window.DIGIMON_PROFILE 이 현재 언어면 그대로 쓴다
   (문서에서 미리 넣어 둔 경우와 테스트용) */
function adoptProfile() {
  const p = window.DIGIMON_PROFILE;
  PROFILE = p && p.l === LANG && Array.isArray(p.t) ? p.t : null;
  return !!PROFILE;
}
function loadProfiles() {
  if (profileState !== 'idle') return;
  if (adoptProfile()) { profileState = 'done'; return; }
  profileState = 'loading';
  const lang = LANG;
  const s = document.createElement('script');
  s.src = `${DATA_BASE}profile.${lang}.js`;
  s.async = true;
  s.onload = () => {
    if (lang !== LANG) return;   // 받는 사이에 언어를 바꿨다 — 늦게 온 것은 버린다
    profileState = adoptProfile() ? 'done' : 'fail';
    if (PROFILE && state.center) renderDetail(state.center);
  };
  s.onerror = () => { profileState = 'fail'; };   // 파일이 없으면 프로필만 조용히 빠진다
  document.head.appendChild(s);
}
/* 언어를 바꾸면 다른 언어 파일을 다시 받아야 한다 */
function resetProfiles() { PROFILE = null; profileState = 'idle'; }
const REF_SEG = { ko: 'reference_ko', en: 'reference_en', ja: 'reference' };
/* 도감 페이지에 실린 저작권 표기 그대로 — 번역하지 않는다 */
const PROFILE_COPYRIGHT = '©BANDAI ©本郷あきよし・東映アニメーション';
const refURL = (d) => `https://digimon.net/${REF_SEG[LANG]}/detail.php?directory_name=${encodeURIComponent(d.ref)}`;
/* 도감 본문은 한 문단이 통째로 붙어 있어 읽기 힘들다 — 문장마다 줄을 나눈다.
   ㆍ닫는 괄호·따옴표는 앞 문장에 붙인다. ASCII " ' 는 여닫이가 같아 넣지 않는다
     (넣으면 「… 디지몬. "성실의 캡슐"은 …」 처럼 다음 문장이 안 끊긴다)
   ㆍ마침표 뒤에 공백이 있어야 끊는다 — 「99.9%」 「Digimon..」 같은 곳이 갈라지지 않는다
   ㆍ「Symphony No. 1」 처럼 약어 뒤나, 「야생(?)」 같은 짧은 삽입구는 뒷문장에 붙인다 */
const SENT_CLOSE = ')\\]}）］｝」』】〉》”’';
const SENT_RE = new RegExp(`([.!?]+[${SENT_CLOSE}]*\\s+|[。！？]+[${SENT_CLOSE}]*)(?=[^\\s${SENT_CLOSE}])`, 'g');
const SENT_ABBR = /\b(?:no|nos|mr|mrs|ms|dr|st|vs|etc|vol|fig|approx)\.$/i;
const SENT_MIN = 10;
function sentences(para) {
  const out = [];
  for (const s of para.replace(SENT_RE, '$1\u0000').split('\u0000')) {
    const prev = out[out.length - 1];
    if (prev !== undefined && (SENT_ABBR.test(prev.trimEnd()) || prev.trim().length < SENT_MIN)) out[out.length - 1] += s;
    else out.push(s);
  }
  if (out.length > 1 && out[out.length - 1].trim().length < SENT_MIN) out[out.length - 2] += out.pop();
  return out.map((s) => s.trim()).filter(Boolean);
}
/* 평소에는 접어 두고, 펴면 그 상태를 화면 전체에서 기억한다 — 디지몬을 옮겨 다녀도 유지된다.
   키 이름이 profOpen 이 아니라 profileShow 인 이유: 예전에는 기본이 펼침이라 그 시절
   브라우저에 profOpen=1 이 남아 있다. 그 값을 그대로 읽으면 계속 펼쳐진 채로 뜬다. */
let profileOpen = localStorage.getItem('profileShow') === '1';
function profileBlock(d) {
  if (!d.ref) return '';
  const txt = PROFILE ? PROFILE[d.mi] || '' : '';
  if (!txt) return '';
  const body = txt.split('\n')
    .map((p) => `<div class="pp">${sentences(p).map((s) => `<p>${esc(s)}</p>`).join('')}</div>`).join('');
  /* 여는 버튼은 아래에 둔다 — summary 는 details 의 첫 자식이어야 해서 자리는 CSS 로 옮긴다 */
  return `<div class="d-sec">
    <h3>${T('secProfile')}</h3>
    <details class="d-prof"${profileOpen ? ' open' : ''}>
      <summary class="d-more">
        <span class="lbl-open">${esc(T('profileOpen'))}</span><span class="lbl-close">${esc(T('profileClose'))}</span>
        <span class="caret" aria-hidden="true">▾</span>
      </summary>
      <div class="d-profile">${body}</div>
      <p class="d-src"><a href="${esc(refURL(d))}" target="_blank" rel="noopener noreferrer">${
        esc(T('profileSrc'))} →</a><span class="d-cr">${PROFILE_COPYRIGHT}</span></p>
    </details></div>`;
}

/* ══════════ 인게임 화면 캡처 ══════════
   site/data/ingame.js 에 보유 목록이 있고 이미지는 images/ingame/ 에 있다.
     mon[번호].d      도감 화면 <번호>.webp        — 디지몬에 딸린다
     mon[번호].s[i]   전용 기술 이름 <번호>-s(i+1).webp — 그 기술에 딸린다
   없으면 해당 자리는 통째로 나오지 않는다. 출처 표기는 필수. */
const INGAME = window.DIGIMON_INGAME || null;
const DOT = window.DIGIMON_DOT || null;
const dotSite = () => (DOT && DOT.src) || null;
const shotSite = () => (INGAME && INGAME.src) || null;
const shotMon = (no) => (INGAME && INGAME.mon && INGAME.mon[no]) || null;
/* 이름 견주기 — 두 단계.
   조그레스 전용기는 이름에 머리만 붙었을 뿐 시전 장면이 바탕 기술과 같아 머리는 늘 뗀다.
   꼬리(#n)는 같은 이름의 다른 갈래라 장면도 갈래마다 따로 있다 — 꼬리까지 맞는 것을
   먼저 찾고(고양이 펀치#1 은 가트몬, #2 는 블랙가트몬), 꼬리 없는 이름일 때만
   갈래 전부로 넓혀 찾는다. 꼬리 달린 이름이 제 갈래 장면을 못 찾았다고 남의 갈래
   장면을 빌려 오지는 않는다. */
const JOG_RE = /^(조그레스|jogress|ジョグレス)\s*[:：]\s*/i;
const exactSk = (n) => String(n || '').replace(JOG_RE, '').trim();
const bareSk = (n) => exactSk(n).replace(/#\d+$/, '').trim();
/* 이 기술의 시전 장면이 있으면 {no, i, label} — 없으면 null */
function shotFor(no, skill) {
  const m = shotMon(no);
  if (!m || !m.s) return null;
  let i = m.s.findIndex((x) => x && exactSk(x) === exactSk(skill));
  if (i < 0 && !/#\d+$/.test(exactSk(skill)))
    i = m.s.findIndex((x) => x && bareSk(x) === bareSk(skill));
  return i < 0 ? null : { no, i: i + 1, label: m.s[i] };
}
/* 기술 이름 → 그 기술의 시전 장면. 같은 이름을 여러 디지몬이 쓰면 여러 장이 된다.
   스킬 탭이 쓰는 색인이라 처음 찾을 때 한 번만 세운다. */
let CLIP_IDX = null;
function clipsFor(name) {
  if (!CLIP_IDX) {
    CLIP_IDX = { exact: new Map(), bare: new Map() };
    const mon = (INGAME && INGAME.mon) || {};
    for (const no of Object.keys(mon)) {
      ((mon[no] || {}).s || []).forEach((nm, i) => {
        if (!nm) return;
        const rec = { no: Number(no), i: i + 1, label: nm };
        const push = (map, k) => { if (!map.has(k)) map.set(k, []); map.get(k).push(rec); };
        push(CLIP_IDX.exact, exactSk(nm));
        push(CLIP_IDX.bare, bareSk(nm));
      });
    }
  }
  const k = exactSk(name);
  const hit = CLIP_IDX.exact.get(k);
  if (hit) return hit;
  if (/#\d+$/.test(k)) return [];
  return CLIP_IDX.bare.get(bareSk(name)) || [];
}
/* 조그레스 전용기의 시전 장면은 합체체 도감에 딸려 있다 — 거기서 빌린다.
   어느 합체체냐는 진화 트리가 정한다: 이 디지몬이 바로 다음에 진화해 가는 쪽이다.
   조그레스 연출은 그 몸으로 쓰는 것이라, 이름만 같은 다른 갈래(알파몬의
   디지털라이즈·오브·소울#1 · 오메가몬 Alter-B 의 가루 소드#1)를 집으면 안 된다. */
const jogTargets = (d) => (d && d.evo) || [];
const clipIsTarget = (c, targets) => { const t = byNo.get(c.no); return !!t && targets.includes(t.name); };
function jogClip(d, name) {
  if (!JOG_RE.test(name)) return null;
  const list = clipsFor(name);
  const targets = jogTargets(d);
  if (targets.length) {
    const hit = list.find((c) => clipIsTarget(c, targets));
    if (hit) return hit;
  }
  return list[0] || null;
}
/* 스킬 탭 한 줄이 보일 장면 — 조그레스 전용기는 이 기술을 배우는 디지몬들이
   진화해 가는 합체체의 것만 남긴다. 그러지 않으면 이름이 같을 뿐인 갈래
   (조그레스 : 가루 소드에 Alter-B 의 가루 소드#1)까지 딸려 온다. */
function rowClips(name, users) {
  const list = clipsFor(name);
  if (!JOG_RE.test(name) || list.length < 2) return list;
  const targets = [...new Set((users || []).flatMap((u) => jogTargets(byName.get(u.name))))];
  const hit = list.filter((c) => clipIsTarget(c, targets));
  return hit.length ? hit : list;
}
function shotCredit() {
  const site = shotSite();
  if (!site) return '';
  return `${esc(T('shotSrc'))} · <a href="${esc(site.url)}" target="_blank" rel="noopener noreferrer">${esc(site.name)}</a>`;
}
/* 기술 이름을 현재 언어로 — 우리 자료에 없는 이름(저쪽 표기)은 그대로 둔다 */
function skLabel(name) {
  const s = SKILL.get(name) || SKILL.get(bareSk(name));
  return s ? skName(s) : name;
}
/* 도감 화면 — 디지몬에 딸린 한 장 */
function shotBlock(d) {
  const m = shotMon(d.no);
  if (!m || !m.d) return '';
  const cr = shotCredit();
  return `<div class="d-sec d-shots"><h3>${T('secShot')}</h3>
    <figure class="d-ingame">
      <img src="images/ingame/${d.no}.webp" alt="${esc(dn(d))} ${esc(T('shotDex'))}" loading="lazy" decoding="async">
      <figcaption>${esc(T('shotDex'))}${cr ? ` · ${cr}` : ''}</figcaption>
    </figure>
  </div>`;
}
/* 시전 장면 — 이 디지몬이 기술을 쓰는 장면 전부. 전용 기술 카드에서도 따로 펼 수 있지만,
   진화 다음 자리에 한데 모아 두면 어떤 장면이 있는지 한눈에 보인다. */
function clipBlock(d) {
  const m = shotMon(d.no);
  const list = ((m && m.s) || []).map((nm, i) => ({ nm, i: i + 1 })).filter((x) => x.nm);
  if (!list.length) return '';
  const cr = shotCredit();
  return `<div class="d-sec d-shots"><h3>${T('secClips')}</h3>
    ${list.map((x) => `<figure class="d-ingame">
      <img src="images/ingame/${d.no}-s${x.i}.webp" alt="${esc(skLabel(x.nm))} ${esc(T('shotSkill'))}" loading="lazy" decoding="async">
      <figcaption><b>${esc(skLabel(x.nm))}</b> · ${esc(T('shotSkill'))}${cr ? ` · ${cr}` : ''}</figcaption>
    </figure>`).join('')}
  </div>`;
}

function renderDetail(name) {
  const d = byName.get(name);
  if (!d) { detail.innerHTML = `<div class="d-empty">${T('selectPrompt')}</div>`; return; }
  if (d.ref) loadProfiles();
  const f = full(d), color = ATTR_COLOR[d.attr] || 'var(--a-unknown)';
  detail.innerHTML = `
    <div class="d-grip" aria-hidden="true"></div>
    <div class="d-hero">
      ${f ? `<img class="d-img" src="${f}" alt="${esc(dn(d))}" decoding="async">` : `<div class="d-img ph">?</div>`}
      <div style="min-width:0">
        <div class="d-no">No. ${String(d.no).padStart(3, '0')}</div>
        <h2 class="d-name">${esc(dn(d))}${d.heart ? ` <span class="d-heart" title="${esc(T('femaleTitle'))}">\u2665</span>` : ''}</h2>
        <div class="d-tags">
          <div class="tag-row">
            <span class="tag gen" style="--gc:${genColor(d.gen)}">${esc(genL(d.gen))}</span>
            <span class="tag attr" style="--nc:${color}">${attrIcon(d.attr)}${esc(attrLabel(d.attr))}</span>
          </div>
          <div class="tag-row">
            ${persTag(d.pers)}
            <span class="tag">${esc(typeL(d.type))}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="d-actions">
      <button class="d-act" type="button" data-pin="from">${T('pinFrom')}</button>
      <button class="d-act" type="button" data-pin="to">${T('pinTo')}</button>
    </div>
    ${d.slug ? `<p class="d-doc"><a href="${docURL(d)}">${esc(T('docLink', dn(d)))} →</a></p>` : ''}

    ${d.imgNote ? `<p class="d-imgnote">${esc(d.imgNote)}</p>` : ''}

    ${shotBlock(d)}

    ${profileBlock(d)}

    <div class="d-sec"><h3>${T('secReq')}</h3>
      ${d.reqs.length ? `<div class="d-note accent">${d.reqs.map((r) => esc(reqF(r))).join('<br>')}</div>` : `<div class="d-note">${T('noCond')}</div>`}</div>
    ${d.dlc ? `<div class="d-sec"><h3>${T('secGet')}</h3><div class="d-note">${esc(d.dlc)}</div></div>` : ''}

    <div class="d-sec"><h3>${T('secPre', d.pre.length)}</h3>${linkChips(d.pre)}</div>
    <div class="d-sec"><h3>${T('secPost', d.evo.length)}</h3>${linkChips(d.evo)}</div>
    ${d.mode.length ? `<div class="d-sec"><h3>${T('secMode')}</h3>${linkChips(d.mode)}
        ${d.modeReq ? `<div class="d-note" style="margin-top:6px">${esc(d.modeReq)}</div>` : ''}</div>` : ''}

    ${clipBlock(d)}

    <div class="d-sec"><h3>${T('secBasic')}</h3>
      <dl class="kv">
        <dt>${T('kType')}</dt><dd>${esc(typeL(d.type))}${d.gn ? ` (${esc(pick(...d.gn[0]))})` : ''}</dd>
        ${d.pers ? `<dt>${T('kPers')}</dt><dd>${persIco(d.pers)}${esc(persL(d.pers))}</dd>` : ''}
        ${d.traits.some((x) => !CLAN_SET.has(x)) ? `<dt>${T('kTraits')}</dt><dd>${
          d.traits.filter((x) => !CLAN_SET.has(x)).map((x) => esc(traitL(x))).join(', ')}</dd>` : ''}
        ${belongList(d).length ? `<dt>${T('kBelong')}</dt><dd>${
          belongList(d).map((b) => esc(b.l + (b.d ? ` (${b.d})` : ''))).join(', ')}</dd>` : ''}
        ${d.ride ? `<dt>${T('kRide')}</dt><dd>🐾 ${T('rideYes')}</dd>` : ''}
      </dl>
    </div>

    ${d.habitats.length ? `<div class="d-sec"><h3>${T('secWild')}</h3>
      <div class="d-wild">${d.habitats.map((a) => `<span class="tag area">${esc(areaL(a))}</span>`).join('')}</div>
    </div>` : ''}

    <div class="d-sec"><h3>${T('secAttrRes')}</h3>${resBlock(META.attrRes, d.ares, 'attr')}</div>
    <div class="d-sec"><h3>${T('secElemRes')}</h3>${resBlock(META.elem, d.eres, 'elem')}
      <p class="res-legend">${esc(T('legend'))}</p></div>

    ${d.skill.length ? `<div class="d-sec"><h3>${T('secSig')}</h3>${
      d.skill.map((s) => skillCard(s, null, jogClip(d, s) || shotFor(d.no, s))).join('')}</div>` : ''}
    ${d.attach.length ? `<div class="d-sec"><h3>${T('secLearn')}</h3>${d.attach.map((s) => skillCard(s.name, s.lv)).join('')}</div>` : ''}
  `;
  detail.scrollTop = 0;
}

/* 프로필을 접었는지 기억한다 (toggle 은 버블링하지 않아 캡처로 받는다) */
detail.addEventListener('toggle', (e) => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('d-prof')) return;
  profileOpen = el.open;
  localStorage.setItem('profileShow', profileOpen ? '1' : '0');
}, true);

detail.addEventListener('click', (e) => {
  const img = e.target.closest('.d-img');
  if (img && img.tagName === 'IMG') { openLightbox(state.center); return; }
  // 인게임 화면은 패널 폭에 갇히지 않게 화면 가득 띄운다 (기술 카드가 접히지 않도록 먼저 가로챈다)
  const shot = e.target.closest('.d-ingame img, .sk-clip img');
  if (shot) {
    const fig = shot.closest('figure');
    openShotBox(shot.currentSrc || shot.getAttribute('src') || shot.dataset.src,
      fig && fig.querySelector('figcaption b') ? fig.querySelector('figcaption b').textContent : dn(byName.get(state.center)));
    return;
  }
  const go = e.target.closest('[data-goto]');
  if (go) { select(go.dataset.goto); return; }
  const card = e.target.closest('.skill.has-clip');
  if (card) {
    const on = !card.classList.contains('is-open');
    card.classList.toggle('is-open', on);
    const img = card.querySelector('.sk-clip img');
    if (on && img && !img.getAttribute('src')) img.src = img.dataset.src;
    const btn = card.querySelector('.sk-play');
    if (btn) { btn.setAttribute('aria-expanded', String(on)); btn.title = T(on ? 'skHide' : 'skPlay'); }
    return;
  }
  const pin = e.target.closest('[data-pin]');
  if (pin) setEndpoint(pin.dataset.pin, state.center);
});

/* ── 이미지 크게 보기 ──
   ♥ 디지몬이면 응원 움짤(cheer.gif)을 3초 동안 수 제한 없이 마구 쏟아냈다가
   한꺼번에 사라지게 한다. 위치는 확대 이미지를 피한 랜덤, 회전도 랜덤. */
const lightbox = el('div', 'lightbox');
lightbox.hidden = true;
document.body.appendChild(lightbox);
let lbTimers = [];
const clearCheers = () => { for (const t of lbTimers) clearTimeout(t); lbTimers = []; };
function spawnCheers() {
  const avoid = lightbox.querySelector('.lb-box').getBoundingClientRect();
  const box = el('div', 'lb-cheer');
  box.setAttribute('aria-hidden', 'true');
  lightbox.appendChild(box);
  const W = innerWidth, H = innerHeight;
  const cw = Math.min(190, Math.max(110, W * 0.16)), ch = cw * 488 / 840;
  const spawnOne = () => {
    // 확대 이미지와 겹치지 않는 자리를 몇 번 시도해서 고른다
    let x = 0, y = 0, ok = false;
    for (let t = 0; t < 24 && !ok; t++) {
      x = Math.random() * Math.max(1, W - cw);
      y = Math.random() * Math.max(1, H - ch);
      ok = x + cw < avoid.left || x > avoid.right || y + ch < avoid.top || y > avoid.bottom;
    }
    if (!ok) return;
    const img = new Image();
    // 같은 URL 의 GIF 는 브라우저가 재생 타임라인을 공유해 전부 동기화된다.
    // 쿼리 변형 8종을 섞으면 캐시는 8번만 쓰면서 서로 다른 프레임에서 돈다.
    img.src = `images/cheer.gif?v=${Math.floor(Math.random() * 8)}`;
    img.className = 'lb-cheer-img';
    img.style.left = `${Math.round(x)}px`;
    img.style.top = `${Math.round(y)}px`;
    img.style.width = `${Math.round(cw)}px`;
    img.style.setProperty('--rot', `${Math.round(Math.random() * 50 - 25)}deg`); // -25°~25° 랜덤 회전
    box.appendChild(img);
  };
  spawnOne();
  const iv = setInterval(spawnOne, 90); // 3초 동안 수 제한 없이 쏟아진다
  lbTimers.push(iv);
  lbTimers.push(setTimeout(() => {
    clearInterval(iv);
    box.classList.add('bye');
    lbTimers.push(setTimeout(() => box.remove(), 600));
  }, 3000));
}
function openLightbox(name) {
  const d = byName.get(name);
  const f = d && full(d);
  if (!f) return;
  clearCheers();
  lightbox.innerHTML = `<figure class="lb-box">
      <img class="lb-img" src="${esc(f)}" alt="${esc(d.name)}" decoding="async">
      <figcaption class="lb-cap">${esc(d.name)}${d.heart ? heartHTML('d-heart') : ''}</figcaption>
    </figure>
    <button class="lb-close" type="button" aria-label="닫기">✕</button>`;
  lightbox.hidden = false;
  if (d.heart) requestAnimationFrame(() => spawnCheers());
}
/* 인게임 화면 전용 — 원본 그대로 넓게 편다 (일러스트용 lb-img 는 정사각형에 맞춰져 있다) */
function openShotBox(src, cap) {
  if (!src) return;
  clearCheers();
  lightbox.innerHTML = `<figure class="lb-box lb-shot">
      <img class="lb-img" src="${esc(src)}" alt="${esc(cap || '')}" decoding="async">
      ${cap ? `<figcaption class="lb-cap">${esc(cap)}</figcaption>` : ''}
    </figure>
    <button class="lb-close" type="button" aria-label="닫기">✕</button>`;
  lightbox.hidden = false;
}
lightbox.addEventListener('click', () => {
  lightbox.hidden = true;
  lightbox.innerHTML = '';
  clearCheers();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !lightbox.hidden) lightbox.click();
});

/* ══════════ 선택 / 경로 ══════════ */
function select(name, opts = {}) {
  if (!byName.has(name)) return;
  state.center = name;
  renderDetail(name);
  warmAround(name);
  if (state.mode === 'path') {
    // 경로 모드에서는 클릭이 활성 슬롯(출발/도착)을 채운다
    setEndpoint(state.slot, name, { silent: true });
    syncPathBar();
    renderGraph(true);
  } else if (state.view === 'graph') {
    renderGraph(opts.keepView !== true && !document.body.classList.contains('graph-fullscreen'));
  }
  if (matchMedia('(max-width: 860px)').matches && opts.silent !== true && state.mode !== 'path') {
    // 이미 전체 화면으로 펼쳐 놓았다면 그 단을 유지한다
    sheet.open(detail.classList.contains('full') ? 'full' : 'peek');
  }
  const h = '#' + (byName.get(name)?.slug || encodeURIComponent(name));
  // 직접 클릭한 선택은 히스토리에 쌓아 뒤로가기로 이전 디지몬에 돌아갈 수 있게 한다
  // (초기 로드·뒤로가기 복원 등 silent 호출은 히스토리를 쌓지 않는다)
  if (location.hash !== h) history[opts.silent === true ? 'replaceState' : 'pushState'](null, '', h);
}
/* ══════════ 모바일 바텀시트 ══════════
   아이폰 시트처럼 두 단(peek 30% · full 전체)에 붙는다.
   · 높이가 아니라 transform 으로 움직인다 — 레이아웃을 다시 재지 않아 손가락에 붙는다
   · 손을 뗄 때의 속도까지 보고 붙을 단을 정한다 (조금만 움직여도 세게 튕기면 넘어간다)
   · 그립뿐 아니라 내용이 맨 위일 때 아래로 당겨도 시트가 따라 내려온다
   시트 윗변의 화면 좌표를 --sheet-top 에 적어 두면 CSS 가 시트와 닫기 단추를 함께 옮긴다 */
const sheet = (() => {
  const root = document.documentElement;
  const scrim = $('#sheet-scrim');
  const closeBtn = $('#detail-close');
  const SCRIM_MAX = 0.42;        // 전체 화면까지 올렸을 때의 막 진하기
  const FLICK = 0.5;             // px/ms — 이보다 빠르면 위치와 상관없이 튕긴 쪽으로 붙는다
  const isMobile = () => matchMedia('(max-width: 860px)').matches;
  const peekTop = () => Math.round(innerHeight - Math.max(innerHeight * 0.3, 232));

  let top = 0;                   // 시트 윗변의 현재 y
  let drag = null;

  /* peek 위로 끌어올린 비율만큼 뒤를 덮는다 (peek 에서는 0 — 뒤 그래프를 계속 만질 수 있게) */
  function paint(y) {
    top = y;
    root.style.setProperty('--sheet-top', `${y}px`);
    const peek = peekTop();
    const up = peek > 0 ? Math.min(1, Math.max(0, (peek - y) / peek)) : 0;
    scrim.style.opacity = String(up * SCRIM_MAX);
    scrim.classList.toggle('on', up > 0.02);
  }

  function open(detent = 'peek') {
    const full = detent === 'full';
    detail.classList.add('open');
    detail.classList.toggle('full', full);
    closeBtn.classList.toggle('full', full);
    closeBtn.hidden = false;
    if (!full) detail.scrollTop = 0;
    paint(full ? 0 : peekTop());
  }

  function close() {
    detail.classList.remove('open', 'full', 'dragging');
    closeBtn.classList.remove('full', 'dragging');
    closeBtn.hidden = true;
    scrim.classList.remove('on', 'dragging');
    scrim.style.opacity = '0';
    root.style.setProperty('--sheet-top', `${peekTop()}px`);   // 다음엔 peek 부터
  }

  const isOpen = () => detail.classList.contains('open');
  const setDragging = (on) => {
    for (const el of [detail, scrim, closeBtn]) el.classList.toggle('dragging', on);
  };

  detail.addEventListener('touchstart', (e) => {
      if (document.body.classList.contains('graph-fullscreen')) {
        drag = null;
        return;
      }
      if (!isMobile() || !isOpen() || e.touches.length !== 1) { drag = null; return; }
    const t = e.touches[0];
    const top0 = detail.getBoundingClientRect().top;
    drag = {
      y0: t.clientY,
      top0,
      grip: t.clientY - top0 <= 56,
      atTop: detail.scrollTop <= 0,
      full: detail.classList.contains('full'),
      mode: null,
      trail: [{ y: t.clientY, t: e.timeStamp }],
    };
  }, { passive: true });

  detail.addEventListener('touchmove', (e) => {
    if (!drag || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dy = t.clientY - drag.y0;
    if (!drag.mode) {
      if (Math.abs(dy) < 5) return;
      // 시트를 움직이는 경우 — 그립을 잡았거나, 아직 다 펼치지 않았는데 위로 밀거나,
      // 내용이 맨 위인데 아래로 당길 때. 그 밖에는 내용 스크롤에 맡긴다
      const grab = drag.grip || (dy < 0 && !drag.full) || (dy > 0 && drag.atTop);
      drag.mode = grab ? 'sheet' : 'scroll';
      if (drag.mode === 'sheet') setDragging(true);
    }
    if (drag.mode !== 'sheet') return;
    e.preventDefault();          // 시트를 미는 동안 내용이 같이 스크롤되지 않게
    paint(Math.max(0, drag.top0 + dy));
    drag.trail.push({ y: t.clientY, t: e.timeStamp });
    if (drag.trail.length > 5) drag.trail.shift();
  }, { passive: false });

  function settle() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.mode !== 'sheet') return;
    setDragging(false);

    const a = d.trail[0], b = d.trail[d.trail.length - 1];
    const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;   // + 면 아래로 던진 것
    const peek = peekTop();
    const closeLine = peek + Math.min(140, (innerHeight - peek) * 0.45);

    if (v > FLICK) {                     // 아래로 튕김 — 한 단 내려간다
      if (top < peek - 8) open('peek');
      else close();
    } else if (v < -FLICK) {             // 위로 튕김
      open('full');
    } else if (top > closeLine) {
      close();
    } else {
      open(top < peek / 2 ? 'full' : 'peek');
    }
  }
  detail.addEventListener('touchend', settle);
  detail.addEventListener('touchcancel', settle);

  closeBtn.addEventListener('click', close);
  scrim.addEventListener('click', close);   // 막이 켜져 있을 때(=peek 위로 펼쳤을 때)만 닿는다

  // 화면을 돌리면 peek 기준선이 달라진다 — 열려 있으면 지금 단에 다시 붙인다
  addEventListener('resize', () => {
    if (!isMobile()) { close(); return; }
    if (isOpen()) paint(detail.classList.contains('full') ? 0 : peekTop());
    else root.style.setProperty('--sheet-top', `${peekTop()}px`);
  });

  return { open, close };
})();

function setEndpoint(slot, name, opts = {}) {
  if (!byName.has(name)) return;
  state[slot] = name;
  state.slot = slot === 'from' ? 'to' : 'from';
  if (state.mode !== 'path') setMode('path');
  syncPathBar();
  if (!opts.silent) renderGraph(true);
}
function syncPathBar() {
  for (const s of ['from', 'to']) {
    const b = $(`#slot-${s}`);
    b.querySelector('.slot-val').textContent = state[s] ? dnBy(state[s]) : '—';
    b.classList.toggle('active', state.slot === s);
    b.classList.toggle('filled', !!state[s]);
  }
  const ready = state.from && state.to;
  for (const [k, key] of [['+', 'agZoomIn'], ['0', 'agZoomFit'], ['-', 'agZoomOut']]) {
    const b = $(`#graph-zoom [data-grzoom="${k}"]`);
    if (b) { b.title = T(key); b.setAttribute('aria-label', T(key)); }
  }
}
function setMode(m) {
  state.mode = m;
  $('#tree-tools').hidden = m === 'path';
  $('#path-tools').hidden = m !== 'path';
  $('#path-toggle').classList.toggle('active', m === 'path');
  $('#path-toggle').textContent = m === 'path' ? T('treeView') : T('pathFind');
  if (m === 'path' && !state.from) state.from = state.center;
  syncPathBar();
}

$('#path-toggle').addEventListener('click', () => {
  setMode(state.mode === 'path' ? 'tree' : 'path');
  renderGraph(true);
});
/* ── 출발/도착 디지몬 검색 선택 팝오버 ── */
const picker = $('#picker'), pickerQ = $('#picker-q'), pickerList = $('#picker-list');
let pickIndex = -1;

function pickerRows() {
  const q = pickerQ.value.trim().toLowerCase();
  const other = state.slot === 'from' ? state.to : state.from;
  let rows = LIST;
  if (q) {
    rows = rows.filter((d) => matchName(d, q))
      .sort((a, b) => (matchPos(a, q) - matchPos(b, q)) || (a.no - b.no));
  } else {
    // 검색어가 없으면 상대 슬롯에서 실제로 닿을 수 있는 디지몬을 가까운 순으로
    if (other) {
      const key = state.slot === 'from' ? 'preAll' : 'evoAll';
      const dist = bfsDist(other, key);
      rows = rows.filter((d) => dist.has(d.name) && d.name !== other)
        .sort((a, b) => dist.get(a.name) - dist.get(b.name) || a.no - b.no);
    } else {
      rows = [...rows].sort((a, b) => GEN_RANK.get(a.gen) - GEN_RANK.get(b.gen) || a.no - b.no);
    }
  }
  return { rows: rows.slice(0, 60), q, other };
}
function renderPicker() {
  const { rows, q, other } = pickerRows();
  pickIndex = -1;
  if (!rows.length) {
    pickerList.innerHTML = `<div class="suggest-empty">${
      q ? T('searchEmpty') : esc(T('notConnected', dnBy(other)))}</div>`;
    return;
  }
  const key = state.slot === 'from' ? 'preAll' : 'evoAll';
  const dist = !q && other ? bfsDist(other, key) : null;
  pickerList.innerHTML = rows.map((d) => {
    const t = thumb(d);
    const step = dist ? dist.get(d.name) : null;
    return `<button class="suggest-item" type="button" data-pick="${esc(d.name)}">
      ${t ? `<img src="${t}" alt="" loading="lazy">` : '<span class="dot">?</span>'}
      <span class="s-txt"><span class="s-name">${esc(dn(d))}</span><br>
        <span class="s-meta">${esc(genL(d.gen))} · ${esc(attrLabel(d.attr))}</span></span>
      ${step ? `<span class="s-step">${T('stepSuffix', step)}</span>` : ''}
    </button>`;
  }).join('');
}
function openPicker(slot) {
  state.slot = slot;
  syncPathBar();
  const anchor = $(`#slot-${slot}`).getBoundingClientRect();
  picker.hidden = false;
  picker.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - picker.offsetWidth - 8))}px`;
  picker.style.top = `${anchor.bottom + 6}px`;
  $('#picker-title').textContent = T('pickerTitle', T(slot === 'from' ? 'from' : 'to'));
  pickerQ.value = '';
  renderPicker();
  pickerQ.focus();
}
const closePicker = () => { picker.hidden = true; };
for (const s of ['from', 'to']) $(`#slot-${s}`).addEventListener('click', () => openPicker(s));
$('#picker-close').addEventListener('click', closePicker);
pickerQ.addEventListener('input', renderPicker);
pickerQ.addEventListener('keydown', (e) => {
  const items = [...pickerList.querySelectorAll('[data-pick]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!items.length) return;
    e.preventDefault();
    pickIndex = (pickIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((it, i) => it.classList.toggle('on', i === pickIndex));
    items[pickIndex].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    const pick = items[pickIndex] || items[0];
    if (pick) pick.click();
  } else if (e.key === 'Escape') closePicker();
});
pickerList.addEventListener('click', (e) => {
  const c = e.target.closest('[data-pick]');
  if (!c) return;
  const slot = state.slot;
  closePicker();
  setEndpoint(slot, c.dataset.pick);
  warmAround(c.dataset.pick);
});
pickerList.addEventListener('pointerover', (e) => {
  const c = e.target.closest('[data-pick]');
  if (c) warm([[c.dataset.pick, state.slot === 'from' ? 'evoAll' : 'preAll']]);
});
document.addEventListener('pointerdown', (e) => {
  if (picker.hidden) return;
  if (!e.target.closest('#picker') && !e.target.closest('.slot')) closePicker();
});
$('#path-clear').addEventListener('click', () => {
  state.from = state.to = null;
  state.slot = 'from';
  syncPathBar();
  renderGraph(true);
});

/* ══════════ 툴바 ══════════ */
for (const b of document.querySelectorAll('.step')) {
  b.addEventListener('click', () => {
    const k = b.dataset.adj;
    const v = Math.min(5, Math.max(0, state[k] + +b.dataset.delta));
    if (v === state[k]) return;
    state[k] = v;
    $('#depth-up').textContent = state.up;
    $('#depth-down').textContent = state.down;
    for (const x of document.querySelectorAll('.step')) {
      const cur = x.dataset.adj === 'up' ? state.up : state.down;
      const dl = +x.dataset.delta;
      x.disabled = (dl < 0 && cur <= 0) || (dl > 0 && cur >= 5);
    }
    renderGraph(true);
  });
}
$('#show-req').addEventListener('change', (e) => { state.showReq = e.target.checked; renderGraph(true); });
$('#btn-fit').addEventListener('click', fitView);
$('#btn-reset').addEventListener('click', () => {
  if (!currentLayout) return;
  state.scale = 1;
  const anchor = state.mode === 'path' ? state.from : state.center;
  const p = currentLayout.place.get(anchor);
  if (p) {
    state.tx = stage.clientWidth / 2 - (padX() + p.x + nodeW() / 2);
    state.ty = stage.clientHeight / 2 - (padY() + p.y + nodeH() / 2);
  }
  applyTransform();
});

/* 가로형 ↔ 세로형 */
function syncDirBtn() {
  $('#dir-toggle').textContent = isVert() ? T('dirV') : T('dirH');
}
$('#dir-toggle').addEventListener('click', () => {
  state.dir = isVert() ? 'h' : 'v';
  localStorage.setItem('dir', state.dir);
  syncDirBtn();
  renderGraph(true);
});
syncDirBtn();

/* ══════════ 뷰 전환 ══════════ */
/* 탭을 옮긴 것도 히스토리에 한 칸 쌓는다 — 목록으로 갔다가 뒤로가기를 누르면 그래프로 돌아온다.
   (뒤로가기 복원처럼 silent 호출이면 주소만 맞추고 쌓지 않는다) */
function setView(v, opts = {}) {
  const moved = state.view !== v;
  state.view = v;
  const u = new URL(location);
  /* 그래프는 해시(#디지몬)가, 홈은 맨 주소가 곧 그 화면이라 ?view= 를 붙이지 않는다.
     (홈으로 갈 때 해시가 남아 있으면 새로고침 때 그래프로 풀리므로 해시도 지운다) */
  if (v === 'graph' || v === 'home') u.searchParams.delete('view'); else u.searchParams.set('view', v);
  if (v === 'home') u.hash = '';
  if (u.href !== location.href) history[opts.silent === true ? 'replaceState' : 'pushState'](null, '', u);
  for (const k of VIEWS) {
    $(`#view-${k}`).classList.toggle('active', v === k);
    $(`#${k}-view`).hidden = v !== k;
  }
  // 상세 패널은 그래프 뷰에서만 보인다 (목록·스킬에서 카드를 누르면 그래프로 전환되며 다시 나타난다)
  detail.hidden = v !== 'graph';
  if (dResize) dResize.hidden = v !== 'graph';
  if (v !== 'graph') sheet.close();
  /* 860px 이하에서는 뷰마다 따로 스크롤하지 않고 페이지 하나를 같이 쓴다(styles.css 의
     「나머지 뷰는 자체 스크롤을 끄고」). 그래서 아래로 내려 본 채 탭을 옮기면 새 뷰도 그
     자리에서 열려, 맨 위에 있는 필터 줄이 화면 위로 밀려 나간다 — 탭만 sticky 라 「탭은
     멀쩡한데 필터만 사라진」 것처럼 보인다. 탭을 옮겼으면 맨 위로 되돌린다.
     뒤로가기로 돌아온 것(keepScroll)은 보던 자리를 그대로 둔다. */
  if (moved && opts.keepScroll !== true) {
    const s = document.scrollingElement;
    if (s && s.scrollTop) s.scrollTop = 0;
  }
  if (v === 'graph') renderGraph(true);
  else if (v === 'home') renderHome();
  else if (v === 'list') renderList();
  else if (v === 'coll') renderColl();
  else if (v === 'card') renderCard();
  else if (v === 'skill') renderSkills();
  else if (v === 'craft') renderCraft();
  else if (v === 'mission') renderMission();
  else if (v === 'jogress') renderJogress();
  else if (v === 'agent') renderAgent();
  else if (v === 'board') renderBoard();
  else renderPers();
}
$('#view-home').addEventListener('click', () => setView('home'));
$('#view-graph').addEventListener('click', () => setView('graph'));
/* 홈의 소개 카드는 진짜 링크(/?view=list)지만, 앱 안에서는 새로 읽지 않고 탭만 바꾼다 */
$('#home-view').addEventListener('click', (e) => {
  /* 오프라인 APK: 홈의 디지몬 링크를 내부 진화 트리로 연결 */
  const monLink = e.target.closest('a[data-mon]');
  if (monLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
    const name = BY_SLUG.get(monLink.dataset.mon);
    if (name) {
      e.preventDefault();
      setView('graph');
      select(name);
      return;
    }
  }

  /* 목차 — 홈은 자체 스크롤 영역이라 브라우저 기본 앵커 이동이 듣지 않는다 */
  const toc = e.target.closest('a.toc-go');
  if (toc && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
    const sec = document.querySelector(toc.getAttribute('href'));
    if (sec) {
      e.preventDefault();
      /* 손으로 밀어 내린 것처럼 부드럽게 — 다만 동작 줄이기를 켠 사람에게는 바로 옮긴다 */
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      sec.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
      [...toc.parentElement.children].forEach((x) => x.classList.toggle('on', x === toc));
      history.replaceState(null, '', toc.getAttribute('href'));
    }
    return;
  }
  /* 맨 아래 공식 영상 — 여기까지는 썸네일 한 장뿐이다. 누른 다음에야 유튜브를 부른다
     (새 탭이나 가운데 버튼으로 눌렀으면 손대지 않고 유튜브로 보낸다) */
  const yt = e.target.closest('a.yt-frame');
  if (yt && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
    e.preventDefault();
    playHomeVideo(yt);
    return;
  }
  const a = e.target.closest('a[data-view]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  if (a.dataset.from && a.dataset.to) {
    /* 경로 예시 링크 — 주소에 from/to 를 남겨 새로고침해도 같은 경로가 열리게 한다 */
    e.preventDefault();
    const u = new URL(location); u.hash = '';
    u.searchParams.set('from', a.dataset.from); u.searchParams.set('to', a.dataset.to);
    history.pushState(null, '', u);
    if (openPathFromQuery()) setView('graph', { silent: true });
    return;
  }
  e.preventDefault();
  /* 홈의 팁 줄은 탭을 열면서 그 탭의 상태까지 맞춰 준다 */
  if (a.dataset.skheart) { setSkHeart(true); renderSkills(); }
  if (a.dataset.skclips) openSkillClips();
  setView(a.dataset.view);
});
$('#view-list').addEventListener('click', () => setView('list'));
$('#view-coll').addEventListener('click', () => setView('coll'));
$('#view-card').addEventListener('click', () => setView('card'));
$('#view-skill').addEventListener('click', () => setView('skill'));
$('#view-pers').addEventListener('click', () => setView('pers'));
$('#view-craft').addEventListener('click', () => setView('craft'));
$('#view-mission').addEventListener('click', () => setView('mission'));
$('#view-jogress').addEventListener('click', () => setView('jogress'));
$('#view-agent').addEventListener('click', () => setView('agent'));
$('#view-board').addEventListener('click', () => setView('board'));

/* ── 탭 안 목차 ──
   제작·조그레스는 한 화면이 길게 이어진다. 홈처럼 왼쪽에 목차를 세워 두고 눌러 건너뛴다.
   뷰마다 자체 스크롤 영역이라 브라우저 기본 앵커 이동이 듣지 않아 직접 옮긴다. */
function tocRail(groups, cap) {
  const rows = groups.filter((g) => g.items.length).map((g) =>
    (g.label ? `<b class="tv-grp">${esc(g.label)}</b>` : '')
    + g.items.map((it) => `<a class="tv-go" href="#${esc(it.id)}" title="${esc(it.name)}">${esc(it.name)}</a>`).join('')).join('');
  return rows ? `<nav class="tv-toc" aria-label="${esc(cap)}"><b class="toc-cap">${esc(cap)}</b>${rows}</nav>` : '';
}
/* 목차를 두른 뷰는 본문을 오른쪽 칸에 담는다 — 목차가 없으면 예전 그대로 둔다 */
const tocWrap = (rail, body) => (rail ? `<div class="tv-wrap">${rail}<div class="tv-body">${body}</div></div>` : body);
const railSpies = new WeakMap();
/* 목차를 눌러 옮기는 동안에는 지나쳐 가는 줄이 대신 켜지지 않게 잠가 둔다.
   푸는 조건이 셋이다 — ① 손으로 굴리거나 밀거나 키를 누르면 그 자리에서 바로,
   ② 저절로 내려가던 것이 멎고 120ms 뒤, ③ 그래도 안 풀리면 2초 뒤 강제로.
   ①이 없으면 「멎고 나서」가 오지 않는다. 도착하자마자 이어서 굴리는 동안에는
   스크롤이 계속 나 시계가 자꾸 되감기고, 그동안 목차가 굳어 보였다. */
const railHold = new WeakSet();
const railResync = new WeakMap();
const railRunways = new WeakMap();   // 화면마다 「아래 여유」를 다시 재는 관측기 하나
const scrollerOf = (el) => {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
};
const USER_SCROLL = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
function holdRail(rail, target) {
  if (!rail) return;
  railHold.add(rail);
  const on = scrollerOf(target) || window;
  let idle = 0;
  const done = () => {
    clearTimeout(idle); clearTimeout(cap);
    on.removeEventListener('scroll', tick);
    for (const k of USER_SCROLL) window.removeEventListener(k, done);
    railHold.delete(rail);
    railResync.get(rail)?.();   // 잠가 둔 사이 놓친 자리를 곧바로 따라잡는다
  };
  const tick = () => { clearTimeout(idle); idle = setTimeout(done, 120); };
  const cap = setTimeout(done, 2000);
  on.addEventListener('scroll', tick, { passive: true });
  for (const k of USER_SCROLL) window.addEventListener(k, done, { passive: true });
  tick();
}
function syncRail(view) {
  railSpies.get(view)?.disconnect();
  const links = [...view.querySelectorAll('.tv-go')];
  if (!links.length || !window.IntersectionObserver) return;
  const rail = view.querySelector('.tv-toc');
  const mark = (id) => links.forEach((a) => a.classList.toggle('on', a.getAttribute('href').slice(1) === id));
  const targets = [];
  /* 맨 위 줄을 덮은 것이 「머리까지 다 보이면」 그것이 지금 자리다. 머리가 위로 잘려
     나갔으면 지나가는 중이므로, 화면을 가장 넓게 차지한 것으로 넘긴다.
     덮은 것만 보던 때는 앞 카드의 밑동 몇 px 이 맨 위 줄에 걸쳐 있는 동안 화면을 다 채운
     다음 카드가 지고 있었다 — 카드 사이 간격만큼의 찰나를 빼면 뒤 카드가 목차에서
     켜지지 않았다. 그렇다고 넓이만 보면, 항목이 짧은 화면(제작의 캡슐·스피릿은 한 항목이
     90px 이다)에서 눌러 맨 위에 놓은 것을 뒤 항목이 넓이로 이겨 버린다.
     「머리가 잘렸나」로 가르면 둘 다 맞고, 화면 높이를 재는 어림수도 필요 없다.
     머리 자리를 잴 때는 scroll-margin-top 을 빼 준다 — 눌러서 옮겨 온 것은 브라우저가
     딱 그만큼 아래에 내려놓으므로, 그대로 재면 막 도착한 것이 판정선에 닿지 못해
     바로 앞 항목이 이겨 버린다.
     알림에 실려 온 것만 보고 고르면 오는 차례에 따라 답이 달라진다 — 늘 전부를 다시 잰다
     (스무 남짓이라 싸다). */
  const headOf = (t) => t.getBoundingClientRect().top - (parseFloat(getComputedStyle(t).scrollMarginTop) || 0);
  const pickNow = () => {
    const box = view.getBoundingClientRect();
    const top = box.top + 1;
    let cover = null, coverTop = 0, wide = null, wideSeen = 0, below = null;
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      const head = headOf(t);
      const seen = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
      if (head <= top && r.bottom > top) { cover = t; coverTop = head; }
      if (seen > wideSeen) { wideSeen = seen; wide = t; }
      if (!below && r.top >= box.top) below = t;
    }
    if (!cover || coverTop < box.top - 1) cover = wideSeen > 0 ? wide : cover;
    /* 바닥에 닿았으면 마지막 것이 지금 자리다. 밑에 더 밀 데가 없어 마지막 카드는 맨 위
       줄에 영영 못 올라오고, 그러면 목차에서 평생 켜지지 않는다(아래 여유를 넉넉히 두어도
       이미지가 늦게 떠 높이가 흔들리면 몇 px 이 모자란다). */
    const atEnd = view.scrollTop + view.clientHeight >= view.scrollHeight - 2;
    const t = (atEnd && targets.length ? targets[targets.length - 1] : null) || cover || below || targets[0];
    if (t) mark(t.id);
  };
  /* 넓이로 고르므로, 경계가 지나가 넓이 순위가 뒤집히는 순간마다 다시 재야 한다.
     보이는 비율 단계마다 알림을 받으면 스크롤을 따로 듣지 않고도 그때가 잡힌다. */
  const spy = new IntersectionObserver(() => { if (!railHold.has(rail)) pickNow(); },
    { root: view, threshold: [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1] });
  for (const a of links) {
    const t = document.getElementById(a.getAttribute('href').slice(1));
    if (t) { targets.push(t); spy.observe(t); }
  }
  railResync.set(rail, pickNow);   // 잠금을 푼 뒤 자리를 곧바로 맞추는 데 쓴다
  railSpies.set(view, spy);

  /* 마지막 것이 맨 위까지 올라올 만큼만 아래에 여유를 둔다.
     마지막 카드가 상자보다 짧으면 스크롤이 먼저 한계에 걸려, 목차에서 눌러도 그 카드가
     맨 위로 오지 못한 채 멈춘다. 모자란 만큼만 재어 넣으므로, 카드가 상자보다 길면
     (좁은 창에서는 대개 그렇다) 빈 자리는 한 픽셀도 생기지 않는다. */
  const last = targets[targets.length - 1];
  const runway = () => {
    if (!last) return;
    view.style.paddingBottom = '0px';
    const top = last.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop;
    const need = Math.ceil(top - (view.scrollHeight - view.clientHeight));
    if (need > 0) view.style.paddingBottom = `${need}px`;
    pickNow();
  };
  railRunways.get(view)?.disconnect();
  if (last && window.ResizeObserver) {
    let job = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(job); job = requestAnimationFrame(runway); });
    ro.observe(view);
    ro.observe(last);          // 늦게 뜬 그림으로 마지막 카드가 자라도 다시 잰다
    railRunways.set(view, ro);
  }
  runway();
}
/* 누르면 손으로 밀어 내리듯 옮긴다 (동작 줄이기를 켠 사람에게는 바로) */
function bindRail(view) {
  view.addEventListener('click', (e) => {
    const a = e.target.closest('a.tv-go');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const t = document.getElementById(a.getAttribute('href').slice(1));
    if (!t) return;
    e.preventDefault();
    holdRail(a.closest('.tv-toc'), t);
    t.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    view.querySelectorAll('.tv-go').forEach((x) => x.classList.toggle('on', x === a));
  });
}

/* ══════════ 아이템 제작법 뷰 ══════════ */
/* 재료의 획득처는 세 갈래다.
   1) skill — 스킬 디스크. 그 스킬을 배우는 디지몬을 데이터에서 찾아 레벨과 함께 보여준다.
   2) shop  — 상점 구매처(원문 그대로).
   3) 없음  — 아직 확인하지 못한 재료. 빈칸으로 두고 표에서 '조사 중'으로 표시한다. */
const CRAFT = DATA.craft || null;
let craftKey = CRAFT?.groups?.[0]?.key || '';
function skillLearners(skillName) {
  const s = SKILL.get(skillName);
  if (!s) return null;
  const rows = [];
  for (const d of LIST) {
    const a = d.attach.find((x) => x.name === skillName);
    if (a) rows.push({ d, lv: a.lv });
    else if (d.skill.includes(skillName)) rows.push({ d, lv: null });
  }
  rows.sort((a, b) => (a.lv ?? 0) - (b.lv ?? 0) || a.d.no - b.d.no);
  return { skill: s, rows };
}
/* 이 아이템을 진화 조건으로 요구하는 디지몬 — 진화 조건 원문에서 찾는다 */
function evoNeeders(item) {
  return LIST.filter((d) => d.reqs.some((r) => r.k === 'item' && (r.t === item || (r.f || '').includes(item))));
}
function evoHTML(item) {
  const found = evoNeeders(item);
  if (!found.length) return `<span class="cf-none">${esc(T('cfUnknown'))}</span>`;
  const chip = (d) => {
    const t = thumb(d);
    return `<button class="cf-evo-mon" type="button" data-goto="${esc(d.name)}" title="${esc(dn(d))}">${
      t ? `<img src="${t}" alt="" width="34" height="34" loading="lazy" decoding="async">` : '<span class="dot">?</span>'
    }<span>${esc(dn(d))}</span></button>`;
  };
  // 어디서 무엇이 되는지 — 진화 전이 여럿이어도 결과는 하나라, 그래프처럼 여럿이 하나를 가리킨다
  return found.map((d) => {
    // 모드 체인지는 진화가 아니라 형태 전환이라 뺀다 — 결과 자신의 형태(매그너몬 ← 매그너몬(X항체))도,
    // 이미 적은 진화 전의 다른 형태(아루다몬 ← 아그니몬 · 브리트라몬)도 한 번만 적는다
    const froms = [];
    for (const n of d.pre) {
      const from = byName.get(n);
      if (!from || d.mode.includes(n) || froms.some((f) => f.mode.includes(n))) continue;
      froms.push(from);
    }
    if (!froms.length) return `<span class="cf-evo-pair">${chip(d)}</span>`;
    return `<span class="cf-evo-pair"><span class="cf-evo-from">${froms.map(chip).join('')}</span>` +
      `<i class="cf-evo-arrow">→</i><span class="cf-evo-to">${chip(d)}</span></span>`;
  }).join('');
}
/* 효과는 한 줄에 몰아 적힌 것도 있다 — 가운뎃점으로 끊어 항목마다 한 줄씩 보여 준다 */
function effList(it) {
  return [pick(it.e, it.eE, it.eJ)].flat().filter(Boolean)
    .flatMap((line) => String(line).split(' · '))
    .map((line) => `<span class="cf-eff">${esc(line.trim())}</span>`).join('');
}
/* 재료 이름 — 데이터의 키는 한국어라 보는 언어에 맞는 이름을 따로 꺼낸다 */
function matName(name) {
  const info = (CRAFT && CRAFT.mat && CRAFT.mat[name]) || {};
  return pick(name, info.nE, info.nJ) || name;
}
function matSource(name) {
  const info = (CRAFT && CRAFT.mat && CRAFT.mat[name]) || {};
  const out = [];
  // 여러 소재가 함께 쓰는 경로는 뒷줄로 내려 적는다 — 앞줄이 이 소재만의 경로다
  const shop = [pick(info.shop, info.shopE, info.shopJ)].flat().filter(Boolean);
  for (const line of shop) out.push(`<span class="cf-shop">${esc(line)}</span>`);
  if (info.skill) {
    // 스킬 디스크는 상점 판매와 디지몬 습득이 함께 있을 수 있다
    const found = skillLearners(info.skill);
    if (found && found.rows.length) {
      const list = found.rows.map((r) =>
        `<button class="cf-mon" type="button" data-goto="${esc(r.d.name)}">${esc(dn(r.d))}${r.lv != null ? `<i>Lv.${r.lv}</i>` : ''}</button>`).join('');
      out.push(`<span class="cf-mons">${list}</span>`);
    } else if (!shop.length) {
      out.push(`<span class="cf-sk">${esc(found ? skName(found.skill) : info.skill)}</span><span class="cf-none">${esc(T('cfNoLearner'))}</span>`);
    }
  }
  if (!out.length) out.push(`<span class="cf-none">${esc(T('cfUnknown'))}</span>`);
  return out.join('');
}
function renderCraft() {
  const box = $('#craft-view');
  if (!CRAFT) { box.innerHTML = ''; return; }
  // 그룹마다 표가 길어 한 번에 다 그리면 훑기 어렵다 — 뷰 전환처럼 하나씩 보여 준다
  if (!CRAFT.groups.some((g) => g.key === craftKey)) craftKey = CRAFT.groups[0].key;
  const tabs = CRAFT.groups.map((g) =>
    `<button class="seg${g.key === craftKey ? ' active' : ''}" type="button" data-cf="${esc(g.key)}"${
      g.key === craftKey ? ' aria-current="true"' : ''}>${esc(pick(g.name, g.nameE, g.nameJ))}</button>`).join('');
  const body = CRAFT.groups.filter((g) => g.key === craftKey).map((g) => {
    // 제작소를 맡은 디지몬이 둘이면 줄을 나눠 적는다 (문자열 하나면 한 줄)
    const where = [pick(g.where, g.whereE, g.whereJ)].flat().filter(Boolean);
    const whereHTML = where.length
      ? `<p class="cf-where"><span>${esc(T('cfWhere'))}</span><span class="cf-wls">${
        where.map((w) => `<span class="cf-wl">${esc(w)}</span>`).join('')}</span></p>`
      : '';
    // 제작이 아닌 장비는 재료 칸이 없다 — 이름·효과와 입수처만 두 칸으로 적는다
    if (g.list) {
      const gearRows = g.list.map((it, ii) => `<tr class="cf-first" id="cf-${esc(g.key)}-${ii}">
        <th scope="row"><span class="cf-name">${esc(pick(it.n, it.nE, it.nJ))}</span>${effList(it)}</th>
        <td class="cf-src" data-l="${esc(T('cfSrc'))}">${
  [pick(it.s, it.sE, it.sJ)].flat().filter(Boolean)
    .map((line) => `<span class="cf-shop">${esc(line)}</span>`).join('')
  || `<span class="cf-none">${esc(T('cfUnknown'))}</span>`}</td>
      </tr>`).join('');
      return `<section class="cf-group">${whereHTML}
        <div class="cf-scroll"><table class="cf-table cf-table-gear">
          <thead><tr><th>${esc(T('cfGear'))}</th><th>${esc(T('cfSrc'))}</th></tr></thead>
          <tbody>${gearRows}</tbody>
        </table></div></section>`;
    }
    if (g.wip || !g.items) {
      return `<section class="cf-group">${whereHTML}<p class="cf-wip">${esc(T('cfWip'))}</p></section>`;
    }
    // 올려 주는 능력치가 적힌 그룹은 그 능력치를 맨 왼쪽 칸으로 묶는다
    const grpOf = (it) => pick(it.g, it.gE, it.gJ) || '';
    const byStat = g.items.some(grpOf);
    // 능력치 묶음마다 몇 줄을 차지하는지 미리 세 둔다 (rowspan)
    const span = new Map();
    if (byStat) {
      for (const it of g.items) span.set(grpOf(it), (span.get(grpOf(it)) || 0) + it.m.length);
    }
    // 캡슐·스피릿은 진화 재료다 — 이 아이템을 요구하는 디지몬을 오른쪽 끝에 붙인다
    const hasEvo = g.items.some((it) => evoNeeders(it.n).length);
    let grp = null;
    const rows = g.items.map((it, ii) => {
      const label = grpOf(it);
      const openGrp = byStat && label !== grp;
      if (byStat) grp = label;
      return it.m.map(([mat, qty], i) => `<tr${i === 0 ? ` class="cf-first" id="cf-${esc(g.key)}-${ii}"` : ''}>
        ${openGrp && i === 0 ? `<th class="cf-grp" scope="rowgroup" rowspan="${span.get(label)}">${esc(label)}</th>` : ''}
        ${i === 0 ? `<th scope="row" rowspan="${it.m.length}"><span class="cf-name">${esc(pick(it.n, it.nE, it.nJ))}</span>${
  effList(it)
}${
  it.img ? `<img class="cf-img" src="images/${esc(it.img)}" alt="" width="56" height="56" loading="lazy" decoding="async">` : ''
}</th>` : ''}
        <td class="cf-mat" data-l="${esc(T('cfMat'))}">${esc(matName(mat))}<b>×${qty}</b></td>
        <td class="cf-src" data-l="${esc(T('cfSrc'))}">${matSource(mat)}</td>
        ${hasEvo && i === 0 ? `<td class="cf-evo" data-l="${esc(T('cfEvo'))}" rowspan="${it.m.length}">${evoHTML(it.n)}</td>` : ''}
      </tr>`).join('');
    }).join('');
    return `<section class="cf-group">${whereHTML}
      <div class="cf-scroll"><table class="cf-table${byStat ? ' cf-table-stat' : ''}${hasEvo ? ' cf-table-evo' : ''}">
        <thead><tr>${byStat ? `<th>${esc(T('cfStat'))}</th>` : ''}<th class="cf-th-item">${esc(T('cfItem'))}</th><th>${
  esc(T('cfMat'))}</th><th>${esc(T('cfSrc'))}</th>${hasEvo ? `<th>${esc(T('cfEvo'))}</th>` : ''}</tr></thead>
        <tbody>${rows}</tbody>
      </table></div></section>`;
  }).join('');
  box.innerHTML = tocWrap(craftRail(CRAFT.groups.find((g) => g.key === craftKey)), `<nav class="cf-tabs">${tabs}</nav>${body}`);
  syncRail(box);
}
/* 목차는 지금 열린 묶음의 아이템만 싣는다 — 능력치로 묶인 묶음은 그 이름을 머리로 쓴다 */
function craftRail(g) {
  if (!g) return '';
  const list = g.list || g.items || [];
  const out = [];
  list.forEach((it, i) => {
    const label = g.items ? (pick(it.g, it.gE, it.gJ) || '') : '';
    if (!out.length || (label && label !== out[out.length - 1].label)) out.push({ label, items: [] });
    out[out.length - 1].items.push({ id: `cf-${g.key}-${i}`, name: pick(it.n, it.nE, it.nJ) });
  });
  return tocRail(out, T('tocCraft'));
}
bindRail($('#craft-view'));
/* 재료 획득처의 디지몬을 누르면 그 디지몬 그래프로 이동한다 */
$('#craft-view').addEventListener('click', (e) => {
  const tab = e.target.closest('[data-cf]');
  if (tab) { craftKey = tab.dataset.cf; renderCraft(); $('#craft-view').scrollIntoView({ block: 'start' }); return; }
  const b = e.target.closest('.cf-mon, .cf-evo-mon');
  if (!b) return;
  setView('graph');
  select(b.dataset.goto);
});

/* ══════════ 사이드 미션 뷰 ══════════ */
/* 데이터는 DATA.missions (tools/data.json 원본, 3개 국어 필드 포함).
   검색 입력은 표 부분만 갈아끼워 포커스를 유지한다. */
const MISSIONS = DATA.missions || [];
MISSIONS.forEach((m, i) => { m.no = i + 1; });   // 게임에 공식 번호는 없어 정렬을 되돌릴 기준으로만 쓴다
let msQ = '';
let msSort = '';          // '' 이면 위키 순서 그대로 (= 대체로 진행 순서)
let msDesc = false;
const msPick = (m, k) => pick(m[k], m[k + 'E'], m[k + 'J']) || '';
/* 아노말리 포인트와 보수금은 양이 비교되는 값이라 보상 뭉치에서 따로 뽑아 칸을 준다 */
const MS_AP_RE = /(?:어노멀리|아노말리|Anomaly|アノマリー)\s*(?:포인트|Points?|ポイント)?\s*[×x]\s*([\d,]+)/i;
const MS_YEN_RE = /^([\d,]+)\s*YEN$/i;
const msNum = (s) => +String(s).replace(/,/g, '');
const msAp = (m) => {
  for (const r of m.rewards || []) for (const s of r) {
    const hit = MS_AP_RE.exec(s || '');
    if (hit) return msNum(hit[1]);
  }
  return 0;
};
const msYen = (m) => {
  for (const r of m.rewards || []) {
    const hit = MS_YEN_RE.exec(r[0] || '');
    if (hit) return msNum(hit[1]);
  }
  return 0;
};
/* 아노말리 포인트·보수금을 뺀 나머지 보상 */
const msRest = (m) => (m.rewards || [])
  .filter((r) => !MS_AP_RE.test(r[0] || '') && !MS_YEN_RE.test(r[0] || ''))
  .map((r) => pick(r[0], r[1], r[2]) || r[0]);
/* 표의 칸 차례 — 보상을 뺀 나머지는 모두 눌러서 정렬할 수 있다 */
const MS_COLS = [['no', 'msNo'], ['name', 'msName'], ['area', 'msArea'], ['when', 'msWhen'],
  ['ap', 'msAp'], ['reward', 'msReward'], ['yen', 'msYen']];
const MS_SORTABLE = new Set(['no', 'name', 'area', 'when', 'yen', 'ap']);
function msRowsHtml(rows) {
  if (!rows.length) return `<div class="grid-empty">${T('msEmpty')}</div>`;
  return `<div class="cf-scroll"><table class="cf-table ms-table">
    <thead><tr>${MS_COLS.map(([k, lab]) => {
      if (!MS_SORTABLE.has(k)) return `<th>${T(lab)}</th>`;
      const on = msSort === k;
      const tip = k === 'no' ? `${T('msNoHint')} · ${T('msSortHint')}` : T('msSortHint');
      return `<th class="ms-th${on ? ' on' : ''}" data-mssort="${k}" role="button" tabindex="0"
        aria-sort="${on ? (msDesc ? 'descending' : 'ascending') : 'none'}"
        title="${esc(tip)}">${T(lab)}<i>${on ? (msDesc ? '▾' : '▴') : '↕'}</i></th>`;
    }).join('')}</tr></thead>
    <tbody>${rows.map((m) => {
      const ap = msAp(m), yen = msYen(m), rest = msRest(m);
      return `<tr>
      <td class="ms-no" data-l="${esc(T('msNo'))}">${m.no}</td>
      <td class="ms-name" data-l="${esc(T('msName'))}">${m.dlc ? `<span class="tag ms-dlc">${esc(m.dlc)}</span> ` : ''}${esc(msPick(m, 'name'))}</td>
      <td data-l="${esc(T('msArea'))}">${esc(msPick(m, 'area') || '—')}</td>
      <td data-l="${esc(T('msWhen'))}">${esc(msPick(m, 'when') || '—')}</td>
      <td class="ms-num ms-ap" data-l="${esc(T('msAp'))}">${ap ? ap : '<span class="sim-zero">—</span>'}</td>
      <td class="ms-rewards" data-l="${esc(T('msReward'))}">${rest.map(esc).join(' · ') || '—'}</td>
      <td class="ms-num" data-l="${esc(T('msYen'))}">${yen ? esc(yen.toLocaleString('en-US')) : '<span class="sim-zero">—</span>'}</td>
    </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}
function msFilter() {
  const q = msQ.trim().toLowerCase();
  let rows = !q ? MISSIONS.slice() : MISSIONS.filter((m) => [
    m.name, m.nameE, m.nameJ, m.area, m.areaE, m.areaJ, m.when, m.whenE, m.whenJ, m.dlc,
    ...(m.rewards || []).flat(),
  ].some((s) => s && String(s).toLowerCase().includes(q)));
  if (msSort) {
    // 시기는 스토리 진행 순서가 곧 의미라, 이름이 아니라 원래 차례로 묶는다
    const key = {
      no: (m) => m.no,
      name: (m) => msPick(m, 'name'),
      area: (m) => msPick(m, 'area'),
      when: (m) => MISSIONS.findIndex((x) => x.when === m.when),
      yen: msYen, ap: msAp,
    }[msSort];
    rows.sort((a, b) => {
      const x = key(a), y = key(b);
      const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), LANG);
      return (c || a.no - b.no) * (msDesc ? -1 : 1);
    });
  }
  return rows;
}
function renderMission() {
  const box = $('#mission-view');
  if (!MISSIONS.length) { box.innerHTML = `<div class="grid-empty">${T('cfWip')}</div>`; return; }
  const rows = msFilter();
  box.innerHTML = `
    <div class="ms-bar">
      <input id="ms-q" type="search" placeholder="${esc(T('msSearchPh'))}" value="${esc(msQ)}"
             autocomplete="off" spellcheck="false">
      <span id="ms-count" class="ms-count">${T('msCount', rows.length)}</span>
    </div>
    <div id="ms-body">${msRowsHtml(rows)}</div>
    <p class="ms-note">${esc(T('msNote'))}</p>`;
  const redraw = () => {
    const r = msFilter();
    $('#ms-body').innerHTML = msRowsHtml(r);
    $('#ms-count').textContent = T('msCount', r.length);
  };
  $('#ms-q').addEventListener('input', (e) => { msQ = e.target.value; redraw(); });
  // 머리글을 누르면 그 칸으로 정렬하고, 같은 칸을 다시 누르면 방향이 뒤집힌다
  const sortBy = (k) => {
    if (msSort === k) { if (msDesc) { msSort = ''; msDesc = false; } else msDesc = true; }
    else { msSort = k; msDesc = false; }
    redraw();
  };
  $('#ms-body').addEventListener('click', (e) => {
    const th = e.target.closest('[data-mssort]');
    if (th) sortBy(th.dataset.mssort);
  });
  $('#ms-body').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const th = e.target.closest('[data-mssort]');
    if (!th) return;
    e.preventDefault();
    sortBy(th.dataset.mssort);
  });
}

/* ══════════ 조그레스·특수 진화 모아보기 ══════════ */
/* 별도 수집 없이 진화 조건 데이터를 재가공한다.
   조그레스 = 진화 전 두 마리의 성격 조건이 함께 붙은 진화.
   특수 진화 = 조건이 다른 디지몬 이름 하나뿐인 경우 (현재는 X항체 5종 = 베이스에서 전환). */
function jgData() {
  const jog = [], xab = [];
  for (const d of LIST) {
    if (!d.reqs.length) continue;
    const partners = d.pre.filter((p) => d.reqs.some((r) => r.k === 'pers' && (r.t === p || r.t.startsWith(p + ' '))));
    if (partners.length >= 2) { jog.push({ d, partners }); continue; }
    const base = d.reqs.find((r) => r.k === 'mon');
    if (base) xab.push({ d, base: base.t });
  }
  jog.sort((a, b) => a.d.no - b.d.no);
  xab.sort((a, b) => a.d.no - b.d.no);
  return { jog, xab };
}
/* 조그레스로 무엇이 나오는지가 관심사라, 결과 디지몬의 세대로 묶어 보여준다 */
function jgByGen(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.d.gen)) m.set(r.d.gen, []);
    m.get(r.d.gen).push(r);
  }
  return [...m.entries()].sort((a, b) => (GEN_RANK.get(a[0]) ?? 99) - (GEN_RANK.get(b[0]) ?? 99));
}
/* 파트너 카드는 그 디지몬에게 요구되는 성격을 카드 안에 함께 달아 준다 */
function jgMon(name, result = false, pers = '') {
  const d = byName.get(name);
  if (!d) return `<span class="jg-mon">${esc(name)}</span>`;
  const t = thumb(d);
  return `<button class="jg-mon${result ? ' jg-result' : ''}" type="button" data-goto="${esc(d.name)}" title="${esc(dn(d))}">
    ${t ? `<img src="${t}" alt="" width="72" height="72" loading="lazy" decoding="async">` : '<span class="dot">?</span>'}
    <span>${esc(dn(d))}</span>
    ${pers ? `<span class="jg-pers">${persTag(pers)}</span>` : ''}</button>`;
}
/* 「아큐라몬 사교적」처럼 붙어 있는 조건에서 그 파트너에게 걸린 성격만 떼어 낸다 */
function jgPersOf(d, mon) {
  const r = d.reqs.find((x) => x.k === 'pers' && x.t.startsWith(mon + ' '));
  return r ? r.t.slice(mon.length + 1).trim() : '';
}
function renderJogress() {
  const box = $('#jogress-view');
  const { jog, xab } = jgData();
  // 파트너 카드로 옮겨 간 성격 조건은 아랫줄에서 뺀다
  const conds = (d, skipMon = false, moved = []) => {
    const rs = d.reqs.filter((r) => !(skipMon && r.k === 'mon') && !moved.includes(r.t));
    if (!rs.length && !d.dlc) return '';
    return `<div class="jg-conds" title="${esc(T('jgCond'))}">
      ${d.dlc ? `<span class="tag ms-dlc" title="${esc(d.dlc)}">DLC</span>` : ''}
      ${rs.map((r) => `<span class="jg-cond" title="${esc(pick(r.f, r.fE, r.fJ))}">${esc(pick(r.t, r.tE, r.tJ))}</span>`).join('')}
    </div>`;
  };
  const rail = tocRail([
    ...jgByGen(jog).map(([gen, arr]) => ({ label: genL(gen), items: arr.map(({ d }) => ({ id: `jg-${d.slug}`, name: dn(d) })) })),
    { label: T('jgSecX'), items: xab.map(({ d }) => ({ id: `jg-${d.slug}`, name: dn(d) })) },
  ], T('tocJg'));
  box.innerHTML = tocWrap(rail, `
    <p class="jg-hint">${esc(T('jgHint'))}</p>
    <h3 class="jg-sec">${T('jgSecJog')} <span class="jg-n">${jog.length}</span></h3>
    ${jgByGen(jog).map(([gen, arr]) => `
      <h4 class="jg-gen" style="--gc:${genColor(gen)}">
        <span class="tag gen" style="--gc:${genColor(gen)}">${esc(genL(gen))}</span>
        <span class="jg-n">${arr.length}</span>
      </h4>
      <div class="jg-grid">
        ${arr.map(({ d, partners }) => {
          const ps = partners.map((p) => jgPersOf(d, p));
          const moved = partners.map((p, i) => (ps[i] ? `${p} ${ps[i]}` : '')).filter(Boolean);
          return `<article class="jg-row" id="jg-${esc(d.slug)}">
          <div class="jg-combo">
            ${jgMon(partners[0], false, ps[0])}<span class="jg-op">+</span>${jgMon(partners[1], false, ps[1])}
            <span class="jg-op jg-arrow">→</span>${jgMon(d.name, true)}
          </div>
          ${conds(d, false, moved)}
        </article>`;
        }).join('')}
      </div>`).join('')}
    <h3 class="jg-sec">${T('jgSecX')} <span class="jg-n">${xab.length}</span></h3>
    <p class="jg-note">${esc(T('jgXNote'))}</p>
    <div class="jg-grid">
      ${xab.map(({ d, base }) => `<article class="jg-row" id="jg-${esc(d.slug)}">
        <div class="jg-combo">
          ${jgMon(base)}<span class="jg-op jg-arrow">→</span>${jgMon(d.name, true)}
        </div>
        ${conds(d, true)}
      </article>`).join('')}
    </div>`);
  syncRail(box);
}
bindRail($('#jogress-view'));
$('#jogress-view').addEventListener('click', (e) => {
  const b = e.target.closest('.jg-mon[data-goto]');
  if (!b) return;
  setView('graph');
  select(b.dataset.goto);
});

/* ══════════ 모아 보기 뷰 ══════════ */
/* 무리 하나를 골라 그 디지몬을 한 화면에 늘어놓는다. 정적 페이지(/female/ …)와 같은
   짜임이지만, 카드를 누르면 페이지를 새로 읽지 않고 진화 트리 탭으로 바로 건너뛴다.
   고르는 조건은 데이터에 이미 있는 것뿐이다 — ♥ 표시, 세대, 인자(무리 이름). */
const COLLS = [
  { key: 'female', t: 'collFemale', tint: '#e0568a', pick: (d) => d.heart },
  { key: 'super', t: 'collSuper', tint: '#f0a92b', pick: (d) => /^초궁극체/.test(d.gen) },
  { key: 'royal', t: 'collRoyal', tint: '#7fb3ff', pick: (d) => d.traits.includes('로얄 나이츠') },
  { key: 'olympus', t: 'collOlympus', tint: '#ffd76a', pick: (d) => d.traits.includes('올림포스 12신') },
  { key: 'demon', t: 'collDemon', tint: '#b678f0', pick: (d) => d.traits.includes('7대 마왕') },
];
const collOf = (k) => COLLS.find((c) => c.key === k) || COLLS[0];
function setColl(k) {
  if (!COLL_KEYS.includes(k) || state.coll === k) return;
  state.coll = k;
  localStorage.setItem('coll', k);
  const u = new URL(location);
  u.searchParams.set('coll', k);
  history.replaceState(null, '', u);
  renderColl();
}
/* 카드 안 진화 전 목록 — 카드 전체가 누를 자리라 여기에는 따로 링크를 두지 않는다 */
function clPreItem(nm) {
  const p = byName.get(nm);
  const src = p && artURL(p);
  return `<li class="cl-mi">${src
    ? `<img src="${src}" alt="" loading="lazy" decoding="async">`
    : '<span class="cl-ph">?</span>'}<span><b>${esc(p ? dn(p) : nm)}</b>${
    p ? `<em>${esc(genL(p.gen))} · ${esc(attrLabel(p.attr))}</em>` : ''}</span></li>`;
}
function clCard(d) {
  const m = shotMon(d.no);
  const clips = ((m && m.s) || []).map((nm, i) => ({ nm, i: i + 1 })).filter((x) => x.nm);
  const src = artURL(d);
  return `<article class="cl-card" id="cl-${d.no}" data-goto="${esc(d.name)}" tabindex="0" role="link">
    <div class="cl-head">
      ${src ? `<img src="${src}" alt="${esc(dn(d))}" loading="lazy" decoding="async">` : ''}
      <div>
        <p class="cl-no">No. ${String(d.no).padStart(3, '0')}</p>
        <!-- 여기서는 마커 이미지 대신 늘 ♥ 만 — 카드가 작아 그림이 이름을 밀어낸다 -->
        <h3>${esc(dn(d))}${d.heart ? ` ${heartHTML('cl-heart')}` : ''}${
          d.ride ? ` <span class="node-ride" title="${esc(T('kRide') + ' ' + T('rideYes'))}">🐎</span>` : ''}</h3>
        <p class="cl-tags">
          <span class="tag gen" style="--gc:${genColor(d.gen)}">${esc(genL(d.gen))}</span>
          <span class="tag attr" style="--nc:${ATTR_COLOR[d.attr] || 'var(--a-unknown)'}">${esc(attrLabel(d.attr))}</span>
          <span class="tag">${esc(typeL(d.type) || '-')}</span>
        </p>
      </div>
    </div>
    <div class="cl-route">
      <div><b>${esc(T('clPre'))}</b>${d.pre.length
        ? `<ul class="cl-pre">${d.pre.map(clPreItem).join('')}</ul>`
        : `<p class="cl-none">${esc(T('clNone'))}</p>`}</div>
      <div><b>${esc(T('clReq'))}</b>${d.reqs.length
        ? `<ul class="cl-req">${d.reqs.map((r) => `<li>${esc(pick(r.t, r.tE, r.tJ))}</li>`).join('')}</ul>`
        : `<p class="cl-none">${esc(T('clNoCond'))}</p>`}</div>
    </div>
    ${(m && m.d) || clips.length ? `<div class="cl-shots">
      <b>${esc(T('clShots'))}</b>
      ${m && m.d ? `<figure class="cl-dex">
        <img src="images/ingame/${d.no}.webp" alt="${esc(dn(d))} ${esc(T('shotDex'))}" loading="lazy" decoding="async">
        <figcaption>${esc(T('shotDex'))}</figcaption>
      </figure>` : ''}
      ${clips.length ? `<div class="cl-figs">${clips.map((x) => `<figure class="cl-fig">
        <img src="images/ingame/${d.no}-s${x.i}.webp" alt="${esc(skLabel(x.nm))} ${esc(T('shotSkill'))}" loading="lazy" decoding="async">
        <figcaption><b>${esc(skLabel(x.nm))}</b> · ${esc(T('shotSkill'))}</figcaption>
      </figure>`).join('')}</div>` : ''}
    </div>` : ''}
    <p class="cl-open">${esc(T('clOpen'))} &rarr;</p>
  </article>`;
}
function renderColl() {
  const box = $('#coll-view');
  const c = collOf(state.coll);
  /* 세대순으로 세운다 — 왼쪽 목차를 세대로 묶으려면 카드도 같은 차례여야 한다 */
  const list = LIST.filter(c.pick).sort((a, b) => DICT.gen.indexOf(a.gen) - DICT.gen.indexOf(b.gen) || a.no - b.no);
  const groups = [];
  for (const d of list) {
    const last = groups[groups.length - 1];
    if (last && last.gen === d.gen) last.items.push(d);
    else groups.push({ gen: d.gen, items: [d] });
  }
  const rail = tocRail(groups.map((g) => ({
    label: genL(g.gen), items: g.items.map((d) => ({ id: `cl-${d.no}`, name: dn(d) })),
  })), T('tocColl'));
  const chips = COLLS.map((x) => `<button class="cl-chip${x.key === c.key ? ' active' : ''}" data-coll="${x.key}"
    type="button" style="--tint:${x.tint}" aria-pressed="${x.key === c.key}">${esc(T(x.t))}
    <span class="cl-n">${LIST.filter(x.pick).length}</span></button>`).join('');
  const cr = shotCredit();
  /* 칩 줄은 굴러가는 자리 밖에 둔다 — 안에 두고 sticky 로 붙이면 건너뛴 카드가 그 밑에 깔렸다 */
  box.innerHTML = `<div class="cl-chips" role="group" aria-label="${esc(T('viewColl'))}">${chips}</div>
    <div class="cl-scroll">${tocWrap(rail, `<p class="cl-hint">${esc(T('clHint'))}</p>
      <div class="cl-list" style="--tint:${c.tint}">${list.map(clCard).join('')}</div>
      ${cr ? `<p class="cl-src">${cr}</p>` : ''}`)}</div>`;
  syncRail(box.querySelector('.cl-scroll') || box);
}
bindRail($('#coll-view'));
const collGo = (el) => { setView('graph'); select(el.dataset.goto); };
$('#coll-view').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-coll]');
  if (chip) { setColl(chip.dataset.coll); return; }
  const card = e.target.closest('.cl-card[data-goto]');
  if (card) collGo(card);
});
$('#coll-view').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.cl-card[data-goto]');
  if (!card) return;
  e.preventDefault();
  collGo(card);
});

/* ══════════ 파티 카드 뷰 ══════════
   주력 셋과 보조 셋, 그리고 테이머 이름을 골라 한 장의 그림으로 굽는다.
   그림 자체는 card.js(window.DigiCard)가 그린다 — 여기서는 고르는 화면과
   미리보기 갱신, 저장·공유 배선만 맡는다.
   고른 것은 도감 번호로만 저장한다(localStorage.party). 이름으로 저장하면
   언어를 바꿨을 때 못 찾고, 데이터가 손질되면 조용히 사라진다. */
const PARTY_ROW = 3;                 // 주력 3 · 보조 3 — card.js 의 칸 수와 짝이다
const PARTY_SIZES = ['4:5', '9:16'];
/* 카드 바탕 — 이름은 card.js 의 BGS 열쇠와 짝이다. 차례가 곧 목록에 놓이는 차례.
   heroes 는 이름과 달리 「키아트 #2」로 내놓는다 — 열쇠를 갈면 이미 고른 사람의 저장값이
   빈 값이 되어 바탕이 말없이 되돌아가므로, 열쇠는 그대로 두고 이름표만 바꾼다.
   upload 는 칸을 내주지 않는다 — 올린 그림은 「그림 올리기」로만 들어온다.
   맨 앞은 「없음」이지만 처음 열었을 때 잡히는 것은 키아트 #1 이다. */
const PARTY_BGS = ['none', 'keyart', 'heroes', 'logo', 'logo2', 'temple', 'palace', 'dan', 'kanan', 'upload'];
const PARTY_BG_DEFAULT = 'keyart';
const PARTY_BG_LABEL = {
  keyart: 'cdBgKeyart', heroes: 'cdBgKeyart2',
  logo: 'cdBgLogo', logo2: 'cdBgLogo2',
  temple: 'cdBgTemple', palace: 'cdBgPalace',
  dan: 'cdBgDan', kanan: 'cdBgKanan',
  none: 'cdBgNone',
};

/* 올린 그림은 파티와 따로 둔다 — 파티는 번호 몇 개뿐이라 가벼운데, 그림까지 같이 넣으면
   자리를 옮길 때마다 수백 KB 짜리 글을 다시 읽고 쓴다. */
const BG_MINE_KEY = 'cardBgMine';
const bgMineLoad = () => {
  try { const s = localStorage.getItem(BG_MINE_KEY); return s && s.startsWith('data:image/') ? s : ''; }
  catch { return ''; }
};
let bgMine = bgMineLoad();
const partyBlank = () => ({
  tamer: '',
  main: Array(PARTY_ROW).fill(null),
  sub: Array(PARTY_ROW).fill(null),
  size: '4:5',
  bg: PARTY_BG_DEFAULT,
});
function partyLoad() {
  const p = partyBlank();
  try {
    const j = JSON.parse(localStorage.getItem('party') || 'null');
    if (!j || typeof j !== 'object') return p;
    if (typeof j.tamer === 'string') p.tamer = j.tamer.slice(0, 24);
    if (PARTY_SIZES.includes(j.size)) p.size = j.size;
    if (PARTY_BGS.includes(j.bg) && (j.bg !== 'upload' || bgMine)) p.bg = j.bg;
    for (const k of ['main', 'sub']) {
      if (!Array.isArray(j[k])) continue;
      for (let i = 0; i < PARTY_ROW; i++) {
        const no = Number(j[k][i]);
        p[k][i] = byNo.has(no) ? no : null;   // 사라진 번호는 빈 칸으로 되돌린다
      }
    }
  } catch { /* 저장된 것이 깨졌으면 빈 파티로 시작한다 */ }
  return p;
}
let party = partyLoad();
const partySave = () => { try { localStorage.setItem('party', JSON.stringify(party)); } catch { /* 사파리 비공개 모드 */ } };

let cdSlot = { kind: 'main', i: 0 };   // 지금 채울 자리
let cdQ = '';
let cdSeq = 0;                          // 미리보기 경쟁 방지 — 늦게 온 그림이 새 그림을 덮지 않게
let cdBusy = false;

/* 카드에는 늘 도트를 쓴다 — 상단바의 그림 방식(state.art)과 무관하다.
   도트가 없는 DLC 16마리만 원화로 대신한다. */
const cardArt = (d) => (DOT && DOT.have[d.no] ? `images/dot/${d.no}.webp` : (d.img ? `images/${d.img}` : null));

const partyAt = (kind, i) => (party[kind] ? party[kind][i] : null);
const partyHas = (no) => party.main.includes(no) || party.sub.includes(no);
/* 다음 빈 자리 — 주력을 먼저 채우고 나서 보조로 넘어간다 */
function cdNextEmpty() {
  for (const kind of ['main', 'sub']) {
    const i = party[kind].indexOf(null);
    if (i >= 0) return { kind, i };
  }
  return null;
}

function cardData() {
  const one = (no) => {
    const d = no != null && byNo.get(no);
    if (!d) return null;
    return {
      no: d.no,
      name: dn(d),
      gen: genShort(d.gen),
      attr: attrLabel(d.attr),
      genColor: genColor(d.gen),
      attrColor: ATTR_COLOR[d.attr] || 'var(--a-unknown)',
      src: cardArt(d),
    };
  };
  return {
    bg: party.bg === 'upload' && !bgMine ? PARTY_BG_DEFAULT : party.bg,
    bgSrc: bgMine,
    brand: 'MY DIGIMON PARTY',
    site: 'jsuk.cloud',
    tamerLabel: T('cdTamerCap'),
    tamer: party.tamer.trim() || T('cdNoName'),
    mainLabel: T('cdMain'),
    subLabel: T('cdSub'),
    footer: T('brandTitle'),
    main: party.main.map(one),
    sub: party.sub.map(one),
  };
}

/* 미리보기는 저장본과 같은 함수로 그린다 — 캔버스 크기(1080)는 그대로 두고 CSS 로만 줄인다.
   그림을 다 받은 뒤에 한 번에 그리므로 반쯤 그려진 상태가 스쳐 보이지 않는다. */
let cdAnimTimer = null;
const cdStopAnim = () => { if (cdAnimTimer) { clearInterval(cdAnimTimer); cdAnimTimer = null; } };

async function paintCardPreview() {
  const cv = $('#cd-canvas');
  if (!cv || !window.DigiCard) return;
  cdStopAnim();
  const seq = ++cdSeq;
  const d = cardData();
  await DigiCard.preload(d);
  if (seq !== cdSeq) return;           // 그 사이 또 골랐으면 이 그림은 버린다
  DigiCard.paint(cv, d, party.size, 0);
  cv.dataset.size = party.size;

  /* 미리보기도 흐르게 둔다 — 받고 나서야 움직이는 줄 알면 늦다.
     컷 넷을 200ms 로 도는 정도라 판을 통째로 다시 그려도 부담이 없다.
     다른 탭에 가 있거나 창이 가려져 있으면 그리지 않는다. */
  const total = DigiCard.frameCount(d);
  if (total < 2) return;
  let fi = 0;
  cdAnimTimer = setInterval(() => {
    if (seq !== cdSeq) { cdStopAnim(); return; }
    if (state.view !== 'card' || document.hidden) return;
    fi = (fi + 1) % total;
    DigiCard.paint(cv, d, party.size, fi);
    if ($('#cd-ask') && $('#cd-ask').open) cdPaintAsk();
  }, DigiCard.FRAME_MS);
}

/* ── 고르는 칸 ── */
function cdSlotHTML(kind, i) {
  const no = partyAt(kind, i);
  const d = no != null ? byNo.get(no) : null;
  const on = cdSlot.kind === kind && cdSlot.i === i;
  const src = d ? cardArt(d) : null;
  const gc = d ? genColor(d.gen) : 'var(--line-strong)';
  return `<div class="cd-slot${on ? ' on' : ''}${d ? ' has' : ''}" data-kind="${kind}" data-i="${i}" style="--gc:${gc}">
    <button class="cd-slot-btn" type="button" aria-pressed="${on}"
      aria-label="${esc(T(kind === 'main' ? 'cdMain' : 'cdSub'))} ${i + 1}">
      ${src ? `<img src="${src}" alt="" decoding="async">` : `<span class="cd-ph">${i + 1}</span>`}
      <span class="cd-slot-name">${d ? esc(dn(d)) : esc(T('cdPickHere'))}</span>
      ${d ? `<span class="cd-slot-gen">${esc(genShort(d.gen))}</span>` : ''}
    </button>
    ${d ? `<button class="cd-x" type="button" data-clear="${kind}:${i}" title="${esc(T('cdRemove'))}"
      aria-label="${esc(T('cdRemove'))}">×</button>` : ''}
  </div>`;
}

function cdListRows() {
  const q = cdQ.trim().toLowerCase();
  const rows = q ? LIST.filter((d) => matchName(d, q)) : LIST;
  return rows;
}

function cdGridHTML() {
  const rows = cdListRows();
  if (!rows.length) return `<div class="grid-empty">${esc(T('listEmpty'))}</div>`;
  /* 476마리가 한꺼번에 들어온다. 목록 뷰와 같은 방식이라 여기서도 그대로 그린다. */
  return rows.map((d) => {
    const src = cardArt(d);
    const used = partyHas(d.no);
    return `<button class="cd-cell${used ? ' used' : ''}" type="button" data-no="${d.no}"
      style="--gc:${genColor(d.gen)}" title="${esc(dn(d))}">
      ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async">` : `<span class="cd-ph">?</span>`}
      <span class="cd-cell-name">${esc(dn(d))}</span>
      ${used ? `<span class="cd-used" aria-hidden="true">✓</span>` : ''}
    </button>`;
  }).join('');
}

/* 바탕 고르개 — 이름만 늘어놓으면 어떤 그림인지 알 수 없어 조각 그림을 깔아 보여 준다.
   조각은 카드와 같은 4:5 로 잘라 두었다. 「내 그림」만은 올린 것을 그대로 쓴다. */
const bgTileHTML = (b) => {
  const on = party.bg === b;
  const th = b === 'none' ? '<span class="cd-bg-th is-none" aria-hidden="true">×</span>'
    : `<span class="cd-bg-th" style="background-image:url(images/card-bg/thumb/${b}.webp)"></span>`;
  return `<button class="cd-bg${on ? ' active' : ''}" type="button" data-bg="${b}" aria-pressed="${on}">
    ${th}<span class="cd-bg-nm">${esc(T(PARTY_BG_LABEL[b]))}</span></button>`;
};
/* 올린 그림은 칸을 따로 두지 않는다 — 「그림 올리기」 칸 하나가 고르는 자리이자 누른 자리다.
   그림이 깔려 있으면 그 칸에 눌린 자국이 남는다. */
const bgGridHTML = () => {
  const up = party.bg === 'upload' && bgMine;
  return PARTY_BGS.filter((b) => b !== 'upload').map(bgTileHTML).join('')
    + `<button class="cd-bg${up ? ' active' : ''}" type="button" id="cd-bg-up" aria-pressed="${!!up}">
      <span class="cd-bg-th is-up" aria-hidden="true">+</span>
      <span class="cd-bg-nm">${esc(T('cdBgUp'))}</span></button>`;
};

/* 올린 그림을 카드 판 크기로 줄여 둔다.
   원본 그대로 넣으면 4000×3000 짜리가 그대로 들어와 저장 칸(5MB 남짓)을 혼자 다 쓰고,
   컷마다 그 큰 것을 다시 그리느라 움짤이 느려진다. 어차피 바탕은 1080×1920 을 넘게
   쓸 일이 없고 투명도 30% 로 깔리므로 눈에 띄지도 않는다. */
function bgShrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      const sc = Math.min(1, 1080 / im.naturalWidth, 1920 / im.naturalHeight);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * sc));
      c.height = Math.max(1, Math.round(im.naturalHeight * sc));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      /* webp 를 못 만드는 브라우저는 jpeg 로 돌아온다 — 둘 다 data: 라 캔버스를 더럽히지 않는다 */
      let out = c.toDataURL('image/webp', 0.82);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.82);
      res(out);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    im.src = url;
  });
}

async function cdBgPick(file) {
  if (!file) return;
  try {
    bgMine = await bgShrink(file);
    localStorage.setItem(BG_MINE_KEY, bgMine);
  } catch {
    /* 못 읽었거나 저장 칸이 찼거나 — 어느 쪽이든 쓰던 바탕을 그대로 둔다 */
    bgMine = bgMineLoad();
    cdMsg(T('cdBgBad'));
    return;
  }
  party.bg = 'upload';
  partySave();
  const box = $('#cd-bgs');
  if (box) box.innerHTML = bgGridHTML();
  cdMsg('');
  paintCardPreview();
}

function renderCard() {
  const box = $('#card-view');
  const sizeBtns = PARTY_SIZES.map((s) => `<button class="cd-size${party.size === s ? ' active' : ''}"
    type="button" data-size="${s}" aria-pressed="${party.size === s}">${esc(T(s === '4:5' ? 'cdSizeSq' : 'cdSizeStory'))}</button>`).join('');
  const bgOpts = bgGridHTML();
  const anim = window.DigiCard && DigiCard.canAnimate();
  const share = window.DigiCard && DigiCard.hasSheet()
    ? `<button class="cd-btn" id="cd-share" type="button">${esc(T('cdShare'))}</button>` : '';
  box.innerHTML = `<div class="cd-scroll"><div class="cd-wrap">
    <div class="cd-left">
      <p class="cd-hint">${esc(T('cdHint'))}</p>

      <div class="cd-name-row">
        <label class="cd-lab" for="cd-tamer">${esc(T('cdTamer'))}</label>
        <input id="cd-tamer" class="cd-input" type="text" maxlength="24" autocomplete="off"
          placeholder="${esc(T('cdNoName'))}" value="${esc(party.tamer)}">
      </div>

      <div class="cd-group">
        <div class="cd-group-cap"><b class="cd-cap-main">${esc(T('cdMain'))}</b>
          <span class="cd-cap-note">${esc(T('cdMainNote'))}</span></div>
        <div class="cd-slots">${[0, 1, 2].map((i) => cdSlotHTML('main', i)).join('')}</div>
      </div>

      <div class="cd-group">
        <div class="cd-group-cap"><b class="cd-cap-sub">${esc(T('cdSub'))}</b>
          <span class="cd-cap-note">${esc(T('cdSubNote'))}</span></div>
        <div class="cd-slots is-sub">${[0, 1, 2].map((i) => cdSlotHTML('sub', i)).join('')}</div>
      </div>

      <div class="cd-tools">
        <input id="cd-q" class="cd-input cd-q" type="search" autocomplete="off"
          placeholder="${esc(T('cdSearchPh'))}" value="${esc(cdQ)}">
        <button class="cd-btn ghost" id="cd-random" type="button">${esc(T('cdRandom'))}</button>
        <button class="cd-btn ghost" id="cd-reset" type="button">${esc(T('cdReset'))}</button>
      </div>
      <div class="cd-grid" id="cd-grid">${cdGridHTML()}</div>
    </div>

    <div class="cd-right">
      <div class="cd-preview"><canvas id="cd-canvas" width="1080" height="1350"
        role="img" aria-label="${esc(T('cdPreviewAlt'))}"></canvas></div>
      <div class="cd-sizes" role="group" aria-label="${esc(T('cdSizeCap'))}">${sizeBtns}</div>
      <div class="cd-acts-cap">${esc(T('cdBgCap'))}</div>
      <div class="cd-bgs" id="cd-bgs" role="group" aria-label="${esc(T('cdBgCap'))}">${bgOpts}</div>
      <input id="cd-bg-file" type="file" accept="image/*" hidden>
      <div class="cd-acts-cap">${esc(T('cdSaveCap'))}</div>
      <div class="cd-acts">
        <button class="cd-btn primary" id="cd-save-anim" type="button"${anim ? '' : ' disabled'}>${esc(T('cdSaveAnim'))}</button>
        <button class="cd-btn" id="cd-save" type="button">${esc(T('cdSave'))}</button>
        ${share}
      </div>
      <p class="cd-note" id="cd-msg" role="status"></p>
      <p class="cd-note">${esc(T(anim ? 'cdAnimNote' : 'cdAnimNone'))}</p>
    </div>
  </div></div>
  <dialog class="cd-ask" id="cd-ask" aria-labelledby="cd-ask-t">
    <b class="cd-ask-t" id="cd-ask-t">${esc(T('cdAskTitle'))}</b>
    <div class="cd-ask-pic"><canvas id="cd-ask-cv" width="1080" height="1350"
      role="img" aria-label="${esc(T('cdPreviewAlt'))}"></canvas></div>
    <p class="cd-ask-what" id="cd-ask-what"></p>
    <label class="cd-lab" for="cd-ask-file">${esc(T('cdAskFile'))}</label>
    <div class="cd-ask-name">
      <input class="cd-input" id="cd-ask-file" type="text" maxlength="80" autocomplete="off" spellcheck="false">
      <span class="cd-ask-ext" id="cd-ask-ext"></span>
    </div>
    <div class="cd-ask-btns">
      <button class="cd-btn ghost" id="cd-ask-no" type="button">${esc(T('cdAskNo'))}</button>
      <button class="cd-btn primary" id="cd-ask-ok" type="button">${esc(T('cdAskOk'))}</button>
    </div>
  </dialog>`;
  paintCardPreview();
}

/* 고른 뒤에 화면 전체를 다시 그리면 검색창의 커서와 굴린 자리가 튄다.
   바뀌는 것은 칸 여섯 개와 목록의 체크 표시뿐이라 그 둘만 손본다. */
function cdSync() {
  const box = $('#card-view');
  if (!box || state.view !== 'card') return;
  const slots = box.querySelectorAll('.cd-slots');
  if (slots[0]) slots[0].innerHTML = [0, 1, 2].map((i) => cdSlotHTML('main', i)).join('');
  if (slots[1]) slots[1].innerHTML = [0, 1, 2].map((i) => cdSlotHTML('sub', i)).join('');
  box.querySelectorAll('.cd-cell').forEach((el) => {
    const used = partyHas(Number(el.dataset.no));
    el.classList.toggle('used', used);
    const mark = el.querySelector('.cd-used');
    if (used && !mark) el.insertAdjacentHTML('beforeend', '<span class="cd-used" aria-hidden="true">✓</span>');
    if (!used && mark) mark.remove();
  });
  /* 비율 단추와 바탕 고르개도 같이 맞춘다 — 「처음으로」 는 파티를 통째로 갈아 끼우므로,
     여기서 안 맞추면 눌린 자국만 옛 자리에 남는다 */
  box.querySelectorAll('[data-size]').forEach((b) => {
    const on = b.dataset.size === party.size;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const bgBox = box.querySelector('#cd-bgs');
  if (bgBox) bgBox.innerHTML = bgGridHTML();
  partySave();
  paintCardPreview();
}

function cdPut(no) {
  party[cdSlot.kind][cdSlot.i] = no;
  const next = cdNextEmpty();
  if (next) cdSlot = next;                       // 빈 자리가 남았으면 이어서 채운다
  cdSync();
}
function cdClear(kind, i) {
  party[kind][i] = null;
  cdSlot = { kind, i };                          // 비운 자리를 바로 채울 수 있게 그 자리를 켜 둔다
  cdSync();
}
const cdMsg = (s) => { const el = $('#cd-msg'); if (el) el.textContent = s || ''; };

/* ── 저장 전에 한 번 묻는다 ──
   움짤은 굽는 데 시간이 걸리고 파일도 제법 커서, 누르자마자 받아지면 놀란다.
   무엇이 어떤 이름으로 떨어지는지 보여 주고 나서 받는다. */
let cdAskFor = false;
/* 파일 이름은 사람이 고칠 수 있게 열어 두되, 확장자는 우리가 붙인다 —
   움짤을 .png 로 받아 두면 나중에 왜 안 움직이는지 알 길이 없다. */
const cdExt = (anim) => (anim ? '.gif' : '.png');
const cdStem = (anim) => DigiCard.fileName(cardData(), party.size, anim).replace(/\.(gif|png)$/i, '');
/* 파일 이름에 못 쓰는 글자를 걷어낸다 (빈 이름이 되면 원래 이름으로 되돌린다) */
const cdCleanName = (v, anim) => {
  const t = String(v || '').replace(/\.(gif|png)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
  return t || cdStem(anim);
};

function cdAsk(anim) {
  const dlg = $('#cd-ask');
  if (!dlg || !dlg.showModal) { cdSave(anim); return; }   // 창을 못 띄우면 그냥 받는다
  cdAskFor = anim;
  $('#cd-ask-what').textContent = T(anim ? 'cdAskAnim' : 'cdAskStill');
  /* 이름 칸은 비워 두고 기본 이름을 힌트로만 보인다 —
     비워 두면 그 기본 이름으로, 무언가 적으면 적은 대로 저장한다. */
  const inp = $('#cd-ask-file');
  inp.value = '';
  inp.placeholder = cdStem(anim);
  $('#cd-ask-ext').textContent = cdExt(anim);
  cdPaintAsk();
  dlg.showModal();
}

/* 창 안의 그림 — 미리보기 캔버스를 그대로 베낀다.
   판을 두 장 그리면(1080×1350 씩) 컷이 뚝뚝 끊겨, 이미 그려 둔 것을 옮기기만 한다.
   덕분에 창 안 그림은 미리보기와 어긋날 수가 없다. */
function cdPaintAsk() {
  const ac = $('#cd-ask-cv');
  const cv = $('#cd-canvas');
  if (!ac || !cv || !cv.width) return;
  if (ac.width !== cv.width || ac.height !== cv.height) { ac.width = cv.width; ac.height = cv.height; }
  ac.getContext('2d').drawImage(cv, 0, 0);
}

$('#card-view').addEventListener('click', (e) => {
  const x = e.target.closest('[data-clear]');
  if (x) { const [k, i] = x.dataset.clear.split(':'); cdClear(k, Number(i)); return; }
  const slot = e.target.closest('.cd-slot');
  if (slot && !e.target.closest('.cd-x')) {
    cdSlot = { kind: slot.dataset.kind, i: Number(slot.dataset.i) };
    cdSync();
    return;
  }
  const cell = e.target.closest('.cd-cell[data-no]');
  if (cell) { cdPut(Number(cell.dataset.no)); return; }
  const sz = e.target.closest('[data-size]');
  if (sz) {
    party.size = sz.dataset.size;
    partySave();
    document.querySelectorAll('#card-view .cd-size').forEach((b) => {
      const on = b.dataset.size === party.size;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    paintCardPreview();
    return;
  }
  if (e.target.closest('#cd-bg-up')) { const f = $('#cd-bg-file'); if (f) f.click(); return; }
  const bgTile = e.target.closest('[data-bg]');
  if (bgTile) {
    party.bg = bgTile.dataset.bg;
    partySave();
    const bgBox = $('#cd-bgs');
    if (bgBox) bgBox.innerHTML = bgGridHTML();
    paintCardPreview();
    return;
  }
  if (e.target.closest('#cd-random')) { cdRandom(); return; }
  if (e.target.closest('#cd-reset')) {
    const t = party.tamer;                      // 이름까지 지우면 다시 적어야 해서 남긴다
    party = partyBlank();
    party.tamer = t;
    cdSlot = { kind: 'main', i: 0 };
    cdSync();
    cdMsg('');
    return;
  }
  if (e.target.closest('#cd-save-anim')) { cdAsk(true); return; }
  if (e.target.closest('#cd-save')) { cdAsk(false); return; }
  if (e.target.closest('#cd-ask-no')) { $('#cd-ask').close(); return; }
  if (e.target.closest('#cd-ask-ok')) {
    $('#cd-ask').close();
    cdSave(cdAskFor);
    return;
  }
  if (e.target.closest('#cd-share')) { cdShare(); return; }
});

$('#card-view').addEventListener('input', (e) => {
  if (e.target.id === 'cd-tamer') {
    party.tamer = e.target.value.slice(0, 24);
    partySave();
    paintCardPreview();
    return;
  }
  if (e.target.id === 'cd-q') {
    cdQ = e.target.value;
    const g = $('#cd-grid');
    if (g) g.innerHTML = cdGridHTML();
  }
});

$('#card-view').addEventListener('change', (e) => {
  if (e.target.id === 'cd-bg-file') {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';      // 같은 그림을 다시 골라도 한 번 더 걸리게 비워 둔다
    cdBgPick(f);
  }
});

/* 지금 보이는 목록(검색 결과) 안에서만 여섯을 뽑는다 — 걸러 놓고 무작위를 누르면
   그 안에서 골라 주는 편이 쓸모 있다. 같은 디지몬이 두 번 들어가지 않게 한다. */
function cdRandom() {
  const pool = cdListRows().slice();
  if (!pool.length) return;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const take = pool.slice(0, PARTY_ROW * 2);
  party.main = [0, 1, 2].map((i) => (take[i] ? take[i].no : null));
  party.sub = [0, 1, 2].map((i) => (take[i + PARTY_ROW] ? take[i + PARTY_ROW].no : null));
  cdSlot = cdNextEmpty() || { kind: 'main', i: 0 };
  cdSync();
}

/* anim 이면 컷을 다 굽느라 조금 걸린다 — 그동안 버튼을 잠그고 무슨 일인지 알린다 */
async function cdBake(anim) {
  cdBusy = true;
  cdMsg(T(anim ? 'cdBakingAnim' : 'cdBaking'));
  try {
    const d = cardData();
    return await (anim ? DigiCard.gif(d, party.size) : DigiCard.png(d, party.size));
  } finally {
    cdBusy = false;
  }
}

async function cdSave(anim = false) {
  if (cdBusy) return;
  try {
    const blob = await cdBake(anim);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cdCleanName($('#cd-ask-file') ? $('#cd-ask-file').value : '', anim) + cdExt(anim);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    cdMsg(T('cdSaved'));
  } catch {
    cdMsg(T('cdFailed'));
  }
}

async function cdShare() {
  if (cdBusy) return;
  const d = cardData();
  const bake = async (anim) => {
    const blob = await cdBake(anim);
    return new File([blob], DigiCard.fileName(d, party.size, anim), { type: anim ? 'image/gif' : 'image/png' });
  };
  const canSend = (file) => !!navigator.canShare && navigator.canShare({ files: [file] });
  try {
    /* 도트 네 컷이 도는 것이 이 카드의 요점이라 움짤을 먼저 건넨다. 굽지 못하거나(옛 브라우저는
       ImageDecoder 가 없어 컷을 못 뜯는다) 이 기기가 GIF 를 못 받으면 멈춘 그림으로 물러난다. */
    let file = null;
    if (DigiCard.canAnimate()) {
      try {
        const gif = await bake(true);
        if (canSend(gif)) file = gif;
      } catch { /* 굽다 실패 — 멈춘 그림으로 */ }
    }
    if (!file) file = await bake(false);
    if (!canSend(file)) { cdMsg(T('cdFailed')); return; }
    await navigator.share({ files: [file], title: T('viewCard') });
    cdMsg('');
  } catch (err) {
    /* 공유 창을 손으로 닫은 것은 실패가 아니다 */
    if (err && err.name === 'AbortError') { cdMsg(''); return; }
    cdMsg(T('cdFailed'));
  }
}


/* ══════════ 에이전트 스킬 뷰 ══════════ */
/* 한 탭 안에 네 가지 보기가 있다.
   tree 스킬 트리 · list 목록 · sim 시뮬레이션 · eff 시뮬로 찍은 것이 주는 효과.
   데이터는 DATA.agentSkills (유대 5계통, 3개 국어 필드 포함). */
const AGENT = DATA.agentSkills || [];
/* 「육체 강화 Lv1【HP】」처럼 이름이 같은 스킬이 계통마다 따로 있다.
   이름만으로 찾으면 다른 계통 것이 잡히므로 계통 번호를 붙여 가른다. */
const AG_BY_KEY = new Map();
AGENT.forEach((g, ti) => g.skills.forEach((s) => {
  s.ti = ti;
  s.key = `${ti}\t${s.nJ}`;
  AG_BY_KEY.set(s.key, s);
}));
const agFind = (ti, ja) => AG_BY_KEY.get(`${ti}\t${ja}`);
const agName = (s) => pick(s.n, s.nE, s.nJ);
const agEff = (s) => pick(s.e, s.eE, s.eJ);
const agTreeName = (g) => pick(g.tree, g.treeE, g.treeJ);
const agColor = (g) => QUAD_COLOR[g.tree.slice(0, 2)] || 'var(--accent)';

let agMode = 'tree';    // tree | list | sim | eff
let agTree = 0;         // 보고 있는 유대
let agSel = null;       // 트리에서 고른 스킬(JA명) — 전제 사슬을 밝힌다
let agQ = '';           // 목록 검색어

/* 기본으로 습득되어 있는 스킬(코스트 0)은 시뮬에서도 처음부터 찍혀 있다 */
const simPick = new Set();
const simBase = () => { for (const s of AG_BY_KEY.values()) if (s.base) simPick.add(s.key); };
simBase();

/* ── 스킬 트리 배치 ──
   게임 화면 그대로다. 「~의 유대」가 한가운데 두 칸을 차지하고, 그 둘레로 네모난 고리가 겹겹이 놓인다.
   col 은 몇 번째 고리인지, slot 은 그 고리의 칸을 위에서 아래로 · 각 줄은 왼쪽에서 오른쪽으로 센 번호다.
   격자는 세로 여덟 줄까지라, 네 번째 고리는 위아래 끝 줄이 없다 (그래서 칸이 16개뿐이다). */
const AG_NW = 104, AG_NH = 96, AG_GAPX = 124, AG_GAPY = 112, AG_PAD = 30;
const AG_DYMAX = 3.5;                                // 격자의 세로 한계 (중심에서 반 칸 단위)
function agCells(c) {
  const R = c + 0.5, out = [];
  for (let dy = -R; dy <= R; dy++) {
    if (Math.abs(dy) > AG_DYMAX) continue;
    if (Math.abs(dy) === R) for (let dx = -R; dx <= R; dx++) out.push([dx, dy]);
    else { out.push([-R, dy]); out.push([R, dy]); }
  }
  return out;
}
function agLayout(g) {
  const S = g.skills, has = new Set(S.map((s) => s.nJ));
  const par = new Map(S.map((s) => [s.nJ, (s.req || []).filter((r) => has.has(r))]));
  const root = S.find((s) => !(s.col || 0)) || S[0];
  const raw = new Map([[root.nJ, { x: 0, y: 0 }]]);
  const rings = new Map();
  for (const s of S) {
    const c = s.col || 0;
    if (!c) continue;
    if (!rings.has(c)) rings.set(c, agCells(c));
    const cell = rings.get(c)[s.slot || 0];
    if (cell) raw.set(s.nJ, { x: cell[0] * AG_GAPX, y: cell[1] * AG_GAPY });
  }
  /* 게임 격자를 벗어난 칸이 있으면 (자료가 어긋난 경우) 부모 옆 빈자리에 끼운다 */
  for (const s of S) {
    if (raw.has(s.nJ)) continue;
    const b = par.get(s.nJ).map((p) => raw.get(p)).filter(Boolean)[0] || { x: 0, y: 0 };
    const taken = new Set([...raw.values()].map((p) => `${p.x},${p.y}`));
    let p = { x: b.x + (s.col > 0 ? AG_GAPX : 0), y: b.y };
    for (let d = 1; taken.has(`${p.x},${p.y}`) && d < 40; d++) p = { x: p.x, y: b.y + (d % 2 ? -1 : 1) * Math.ceil(d / 2) * AG_GAPY };
    raw.set(s.nJ, p);
  }

  const xs = [...raw.values()].map((p) => p.x), ys = [...raw.values()].map((p) => p.y);
  const ox = AG_PAD - Math.min(...xs), oy = AG_PAD - Math.min(...ys);
  const pos = new Map();
  for (const [ja, p] of raw) pos.set(ja, { x: p.x + ox, y: p.y + oy });
  return { pos, par, root: root.nJ,
    width: AG_PAD * 2 + (Math.max(...xs) - Math.min(...xs)) + AG_NW,
    height: AG_PAD * 2 + (Math.max(...ys) - Math.min(...ys)) + AG_NH };
}
/* 게임 화면과 같은 직각 배선. 이름은 타일 아래에 붙으므로 선은 타일 변에서 잇는다 */
const AG_TW = 58, AG_TCY = 29;      // 타일 한 변, 노드 위쪽에서 타일 복판까지
function agEdgePath(a, b) {
  const ac = { x: a.x + AG_NW / 2, y: a.y + AG_TCY };
  const bc = { x: b.x + AG_NW / 2, y: b.y + AG_TCY };
  const dx = bc.x - ac.x, dy = bc.y - ac.y, h = AG_TW / 2;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const x1 = ac.x + (dx >= 0 ? h : -h), x2 = bc.x + (dx >= 0 ? -h : h);
    const mx = x1 + (x2 - x1) / 2;
    return ac.y === bc.y ? `M${x1} ${ac.y}H${x2}` : `M${x1} ${ac.y}H${mx}V${bc.y}H${x2}`;
  }
  const y1 = ac.y + (dy >= 0 ? h : -h), y2 = bc.y + (dy >= 0 ? -h : h);
  const my = y1 + (y2 - y1) / 2;
  return ac.x === bc.x ? `M${ac.x} ${y1}V${y2}` : `M${ac.x} ${y1}V${my}H${bc.x}V${y2}`;
}
/* 게임 화면처럼 타일에 새길 기호. 무엇을 건드리는 스킬인지 한눈에 갈리게 한다. */
const AG_STAT_ICO = { hp: 'HP', sp: 'SP', atk: '공', def: '방', int: '지', spi: '정', spd: '민' };
const AG_STAT_ICO_EN = { hp: 'HP', sp: 'SP', atk: 'A', def: 'D', int: 'I', spi: 'S', spd: 'Sp' };
const AG_GEN_ICO = { 유년기: 'Ⅰ', 성장기: 'Ⅱ', 성숙기: 'Ⅲ', 완전체: 'Ⅳ' };
/* 한가운데 유대 칸은 기호 대신 게임의 문장을 건다. 성격 분면과 같은 문장이라 그 표를 그대로 쓴다.
   (향우는 성격 분면이 없어 문장도 없다 — 기호를 그대로 둔다) */
const AG_TREE_ICO = new Map(PERS_SK.map((g) => [g.group, g.icon]));
/* 크로스아츠 문장 — 게임 아이콘처럼 동그라미를 가로질러 뻗는 ✕ */
const AG_ART_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="5.4"/><path d="M4 4 20 20M20 4 4 20"/></svg>`;
function agKind(s) {
  if (/クロスアーツ/.test(s.nJ)) return { k: T('agKindArt'), ico: '✕', svg: AG_ART_SVG, cls: 'art' };
  if (/^CP/.test(s.nJ)) return { k: 'CP', ico: 'CP', cls: 'cp' };
  if (s.pct?.length) {
    const st = s.pct[0].stat;
    return { k: T('st_' + st), ico: (LANG === 'ko' ? AG_STAT_ICO : AG_STAT_ICO_EN)[st] || '◆', cls: 'stat' };
  }
  if (s.flat?.length) {
    const gen = s.flat[0].gen;
    return { k: gen, ico: AG_GEN_ICO[gen] || '◆', cls: 'gen' };
  }
  if (!(s.req || []).length) return { k: T('agKindRoot'), ico: '◎', cls: 'root' };
  if (/の絆$/.test(s.nJ)) return { k: T('agKindBond'), ico: '◈', cls: 'bond' };
  if (/学び|学習|教え|訓練|極致|進化|覚醒/.test(s.nJ)) return { k: T('agKindPassive'), ico: '↑', cls: 'up' };
  return { k: T('agKindPassive'), ico: '◆', cls: '' };
}
/* 카드 발치에 붙는 한 줄 요약 — 표를 열지 않아도 얼마나 오르는지 보이게 */
function agGist(s) {
  if (s.pct?.length) {
    const v = s.pct[0].v;
    return s.pct.every((p) => p.v === v && p.stat === s.pct[0].stat)
      ? `+${v}%` : s.pct.map((p) => `${T('st_' + p.stat)} +${p.v}%`).join(' · ');
  }
  if (s.flat?.length) return `+${s.flat[0].perRank}`;      // 랭크당이라는 것은 설명 칸에서 밝힌다
  return '';
}
/* 노드 한 칸 — 게임처럼 정사각 타일을 세우고 이름은 그 아래 작게.
   마우스를 올리면 효과가 뜨도록 설명을 데이터로 실어 둔다. */
function agNodeHtml(s, pos, cls, attr) {
  const kind = agKind(s), gist = agGist(s);
  const emb = cls.split(' ').includes('root') && AG_TREE_ICO.get((AGENT[s.ti]?.tree || '').slice(0, 2));
  return `<button class="ag-node${cls ? ` ${cls}` : ''}" type="button" ${attr}="${esc(s.key)}"
    style="left:${pos.x}px;top:${pos.y}px" data-eff="${esc(agEff(s))}" data-nm="${esc(agName(s))}"
    data-cost="${s.cost != null ? s.cost : ''}" title="${esc(agName(s))}">
    <span class="ag-tile ag-k-${kind.cls}">
      <span class="ag-ico">${emb ? `<img src="icons/${emb}.webp" alt="">` : (kind.svg || esc(kind.ico))}</span>
      ${s.cost ? `<span class="ag-node-c">${s.cost}</span>` : ''}
      ${gist ? `<span class="ag-node-g">${esc(gist)}</span>` : ''}
    </span>
    <span class="ag-node-n">${esc(agName(s))}</span>
  </button>`;
}

/* ── 1. 스킬 트리 ── */
function agTreeHtml() {
  const g = AGENT[agTree];
  const lay = agLayout(g), sel = agSel && agFind(agTree, agSel);
  // 고른 스킬을 찍기까지 필요한 전제 전부 — 위로 거슬러 올라가며 모은다
  const chain = new Set();
  if (sel) {
    const stack = [sel.nJ];
    while (stack.length) {
      const cur = stack.pop();
      if (chain.has(cur)) continue;
      chain.add(cur);
      for (const p of lay.par.get(cur) || []) stack.push(p);
    }
  }
  const edges = g.skills.flatMap((s) => (lay.par.get(s.nJ) || []).map((p) => {
    const lit = chain.has(s.nJ) && chain.has(p);
    return `<path d="${agEdgePath(lay.pos.get(p), lay.pos.get(s.nJ))}" class="ag-edge${lit ? ' lit' : ''}"${
      chain.size && !lit ? ' opacity=".16"' : ''}/>`;
  })).join('');
  const nodes = g.skills.map((s) => agNodeHtml(s, lay.pos.get(s.nJ), [
    s.nJ === lay.root ? 'root' : '',
    s.nJ === agSel ? 'sel' : '',
    chain.size && chain.has(s.nJ) ? 'lit' : '',
    chain.size && !chain.has(s.nJ) ? 'dim' : '',
  ].filter(Boolean).join(' '), 'data-ag')).join('');
  const sum = [...chain].reduce((a, j) => a + (agFind(agTree, j)?.cost || 0), 0);
  const det = sel ? `
      <div class="ag-top"><b class="ag-name">${esc(agName(sel))}</b>
        ${sel.cost ? `<span class="ag-cost">${sel.cost}</span>` : ''}</div>
      <div class="ag-eff">${agEff(sel).split('\n').map((l) => `<span>${esc(l)}</span>`).join('')}</div>
      <div class="ag-total">
        <span class="ag-total-k">${esc(T('agTotal'))}</span>
        <b class="ag-total-v">${sum}</b>
        <span class="ag-total-s">${esc(T('agChain'))} ${T('agCount', chain.size)}</span>
      </div>` : '';
  return agStageHtml(lay, edges, nodes, det);
}
/* 설명은 늘 트리 아래 같은 자리에 나온다.
   위쪽에 끼워 넣으면 트리가 밀려 마우스가 노드에서 벗어나 버리기 때문이다. */
/* 돋보기 — 안쪽 획만 갈아 끼워 확대·축소를 만든다 */
const AG_ZIC = (inner) => `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor"
  stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="M10.4 10.4 14 14"/><path d="${inner}"/></svg>`;
const agStageHtml = (lay, edges, nodes, detail = '') =>
  `<div class="ag-wrap"><div class="ag-stage">
    <div class="ag-canvas" data-w="${lay.width}" data-h="${lay.height}"
        data-cx="${lay.pos.get(lay.root).x}" data-cy="${lay.pos.get(lay.root).y}">
      <div class="ag-plane" style="width:${lay.width}px;height:${lay.height}px">
        <svg class="ag-edges" width="${lay.width}" height="${lay.height}" aria-hidden="true">${edges}</svg>
        ${nodes}
      </div>
    </div>
  </div>
  <div class="zoom-pad">
    <button type="button" data-agzoom="+" title="${esc(T('agZoomIn'))}" aria-label="${esc(T('agZoomIn'))}">${AG_ZIC('M7 4.6v4.8M4.6 7h4.8')}</button>
    <button type="button" data-agzoom="0" title="${esc(T('agZoomFit'))}" aria-label="${esc(T('agZoomFit'))}"
      ><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5"
        stroke-linecap="round" aria-hidden="true"><path d="M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5"/></svg></button>
    <button type="button" data-agzoom="-" title="${esc(T('agZoomOut'))}" aria-label="${esc(T('agZoomOut'))}">${AG_ZIC('M4.6 7h4.8')}</button>
  </div></div>
  <div class="ag-info${detail ? ' has' : ''}">
    <div class="ag-info-in">${detail || `<span class="ag-info-ph">${esc(T('agInfoPh'))}</span>`}</div>
  </div>`;

/* ── 2. 목록 ── */
function agListHtml() {
  const g = AGENT[agTree];
  const q = agQ.trim().toLowerCase();
  const rows = g.skills.filter((s) => !q || [s.n, s.nE, s.nJ, s.e, s.eE, s.eJ].some((x) => (x || '').toLowerCase().includes(q)));
  if (!rows.length) return { html: `<div class="grid-empty">${T('agEmpty')}</div>`, total: 0 };
  return { total: rows.length, html: `<div class="ag-rows">
    ${rows.map((s) => `<article class="ag-row">
      <div class="ag-top">
        <b class="ag-name">${esc(agName(s))}</b>
        ${s.cost ? `<span class="ag-cost" title="${esc(T('agCost'))}">${s.cost}</span>`
          : `<span class="ag-cost ag-base">${esc(T('agBase'))}</span>`}
      </div>
      <div class="ag-eff">${agEff(s).split('\n').map((l) => `<span>${esc(l)}</span>`).join('')}</div>
      ${s.req?.length ? `<div class="ag-req">${esc(T('agReq'))}: ${s.req.map((r) => {
        const t = agFind(s.ti, r);
        return `<i>${esc(t ? agName(t) : r)}</i>`;
      }).join(' · ')}</div>` : ''}
    </article>`).join('')}
  </div>` };
}

/* ── 3. 시뮬레이션 ── */
const SIM_STATS = ['hp', 'sp', 'atk', 'def', 'int', 'spi', 'spd'];
function simDesc(key, out = new Set()) {          // key 에 기대는(후손) 스킬들
  const s0 = AG_BY_KEY.get(key);
  if (!s0) return out;
  for (const s of AGENT[s0.ti].skills) {
    if (out.has(s.key) || !(s.req || []).includes(s0.nJ)) continue;
    out.add(s.key);
    simDesc(s.key, out);
  }
  return out;
}
function simAnc(key, out = new Set()) {           // key 를 찍으려면 필요한(전제) 스킬들
  const s = AG_BY_KEY.get(key);
  if (!s) return out;
  for (const r of s.req || []) {
    const k = `${s.ti}\t${r}`;
    if (out.has(k) || !AG_BY_KEY.has(k)) continue;
    out.add(k);
    simAnc(k, out);
  }
  return out;
}
const simCanTake = (s) => (s.req || []).every((r) => simPick.has(`${s.ti}\t${r}`));
function simCalc() {
  const pers = new Map(), gen = new Map(), byTree = new Map();
  let cost = 0;
  for (const key of simPick) {
    const s = AG_BY_KEY.get(key);
    if (!s) continue;
    cost += s.cost || 0;
    byTree.set(s.ti, (byTree.get(s.ti) || 0) + (s.cost || 0));
    for (const p of s.pct || []) for (const nm of p.pers) {
      const o = pers.get(nm) || {};
      o[p.stat] = (o[p.stat] || 0) + p.v;
      pers.set(nm, o);
    }
    for (const f of s.flat || []) {
      const o = gen.get(f.gen) || {};
      o[f.stat] = (o[f.stat] || 0) + f.perRank;
      gen.set(f.gen, o);
    }
  }
  return { cost, pers, gen, byTree };
}
function simTreeHtml() {
  const g = AGENT[agTree];
  const lay = agLayout(g);
  const edges = g.skills.flatMap((s) => (lay.par.get(s.nJ) || []).map((p) => {
    const lit = simPick.has(s.key) && simPick.has(`${s.ti}\t${p}`);
    return `<path d="${agEdgePath(lay.pos.get(p), lay.pos.get(s.nJ))}" class="ag-edge${lit ? ' lit' : ''}"/>`;
  })).join('');
  const nodes = g.skills.map((s) => agNodeHtml(s, lay.pos.get(s.nJ), [
    'sim-node',
    s.nJ === lay.root ? 'root' : '',
    simPick.has(s.key) ? 'on' : (simCanTake(s) ? 'ready' : ''),
  ].filter(Boolean).join(' '), 'data-sim')).join('');
  return agStageHtml(lay, edges, nodes);
}
function simPanelHtml() {
  const r = simCalc();
  const persRows = [...r.pers.entries()]
    .sort((a, b) => SIM_STATS.reduce((s, k) => s + (b[1][k] || 0), 0) - SIM_STATS.reduce((s, k) => s + (a[1][k] || 0), 0));
  // 오른 능력치만 열로 세운다 — 7개를 다 세우면 좁은 패널에서 잘려 읽히지 않는다
  const cols = SIM_STATS.filter((k) => persRows.some(([, o]) => o[k]));
  const done = AGENT.filter((g) => g.skills.every((s) => simPick.has(s.key)));
  return `
    <div class="sim-sum">
      <div class="sim-kpi"><span>${esc(T('simCost'))}</span><b>${r.cost}</b></div>
      <div class="sim-kpi"><span>${esc(T('simPicked'))}</span><b>${simPick.size}</b></div>
      <div class="sim-kpi sim-kpi-rank"><span>${esc(T('simRank'))}</span><b>${agRankOf(r.cost)}</b></div>
      <button class="chip sim-reset" data-simreset type="button">${esc(T('simReset'))}</button>
    </div>
    <div class="sim-ap" title="${esc(T('simApNote'))}">
      <div class="sim-bar"><i style="width:${Math.min(100, r.cost / AP_TOTAL * 100).toFixed(1)}%"></i></div>
      <span>${esc(T('simApUsed'))} <b>${r.cost}</b> / ${AP_TOTAL.toLocaleString('en-US')}${
        agNextRank(r.cost) ? ` · ${esc(T('simToNext', agNextRank(r.cost).r, (agNextRank(r.cost).need - r.cost).toLocaleString('en-US')))}` : ''}</span>
    </div>
    ${r.byTree.size ? `<div class="sim-bytree">${[...r.byTree].sort((a, b) => a[0] - b[0]).map(([ti, c]) =>
      `<span class="jg-cond">${esc(agTreeName(AGENT[ti]))} ${c}</span>`).join('')}</div>` : ''}
    ${done.length ? `<div class="sim-unlocks">${done.filter((g) => g.unlock).map((g) => `
      <div class="sim-unlock"><b>${esc(agTreeName(g))}</b> ${esc(T('agAllDone'))}
        <button class="jg-mon jg-result sim-mon" type="button" data-goto="${esc(g.unlock.mon)}">
          ${esc(pick(g.unlock.mon, g.unlock.monE, g.unlock.monJ))}</button>
      </div>`).join('')}</div>` : ''}
    ${persRows.length ? `
      <h4 class="sim-h">${esc(T('simByPers'))}</h4>
      <div class="cf-scroll"><table class="cf-table sim-table">
        <thead><tr><th>${esc(T('simPers'))}</th>${cols.map((k) => `<th>${esc(T('st_' + k))}</th>`).join('')}</tr></thead>
        <tbody>${persRows.map(([nm, o]) => `<tr>
          <th scope="row">${persTag(nm)}</th>
          ${cols.map((k) => `<td data-l="${esc(T('st_' + k))}">${o[k] ? `<b class="sim-up">+${o[k]}%</b>` : '<span class="sim-zero">·</span>'}</td>`).join('')}
        </tr>`).join('')}</tbody>
      </table></div>` : `<p class="sim-empty">${esc(T('simEmpty'))}</p>`}
    <h4 class="sim-h">${esc(T('simRankTable'))} <span class="ag-n">${esc(T('simRankSrc'))}</span></h4>
    <div class="cf-scroll"><table class="cf-table rk-table">
      <thead><tr><th>${esc(T('simRank'))}</th><th>${esc(T('rkNeed'))}</th><th>${esc(T('rkStep'))}</th><th>${esc(T('rkGate'))}</th></tr></thead>
      <tbody>${AGENT_RANKS.map((x, i) => `<tr class="${r.cost >= x.need ? 'rk-on' : ''}${agRankOf(r.cost) === x.r ? ' rk-now' : ''}">
        <th scope="row">${x.r}</th>
        <td class="ms-num">${x.need.toLocaleString('en-US')}</td>
        <td class="ms-num">${i ? '+' + (x.need - AGENT_RANKS[i - 1].need).toLocaleString('en-US') : '—'}</td>
        <td>${x.gate ? `<span class="tag gen" style="--gc:${genColor(x.gate)}">${esc(genL(x.gate))}</span>` : '<span class="sim-zero">·</span>'}</td>
      </tr>`).join('')}</tbody>
    </table></div>
    ${r.gen.size ? `
      <h4 class="sim-h">${esc(T('simByGen'))} <span class="ag-n">${esc(T('simPerRank'))}</span></h4>
      <div class="sim-gens">${[...r.gen.entries()].map(([nm, o]) => `<div class="sim-gen">
        <b>${esc(nm)}</b>
        ${o.hpsp ? `<span>HP·SP +${o.hpsp}<i>${esc(T('simRankX'))}</i> <em>(${esc(T('simAtMax', o.hpsp * AP_RANK_MAX))})</em></span>` : ''}
        ${o.all ? `<span>${esc(T('simAllStats'))} +${o.all}<i>${esc(T('simRankX'))}</i> <em>(${esc(T('simAtMax', o.all * AP_RANK_MAX))})</em></span>` : ''}
      </div>`).join('')}</div>` : ''}`;
}

/* ── 4. 에이전트 스킬 ──
   유대 스킬 중에는 능력치를 올리는 것 말고 「크로스아츠 버스트」처럼
   전투에서 쓸 기술 자체를 주는 것이 있다. 그것만 뽑아 목록으로 읽는다.
   시뮬레이션에서 무엇을 찍었는지와는 상관없이 늘 전부 보여준다. */
const AG_LEARN_RE = /「(.+?)」\s*(?:습득|해방|を(?:習得|解放)|Learn|Unlock)/;
const AG_LEARN_JA = /「(.+?)」を(?:習得|解放)/;
function agLearned() {
  const out = [];
  for (const g of AGENT) for (const s of g.skills) {
    // 「~의 유대를 해방」처럼 계통 자체를 여는 문구는 기술이 아니다
    const hit = AG_LEARN_JA.exec(s.eJ || '');
    if (!hit || /の絆$/.test(hit[1])) continue;
    const art = pick(AG_LEARN_RE.exec(s.e || '')?.[1] || hit[1],
      AG_LEARN_RE.exec(s.eE || '')?.[1] || hit[1], hit[1]);
    // 「효과: …」 줄이 곧 그 기술의 성능이다
    const lines = agEff(s).split('\n');
    const eff = lines.slice(1).join('\n') || lines[0];
    out.push({ s, art, eff, total: agChainCost(s) });
  }
  return out.sort((a, b) => a.total - b.total);
}
/* 그 기술을 얻기까지 필요한 전제를 모두 더한 코스트 */
function agChainCost(s) {
  const own = new Map(AGENT[s.ti].skills.map((x) => [x.nJ, x]));
  const seen = new Set(), stack = [s.nJ];
  let sum = 0;
  while (stack.length) {
    const cur = stack.pop();
    if (seen.has(cur)) continue;
    seen.add(cur);
    const x = own.get(cur);
    if (!x) continue;
    sum += x.cost || 0;
    for (const p of x.req || []) stack.push(p);
  }
  return sum;
}
function agEffHtml() {
  const rows = agLearned();
  if (!rows.length) return `<p class="sim-empty">${esc(T('effEmpty'))}</p>`;
  return `<div class="ag-rows ag-arts">
    ${rows.map(({ s, art, eff, total }) => `<article class="ag-row" style="--qc:${agColor(AGENT[s.ti])}">
      <div class="ag-top">
        <b class="ag-name">${esc(art)}</b>
        ${s.cost ? `<span class="ag-cost" title="${esc(T('agCost'))}">${s.cost}</span>`
          : `<span class="ag-cost ag-base">${esc(T('agBase'))}</span>`}
        <span class="ag-art-tree">${esc(agTreeName(AGENT[s.ti]))}</span>
      </div>
      <div class="ag-eff">${eff.split('\n').map((l) => `<span>${esc(l)}</span>`).join('')}</div>
      <div class="ag-req">${esc(T('agTotal'))}: <i>${total}</i></div>
    </article>`).join('')}
  </div>`;
}

/* ── 그리기 ── */
function agBodyHtml() {
  if (agMode === 'tree') return agTreeHtml();
  if (agMode === 'list') return agListHtml().html;
  if (agMode === 'eff') return agEffHtml();
  return `<div class="sim-wrap">
    <div id="sim-tree">${simTreeHtml()}</div>
    <div id="sim-panel" class="sim-panel">${simPanelHtml()}</div>
  </div>`;
}
const AG_MODES = [['tree', 'agModeTree'], ['list', 'agModeInfo'], ['sim', 'agModeSim'], ['eff', 'agModeEff']];
function renderAgent() {
  const box = $('#agent-view');
  if (!AGENT.length) { box.innerHTML = `<div class="grid-empty">${T('cfWip')}</div>`; return; }
  const hint = { tree: 'agHintTree', list: 'agHint', sim: 'simHint', eff: 'effHint' }[agMode];
  box.innerHTML = `
    <p class="ag-hint">${esc(T(hint))}</p>
    <div class="ag-bar">
      ${AG_MODES.map(([m, k]) => `<button class="chip${agMode === m ? ' active' : ''}" data-agmode="${m}" type="button">${esc(T(k))}</button>`).join('')}
    </div>
    ${agMode === 'eff' ? '' : `<div class="ag-bar ag-trees">
      ${AGENT.map((g, i) => `<button class="chip${i === agTree ? ' active' : ''}" data-agtree="${i}"
         style="--qc:${agColor(g)}" type="button">${esc(agTreeName(g))}</button>`).join('')}
    </div>`}
    ${agMode === 'list' ? `<div class="ag-bar">
      <input id="ag-q" type="search" placeholder="${esc(T('agSearchPh'))}" value="${esc(agQ)}"
             autocomplete="off" spellcheck="false">
      <span id="ag-count" class="ms-count">${T('agCount', agListHtml().total)}</span>
    </div>` : ''}
    <div id="ag-body" class="ag-body" style="--qc:${agColor(AGENT[agTree])}">${agBodyHtml()}</div>`;
  const q = $('#ag-q');
  if (q) q.addEventListener('input', (e) => {
    agQ = e.target.value;
    const r = agListHtml();
    $('#ag-body').innerHTML = r.html;
    $('#ag-count').textContent = T('agCount', r.total);
  });
  agCenter();
  agShowInfo();
}
/* ── 확대·축소 ──
   처음에는 트리 전체가 한눈에 들어오도록 맞추고, 휠이나 두 손가락으로 키웠다 줄였다 한다. */
const AG_ZMIN = 0.25, AG_ZMAX = 2.5;
let agZoom = 0;                                    // 0 이면 아직 안 정해진 것 — 다음 그림에서 전체 맞춤
const agClampZ = (z) => Math.min(AG_ZMAX, Math.max(AG_ZMIN, z));
/* 트리가 창보다 작으면 남는 자리 한가운데에 놓는다 */
function agApplyZoom(cv) {
  const st = cv.parentElement;
  const w = +cv.dataset.w * agZoom, h = +cv.dataset.h * agZoom;
  const cw = Math.max(w, st.clientWidth), ch = Math.max(h, st.clientHeight);
  cv.style.width = `${cw}px`;
  cv.style.height = `${ch}px`;
  const ox = (cw - w) / 2, oy = (ch - h) / 2;
  cv.querySelector('.ag-plane').style.transform = `translate(${ox}px,${oy}px) scale(${agZoom})`;
  return { ox, oy };
}
/* 좁은 화면에서는 트리가 창을 다 차지해 버려, 스킬을 눌러도 설명 칸이 화면 밖에 머문다.
   트리와 설명을 합쳐 한 화면에 들어오도록 스테이지 높이를 줄인다.
   (설명 칸은 좁은 화면에서 높이가 고정되어 있어, 스킬을 골라도 이 높이가 흔들리지 않는다) */
const AG_STAGE_MIN = 180;                            // 아주 낮은 화면에서는 설명 칸을 보는 쪽이 낫다
function agFitStage() {
  const st = $('#agent-view .ag-stage');
  if (!st) return;
  st.style.height = '';                              // 먼저 CSS 높이로 되돌려 놓고 잰다
  const wrap = st.closest('.ag-wrap');
  const info = wrap && wrap.parentElement.querySelector('.ag-info');
  if (!info) return;
  /* 스크롤한 만큼 높이가 달라지면 계통을 바꿀 때마다 트리가 들썩인다 — 문서 기준 자리로 잰다 */
  const top = wrap.getBoundingClientRect().top + window.scrollY;
  const room = window.innerHeight - top - Math.max(info.offsetHeight, 130) - 24;
  st.style.height = `${Math.max(AG_STAGE_MIN, Math.min(st.clientHeight, room))}px`;
}
/* 화면이 아주 낮아 그래도 설명 칸이 밀려나면, 밀려난 만큼 페이지를 내려 보여 준다 */
function agShowInfo() {
  const info = $('#agent-view .ag-info');
  if (!info) return;
  const over = info.getBoundingClientRect().bottom - window.innerHeight + 8;
  if (over > 0) window.scrollBy(0, over);
}
/* 전체가 들어오게 맞춘 뒤 중심의 「~의 유대」를 한가운데 둔다 */
function agCenter() {
  agFitStage();
  const st = $('#agent-view .ag-stage'), cv = st && st.querySelector('.ag-canvas');
  if (!cv || !cv.dataset.cx) return;
  if (!agZoom) {
    const w = +cv.dataset.w, h = +cv.dataset.h;
    agZoom = agClampZ(Math.min((st.clientWidth - 8) / w, (st.clientHeight - 8) / h, 1));
  }
  const { ox, oy } = agApplyZoom(cv);
  st.scrollLeft = (+cv.dataset.cx + AG_NW / 2) * agZoom + ox - st.clientWidth / 2;
  st.scrollTop = (+cv.dataset.cy + AG_NH / 2) * agZoom + oy - st.clientHeight / 2;
}
/* 화면에서 가리키던 자리를 붙든 채 배율만 바꾼다 */
function agZoomTo(z, ax, ay) {
  const st = $('#agent-view .ag-stage'), cv = st && st.querySelector('.ag-canvas');
  if (!cv || !agZoom) return;
  const r = st.getBoundingClientRect();
  const px = ax == null ? st.clientWidth / 2 : ax - r.left, py = ay == null ? st.clientHeight / 2 : ay - r.top;
  const was = agApplyZoom(cv);                     // 지금 놓인 자리 (배율은 그대로)
  const at = { x: (st.scrollLeft + px - was.ox) / agZoom, y: (st.scrollTop + py - was.oy) / agZoom };
  agZoom = agClampZ(z);
  const now = agApplyZoom(cv);
  st.scrollLeft = at.x * agZoom + now.ox - px;
  st.scrollTop = at.y * agZoom + now.oy - py;
}
/* 스테이지 스크롤 위치를 지키며 본문만 다시 그린다 */
function agRedraw(part) {
  agPeekPrev = null;                               // 본문을 새로 그리면 되돌릴 내용도 사라진다
  const st = $('#agent-view .ag-stage');
  const keep = st ? { l: st.scrollLeft, t: st.scrollTop } : null;
  if (part === 'sim') {
    $('#sim-tree').innerHTML = simTreeHtml();
    $('#sim-panel').innerHTML = simPanelHtml();
  } else {
    $('#ag-body').innerHTML = agBodyHtml();
  }
  const st2 = $('#agent-view .ag-stage');
  const cv = st2 && st2.querySelector('.ag-canvas');
  if (st2 && keep && agZoom) {
    agFitStage();                                    // 새로 그린 스테이지는 높이가 CSS 값으로 돌아와 있다
    if (cv) agApplyZoom(cv);
    st2.scrollLeft = keep.l; st2.scrollTop = keep.t;
  } else agCenter();
}
/* 휠로 확대·축소 — 트리 위에서는 페이지가 밀리지 않게 한다 */
$('#agent-view').addEventListener('wheel', (e) => {
  if (!e.target.closest('.ag-stage') || !agZoom) return;
  e.preventDefault();
  agZoomTo(agZoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY);
}, { passive: false });
/* 두 손가락으로 오므렸다 폈다 */
let agPinch = null;
const agSpan = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
$('#agent-view').addEventListener('touchstart', (e) => {
  if (e.touches.length !== 2 || !e.target.closest('.ag-stage')) return;
  agHoldEnd();
  agPinch = { d: agSpan(e.touches), z: agZoom };
}, { passive: true });
$('#agent-view').addEventListener('touchmove', (e) => {
  if (!agPinch || e.touches.length !== 2) return;
  e.preventDefault();
  const [a, b] = e.touches;
  agZoomTo(agPinch.z * (agSpan(e.touches) / agPinch.d), (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
}, { passive: false });
$('#agent-view').addEventListener('touchend', () => { agPinch = null; });
$('#agent-view').addEventListener('click', (e) => {
  if (agHoldFired) { agHoldFired = false; return; }   // 길게 눌러 설명만 본 것은 선택으로 치지 않는다
  if (agPanMoved) { agPanMoved = false; return; }     // 끌어서 옮긴 것도 마찬가지
  const z = e.target.closest('[data-agzoom]');
  if (z) { const k = z.dataset.agzoom; if (k === '0') { agZoom = 0; agCenter(); } else agZoomTo(agZoom * (k === '+' ? 1.25 : 0.8)); return; }
  const m = e.target.closest('[data-agmode]');
  if (m) { agMode = m.dataset.agmode; agSel = null; agZoom = 0; renderAgent(); return; }
  const t = e.target.closest('[data-agtree]');
  if (t) { agTree = +t.dataset.agtree; agSel = null; agQ = ''; agZoom = 0; renderAgent(); return; }
  const mon = e.target.closest('.sim-mon[data-goto]');
  if (mon) { setView('graph'); select(mon.dataset.goto); return; }
  if (e.target.closest('[data-simreset]')) { simPick.clear(); simBase(); agRedraw('sim'); return; }
  const n = e.target.closest('[data-ag]');
  if (n) {
    // 같은 노드를 다시 누르면 선택을 푼다 (전체 트리로 돌아온다)
    const ja = AG_BY_KEY.get(n.dataset.ag)?.nJ;
    agSel = agSel === ja ? null : ja;
    agRedraw();
    return;
  }
  const p = e.target.closest('[data-sim]');
  if (!p) return;
  const key = p.dataset.sim;
  if (AG_BY_KEY.get(key)?.base) return;            // 기본 습득 스킬은 뺄 수 없다
  // 찍으면 전제까지, 풀면 그것에 기대던 스킬까지 함께 움직인다
  if (simPick.has(key)) { simPick.delete(key); for (const d of simDesc(key)) simPick.delete(d); }
  else { simPick.add(key); for (const a of simAnc(key)) simPick.add(a); }
  agRedraw('sim');
});
/* 노드를 훑어보면 아래 설명 칸이 그 스킬로 바뀐다.
   마우스가 없는 기기에서는 길게 누르면 같은 자리에 뜬다. */
/* 설명 칸만 갈아끼운다. 트리까지 다시 그리면 끌던 중에 스테이지가 통째로 바뀌어 손이 놓쳐 버린다. */
let agPeekPrev = null;
function agPeek(n) {
  const box = $('#agent-view .ag-info-in');
  if (!box || !n) return;
  if (agPeekPrev == null) agPeekPrev = { html: box.innerHTML, has: box.parentElement.classList.contains('has') };
  box.innerHTML = `<div class="ag-top"><b class="ag-name">${esc(n.dataset.nm)}</b>${
    n.dataset.cost ? `<span class="ag-cost">${esc(n.dataset.cost)}</span>` : ''}</div>
    <div class="ag-eff">${n.dataset.eff.split('\n').map((l) => `<span>${esc(l)}</span>`).join('')}</div>`;
  box.parentElement.classList.add('has');
}
/* 훑어보기를 끝내면 골라 둔 스킬(있다면)로 되돌린다 */
function agPeekOff() {
  const box = $('#agent-view .ag-info-in');
  if (!box || agPeekPrev == null) return;
  box.innerHTML = agPeekPrev.html;
  box.parentElement.classList.toggle('has', agPeekPrev.has);
  agPeekPrev = null;
}
$('#agent-view').addEventListener('mouseover', (e) => {
  const n = e.target.closest('.ag-node');
  if (n) agPeek(n);
});
$('#agent-view').addEventListener('mouseout', (e) => {
  if (e.target.closest('.ag-node')) agPeekOff();
});
/* 그래프 뷰처럼 빈 곳을 잡아 끌어 트리를 옮긴다.
   터치에서는 브라우저가 알아서 굴려 주므로 마우스일 때만 손댄다. */
let agPan = null, agPanMoved = false;
$('#agent-view').addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button) return;
  const st = e.target.closest('.ag-stage');
  if (!st) return;
  agPan = { st, x: e.clientX, y: e.clientY, l: st.scrollLeft, t: st.scrollTop, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!agPan || agPinch) return;                   // 두 손가락으로 배율을 바꾸는 중이면 끌지 않는다
  const dx = e.clientX - agPan.x, dy = e.clientY - agPan.y;
  if (!agPan.moved && Math.abs(dx) + Math.abs(dy) < 5) return;   // 살짝 흔들린 것은 클릭으로 둔다
  if (!agPan.moved) { agPan.moved = true; agPan.st.classList.add('dragging'); }
  agPan.st.scrollLeft = agPan.l - dx;
  agPan.st.scrollTop = agPan.t - dy;
  e.preventDefault();
});
window.addEventListener('pointerup', () => {
  if (!agPan) return;
  agPanMoved = agPan.moved;                        // 끌고 난 뒤의 클릭은 선택으로 치지 않는다
  agPan.st.classList.remove('dragging');
  agPan = null;
});
/* 길게 누르기 — 누른 채 0.4초가 지나면 설명을 띄우고, 그 손가락의 클릭은 삼킨다 */
let agHold = null, agHoldFired = false;
$('#agent-view').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  const n = e.target.closest('.ag-node');
  if (!n) return;
  agHold = { n, t: setTimeout(() => { agHoldFired = true; agPeek(n); }, 400) };
});
const agHoldEnd = () => { if (agHold) { clearTimeout(agHold.t); agHold = null; } };
$('#agent-view').addEventListener('pointerup', agHoldEnd);
$('#agent-view').addEventListener('pointercancel', agHoldEnd);
$('#agent-view').addEventListener('pointermove', (e) => {
  if (agHold && !agHoldFired && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) agHoldEnd();
});

/* ══════════ 성격 뷰 ══════════ */
function renderPers() {
  $('#pers-hint').textContent = T('psHint');
  // 한눈에 보는 성격 타입 차트 — 게임의 4분면 배치 그대로 (박애/용맹 위, 지계/우호 아래)
  $('#pers-chart').innerHTML = `
    <h3 class="pc-title">${T('psChart')}</h3>
    <div class="pers-chart">
      <span class="pc-ax pc-ax-top">${T('axLove')}</span>
      <span class="pc-ax pc-ax-bottom">${T('axFriend')}</span>
      <span class="pc-ax pc-ax-left">${T('axBrain')}</span>
      <span class="pc-ax pc-ax-right">${T('axHeart')}</span>
      <div class="pc-quads">
        ${PERS_SK.map((g, qi) => `
        <div class="pc-q ${qi < 2 ? 'pc-q-top' : 'pc-q-bottom'}" style="--qc:${QUAD_COLOR[g.group]}">
          <span class="pc-q-lab">${esc(quadL(g))}<em>${esc(pick(g.stat, g.stE, g.stJ))}</em></span>
          <div class="pc-cells">
            <img class="pc-q-ico" src="icons/${g.icon}.webp" alt="">
            ${g.pers.map((p, pi) => `<button class="pc-cell" type="button" data-goto-pers="${esc(p.name)}">
              <i>${qi * 4 + pi + 1}</i>${esc(persL(p.name))}<em>${esc(pick(p.stat, p.stE, p.stJ))}</em>
            </button>`).join('')}
          </div>
        </div>`).join('')}
      </div>
    </div>`;
  $('#pers-grid').innerHTML = PERS_SK.map((g) => {
    const qc = QUAD_COLOR[g.group] || 'var(--accent)';
    const stat = pick(g.stat, g.stE, g.stJ);
    return `<section class="pq" style="--qc:${qc}">
      <header class="pq-head">
        <img class="pq-ico" src="icons/${g.icon}.webp" alt="">
        <h3>${esc(quadL(g))}</h3><span class="pq-stat">${esc(stat)}</span>
      </header>
      <div class="pq-common">
        <h4>${T('psCommon')}</h4>
        ${g.common.map((r) => `<div class="pq-row"><b>${esc(pick(r[0], r[2], r[4]))}</b><span>${esc(pick(r[1], r[3], r[5]))}</span></div>`).join('')}
      </div>
      <div class="pq-pers">
        ${g.pers.map((p) => `<article class="pp" data-pp="${esc(p.name)}">
          <h4>${persIco(p.name)}${esc(persL(p.name))} <span class="pp-stat">${esc(pick(p.stat, p.stE, p.stJ))}</span></h4>
          <div class="pp-equip" title="${esc(T('psEquip'))}"><b>${esc(pick(p.equip[0], p.equip[2], p.equip[4]))}</b><span>${esc(pick(p.equip[1], p.equip[3], p.equip[5]))}</span></div>
          ${p.skills.map((r) => `<div class="pq-row"><b>${esc(pick(r[0], r[2], r[4]))}</b><span>${esc(pick(r[1], r[3], r[5]))}</span></div>`).join('')}
        </article>`).join('')}
      </div>
      <div class="pq-strike">
        <h4>${T('psStrike')}</h4>
        ${g.strike.map(([a, d, dE, dJ]) => {
          const c = ATTR_COLOR[a];
          return `<div class="pq-row"><b class="st-attr"${c ? ` style="--nc:${c}"` : ''}>${c ? attrIcon(a) : ''}${esc(attrLabel(a))}</b><span>${esc(pick(d, dE, dJ))}</span></div>`;
        }).join('')}
      </div>
    </section>`;
  }).join('');
}
// 차트 칸 클릭 → 아래 해당 성격 블록으로 스크롤 + 잠깐 강조
$('#pers-view').addEventListener('click', (e) => {
  const c = e.target.closest('[data-goto-pers]');
  if (!c) return;
  const pp = document.querySelector(`.pp[data-pp="${CSS.escape(c.dataset.gotoPers)}"]`);
  if (!pp) return;
  pp.scrollIntoView({ behavior: 'smooth', block: 'center' });
  pp.classList.add('flash');
  setTimeout(() => pp.classList.remove('flash'), 1400);
});

/* ══════════ 목록 뷰 ══════════ */
/* ── 검색되는 드롭다운 ──
   종족·인자·출현 장소는 항목이 수십 개라 훑기보다 쳐서 찾는 편이 빠르다.
   기본 <select> 는 상태 저장·테스트용으로 그대로 두고(숨김) 그 자리에 검색 상자가
   달린 패널을 띄운다. 항목은 열 때마다 <select> 에서 다시 읽으므로 언어가 바뀌어도 맞다.
   검색어를 치면 이웃 드롭다운(종족↔인자↔출현 장소)의 항목도 묶음 제목을 달고 함께
   나온다 — 「마왕형」이 종족인지 인자인지 몰라도 아무 칸에서나 찾아진다. */
function combofy(sel, label3, peers = []) {
  const wrap = document.createElement('div');
  wrap.className = 'combo';
  sel.parentNode.insertBefore(wrap, sel);
  wrap.appendChild(sel);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'type-select combo-btn';
  const pane = document.createElement('div');
  pane.className = 'combo-pane';
  pane.hidden = true;
  wrap.append(btn, pane);
  const label = () => {
    btn.textContent = sel.selectedOptions[0]?.textContent || sel.options[0]?.textContent || '';
    btn.classList.toggle('on', !!sel.value);
  };
  const close = () => { pane.hidden = true; };
  const choose = (target, v) => {
    target.value = v;
    target.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  };
  const optHtml = (o, owner) =>
    `<button type="button" class="combo-opt${owner === sel && o.value === sel.value ? ' on' : ''}"
      data-sel="${owner === sel ? '' : esc(owner.id)}" data-v="${esc(o.value)}">${esc(o.textContent)}</button>`;
  const open = () => {
    pane.innerHTML = `<input class="combo-q" type="search" placeholder="${esc(T('comboPh'))}"
        autocomplete="off" spellcheck="false">
      <div class="combo-list"></div>`;
    pane.hidden = false;
    const q = pane.querySelector('.combo-q');
    const list = pane.querySelector('.combo-list');
    const render = () => {
      const t = q.value.trim().toLowerCase();
      if (!t) {
        list.innerHTML = [...sel.options].map((o) => optHtml(o, sel)).join('');
        return;
      }
      // 검색 중에는 자기 것 먼저, 이어서 이웃 필터의 결과를 묶음 제목과 함께
      const html = [{ sel, label: label3 }, ...peers].map((p) => {
        const hits = [...p.sel.options].filter((o) => o.value !== '' && o.textContent.toLowerCase().includes(t));
        return hits.length ? `<div class="combo-hd">${esc(p.label())}</div>` + hits.map((o) => optHtml(o, p.sel)).join('') : '';
      }).join('');
      list.innerHTML = html || `<div class="combo-none">${esc(T('comboNone'))}</div>`;
    };
    render();
    q.addEventListener('input', render);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); btn.focus(); }
      // 엔터는 걸린 첫 항목(전체 제외)을 고른다 — 이웃 필터의 항목이어도 그쪽에 적용된다
      if (e.key === 'Enter') {
        const hit = [...pane.querySelectorAll('.combo-opt')].find((b) => b.dataset.v !== '') ||
          pane.querySelector('.combo-opt');
        if (hit) choose(hit.dataset.sel ? $('#' + hit.dataset.sel) : sel, hit.dataset.v);
      }
    });
    q.focus();
  };
  btn.addEventListener('click', () => (pane.hidden ? open() : close()));
  pane.addEventListener('click', (e) => {
    const o = e.target.closest('.combo-opt');
    if (o) choose(o.dataset.sel ? $('#' + o.dataset.sel) : sel, o.dataset.v);
  });
  document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
  sel.addEventListener('change', label);
  sel._comboLabel = label;   // 언어 전환 뒤 라벨 새로 고침용
  label();
}
function buildFilters() {
  const gen = $('#f-gen'), attr = $('#f-attr');
  gen.innerHTML = `<button class="chip active" data-gen="" type="button">전체</button>` +
    DICT.gen.map((g) => `<button class="chip chip-gen" data-gen="${esc(g)}" style="--gc:${genColor(g)}" type="button">${esc(g)}</button>`).join('');
  attr.innerHTML = `<button class="chip active" data-attr="" type="button">전체</button>` +
    DICT.attr.map((a) => `<button class="chip" data-attr="${esc(a)}" type="button">${esc(attrLabel(a))}</button>`).join('');
  const wire = (root, key, set) => root.addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    const v = c.dataset[key];
    if (!v) set.clear(); else set.has(v) ? set.delete(v) : set.add(v);
    for (const x of root.children) {
      const xv = x.dataset[key];
      x.classList.toggle('active', xv ? set.has(xv) : set.size === 0);
    }
    renderList();
  });
  wire(gen, 'gen', state.filterGen);
  wire(attr, 'attr', state.filterAttr);

  // 종족(~~형) 드롭다운 — 가나다 오름차순
  const typeCount = new Map();
  for (const d of LIST) if (d.type) typeCount.set(d.type, (typeCount.get(d.type) || 0) + 1);
  const types = [...typeCount.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  const typeSel = $('#f-type');
  typeSel.innerHTML = `<option value="">종족 전체</option>` +
    types.map(([t, n]) => `<option value="${esc(t)}">${esc(t)} (${n})</option>`).join('');
  typeSel.addEventListener('change', () => { state.filterType = typeSel.value; renderList(); });

  // 인자 드롭다운 — 게임 용어로는 인자(因子). 보유 인자로 찾기, 가나다 오름차순 (소속 무리는 제외)
  const traitCount = new Map();
  for (const d of LIST) for (const t of d.traits) if (!CLAN_SET.has(t)) traitCount.set(t, (traitCount.get(t) || 0) + 1);
  const traits = [...traitCount.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  const traitSel = $('#f-trait');
  traitSel.innerHTML = `<option value="">인자 전체</option>` +
    traits.map(([t, n]) => `<option value="${esc(t)}">${esc(t)} (${n})</option>`).join('');
  traitSel.addEventListener('change', () => { state.filterTrait = traitSel.value; renderList(); });

  // 소속 드롭다운 — 로얄 나이츠 · 올림포스 12신 · 7대 마왕 · 타이탄족 · 3대 천사
  const belongCount = new Map();
  for (const d of LIST) {
    for (const t of d.traits) if (CLAN_SET.has(t)) belongCount.set(t, (belongCount.get(t) || 0) + 1);
    if (d.gn && !CLAN_SET.has(d.gn[0][0])) belongCount.set(d.gn[0][0], (belongCount.get(d.gn[0][0]) || 0) + 1);
  }
  const belongs = [...belongCount.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  const belongSel = $('#f-belong');
  belongSel.innerHTML = `<option value="">소속 전체</option>` +
    belongs.map(([t, n]) => `<option value="${esc(t)}">${esc(t)} (${n})</option>`).join('');
  belongSel.addEventListener('change', () => { state.filterBelong = belongSel.value; renderList(); });

  // 출현 장소 드롭다운 — 야생 출현 데이터가 있는 에리어만, 가나다 오름차순
  const areaCount = new Map();
  for (const d of LIST) for (const a of d.habitats) areaCount.set(a, (areaCount.get(a) || 0) + 1);
  const areas = [...areaCount.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  const areaSel = $('#f-area');
  areaSel.innerHTML = `<option value="">${T('areaAll')}</option>` +
    areas.map(([a, n]) => `<option value="${esc(a)}">${esc(a)} (${n})</option>`).join('');
  areaSel.addEventListener('change', () => { state.filterArea = areaSel.value; renderList(); });

  // 항목이 많은 드롭다운들은 검색되는 콤보로 감싼다 — 서로의 항목도 교차 검색된다
  const combos = [
    [typeSel, () => T('fType')],
    [traitSel, () => T('kTraits')],
    [belongSel, () => T('kBelong')],
    [areaSel, () => T('fArea')],
  ];
  for (const [s, l] of combos)
    combofy(s, l, combos.filter(([o]) => o !== s).map(([o, ol]) => ({ sel: o, label: ol })));

  // ♥ 필터
  $('#f-heart').addEventListener('click', () => {
    state.filterHeart = !state.filterHeart;
    $('#f-heart').classList.toggle('active', state.filterHeart);
    renderList();
  });

  // 디지라이드 필터
  $('#f-ride').addEventListener('click', () => {
    state.filterRide = !state.filterRide;
    $('#f-ride').classList.toggle('active', state.filterRide);
    renderList();
  });

  // 카드 크기
  const sizeBox = $('#f-size');
  const applySize = () => {
    $('#grid').dataset.size = state.cardSize;
    for (const x of sizeBox.children) x.classList.toggle('active', x.dataset.size === state.cardSize);
  };
  sizeBox.addEventListener('click', (e) => {
    const c = e.target.closest('[data-size]');
    if (!c) return;
    state.cardSize = c.dataset.size;
    localStorage.setItem('cardSize', state.cardSize);
    applySize();
  });
  applySize();

  $('[data-sort]').parentElement.addEventListener('click', (e) => {
    const c = e.target.closest('[data-sort]');
    if (!c) return;
    // 고른 기준을 다시 누르면 뒤집는다 (목록은 늘 어떤 순서로든 서 있어야 하므로 해제는 없다)
    if (state.sort === c.dataset.sort) state.sortDir = state.sortDir === -1 ? 1 : -1;
    else { state.sort = c.dataset.sort; state.sortDir = 1; }
    for (const x of c.parentElement.children) x.classList.toggle('active', x === c);
    syncListSortChips();
    renderList();
  });
  syncListSortChips();
}
/* 정렬 칩에 방향 화살표를 붙인다 — 지금 기준만 표시한다 */
function syncListSortChips() {
  const keys = { gen: 'sortGen', no: 'sortNo', name: 'sortName', rank: 'sortRank' };
  for (const c of document.querySelectorAll('[data-sort]')) {
    const on = c.dataset.sort === state.sort;
    c.textContent = T(keys[c.dataset.sort]) + (on ? (state.sortDir === -1 ? ' ↓' : ' ↑') : '');
  }
}
function renderList() {
  const grid = $('#grid');
  const q = state.query.trim().toLowerCase();
  const rows = LIST.filter((d) =>
    (!state.filterGen.size || state.filterGen.has(d.gen)) &&
    (!state.filterAttr.size || state.filterAttr.has(d.attr)) &&
    (!state.filterType || d.type === state.filterType) &&
    (!state.filterTrait || d.traits.includes(state.filterTrait)) &&
    (!state.filterBelong || d.traits.includes(state.filterBelong) || (d.gn && d.gn[0][0] === state.filterBelong)) &&
    (!state.filterArea || d.habitats.includes(state.filterArea)) &&
    (!state.filterHeart || d.heart) &&
    (!state.filterRide || d.ride) &&
    (!q || matchName(d, q)));
  const cmp = {
    // 기본: 세대 → 이름 오름차순 ("아구몬(흑)" 이 도감 번호 때문에 뒤로 밀리지 않게)
    gen: (a, b) => (GEN_RANK.get(a.gen) ?? 99) - (GEN_RANK.get(b.gen) ?? 99) || dn(a).localeCompare(dn(b), LOCALE()),
    no: (a, b) => a.no - b.no,
    name: (a, b) => dn(a).localeCompare(dn(b), LOCALE()),
    rank: (a, b) => b.rank - a.rank || a.no - b.no,
  }[state.sort];
  const dir = state.sortDir === -1 ? -1 : 1;
  rows.sort((a, b) => cmp(a, b) * dir);
  if (!rows.length) { grid.innerHTML = `<div class="grid-empty">${T('listEmpty')}</div>`; return; }
  grid.innerHTML = rows.map((d) => {
    const t = thumb(d);
    const r = d.rank;
    return `<button class="card" type="button" data-goto="${esc(d.name)}" style="--nc:${ATTR_COLOR[d.attr] || 'var(--a-unknown)'}">
      ${d.heart ? `<span class="node-heart" title="${esc(T('femaleTitle'))}">\u2665</span>` : ''}
      ${d.ride ? `<span class="node-ride" title="${esc(T('kRide') + ' ' + T('rideYes'))}">\ud83d\udc0e</span>` : ''}
      ${t ? `<img src="${t}" alt="" loading="lazy" decoding="async">` : `<div class="node-img ph" style="width:74px;height:74px">?</div>`}
      <span class="c-no">No.${String(d.no).padStart(3, '0')}${r ? ` · ${T('rankShort', r)}` : ''}</span>
      <span class="c-name">${esc(dn(d))}</span>
      <span class="c-meta"><span class="tag-row"><span class="tag gen" style="--gc:${genColor(d.gen)}">${esc(genShort(d.gen))}</span>
        <span class="tag attr">${attrIcon(d.attr)}${esc(attrLabel(d.attr))}</span></span>
        <span class="tag-row">${persTag(d.pers)}<span class="tag">${esc(typeL(d.type) || '-')}</span></span></span>
    </button>`;
  }).join('');
}
$('#grid').addEventListener('click', (e) => {
  const c = e.target.closest('[data-goto]');
  if (c) { select(c.dataset.goto); if (state.mode !== 'path') setView('graph'); }
});

/* ══════════ 스킬 뷰 ══════════ */
/* 역인덱스: 기술 → 그 기술을 배우는 디지몬(습득 레벨 포함) */
const SKILL_USERS = new Map();
const pushUser = (n, u) => { if (!SKILL_USERS.has(n)) SKILL_USERS.set(n, []); SKILL_USERS.get(n).push(u); };
for (const d of LIST) {
  for (const s of d.skill) pushUser(s, { name: d.name, lv: null, no: d.no });
  for (const a of d.attach) pushUser(a.name, { name: d.name, lv: a.lv ?? null, no: d.no });
}
for (const list of SKILL_USERS.values()) {
  list.sort((a, b) => (a.lv ?? -1) - (b.lv ?? -1) || a.no - b.no);
}
/* 데이터에 상세가 없는 기술도 목록에 남긴다 */
const SKILL_ROWS = (() => {
  const rows = SKILLS.map((s) => ({ ...s, users: SKILL_USERS.get(s.name) || [] }));
  const known = new Set(rows.map((s) => s.name));
  for (const [n, users] of SKILL_USERS) {
    if (!known.has(n)) rows.push({ name: n, cat: '', elem: '-', type: '', range: '', sp: '', desc: '', users, missing: true });
  }
  return rows.sort((a, b) => b.users.length - a.users.length || a.name.localeCompare(b.name, 'ko'));
})();
const SK_CATS = [...new Set(SKILL_ROWS.map((s) => s.cat).filter(Boolean))];
const SK_ELEMS = [...new Set(SKILL_ROWS.map((s) => s.elem).filter((e) => e && e !== '-'))];
const SK_TYPES = [...new Set(SKILL_ROWS.map(skTypeKey).filter(Boolean))];
/* ── 부가 효과 필터 ──
   따로 필드가 없어 설명문에서 읽는다 — 「100%의 확률로 얼음 내성 감소」 「인자 「용」에 주는 대미지 증가」.
   인자 이름의 영·일 표기는 같은 스킬의 번역 설명에서 짝을 맞춰 얻는다 (한 줄씩 같은 순서로 번역되어 있다). */
const SK_FACT_RE = { ko: /인자\s*「([^」]+)」에 주는 대미지 증가/g, en: /"([^"]+)" factor/g, ja: /因子「([^」]+)」/g };
const SK_FACT_TR = new Map();               // 인자명(ko) → [en, ja]
for (const s of SKILL_ROWS) {
  s.resDown = /내성\s*감소/.test(s.desc || '');
  s.facts = [...(s.desc || '').matchAll(SK_FACT_RE.ko)].map((m) => m[1]);
  if (!s.facts.length) continue;
  const en = [...(s.descE || '').matchAll(SK_FACT_RE.en)].map((m) => m[1]);
  const ja = [...(s.descJ || '').matchAll(SK_FACT_RE.ja)].map((m) => m[1]);
  s.facts.forEach((f, i) => { if (!SK_FACT_TR.has(f) && en[i] && ja[i]) SK_FACT_TR.set(f, [en[i], ja[i]]); });
}
/* 인자 칩은 그 인자를 노리는 기술이 많은 순으로 늘어놓는다 */
const SK_FACTS = [...SKILL_ROWS.reduce((m, s) => { for (const f of s.facts) m.set(f, (m.get(f) || 0) + 1); return m; }, new Map())]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([f]) => f);
const skFactL = (f) => (LANG === 'ko' ? f : (SK_FACT_TR.get(f) || [f, f])[li()]);
const skState = { q: '', cat: new Set(), elem: new Set(), role: new Set(), type: new Set(), fx: new Set(), fac: new Set(), sort: null, dir: 1, mode: 'brief', open: new Set(),
  shot: localStorage.getItem('skShot') === '1' || new URLSearchParams(location.search).get('clips') === '1', shotOpen: new Set(),
  heart: localStorage.getItem('skHeart') === '1' || new URLSearchParams(location.search).get('heart') === '1' };

function buildSkillFilters() {
  const wire = (root, set, values, label) => {
    root.innerHTML = `<button class="chip active" data-v="" type="button">${esc(T('all'))}</button>` +
      values.map((v) => `<button class="chip" data-v="${esc(v)}" type="button">${esc(label(v))}</button>`).join('');
    root.addEventListener('click', (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      const v = c.dataset.v;
      if (!v) set.clear(); else set.has(v) ? set.delete(v) : set.add(v);
      for (const x of root.children) x.classList.toggle('active', x.dataset.v ? set.has(x.dataset.v) : set.size === 0);
      syncMoreCount();
      renderSkills();
    });
  };
  wire($('#f-skcat'), skState.cat, SK_CATS, skCatL);
  /* 주소에 ?clips=1 이 붙어 오면 스페셜만 남긴다 — 장면은 스페셜 스킬에만 있다 */
  if (new URLSearchParams(location.search).get('clips') === '1') setSkCat('스페셜');
  wire($('#f-skelem'), skState.elem, SK_ELEMS, skElemL);
  wire($('#f-skrole'), skState.role, SK_ROLES, skRoleL);
  wire($('#f-sktype'), skState.type, SK_TYPES, skTypeKeyL);
  wire($('#f-skfx'), skState.fx, ['res'], () => T('skFxRes'));
  wire($('#f-skfac'), skState.fac, SK_FACTS, skFactL);
  // 정렬은 하나만 고른다 — 껐다 켜는 필터가 아니라 라디오처럼 움직인다
  const sortBox = $('#f-sksort');
  sortBox.innerHTML = SK_SORTS.map((v) =>
    `<button class="chip" data-sksort="${v}" type="button"></button>`).join('');
  sortBox.addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    const v = c.dataset.sksort;
    // 같은 기준을 다시 누르면 뒤집고, 한 번 더 누르면 푼다. 다른 기준을 누르면 그쪽으로 갈아탄다.
    // 아무것도 안 걸린 상태는 이미 사전순이라, 그때 사전순을 누르면 곧장 역순으로 간다
    if (skState.sort === v) { if (skState.dir === 1) skState.dir = -1; else skState.sort = null; }
    else if (v === 'abc' && !skState.sort) { skState.sort = 'abc'; skState.dir = -1; }
    else { skState.sort = v; skState.dir = 1; }
    syncSortChips();
    renderSkills();
  });
  syncSortChips();

  /* 상세 필터(타입·부가·인자) 열고 닫기 */
  const moreBtn = $('#sk-more');
  moreBtn.addEventListener('click', () => {
    const box = $('#sk-more-box');
    const open = box.hidden;
    box.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    moreBtn.classList.toggle('open', open);
  });
  syncMoreCount();
}
/* 접혀 있어도 무엇이 걸려 있는지 알 수 있도록 버튼에 개수를 띄운다 */
function syncMoreCount() {
  const n = skState.type.size + skState.fx.size + skState.fac.size;
  const el = $('#sk-more').querySelector('.more-cnt');
  el.textContent = n;
  el.hidden = n === 0;
  $('#sk-more').classList.toggle('has', n > 0);
}
/* 정렬 칩의 글자와 켜짐 표시를 지금 상태에 맞춘다.
   아무것도 안 골랐으면 사전순으로 서 있으므로 사전순 칩을 켜 둔다 */
function syncSortChips() {
  const key = skState.sort || 'abc';
  const dir = skState.sort ? skState.dir : 1;
  for (const c of $('#f-sksort').children) {
    const on = c.dataset.sksort === key;
    c.classList.toggle('active', on);
    c.textContent = skSortLabel(c.dataset.sksort, on ? dir : 1);
  }
}
/* 고른 기준으로 줄을 세운다 — 기본은 이름 사전순.
   이름은 조그레스 머리를 떼고 견줘 바탕 기술 곁에 서고, 같으면 바탕 기술이 앞.
   위력·원소 같은 1차 기준을 뒤집어도 2차 기준(이름)은 그대로 사전순을 지킨다 */
function sortSkills(rows) {
  const loc = LANG === 'ja' ? 'ja' : LANG === 'en' ? 'en' : 'ko';
  const isJog = (s) => (JOG_RE.test(s.name) ? 1 : 0);
  const sortName = (s) => skName(s).replace(JOG_RE, '');
  const byName = (a, b) => sortName(a).localeCompare(sortName(b), loc) ||
    isJog(a) - isJog(b) || skName(a).localeCompare(skName(b), loc);
  const elemOrder = (s) => {
    const i = SK_ELEMS.indexOf(s.elem);
    return i < 0 ? SK_ELEMS.length : i;
  };
  const prim = {
    elem: (a, b) => elemOrder(a) - elemOrder(b),
    pow: (a, b) => powVal(b) - powVal(a),
    users: (a, b) => b.users.length - a.users.length,
  }[skState.sort];
  const dir = skState.dir;
  if (!prim) return rows.slice().sort((a, b) => byName(a, b) * (skState.sort === 'abc' ? dir : 1));
  return rows.slice().sort((a, b) => prim(a, b) * dir || byName(a, b));
}
/* 스킬 탭의 시전 장면 묶음 — 어느 디지몬의 장면인지 함께 적는다 */
function skRowShots(list) {
  const cr = shotCredit();
  return `<div class="sk-shot-grid">${list.map((c) => {
    const d = byNo.get(c.no);
    const who = d ? dn(d) : `No.${c.no}`;
    return `<figure class="sk-shot">
      <img src="images/ingame/${c.no}-s${c.i}.webp" alt="${esc(who)} ${esc(T('shotSkill'))}" loading="lazy" decoding="async">
      <figcaption><b>${esc(who)}</b> · ${esc(T('shotSkill'))}${cr ? ` · ${cr}` : ''}</figcaption>
    </figure>`;
  }).join('')}</div>`;
}
function renderSkills() {
  const box = $('#skill-list');
  const q = skState.q.trim().toLowerCase();
  const userHit = (u, q2) => {
    const d = byName.get(u.name);
    return d ? matchName(d, q2) : u.name.toLowerCase().includes(q2);
  };
  const rows = sortSkills(SKILL_ROWS.filter((s) =>
    (!skState.cat.size || skState.cat.has(s.cat)) &&
    (!skState.elem.size || skState.elem.has(s.elem)) &&
    (!skState.role.size || skState.role.has(skRole(s))) &&
    (!skState.type.size || skState.type.has(skTypeKey(s))) &&
    (!skState.fx.size || (skState.fx.has('res') && s.resDown)) &&
    (!skState.fac.size || (s.facts || []).some((f) => skState.fac.has(f))) &&
    (!skState.heart || s.users.some((u) => { const d = byName.get(u.name); return d && d.heart; })) &&
    (!q || s.name.toLowerCase().includes(q) || (s.nameE || '').toLowerCase().includes(q) ||
      (s.nameJ || '').includes(q) || (s.desc || '').toLowerCase().includes(q) ||
      (s.descE || '').toLowerCase().includes(q) ||
      s.users.some((u) => userHit(u, q)))));
  $('#skill-count').textContent = T('countSuffix', rows.length);
  box.classList.toggle('brief', skState.mode === 'brief');
  if (!rows.length) { box.innerHTML = `<div class="grid-empty">${T('skillEmpty')}</div>`; return; }
  box.innerHTML = rows.slice(0, 400).map((s) => {
    const meta = [skTypeL(s.type), rangeL(s.range)].filter(Boolean).map(esc).join(' · ');
    // 간략히 모드에서는 배우는 디지몬을 접어 두고, 머리줄의 토글로 펼친다.
    // 검색어가 디지몬 이름과 일치하는 행은 결과가 보이도록 자동으로 펼친다.
    const opened = skState.mode === 'full' || skState.open.has(s.name) ||
      (q && s.users.some((u) => userHit(u, q)));
    const shots = rowClips(s.name, s.users);
    const shotOn = shots.length > 0 && (skState.shot || skState.shotOpen.has(s.name));
    return `<article class="sk-row ${ELEM_CLASS[s.elem] || 'e-none'}${opened && skState.mode === 'brief' ? ' open' : ''}${shotOn ? ' shot-on' : ''}">
      <div class="sk-row-head">
        <b>${esc(skName(s))}</b>
        <span class="sk-elem ${ELEM_CLASS[s.elem] || 'e-none'}">${esc(skElemL(s.elem) || '-')}</span>
        ${meta ? `<span class="sk-row-meta">${meta}</span>` : ''}
        ${s.pow !== '' && s.pow != null && s.pow !== '-' ? `<span class="sk-pow">${esc(T('powShort', s.pow))}</span>` : ''}
        ${s.sp !== '' && s.sp != null ? `<span class="sk-sp">SP ${esc(s.sp)}</span>` : ''}
        ${s.cat ? `<span class="tag">${esc(skCatL(s.cat))}</span>` : ''}
        ${shots.length ? `<button class="sk-play" type="button" data-shot="${esc(s.name)}" aria-expanded="${shotOn}" title="${esc(T(shotOn ? 'skHide' : 'skPlay'))}"><span>▶</span></button>` : ''}
        ${skState.mode === 'brief' && s.users.length
          ? `<button class="sk-toggle" type="button" data-open="${esc(s.name)}">${T('usersSuffix', s.users.length)} <span class="caret">▾</span></button>`
          : `<span class="sk-users-n">${T('usersSuffix', s.users.length)}</span>`}
      </div>
      ${s.desc ? `<p class="sk-desc">${esc(skDesc(s))}</p>` : ''}
      ${s.missing ? `<p class="sk-desc">${T('skillNoDetail')}</p>` : ''}
      ${shotOn ? skRowShots(shots) : ''}
      ${!s.users.length ? `<div class="d-note">${T('noLearners')}</div>`
        : !opened ? ''
        : `<div class="sk-users">${s.users.map((u) => {
            const d = byName.get(u.name), t = d && thumb(d);
            const hit = q && userHit(u, q);
            const uName = d ? dn(d) : u.name;
            return `<button class="sk-user${hit ? ' match' : ''}" type="button" data-goto="${esc(u.name)}" title="${esc(uName)}${u.lv != null ? esc(T('lvLearn', u.lv)) : esc(T('sigSkill'))}">
              ${t ? `<img src="${t}" alt="" loading="lazy" decoding="async">` : '<span class="dot">?</span>'}
              <span class="sku-name">${esc(uName)}</span>
              <span class="sku-lv${u.lv == null ? ' sp' : ''}">${u.lv != null ? `Lv.${u.lv}` : T('exclusive')}</span>
            </button>`;
          }).join('')}</div>`}
    </article>`;
  }).join('') + (rows.length > 400 ? `<div class="grid-empty">${T('top400')}</div>` : '');
}
$('#skill-q').addEventListener('input', (e) => { skState.q = e.target.value; renderSkills(); });
$('#skill-list').addEventListener('click', (e) => {
  const pic = e.target.closest('.sk-shot img');
  if (pic) {
    const fig = pic.closest('figure');
    openShotBox(pic.currentSrc || pic.getAttribute('src'),
      fig && fig.querySelector('b') ? fig.querySelector('b').textContent : '');
    return;
  }
  const sh = e.target.closest('[data-shot]');
  if (sh) {
    const n = sh.dataset.shot;
    skState.shotOpen.has(n) ? skState.shotOpen.delete(n) : skState.shotOpen.add(n);
    renderSkills();
    return;
  }
  const o = e.target.closest('[data-open]');
  if (o) {
    const n = o.dataset.open;
    skState.open.has(n) ? skState.open.delete(n) : skState.open.add(n);
    renderSkills();
    return;
  }
  const c = e.target.closest('[data-goto]');
  if (c) { select(c.dataset.goto); setView('graph'); }
});
/* 「스킬 샷」 — 시전 장면이 있는 기술에 그 장면을 한꺼번에 펴 둔다 */
const skShotBtn = document.querySelector('[data-skshot]');
if (skShotBtn) skShotBtn.addEventListener('click', () => {
  setSkShot(!skState.shot);
  renderSkills();
});
/* ♥ 표시된 디지몬이 익히는 기술만 — 전용기와 어태치먼트가 함께 걸린다 */
const skHeartBtn = document.querySelector('[data-skheart]');
if (skHeartBtn) skHeartBtn.addEventListener('click', () => {
  setSkHeart(!skState.heart);
  renderSkills();
});
function setSkHeart(on) {
  skState.heart = !!on;
  localStorage.setItem('skHeart', skState.heart ? '1' : '0');
  syncSkHeart();
}
function syncSkHeart() {
  if (!skHeartBtn) return;
  skHeartBtn.title = T('skHeartTitle');
  skHeartBtn.classList.toggle('active', skState.heart);
  skHeartBtn.setAttribute('aria-pressed', String(skState.heart));
}
syncSkHeart();

/* 분류 칩 하나만 고른 상태로 맞춘다 (빈 값이면 「전체」) */
function setSkCat(v) {
  const root = $('#f-skcat');
  skState.cat.clear();
  if (v) skState.cat.add(v);
  if (root) for (const c of root.children) c.classList.toggle('active', (c.dataset.v || '') === (v || ''));
}
function setSkShot(on) {
  skState.shot = !!on;
  skState.shotOpen.clear();
  localStorage.setItem('skShot', skState.shot ? '1' : '0');
  syncSkShot();
}
/* 홈의 「기술 쓰는 장면 보기」 — 장면이 있는 스페셜 스킬만 펼쳐 놓고 연다 */
function openSkillClips() {
  setSkHeart(false);
  setSkCat('스페셜');
  setSkShot(true);
  renderSkills();
}

function syncSkShot() {
  if (!skShotBtn) return;
  skShotBtn.textContent = T('skShot');
  skShotBtn.title = T('skShotTitle');
  skShotBtn.classList.toggle('active', skState.shot);
  skShotBtn.setAttribute('aria-pressed', String(skState.shot));
}
syncSkShot();

/* 간략히(배우는 디지몬 접기) ↔ 자세히 */
document.querySelector('.sk-mode').addEventListener('click', (e) => {
  const c = e.target.closest('[data-skmode]');
  if (!c) return;
  skState.mode = c.dataset.skmode;
  skState.open.clear();
  for (const x of c.parentElement.children) x.classList.toggle('active', x === c);
  renderSkills();
});

/* ══════════ 검색 ══════════ */
const searchInput = $('#search'), suggest = $('#suggest'), clearBtn = $('#search-clear');
let sugIndex = -1;
let sugGen = '';   // 서제스트 위 세대 칩 — 빈 값이면 전체
const SUG_MAX = 14;
function runSuggest() {
  const q = state.query.trim().toLowerCase();
  clearBtn.hidden = !q;
  if (!q) { suggest.hidden = true; sugGen = ''; return; }
  const all = LIST.filter((d) => matchName(d, q))
    .sort((a, b) => (matchPos(a, q) - matchPos(b, q)) || (a.no - b.no));
  /* 세대마다 몇 마리가 걸렸는지 — 결과를 보기 전에 분포가 먼저 보인다 */
  const cnt = new Map();
  for (const d of all) cnt.set(d.gen, (cnt.get(d.gen) || 0) + 1);
  if (sugGen && !cnt.has(sugGen)) sugGen = '';
  const chips = `<div class="sug-chips">`
    + `<button class="sug-chip${sugGen ? '' : ' active'}" type="button" data-sgen="">`
    + `${esc(T('sugAll'))}<i>${all.length}</i></button>`
    + DICT.gen.filter((g) => cnt.has(g)).map((g) =>
      `<button class="sug-chip${sugGen === g ? ' active' : ''}" type="button" data-sgen="${esc(g)}" style="--gc:${genColor(g)}">`
      + `${esc(genShort(g))}<i>${cnt.get(g)}</i></button>`).join('')
    + `</div>`;
  const hits = (sugGen ? all.filter((d) => d.gen === sugGen) : all).slice(0, SUG_MAX);
  sugIndex = -1;
  suggest.hidden = false;
  if (!hits.length) { suggest.innerHTML = chips + `<div class="suggest-empty">${T('searchEmpty')}</div>`; return; }
  suggest.innerHTML = chips + hits.map((d) => {
    const t = thumb(d);
    const sub = LANG === 'ko' ? (d.nameE || d.en || '') : d.name;
    return `<button class="suggest-item" type="button" data-goto="${esc(d.name)}">
      ${t ? `<img src="${t}" alt="" loading="lazy">` : '<span class="dot">?</span>'}
      <span><span class="s-name">${esc(dn(d))}</span><br><span class="s-meta">${esc(genL(d.gen))} · ${esc(attrLabel(d.attr))}${sub ? ' · ' + esc(sub) : ''}</span></span>
    </button>`;
  }).join('');
}
searchInput.addEventListener('input', () => {
  state.query = searchInput.value;
  sugGen = '';
  runSuggest();
  if (state.view === 'list') renderList();
});
/* 검색으로 고른 디지몬은 그래프에 세워 보여 준다 — 다른 탭에서 찾았다면 그래프로 옮겨 간다 */
function pickFromSearch(name) {
  select(name);
  if (state.view !== 'graph' && state.mode !== 'path') setView('graph');
}
searchInput.addEventListener('keydown', (e) => {
  const items = [...suggest.querySelectorAll('.suggest-item')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!items.length) return;
    e.preventDefault();
    sugIndex = (sugIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((it, i) => it.classList.toggle('on', i === sugIndex));
    items[sugIndex].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    const pick = items[sugIndex] || items[0];
    if (pick) { pickFromSearch(pick.dataset.goto); suggest.hidden = true; searchInput.blur(); }
  } else if (e.key === 'Escape') { suggest.hidden = true; searchInput.blur(); }
});
suggest.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-sgen]');
  if (chip) { sugGen = chip.dataset.sgen; runSuggest(); searchInput.focus(); return; }
  const c = e.target.closest('[data-goto]');
  if (!c) return;
  pickFromSearch(c.dataset.goto);
  suggest.hidden = true;
});
clearBtn.addEventListener('click', () => {
  searchInput.value = ''; state.query = ''; runSuggest(); searchInput.focus();
  if (state.view === 'list') renderList();
});
document.addEventListener('click', (e) => { if (!e.target.closest('.search')) suggest.hidden = true; });

/* ══════════ 광고 · 후원 ══════════ */
const CFG = window.SITE_CONFIG || {};

function mountAdsense() {
  const { client, footerSlot } = CFG.adsense || {};
  if (!client || !footerSlot) return;   // 미설정이면 아무것도 넣지 않는다
  if (!document.querySelector('script[src*="adsbygoogle.js"]')) {
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    document.head.appendChild(s);
  }

  const box = $('#ad-footer');
  box.hidden = false;
  box.innerHTML = `<ins class="adsbygoogle" style="display:block"
      data-ad-client="${esc(client)}" data-ad-slot="${esc(footerSlot)}"
      data-ad-format="horizontal" data-full-width-responsive="true"></ins>`;
  const ins = box.firstElementChild;
  /* 폭이 잡힌 뒤에 부른다 — 0 인 채로 부르면 애드센스가 크기를 못 정하고 그대로 물러난다
     (콘솔의 "No slot size for availableWidth=0"). 그러면 광고는 영영 오지 않는다. */
  const push = () => {
    if (!ins.offsetWidth) { requestAnimationFrame(push); return; }
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  };
  requestAnimationFrame(push);
  /* 여기서 접고 펴는 일은 하지 않는다 — 자리는 처음부터 키 0 이고, 광고가 실제로 들어와
     ins 에 data-ad-status="filled" 가 붙으면 styles.css 가 그때 편다. 차단당해 아무
     표시도 안 붙는 경우에도 접힌 채로 남는다. */
}

const DONATE = [
  ['buymeacoffee', '☕', 'Buy Me a Coffee'],
  ['kofi', '🧡', 'Ko-fi'],
  ['toss', '💸', '토스로 후원'],
  ['paypal', '🅿️', 'PayPal'],
];
function mountDonate() {
  const cfg = CFG.donate || {};
  const box = $('#donate');
  const parts = DONATE
    .filter(([k]) => cfg[k])
    .map(([k, ico, label]) =>
      `<a class="donate-btn d-${k}" href="${esc(cfg[k])}" target="_blank" rel="noopener noreferrer sponsored">
         <span aria-hidden="true">${ico}</span>${esc(label)}</a>`);
  if (cfg.account) {
    parts.push(`<button class="donate-btn d-account" type="button" data-copy="${esc(cfg.account)}">
      <span aria-hidden="true">🏦</span>${esc(cfg.account)}</button>`);
  }
  if (!parts.length) { box.closest('.support').hidden = true; return; }
  box.innerHTML = parts.join('');
}
$('#donate').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  try {
    await navigator.clipboard.writeText(b.dataset.copy);
    const old = b.innerHTML;
    b.innerHTML = '<span aria-hidden="true">✅</span>계좌번호를 복사했습니다';
    setTimeout(() => { b.innerHTML = old; }, 1600);
  } catch { /* 클립보드 권한이 없으면 그대로 둔다 */ }
});
mountAdsense();
mountDonate();

/* ══════════ 언어 적용 ══════════ */
function rebuildTypeTraitOptions() {
  const typeSel = $('#f-type'), traitSel = $('#f-trait');
  if (!typeSel || !traitSel) return;
  const areaSel = $('#f-area');
  if (areaSel) {
    const av = areaSel.value;
    const areaCount = new Map();
    for (const d of LIST) for (const a of d.habitats) areaCount.set(a, (areaCount.get(a) || 0) + 1);
    const areas = [...areaCount.entries()].sort((a, b) => areaL(a[0]).localeCompare(areaL(b[0]), LOCALE()));
    areaSel.innerHTML = `<option value="">${T('areaAll')}</option>` +
      areas.map(([a, n]) => `<option value="${esc(a)}">${esc(areaL(a))} (${n})</option>`).join('');
    areaSel.value = av;
  }
  const tv = typeSel.value, trv = traitSel.value;
  const typeCount = new Map();
  for (const d of LIST) if (d.type) typeCount.set(d.type, (typeCount.get(d.type) || 0) + 1);
  const types = [...typeCount.entries()].sort((a, b) => typeL(a[0]).localeCompare(typeL(b[0]), LOCALE()));
  typeSel.innerHTML = `<option value="">${T('typeAll')}</option>` +
    types.map(([tp, n]) => `<option value="${esc(tp)}">${esc(typeL(tp))} (${n})</option>`).join('');
  typeSel.value = tv;
  const traitCount = new Map();
  for (const d of LIST) for (const x of d.traits) if (!CLAN_SET.has(x)) traitCount.set(x, (traitCount.get(x) || 0) + 1);
  const traits = [...traitCount.entries()].sort((a, b) => traitL(a[0]).localeCompare(traitL(b[0]), LOCALE()));
  traitSel.innerHTML = `<option value="">${T('traitAll')}</option>` +
    traits.map(([x, n]) => `<option value="${esc(x)}">${esc(traitL(x))} (${n})</option>`).join('');
  traitSel.value = trv;
  const belongSel = $('#f-belong');
  if (belongSel) {
    const bv = belongSel.value;
    const belongCount = new Map();
    for (const d of LIST) {
      for (const x of d.traits) if (CLAN_SET.has(x)) belongCount.set(x, (belongCount.get(x) || 0) + 1);
      if (d.gn && !CLAN_SET.has(d.gn[0][0])) belongCount.set(d.gn[0][0], (belongCount.get(d.gn[0][0]) || 0) + 1);
    }
    const belongs = [...belongCount.entries()].sort((a, b) => belongL(a[0]).localeCompare(belongL(b[0]), LOCALE()));
    belongSel.innerHTML = `<option value="">${T('belongAll')}</option>` +
      belongs.map(([x, n]) => `<option value="${esc(x)}">${esc(belongL(x))} (${n})</option>`).join('');
    belongSel.value = bv;
  }
  // 콤보로 감싼 드롭다운은 버튼 라벨도 새 언어로 맞춘다
  for (const s of [typeSel, traitSel, belongSel, areaSel]) if (s && s._comboLabel) s._comboLabel();
}
function applyLang() {
  document.documentElement.lang = LANG;
  resetProfiles();   // 도감 프로필은 언어마다 파일이 달라 다시 받아야 한다
  document.title = T('title');
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = T('metaDesc');
  const ogt = document.querySelector('meta[property="og:title"]');
  if (ogt) ogt.content = T('title');
  const ogd = document.querySelector('meta[property="og:description"]');
  if (ogd) ogd.content = T('metaDesc');
  const cn = document.querySelector('link[rel="canonical"]');
  // 언어 전용 홈(/en/)에 있으면 그 경로가 정본이다.
  // 그 밖에서 브라우저 언어로 자동 선택된 상태면 루트(/)가 정본 — ?lang= 을 붙이지 않는다
  if (cn) {
    cn.href = onLangHome()
      ? `https://jsuk.cloud/${LANG}/`
      : `https://jsuk.cloud/${LANG === 'ko' || LANG_AUTO ? '' : `?lang=${LANG}`}`;
  }
  const bt = document.querySelector('.brand-text');
  bt.querySelector('h1').textContent = T('brandTitle');
  bt.querySelector('p').textContent = T('brandSub');
  searchInput.placeholder = T('searchPh');
  $('#view-home').textContent = T('viewHome');
  $('#view-graph').textContent = T('viewGraph');
  $('#view-list').textContent = T('viewList');
  $('#view-coll').textContent = T('viewColl');
  $('#view-card').textContent = T('viewCard');
  $('#view-skill').textContent = T('viewSkill');
  $('#view-pers').textContent = T('viewPers');
  $('#view-craft').textContent = T('viewCraft');
  $('#view-mission').textContent = T('viewMission');
  $('#view-jogress').textContent = T('viewJogress');
  $('#view-agent').textContent = T('viewAgent');
  $('#view-board').textContent = T('viewBoard');
  const labs = document.querySelectorAll('#tree-tools .tool-label');
  if (labs[0]) labs[0].textContent = T('preDepth');
  if (labs[1]) labs[1].textContent = T('postDepth');
  $('#slot-from .slot-lab').textContent = T('from');
  $('#slot-to .slot-lab').textContent = T('to');
  $('#path-clear').textContent = T('reset');
  $('#show-req-lab').textContent = T('showReq');
  $('#btn-fit').textContent = T('fit');
  $('#skill-q').placeholder = T('skPh');
  $('#path-toggle').textContent = state.mode === 'path' ? T('treeView') : T('pathFind');
  syncDirBtn();
  const listNames = document.querySelectorAll('#list-view .filter-name');
  ['fGen', 'fAttr', 'fType', 'fSize', 'fSort'].forEach((k, i) => { if (listNames[i]) listNames[i].textContent = T(k); });
  const skNames = document.querySelectorAll('#skill-view .filter-name');
  ['fSearch', 'fCat', 'fAttr', 'fRole', 'fSort', 'fSkType', 'fFx', 'fFact'].forEach((k, i) => { if (skNames[i]) skNames[i].textContent = T(k); });
  $('#sk-more').querySelector('.more-label').textContent = T('skMore');
  for (const c of $('#f-gen').children) c.textContent = c.dataset.gen ? genL(c.dataset.gen) : T('all');
  for (const c of $('#f-attr').children) c.textContent = c.dataset.attr ? attrLabel(c.dataset.attr) : T('all');
  for (const c of $('#f-skcat').children) c.textContent = c.dataset.v ? skCatL(c.dataset.v) : T('all');
  for (const c of $('#f-skelem').children) c.textContent = c.dataset.v ? skElemL(c.dataset.v) : T('all');
  for (const c of $('#f-skrole').children) c.textContent = c.dataset.v ? skRoleL(c.dataset.v) : T('all');
  for (const c of $('#f-sktype').children) c.textContent = c.dataset.v ? skTypeKeyL(c.dataset.v) : T('all');
  for (const c of $('#f-skfx').children) c.textContent = c.dataset.v ? T('skFxRes') : T('all');
  for (const c of $('#f-skfac').children) c.textContent = c.dataset.v ? skFactL(c.dataset.v) : T('all');
  syncSortChips();
  for (const c of $('#f-size').children) c.textContent = T({ s: 'sizeS', m: 'sizeM', l: 'sizeL' }[c.dataset.size]);
  syncListSortChips();
  for (const c of document.querySelectorAll('[data-skmode]')) c.textContent = T(c.dataset.skmode === 'brief' ? 'brief' : 'full');
  syncSkShot();
  syncSkHeart();
  rebuildTypeTraitOptions();
  const dex = $('#dex-link');
  if (dex) { dex.textContent = T('dexLink'); dex.href = dexURL(); }
  const con = $('#contact-link');
  if (con) { con.textContent = T('contact'); con.href = contactURL(); }
  const pv = $('#privacy-link');
  if (pv) { pv.textContent = T('privacy'); pv.href = privacyURL(); }
  const ab = $('#about-link');
  if (ab) { ab.textContent = T('about'); ab.href = aboutURL(); }
  const gd = $('#guide-link');
  if (gd) { gd.textContent = T('guideLink'); gd.href = LANG === 'ko' ? '/guide/' : `/${LANG}/guide/`; }
  document.querySelector('.support-title').textContent = T('supportTitle');
  document.querySelector('.disclaimer').textContent = `${T('disclaimer')} ${PROFILE_COPYRIGHT}`;
  document.querySelector('.credit').innerHTML =
    `${esc(T('creditHead'))}<a href="https://wikimon.net/" target="_blank" rel="noopener noreferrer">wikimon.net</a> · <a href="https://digi-api.com/" target="_blank" rel="noopener noreferrer">digi-api.com</a> · <a href="https://digimon.net/" target="_blank" rel="noopener noreferrer">digimon.net</a>`
    + (shotSite() ? `${esc(T('creditShots'))}<a href="${esc(shotSite().url)}" target="_blank" rel="noopener noreferrer">${esc(shotSite().name)}</a>` : '')
    + (dotSite() ? `${esc(T('creditDots'))}<a href="${esc(dotSite().url)}" target="_blank" rel="noopener noreferrer">${esc(dotSite().name)}</a>` : '');
  syncPathBar();
  syncArt();
  renderVisits();
  renderPatch();
  renderDetail(state.center);
  if (state.view === 'graph') renderGraph(false);
  else if (state.view === 'home') renderHome();
  else if (state.view === 'list') renderList();
  else if (state.view === 'coll') renderColl();
  else if (state.view === 'skill') renderSkills();
  else if (state.view === 'craft') renderCraft();
  else if (state.view === 'mission') renderMission();
  else if (state.view === 'jogress') renderJogress();
  else if (state.view === 'agent') renderAgent();
  else if (state.view === 'board') setView('home');
  else renderPers();
}

/* ══════════ 홈 ══════════
   첫 화면. 언어 블록(.home-lang)은 build-pages.mjs 가 세 개 만들어 두었고 현재 언어 것만 연다.
   검색 색인용 정적 섹션(.seo-home 안의 .seo-body)을 홈 블록의 자리로 옮겨 사람에게도 보인다
   — 복제하지 않고 옮기므로 본문은 HTML 에 한 벌뿐이다. */
function renderHome() {
  for (const b of document.querySelectorAll('.home-lang')) {
    const on = b.dataset.homeLang === LANG;
    b.hidden = !on;
    if (!on) { stopHomeVideo(b); continue; }
    const slot = b.querySelector('.home-seo-slot');
    const body = document.querySelector(`.seo-home[data-seo-lang="${LANG}"] .seo-body`);
    if (slot && body && !slot.contains(body)) slot.replaceChildren(body);
  }
  syncTocSpy();
  $('#hp-title').textContent = T('hpTitle');
  $('#hp-sub').textContent = T('hpSub');
  loadPrices();
}

/* ── 홈 맨 아래 공식 영상 ──
   같은 단편이 지역 공식 채널마다 따로 올라와 있어 언어 블록마다 제 언어 판이 걸려 있다.
   여기까지 오기 전에는 썸네일 한 장뿐이고, 누른 다음에야 유튜브를 부른다. */
function playHomeVideo(el) {
  const sec = el.closest('.home-video');
  const id = el.dataset.yt;
  if (!sec || !id) return;
  /* 재생 중에는 <a> 자리를 상자로 바꾼다 — 링크 안에 iframe 을 두면 누를 곳이 겹친다 */
  const box = document.createElement('div');
  box.className = 'yt-frame playing';
  box._face = el;
  el.replaceWith(box);
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
  f.title = sec.querySelector('.yt-title').textContent;
  f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.allowFullscreen = true;
  box.replaceChildren(f);
}
/* 언어를 바꾸면 그 블록은 감춰지지만 iframe 은 살아 있어 소리만 남는다 — 썸네일로 되돌려 멈춘다 */
function stopHomeVideo(blk) {
  for (const box of blk.querySelectorAll('.yt-frame.playing')) box.replaceWith(box._face);
}

/* 목차 표시 — 홈은 자체 스크롤 영역이라 그 영역을 기준으로 지금 걸린 섹션을 굵게 한다 */
let tocSpy = null;
function syncTocSpy() {
  tocSpy?.disconnect();
  const blk = document.querySelector(`.home-lang[data-home-lang="${LANG}"]`);
  if (!blk || !window.IntersectionObserver) return;
  const links = [...blk.querySelectorAll(".home-toc a")];
  const patch = $("#home-patch");
  const secs = [patch?.hidden ? null : patch, ...blk.querySelectorAll(".home-sec")].filter(Boolean);
  const mark = (id) => links.forEach((a) => a.classList.toggle("on", a.getAttribute("href").slice(1) === id));
  tocSpy = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { mark(e.target.id); break; }
  }, { root: $("#home-view"), rootMargin: "0px 0px -72% 0px" });
  for (const sec of secs) tocSpy.observe(sec);
  mark(secs[0]?.id);
}

/* ── 가격 패널 ──
   /api/prices 는 worker.js 가 Cron 으로 받아 둔 값을 준다(로컬은 serve.mjs 가 바로 받는다).
   홈을 열 때마다 새로 받는다 — 열 때마다 값이 달라질 수 있는 정보라서다. 받는 동안에는
   직전 값을 그대로 둔다. 줄 순서(본편 → 할인 → 에디션 → DLC 출시순)는 서버가 정한다. */
/* 세 지역을 다 받아 한 줄에 세 통화를 나란히 쓴다. 첫 번째가 화면 언어의 지역(크게), 나머지 둘은 작게.
   줄 순서: 한국어 한·미·일, English 미·한·일, 日本語 일·한·미 */
const HP_REGIONS = { ko: ['KR', 'US', 'JP'], en: ['US', 'KR', 'JP'], ja: ['JP', 'KR', 'US'] };
const HP_REGION = { ko: 'KR', en: 'US', ja: 'JP' };
const HP_LOGO = { steam: 'steam', switch: 'nintendoswitch', ps: 'playstation', xbox: 'xbox' };   // siteimages/stores/*.svg
const HP_LINKS_HTML = $('#hp-body').innerHTML;   // 실패했을 때 되돌릴 스토어 링크 목록
let hpData = null, hpSeq = 0;
const hpByRegion = {};   // region → /api/prices 응답 (받은 것만)
/* 다른 지역에서 같은 상품 찾기 — Steam·Xbox 는 상품 ID 가 지역 공통. PS 는 앞부분(HP0700-PPSA24700_00)만 지역마다
   다르고 뒤 토막(DLTS0ULTEDITION0)이 같아 그걸로 맞춘다. 닌텐도는 NSUID 가 지역마다 달라 본편만 종류로 맞춘다 */
const hpKey = (i) => String(i.id).split('-').pop();
function hpSame(region, storeId, item) {
  const s = hpByRegion[region]?.stores.find((x) => x.id === storeId && x.ok);
  if (!s) return null;
  return s.items.find((i) => i.id === item.id) || s.items.find((i) => hpKey(i) === hpKey(item))
    || (item.kind === 'base' ? s.items.find((i) => i.kind === 'base') : null) || null;
}
const hpOpen = new Set();   // DLC 까지 펼쳐 둔 스토어
function hpMoney(v, cur) {
  try {
    return new Intl.NumberFormat(LOCALE(), { style: 'currency', currency: cur, maximumFractionDigits: cur === 'KRW' || cur === 'JPY' ? 0 : 2 }).format(v);
  } catch { return `${v} ${cur}`; }
}
function hpAgo(iso) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 1) return T('hpJustNow');
  if (m < 60) return T('hpMinAgo', m);
  return T('hpHourAgo', Math.round(m / 60));
}
/* "디지몬 스토리 타임 스트레인저 코스튬 팩" → "코스튬 팩" — 본편 이름이 앞에 붙어 있으면 뗀다 */
function hpShort(name, base) {
  if (!base) return name;
  let s = name;
  if (s.toLowerCase().startsWith(base.toLowerCase())) s = s.slice(base.length);
  s = s.replace(/^[\s\-–—:：]+/, '');
  return s || name;
}
/* 스토어마다 썸네일 줄(본편부터, 전부 같은 크기 — 한눈에 비교하라고). 이미지는 스토어 API 가 준
   것이고, 닌텐도처럼 없는 스토어는 Steam 본편 아트로 메운다 (같은 게임이라 그림은 같다).
   줄은 그 스토어 상품 페이지로 가는 링크다. */
/* 스토어 키아트는 원본 크기로 온다(PS 3840px 1.3MB, Xbox 1920px 0.5MB). 58px 썸네일에 그대로 쓰면
   홈 전송량의 대부분이 이 그림이 되니, ?w= 로 줄여 주는 두 스토어는 줄인 주소로 받는다 */
const hpThumb = (u) => (/^https:\/\/(image\.api\.playstation\.com|store-images\.s-microsoft\.com)\//.test(u)
  ? `${u}${u.includes('?') ? '&' : '?'}w=240` : u);
function renderPrices() {
  const d = hpData;
  if (!d) return;
  const fallbackImg = d.stores.find((s) => s.id === 'steam')?.items.find((i) => i.kind === 'base')?.image || '';
  const out = [];
  for (const s of d.stores) {
    const base = s.items.find((i) => i.kind === 'base');
    const note = !s.ok ? T('hpErr')
      : s.stale ? T('hpStale', Math.max(1, Math.round((Date.now() - Date.parse(s.fetchedAt)) / 3600e3))) : '';
    const logo = `<span class="hp-logo" style="--logo:url(images/stores/${HP_LOGO[s.id] || s.id}.svg)" aria-hidden="true"></span>`;
    const head = `<div class="hp-store-head">${
      s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${logo}${esc(s.name)}</a>` : `${logo}${esc(s.name)}`
    }${note ? `<span class="hp-err">${esc(note)}</span>` : ''}</div>`;
    // 평소에는 할인 중인 것 · 본편 · 에디션만. DLC 전체는 버튼으로 펼친다
    const main = (i) => i.discount > 0 || i.kind === 'base' || i.kind === 'edition';
    const open = hpOpen.has(s.id);
    const show = s.items.filter((i) => open || main(i));
    const rest = s.items.length - s.items.filter(main).length;
    const label = (i) => (i.kind === 'base' ? T('hpBase') : i.kind === 'demo' ? T('hpDemo') : hpShort(i.name, base?.name));
    /* 표 한 장: 상품 | 한화 | 미화 | 일화 (열 순서는 화면 언어 지역이 앞). 지역마다 제 할인(정가 취소선 · -%)을 단다 */
    const regions = HP_REGIONS[LANG] || HP_REGIONS.ko;
    const cell = (o) => (!o ? '<td class="hp-na">–</td>'
      : `<td class="hp-c${o.discount > 0 ? ' sale' : ''}">${o.discount > 0 ? `<s>${esc(hpMoney(o.original, o.currency))}</s>` : ''}<b>${
        esc(hpMoney(o.price, o.currency))}</b>${o.discount > 0 ? `<small>-${o.discount}%</small>` : ''}</td>`);
    const cells = (i) => (i.kind === 'demo' ? `<td class="hp-na" colspan="${regions.length}">${esc(T('hpFree'))}</td>`
      : regions.map((r, k) => cell(k === 0 ? i : hpSame(r, s.id, i))).join(''));
    const rows = show.map((i) =>
      `<tr class="hp-row${i.kind === 'base' ? ' base' : ''}"><th><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" title="${esc(i.name)}"><img src="${esc(hpThumb(i.image || fallbackImg))}" alt="" loading="lazy" decoding="async" width="60"><span>${esc(label(i))}</span></a></th>${cells(i)}</tr>`).join('');
    const thead = `<tr><th></th>${regions.map((r, k) => `<th class="hp-c${k === 0 ? ' main' : ''}">${esc(T('hpCur', r))}</th>`).join('')}</tr>`;
    const table = `<table class="hp-table"><thead>${thead}</thead><tbody>${rows}</tbody></table>`;
    const more = rest > 0
      ? `<button class="hp-more" type="button" data-toggle="${s.id}">${esc(open ? T('hpLess') : T('hpMore', rest))}</button>` : '';
    out.push(`<div class="hp-store" data-store="${s.id}">${head}${table}${more}</div>`);
  }
  $('#hp-body').innerHTML = out.join('');
  $('#hp-foot').textContent = `${T('hpUpdated', hpAgo(d.updated))} · ${T('hpNote')}`;
}
async function loadPrices() {
  const region = HP_REGION[LANG] || 'KR';
  const seq = ++hpSeq;
  const body = $('#hp-body');
  if (hpData && hpData.region === region) renderPrices();
  else body.innerHTML = `<p class="hp-loading">${esc(T('hpLoading'))}</p>`;
  try {
    /* 세 지역을 한꺼번에 받는다. 화면 언어의 지역이 실패하면 실패로 치고, 나머지는 없어도 그린다 */
    if (typeof fetch !== 'function') throw new Error('fetch 없음');   // jsdom 처럼 못 받는 환경은 바로 스토어 링크로
    const get = async (r) => {
      const res = await fetch(`/api/prices?region=${r}`);
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    };
    const results = await Promise.allSettled((HP_REGIONS[LANG] || HP_REGIONS.ko).map(get));
    if (seq !== hpSeq) return;   // 그 사이 언어가 바뀌어 다시 불렀으면 이 결과는 버린다
    for (const r of results) if (r.status === 'fulfilled' && r.value?.region) hpByRegion[r.value.region] = r.value;
    if (results[0].status !== 'fulfilled') throw results[0].reason;
    hpData = results[0].value;
    renderPrices();
  } catch {
    if (seq !== hpSeq) return;
    if (!hpData || hpData.region !== region) {
      body.innerHTML = `<p class="hp-fail">${esc(T('hpFail'))}</p>${HP_LINKS_HTML}`;
      $('#hp-foot').textContent = '';
    }
  }
}
$('#hp-body').addEventListener('click', (e) => {
  const b = e.target.closest('[data-toggle]');
  if (!b) return;
  if (hpOpen.has(b.dataset.toggle)) hpOpen.delete(b.dataset.toggle); else hpOpen.add(b.dataset.toggle);
  renderPrices();
});

/* ══════════ 방문자 수 ══════════ */
// 세션당 1회만 POST(카운트)하고 이후에는 GET(조회만) — 새로고침으로 부풀지 않게.
// 로컬 정적 서버처럼 /api/visits 가 없는 환경에서는 조용히 표시를 생략한다.
let visitCounts = null;
function renderVisits() {
  const el = $('#visits');
  if (!el || !visitCounts) return;
  el.textContent = `${T('visits')} ${visitCounts.total.toLocaleString()} · ${T('visitsToday')} ${visitCounts.today.toLocaleString()}`;
}
(async () => {
  try {
    const first = !sessionStorage.getItem('visited');
    const r = await fetch('/api/visits', { method: first ? 'POST' : 'GET' });
    if (!r.ok) return;
    if (first) sessionStorage.setItem('visited', '1');
    visitCounts = await r.json();
    renderVisits();
  } catch { /* API 없음 — 무시 */ }
})();
/* ══════════ 패치노트 ══════════ */
// site/data/patch-notes.js 의 맨 앞 항목이 현재 버전이다. 파일이 없으면 배지째 숨긴다.
const NOTES = Array.isArray(window.PATCH_NOTES) ? window.PATCH_NOTES : [];
const APP_VERSION = NOTES.length ? NOTES[0].v : '';
const verBtn = $('#ver-btn'), patchBox = $('#patch'), patchBody = $('#patch-body');
const KIND_KEY = { new: 'kNew', imp: 'kImp', fix: 'kFix' };

function renderPatch() {
  if (!NOTES.length) return;
  verBtn.hidden = false;
  verBtn.textContent = `v${APP_VERSION}`;
  verBtn.title = T('patchOpen');
  verBtn.setAttribute('aria-label', `${T('patchOpen')} (v${APP_VERSION})`);
  // 마지막으로 본 버전과 다르면 점을 붙여 새 소식을 알린다
  verBtn.classList.toggle('fresh', localStorage.getItem('patchSeen') !== APP_VERSION);
  $('#patch-title').textContent = T('patchTitle');
  patchBody.innerHTML = NOTES.map((n, i) => `<section class="patch-ver">
    <div class="patch-ver-head">
      <span class="patch-ver-no">v${esc(n.v)}</span>
      <span class="patch-ver-date">${esc(n.date)}</span>
      ${i === 0 ? `<span class="patch-latest">${esc(T('patchLatest'))}</span>` : ''}
    </div>
    <ul class="patch-list">${n.items.map((it) => `<li>
      <span class="patch-k k-${esc(it.k)}">${esc(T(KIND_KEY[it.k] || 'kNew'))}</span>
      <span>${esc(it[LANG] ?? it.ko)}</span>
    </li>`).join('')}</ul>
  </section>`).join('');
}
function openPatch() {
  if (!NOTES.length) return;
  patchBox.hidden = false;
  localStorage.setItem('patchSeen', APP_VERSION);
  verBtn.classList.remove('fresh');
  $('#patch-close').focus();
}
const closePatch = () => { patchBox.hidden = true; };
verBtn.addEventListener('click', openPatch);
$('#patch-close').addEventListener('click', closePatch);
// 바깥(어두운 배경)을 누르면 닫는다 — 내용 위 클릭은 그대로 둔다
patchBox.addEventListener('click', (e) => { if (e.target === patchBox) closePatch(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !patchBox.hidden) closePatch(); });
renderPatch();
/* 홈 맨 위의 패치노트 요약 — 최신 버전 한 개만 접어서 보이고, 누르면 전체가 뜨는 창(#patch)을 연다 */
const HOME_PATCH_ITEMS = 2;   // 요약에 보일 항목 수
function renderHomePatch() {
  const box = $(`#home-patch`);
  if (!box || !NOTES.length) return;
  const n = NOTES[0];
  const shown = n.items.slice(0, HOME_PATCH_ITEMS);
  const rest = n.items.length - shown.length;
  box.hidden = false;
  for (const a of document.querySelectorAll('.toc-patch')) a.hidden = false;   // 목차의 패치노트 줄도 연다
  box.innerHTML = `<div class="hpn-head">
      <h3>${esc(T('patchTitle'))}</h3>
      <span class="hpn-ver">v${esc(n.v)}</span>
      <span class="hpn-date">${esc(n.date)}</span>
      <span class="patch-latest">${esc(T('patchLatest'))}</span>
    </div>
    <ul class="hpn-list">${shown.map((it) => `<li>
      <span class="patch-k k-${esc(it.k)}">${esc(T(KIND_KEY[it.k] || 'kNew'))}</span>
      <span>${esc(it[LANG] ?? it.ko)}</span>
    </li>`).join('')}</ul>
    <button class="hpn-open" type="button">${esc(rest > 0 ? T('patchMore', rest) + ' · ' + T('patchAll', NOTES.length) : T('patchAll', NOTES.length))}</button>`;
}
$('#home-patch').addEventListener('click', (e) => { if (e.target.closest('.hpn-open')) openPatch(); });
renderHomePatch();

/* 언어 선택 드롭다운 — 국기 아이콘 (이모지 국기는 Windows 에서 렌더되지 않아 SVG 사용) */
const FLAGS = window.FLAGS;   // flags.js
for (const s of document.querySelectorAll('.lang-flag[data-f]')) s.innerHTML = FLAGS[s.dataset.f];
const langBtn = $('#lang-btn'), langMenu = $('#lang-menu'), langCur = $('#lang-cur');
function syncLangUI() {
  langCur.innerHTML = FLAGS[LANG];
  for (const b of langMenu.querySelectorAll('.lang-opt')) b.classList.toggle('on', b.dataset.lang === LANG);
}
syncLangUI();
function closeLangMenu() { langMenu.hidden = true; langBtn.setAttribute('aria-expanded', 'false'); }
langBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = langMenu.hidden;
  langMenu.hidden = !open;
  langBtn.setAttribute('aria-expanded', String(open));
});
langMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  const b = e.target.closest('.lang-opt');
  if (!b) return;
  closeLangMenu();
  // 직접 고른 순간부터는 브라우저 언어를 더 따르지 않는다 (같은 언어를 다시 골라도 마찬가지)
  const wasAuto = LANG_AUTO;
  LANG_AUTO = false;
  localStorage.setItem('lang', b.dataset.lang);
  if (b.dataset.lang === LANG) { if (wasAuto) { syncLangURL(); applyLang(); } return; }
  LANG = b.dataset.lang;
  syncLangURL();
  syncLangUI();
  applyLang();
});
document.addEventListener('click', () => { if (!langMenu.hidden) closeLangMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !langMenu.hidden) closeLangMenu(); });

/* ══════════ 그림 방식 토글 (상단바 오른쪽) ══════════
   도트와 일러스트를 오가면 사이트 안의 디지몬 그림이 통째로 바뀐다.
   도트가 없는 디지몬은 artURL 이 조용히 일러스트로 돌린다. */
const artSeg = $('#art-seg');
function syncArt() {
  document.documentElement.dataset.art = state.art;
  if (!artSeg) return;
  artSeg.setAttribute('aria-label', T('artTitle'));
  for (const b of artSeg.querySelectorAll('[data-art]')) {
    const k = b.dataset.art;
    const label = T(k === 'dot' ? 'artDot' : 'artIllust');
    b.textContent = label;
    b.title = `${T('artTitle')} — ${label}`;
    b.classList.toggle('active', k === state.art);
    b.setAttribute('aria-pressed', String(k === state.art));
  }
}
if (artSeg) artSeg.addEventListener('click', (e) => {
  const b = e.target.closest('[data-art]');
  if (!b || b.dataset.art === state.art) return;
  state.art = b.dataset.art;
  localStorage.setItem('art', state.art);
  applyLang();   // 그림을 쓰는 화면이 여럿이라 통째로 다시 그린다
});

/* ══════════ 요청 게시판 ══════════
   데이터 오류 제보·기능 요청을 사이트 안에서 받는다. 가입 없이 이름 + 글 비밀번호로 쓰고,
   비밀번호는 서버에 해시로만 남는다(worker.js 의 BoardStore). /api/board 가 없는 환경
   (정적 미리보기)에서는 안내만 띄우고 조용히 접는다. */
const BD_KIND = { data: 'bdKindData', bug: 'bdKindBug', feat: 'bdKindFeat', etc: 'bdKindEtc' };
const BD_ST = { open: 'bdStOpen', doing: 'bdStDoing', done: 'bdStDone', no: 'bdStNo' };
const boardEl = $('#board-view');
const bd = {
  built: false, loading: false, off: false,
  posts: [], more: false, msg: '', msgBad: false,
  openId: null, openPost: null,
  admin: sessionStorage.getItem('bdAdmin') || '',
  /* 운영자 로그인 단추는 방문자에게 쓸모가 없고 오해만 사서 평소에는 내놓지 않는다.
     ?owner=1 을 달고 들어오거나 머리글 REQUEST BOARD 를 다섯 번 누르면 나타나고,
     그 뒤로는 이 창이 닫힐 때까지 그대로 보인다.
     감춘다고 지켜지는 것은 아니다 — 막는 것은 어디까지나 비밀번호이고,
     이것은 화면을 정리하는 몫만 한다. */
  admUI: sessionStorage.getItem('bdAdmUI') === '1' || new URLSearchParams(location.search).has('owner'),
  kick: 0,
};
if (bd.admUI) sessionStorage.setItem('bdAdmUI', '1');

async function bdApi(path, body) {
  const opt = { headers: {} };
  if (bd.admin) opt.headers['x-admin-pw'] = bd.admin;
  if (body) {
    opt.method = 'POST';
    opt.headers['content-type'] = 'application/json';
    opt.body = JSON.stringify(body);
  }
  let r;
  try { r = await fetch('/api/board' + path, opt); } catch { throw new Error('off'); }
  if (r.status === 404 || !(r.headers.get('content-type') || '').includes('json')) throw new Error('off');
  const j = await r.json().catch(() => ({ error: 'err' }));
  if (!r.ok || j.error) throw new Error(j.error || 'err');
  return j;
}
const bdErrText = (e) => T({ pw: 'bdErrPw', req: 'bdErrReq', rate: 'bdErrRate', locked: 'bdErrLocked' }[e.message] || 'bdErr');
function bdSay(text, bad = false) { bd.msg = text; bd.msgBad = bad; bdPaint(); }
const bdDate = (ms) => new Date(ms).toLocaleDateString(LOCALE(), { year: 'numeric', month: '2-digit', day: '2-digit' });

function boardShell() {
  return `<div class="bd">
    <header class="bd-head">
      <p class="bd-kicker">REQUEST BOARD</p>
      <h2 class="bd-title"></h2>
      <p class="bd-lead"></p>
      <div class="bd-acts">
        <button class="bd-btn primary" data-bd="new" type="button"></button>
        <button class="bd-btn" data-bd="reload" type="button"></button>
        <button class="bd-btn ghost bd-adm" data-bd="admin" type="button"></button>
      </div>
    </header>
    <p class="bd-msg" hidden></p>
    <form class="bd-form" hidden>
      <div class="bd-grid">
        <label class="bd-f"><span class="bd-lab" data-l="bdKind"></span>
          <select name="kind">${Object.keys(BD_KIND).map((k) => `<option value="${k}"></option>`).join('')}</select></label>
        <label class="bd-f bd-f-wide"><span class="bd-lab" data-l="bdSubject"></span>
          <input name="title" type="text" maxlength="80" required></label>
        <label class="bd-f"><span class="bd-lab" data-l="bdName"></span>
          <input name="name" type="text" maxlength="20" required autocomplete="nickname"></label>
        <label class="bd-f"><span class="bd-lab" data-l="bdPw"></span>
          <input name="pw" type="password" maxlength="40" required autocomplete="new-password">
          <small class="bd-hint" data-l="bdPwHint"></small></label>
      </div>
      <label class="bd-f"><span class="bd-lab" data-l="bdBody"></span>
        <textarea name="body" rows="7" maxlength="4000" required></textarea></label>
      <label class="bd-check"><input name="secret" type="checkbox">
        <span data-l="bdSecret"></span><small class="bd-hint" data-l="bdSecretHint"></small></label>
      <div class="bd-form-acts">
        <button class="bd-btn primary" type="submit" data-l="bdSubmit"></button>
        <button class="bd-btn" type="button" data-bd="cancel" data-l="bdCancel"></button>
      </div>
    </form>
    <div class="bd-list"></div>
  </div>`;
}

function bdRow(p) {
  const open = bd.openId === p.id;
  return `<article class="bd-item${open ? ' is-open' : ''}">
    <button class="bd-row" type="button" data-post="${p.id}">
      <span class="bd-no">${p.id}</span>
      <span class="bd-kind k-${esc(p.kind)}">${esc(T(BD_KIND[p.kind] || 'bdKindEtc'))}</span>
      <span class="bd-subj">${p.secret ? '<span class="bd-lock" aria-hidden="true">🔒</span>' : ''}${esc(p.title)}${p.hasReply ? `<span class="bd-repl">${esc(T('bdReply'))}</span>` : ''}</span>
      <span class="bd-who">${esc(p.name)}</span>
      <span class="bd-st s-${esc(p.status)}">${esc(T(BD_ST[p.status] || 'bdStOpen'))}</span>
      <span class="bd-when">${esc(bdDate(p.at))}</span>
    </button>
    ${open ? bdBody(p) : ''}
  </article>`;
}
function bdBody(p) {
  const full = bd.openPost && bd.openPost.id === p.id ? bd.openPost : null;
  if (!full) return `<div class="bd-detail"><p class="bd-locked">${esc(T('bdLocked'))}</p>
    <form class="bd-pw" data-pwfor="${p.id}">
      <input name="pw" type="password" maxlength="40" placeholder="${esc(T('bdPw'))}" required>
      <button class="bd-btn" type="submit">${esc(T('bdOpen'))}</button>
    </form></div>`;
  return `<div class="bd-detail">
    <div class="bd-text">${esc(full.body).replace(/\n/g, '<br>')}</div>
    ${full.reply
      ? `<div class="bd-answer"><b>${esc(T('bdReply'))}</b><div>${esc(full.reply).replace(/\n/g, '<br>')}</div></div>`
      : `<p class="bd-noanswer">${esc(T('bdNoReply'))}</p>`}
    ${bd.admin ? `<form class="bd-admin-form" data-adminfor="${p.id}">
      <select name="status">${Object.keys(BD_ST).map((k) =>
        `<option value="${k}"${p.status === k ? ' selected' : ''}>${esc(T(BD_ST[k]))}</option>`).join('')}</select>
      <textarea name="reply" rows="3" maxlength="2000" placeholder="${esc(T('bdReply'))}">${esc(full.reply || '')}</textarea>
      <button class="bd-btn primary" type="submit">${esc(T('bdSaveReply'))}</button>
    </form>` : ''}
    <div class="bd-detail-acts">
      <button class="bd-btn ghost" type="button" data-bd="del" data-id="${p.id}">${esc(T('bdDelete'))}</button>
      <button class="bd-btn ghost" type="button" data-bd="shut">${esc(T('bdClose'))}</button>
    </div>
  </div>`;
}

/* 목록·문구만 다시 칠한다 — 작성 중인 입력은 건드리지 않는다 */
function bdPaint() {
  if (!bd.built) return;
  const root = boardEl.querySelector('.bd');
  root.querySelector('.bd-title').textContent = T('bdTitle');
  root.querySelector('.bd-lead').textContent = T('bdLead');
  root.querySelector('[data-bd="new"]').textContent = T('bdWrite');
  root.querySelector('[data-bd="reload"]').textContent = T('bdRefresh');
  const adm = root.querySelector('[data-bd="admin"]');
  adm.textContent = bd.admin ? `${T('bdAdmin')} · ${T('bdAdminOut')}` : T('bdAdminIn');
  adm.classList.toggle('is-on', !!bd.admin);
  adm.hidden = !(bd.admUI || bd.admin);   // 들어와 있으면 나갈 길은 늘 열어 둔다
  for (const n of root.querySelectorAll('[data-l]')) n.textContent = T(n.dataset.l);
  const sel = root.querySelector('select[name="kind"]');
  [...sel.options].forEach((o) => { o.textContent = T(BD_KIND[o.value]); });
  const msg = root.querySelector('.bd-msg');
  msg.hidden = !bd.msg;
  msg.textContent = bd.msg;
  msg.classList.toggle('bad', bd.msgBad);

  const list = root.querySelector('.bd-list');
  if (bd.off) { list.innerHTML = `<p class="bd-empty">${esc(T('bdOff'))}</p>`; return; }
  if (bd.loading && !bd.posts.length) { list.innerHTML = `<p class="bd-empty">…</p>`; return; }
  if (!bd.posts.length) { list.innerHTML = `<p class="bd-empty">${esc(T('bdEmpty'))}</p>`; return; }
  list.innerHTML = `<div class="bd-cols" aria-hidden="true">
      <span>${esc(T('bdNo'))}</span><span>${esc(T('bdKind'))}</span><span>${esc(T('bdSubject'))}</span>
      <span>${esc(T('bdWho'))}</span><span>${esc(T('bdStatus'))}</span><span>${esc(T('bdWhen'))}</span>
    </div>
    ${bd.posts.map(bdRow).join('')}
    ${bd.more ? `<button class="bd-btn bd-more" type="button" data-bd="more">${esc(T('bdMore'))}</button>` : ''}
    <p class="bd-count">${esc(T('bdCount', bd.posts.length))}</p>`;
}

async function bdLoad(more = false) {
  bd.loading = true;
  if (!more) { bd.posts = []; bd.openId = null; bd.openPost = null; }
  bdPaint();
  try {
    const last = more && bd.posts.length ? bd.posts[bd.posts.length - 1].id : '';
    const j = await bdApi(`?before=${encodeURIComponent(last)}`);
    bd.posts = more ? [...bd.posts, ...j.posts] : j.posts;
    bd.more = !!j.more;
    bd.off = false;
  } catch (e) {
    if (e.message === 'off') bd.off = true; else bdSay(bdErrText(e), true);
  }
  bd.loading = false;
  bdPaint();
}

function renderBoard() {
  if (!bd.built) {
    boardEl.innerHTML = boardShell();
    bd.built = true;
    wireBoard();
    bdLoad();
  }
  bdPaint();
}

function wireBoard() {
  const root = boardEl.querySelector('.bd');
  const form = root.querySelector('.bd-form');

  root.addEventListener('click', async (e) => {
    // 머리글을 다섯 번 누르면 운영자 로그인 단추가 나온다
    if (e.target.closest('.bd-kicker')) {
      if (!bd.admUI && (bd.kick += 1) >= 5) {
        bd.admUI = true;
        sessionStorage.setItem('bdAdmUI', '1');
        bdPaint();
      }
      return;
    }
    const b = e.target.closest('[data-bd]');
    if (b) {
      const a = b.dataset.bd;
      if (a === 'new') { form.hidden = !form.hidden; if (!form.hidden) form.querySelector('[name="title"]').focus(); return; }
      if (a === 'cancel') { form.hidden = true; return; }
      if (a === 'reload') { bdSay(''); bdLoad(); return; }
      if (a === 'more') { bdLoad(true); return; }
      if (a === 'shut') { bd.openId = null; bd.openPost = null; bdPaint(); return; }
      if (a === 'admin') {
        if (bd.admin) { bd.admin = ''; sessionStorage.removeItem('bdAdmin'); bd.openPost = null; bdSay(''); bdLoad(); return; }
        const pw = prompt(T('bdAdminPw'));
        if (!pw) return;
        bd.admin = pw;
        try { await bdApi('/admin', { ping: 1 }); sessionStorage.setItem('bdAdmin', pw); bdSay(''); bdLoad(); }
        catch (err) { bd.admin = ''; bdSay(bdErrText(err), true); }
        return;
      }
      if (a === 'del') {
        const id = Number(b.dataset.id);
        const pw = bd.admin ? '' : prompt(T('bdPw'));
        if (!bd.admin && !pw) return;
        try { await bdApi('/delete', { id, pw }); bdSay(T('bdDeleted')); bdLoad(); }
        catch (err) { bdSay(bdErrText(err), true); }
        return;
      }
    }
    const row = e.target.closest('[data-post]');
    if (!row) return;
    const id = Number(row.dataset.post);
    if (bd.openId === id) { bd.openId = null; bd.openPost = null; bdPaint(); return; }
    bd.openId = id; bd.openPost = null;
    bdPaint();
    const p = bd.posts.find((x) => x.id === id);
    if (p && p.secret && !bd.admin) return;   // 비공개 — 비밀번호 칸을 띄운다
    try { bd.openPost = (await bdApi('/open', { id })).post; }
    catch (err) { if (err.message !== 'pw') bdSay(bdErrText(err), true); }
    bdPaint();
  });

  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.classList.contains('bd-form')) {
      const v = Object.fromEntries(new FormData(f).entries());
      try {
        await bdApi('', {
          kind: v.kind, title: (v.title || '').trim(), name: (v.name || '').trim(),
          pw: v.pw || '', body: (v.body || '').trim(), secret: !!v.secret,
        });
        f.reset(); f.hidden = true;
        bdSay(T('bdSent'));
        bdLoad();
      } catch (err) { bdSay(bdErrText(err), true); }
      return;
    }
    if (f.dataset.pwfor) {
      const id = Number(f.dataset.pwfor);
      const pw = f.querySelector('[name="pw"]').value;
      try { bd.openPost = (await bdApi('/open', { id, pw })).post; bdSay(''); }
      catch (err) { bdSay(bdErrText(err), true); }
      bdPaint();
      return;
    }
    if (f.dataset.adminfor) {
      const id = Number(f.dataset.adminfor);
      const v = Object.fromEntries(new FormData(f).entries());
      try {
        await bdApi('/reply', { id, reply: v.reply || '', status: v.status });
        bdSay('');
        const keep = bd.openId;
        await bdLoad();
        bd.openId = keep;
        try { bd.openPost = (await bdApi('/open', { id })).post; } catch { /* 무시 */ }
        bdPaint();
      } catch (err) { bdSay(bdErrText(err), true); }
    }
  });
}

/* ══════════ 초기화 ══════════ */
buildFilters();
buildSkillFilters();
syncPathBar();
const initial = nameFromHash(location.hash);
select(initial || '아구몬', { silent: true });
/* /?from=agumon&to=wargreymon — 홈의 경로 찾기 예시가 쓰는 주소. 둘 다 아는 디지몬이면 경로 모드로 연다 */
function openPathFromQuery() {
  const q = new URLSearchParams(location.search);
  const f = nameFromHash('#' + (q.get('from') || '')), t = nameFromHash('#' + (q.get('to') || ''));
  if (!f || !t) return false;
  select(f, { silent: true });   // 경로 모드로 바꾸기 전에 — 경로 모드의 select 는 슬롯을 채우는 동작이라서
  state.from = f; state.to = t; state.slot = 'to';
  setMode('path');
  return true;
}
if (openPathFromQuery()) state.view = 'graph';
/* 첫 탭을 맞춘다 — HTML 은 홈만 열려 있으므로 그래프로 들어와도 한 번은 불러야 한다
   (그래프는 select 가 이미 그렸지만 한 번 더 그리는 비용은 처음 한 번뿐이다) */
syncArt();
setView(state.view, { silent: true });
if (LANG !== 'ko') applyLang();

// 진화 기점(진화 전이 없는 디지몬)의 거리표를 미리 계산해 둔다
warmAround(state.center);
warm(LIST.filter((d) => !d.preAll.length).map((d) => [d.name, 'evoAll']));
warm(LIST.filter((d) => !d.evoAll.length).map((d) => [d.name, 'preAll']));

window.addEventListener('hashchange', () => {
  const n = nameFromHash(location.hash);
  if (n && n !== state.center) select(n, { silent: true });
});
/* 뒤로가기·앞으로가기로 온 주소의 ?view= 에 맞춰 탭도 되돌린다 */
window.addEventListener('popstate', () => {
  const v = new URLSearchParams(location.search).get('view');
  const t = VIEWS.includes(v) ? v : defaultView();
  if (t !== state.view) setView(t, { silent: true, keepScroll: true });
});
let rt;
window.addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (state.view === 'graph') fitView();
    if (state.view === 'agent') { agZoom = 0; agCenter(); }   // 창이 바뀌면 트리도 다시 맞춘다
  }, 160);
});
/* 정적 문서 페이지(/d/…, /guide/…)의 검색창에서 ?q= 로 넘어오면 그 검색어를 이어받는다 */
{
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) {
    searchInput.value = q0; state.query = q0; runSuggest(); searchInput.focus();
    const u = new URL(location.href); u.searchParams.delete('q'); history.replaceState(null, '', u);
  }
}
})();
