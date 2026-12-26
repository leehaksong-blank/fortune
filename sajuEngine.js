/* ============================================================================
 * sajuEngine.js — 1차 만세력 엔진 + 정통 명리 관계(합·충·형·파·해) 분석
 * ============================================================================ */

const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
const STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
const BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 오행 인덱스: 0=목, 1=화, 2=토, 3=금, 4=수
const ELEMENTS = ['목', '화', '토', '금', '수'];
const ELEMENT_HANJA = ['木', '火', '土', '金', '水'];
const STEM_ELEMENT = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

const ELEMENT_STYLE = {
  0: { bg: 'bg-emerald-500/25', border: 'border-emerald-400/60', text: 'text-emerald-200', hex: '#34d399', label: '목(木)' },
  1: { bg: 'bg-rose-500/25', border: 'border-rose-400/60', text: 'text-rose-200', hex: '#fb7185', label: '화(火)' },
  2: { bg: 'bg-amber-500/25', border: 'border-amber-400/60', text: 'text-amber-200', hex: '#fbbf24', label: '토(土)' },
  3: { bg: 'bg-slate-200/20', border: 'border-slate-300/60', text: 'text-slate-100', hex: '#e2e8f0', label: '금(金)' },
  4: { bg: 'bg-sky-500/25', border: 'border-sky-400/60', text: 'text-sky-200', hex: '#38bdf8', label: '수(水)' },
};

const SIPSIN_TABLE = [
  ['비견', '겁재'],
  ['식신', '상관'],
  ['편재', '정재'],
  ['편관', '정관'],
  ['편인', '정인'],
];

const SOLAR_TERMS_12 = [
  { idx: 0, name: '입춘', branch: 2, lon: 315, approxMonth: 2, approxDay: 4, season: 'spring' },
  { idx: 1, name: '경칩', branch: 3, lon: 345, approxMonth: 3, approxDay: 6, season: 'spring' },
  { idx: 2, name: '청명', branch: 4, lon: 15, approxMonth: 4, approxDay: 5, season: 'spring' },
  { idx: 3, name: '입하', branch: 5, lon: 45, approxMonth: 5, approxDay: 6, season: 'summer' },
  { idx: 4, name: '망종', branch: 6, lon: 75, approxMonth: 6, approxDay: 6, season: 'summer' },
  { idx: 5, name: '소서', branch: 7, lon: 105, approxMonth: 7, approxDay: 7, season: 'summer' },
  { idx: 6, name: '입추', branch: 8, lon: 135, approxMonth: 8, approxDay: 8, season: 'autumn' },
  { idx: 7, name: '백로', branch: 9, lon: 165, approxMonth: 9, approxDay: 8, season: 'autumn' },
  { idx: 8, name: '한로', branch: 10, lon: 195, approxMonth: 10, approxDay: 8, season: 'autumn' },
  { idx: 9, name: '입동', branch: 11, lon: 225, approxMonth: 11, approxDay: 7, season: 'winter' },
  { idx: 10, name: '대설', branch: 0, lon: 255, approxMonth: 12, approxDay: 7, season: 'winter' },
  { idx: 11, name: '소한', branch: 1, lon: 285, approxMonth: 1, approxDay: 6, season: 'winter' },
];

const TERM24_SEASON_STYLE = {
  spring: {
    active: 'bg-emerald-500/80 border-emerald-300 text-slate-950 ring-1 ring-emerald-200',
    idle: 'bg-emerald-950/45 border-emerald-500/25 text-emerald-100/85 hover:bg-emerald-800/60',
    badge: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
    label: '봄',
  },
  summer: {
    active: 'bg-rose-500/80 border-rose-300 text-slate-950 ring-1 ring-rose-200',
    idle: 'bg-rose-950/45 border-rose-500/25 text-rose-100/85 hover:bg-rose-800/60',
    badge: 'bg-rose-500/25 text-rose-200 border-rose-400/40',
    label: '여름',
  },
  autumn: {
    active: 'bg-amber-400/90 border-amber-200 text-slate-950 ring-1 ring-amber-200',
    idle: 'bg-amber-950/45 border-amber-500/25 text-amber-100/85 hover:bg-amber-800/60',
    badge: 'bg-amber-500/25 text-amber-200 border-amber-400/40',
    label: '가을',
  },
  winter: {
    active: 'bg-sky-400/90 border-sky-200 text-slate-950 ring-1 ring-sky-200',
    idle: 'bg-sky-950/45 border-sky-500/25 text-sky-100/85 hover:bg-sky-800/60',
    badge: 'bg-sky-500/25 text-sky-200 border-sky-400/40',
    label: '겨울',
  },
};

function getSolarLongitude(utcMs) {
  const jd = utcMs / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  let L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  L0 = ((L0 % 360) + 360) % 360;
  let M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const Mrad = (M * Math.PI) / 180;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000289 * Math.sin(3 * Mrad);
  const trueLon = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const apparentLon = trueLon - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
  return ((apparentLon % 360) + 360) % 360;
}

const solarTermCache = {};
function findSolarTermUTC(year, targetLon, approxMonth, approxDay) {
  const key = `${year}_${targetLon}`;
  if (solarTermCache[key]) return solarTermCache[key];

  let ms = Date.UTC(year, approxMonth - 1, approxDay, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const lon = getSolarLongitude(ms);
    let diff = targetLon - lon;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 0.0001) break;
    ms += (diff / 0.985647) * 86400000;
  }
  solarTermCache[key] = ms;
  return ms;
}

function getSipsin(dayStemIdx, targetStemIdx) {
  const rel = (((targetStemIdx >> 1) - (dayStemIdx >> 1)) % 5 + 5) % 5;
  const diffYY = (dayStemIdx % 2) !== (targetStemIdx % 2) ? 1 : 0;
  return SIPSIN_TABLE[rel][diffYY];
}

function isChung(b1, b2) {
  return Math.abs(b1 - b2) === 6;
}

function getYearSolarTermsKST(year) {
  return [
    { ...SOLAR_TERMS_12[11], utc: findSolarTermUTC(year, 285, 1, 6), sajuYearOffset: -1 },
    ...SOLAR_TERMS_12.slice(0, 11).map((t) => ({
      ...t,
      utc: findSolarTermUTC(year, t.lon, t.approxMonth, t.approxDay),
      sajuYearOffset: 0,
    })),
  ];
}

function getIpchunDateKST(year) {
  const ipchunUtc = findSolarTermUTC(year, 315, 2, 4);
  const kst = new Date(ipchunUtc + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getSolarContextForDate(dateStr) {
  const fallback = { sajuYear: 2026, monthIdx: 0, termName: '입춘' };
  if (!dateStr || typeof dateStr !== 'string') return fallback;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((v) => !Number.isFinite(v))) return fallback;
  const [y, m, d] = parts;
  const kstMs = Date.UTC(y, m - 1, d, 12, 0, 0);
  const utcMs = kstMs - 9 * 3600 * 1000;

  const ipchunUtc = findSolarTermUTC(y, 315, 2, 4);
  const sajuYear = utcMs < ipchunUtc ? y - 1 : y;

  const allTerms = [
    ...getYearSolarTermsKST(y - 1),
    ...getYearSolarTermsKST(y),
    ...getYearSolarTermsKST(y + 1),
  ].sort((a, b) => a.utc - b.utc);

  let currTerm = allTerms[0];
  for (let i = 0; i < allTerms.length; i++) {
    if (allTerms[i].utc <= utcMs) currTerm = allTerms[i];
    else break;
  }
  return { sajuYear, monthIdx: currTerm.idx, termName: currTerm.name };
}

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fallbackAddMonths(dateStr, deltaMonths) {
  const [y, m, d] = (dateStr || '2000-02-04').split('-').map(Number);
  const intM = Math.floor(deltaMonths);
  const total = (y * 12 + (m - 1)) + intM;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12 + 1;
  const maxD = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  const nd = Math.min(d || 1, maxD);
  return `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`;
}

function formatCompactAge(a) {
  if (!Number.isFinite(a)) return '';
  const rounded = Number(a.toFixed(1));
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded >= 0 ? `${str}세` : `${str}년`;
}

function getCycleLabel(cycleNum) {
  if (cycleNum === 0) return '1주기';
  if (cycleNum === 1) return '2주기';
  if (cycleNum === -1) return '이전 주기';
  return cycleNum > 1 ? `${cycleNum + 1}주기` : `${cycleNum}주기`;
}

// ----------------------------------------------------------------------------
// 정통 명리학: 천간 합·충 및 지지 육합·삼합·충·형·파·해 관계 분석
// ----------------------------------------------------------------------------
function pairKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

const STEM_HAP_MAP = {
  '0-5': '갑기합(토)', '1-6': '을경합(금)', '2-7': '병신합(수)', '3-8': '정임합(목)', '4-9': '무계합(화)',
};
const STEM_CHUNG_SET = new Set(['0-6', '1-7', '2-8', '3-9']);

const YUKHAP_MAP = {
  '0-1': '자축합(토)', '2-11': '인해합(목)', '3-10': '묘술합(화)',
  '4-9': '진유합(금)', '5-8': '사신합(수)', '6-7': '오미합(화/토)',
};
const PA_SET = new Set(['0-9', '3-6', '1-4', '7-10', '2-11', '5-8']);
const HAE_SET = new Set(['0-7', '1-6', '2-5', '3-4', '8-11', '9-10']);
const HYUNG_PAIR_MAP = {
  '0-3': '자묘형(무례지형)',
  '2-5': '인사형', '5-8': '사신형', '2-8': '인신형',
  '1-10': '축술형', '7-10': '술미형', '1-7': '축미형',
};
const SELF_HYUNG_SET = new Set([4, 6, 9, 11]); // 진·오·유·해 자형
const SAMHAP_GROUPS = [
  { name: '신자진 삼합(수)', members: [8, 0, 4] },
  { name: '해묘미 삼합(목)', members: [11, 3, 7] },
  { name: '인오술 삼합(화)', members: [2, 6, 10] },
  { name: '사유축 삼합(금)', members: [5, 9, 1] },
];

function analyzePairRelation(nodeA, nodeB) {
  const results = [];
  if (nodeA.stem != null && nodeB.stem != null) {
    const sk = pairKey(nodeA.stem, nodeB.stem);
    if (STEM_HAP_MAP[sk]) {
      results.push({ type: '합', scope: '천간', label: STEM_HAP_MAP[sk], detail: `${nodeA.label}(${STEMS[nodeA.stem]}) · ${nodeB.label}(${STEMS[nodeB.stem]})` });
    }
    if (STEM_CHUNG_SET.has(sk)) {
      results.push({ type: '충', scope: '천간', label: `${STEMS[nodeA.stem]}${STEMS[nodeB.stem]}충`, detail: `${nodeA.label}(${STEMS[nodeA.stem]}) · ${nodeB.label}(${STEMS[nodeB.stem]})` });
    }
  }
  if (nodeA.branch != null && nodeB.branch != null) {
    const b1 = nodeA.branch;
    const b2 = nodeB.branch;
    const bk = pairKey(b1, b2);
    const pairText = `${BRANCHES[b1]}${BRANCHES[b2]}`;
    const detail = `${nodeA.label}(${BRANCHES[b1]}) · ${nodeB.label}(${BRANCHES[b2]})`;

    if (YUKHAP_MAP[bk]) {
      results.push({ type: '합', scope: '지지', label: YUKHAP_MAP[bk], detail });
    }
    if (isChung(b1, b2)) {
      results.push({ type: '충', scope: '지지', label: `${pairText}충`, detail });
    }
    if (b1 === b2 && SELF_HYUNG_SET.has(b1)) {
      results.push({ type: '형', scope: '지지', label: `${pairText} 자형`, detail });
    } else if (HYUNG_PAIR_MAP[bk]) {
      results.push({ type: '형', scope: '지지', label: HYUNG_PAIR_MAP[bk], detail });
    }
    if (PA_SET.has(bk)) {
      results.push({ type: '파', scope: '지지', label: `${pairText}파`, detail });
    }
    if (HAE_SET.has(bk)) {
      results.push({ type: '해', scope: '지지', label: `${pairText}해`, detail });
    }
  }
  return results;
}

function analyzeMyeongriRelations(saju, daeun, seun, wolun) {
  if (!saju) return { natal: [], transit: [] };
  const natalNodes = [
    saju.pillars.year && { label: '년주', stem: saju.pillars.year.stem, branch: saju.pillars.year.branch },
    saju.pillars.month && { label: '월주', stem: saju.pillars.month.stem, branch: saju.pillars.month.branch },
    saju.pillars.day && { label: '일주', stem: saju.pillars.day.stem, branch: saju.pillars.day.branch },
    saju.pillars.hour && { label: '시주', stem: saju.pillars.hour.stem, branch: saju.pillars.hour.branch },
  ].filter(Boolean);

  const natal = [];
  for (let i = 0; i < natalNodes.length; i++) {
    for (let j = i + 1; j < natalNodes.length; j++) {
      natal.push(...analyzePairRelation(natalNodes[i], natalNodes[j]));
    }
  }

  // 원국 삼합 체크
  const natalBranchSet = new Set(natalNodes.map((n) => n.branch));
  SAMHAP_GROUPS.forEach((g) => {
    const matched = g.members.filter((m) => natalBranchSet.has(m));
    if (matched.length === 3) {
      natal.push({ type: '삼합', scope: '지지', label: g.name, detail: '원국 내 삼합 완성' });
    } else if (matched.length === 2 && matched.includes(g.members[1])) {
      natal.push({ type: '반합', scope: '지지', label: `${matched.map((m) => BRANCHES[m]).join('')} 반합`, detail: g.name });
    }
  });

  // 운(대운·세운·월운)과 원국 간의 작용
  const transitNodes = [
    daeun && { label: `대운(${daeun.text})`, stem: daeun.stem, branch: daeun.branch },
    seun && { label: `세운(${seun.text})`, stem: seun.stem, branch: seun.branch },
    wolun && { label: `월운(${wolun.text})`, stem: wolun.stem, branch: wolun.branch },
  ].filter(Boolean);

  const transit = [];
  transitNodes.forEach((tNode) => {
    natalNodes.forEach((nNode) => {
      transit.push(...analyzePairRelation(tNode, nNode));
    });
  });

  return { natal, transit };
}

const SajuEngine = {
  calculate({ birthDate, birthTime, gender = 'M', adjust30min = true, useYajasi = false, unknownTime = false }, cycleOptions) {
    if (!birthDate) return null;
    const [y, m, d] = birthDate.split('-').map(Number);
    let hh = 12, mm = 0;
    if (!unknownTime && birthTime) {
      const parts = birthTime.split(':').map(Number);
      hh = parts[0] || 0;
      mm = parts[1] || 0;
    }

    let kstMs = Date.UTC(y, m - 1, d, hh, mm, 0);
    if (!unknownTime && adjust30min) {
      kstMs -= 30 * 60 * 1000;
    }
    const utcMs = kstMs - 9 * 3600 * 1000;

    const kstDate = new Date(kstMs);
    const cy = kstDate.getUTCFullYear();
    const cm = kstDate.getUTCMonth() + 1;
    const cd = kstDate.getUTCDate();
    const ch = kstDate.getUTCHours();

    const ipchunUtc = findSolarTermUTC(cy, 315, 2, 4);
    const isBeforeIpchun = utcMs < ipchunUtc;
    const sajuYear = isBeforeIpchun ? cy - 1 : cy;

    const yStem = ((sajuYear - 4) % 10 + 10) % 10;
    const yBranch = ((sajuYear - 4) % 12 + 12) % 12;

    const allTerms = [
      ...getYearSolarTermsKST(cy - 1),
      ...getYearSolarTermsKST(cy),
      ...getYearSolarTermsKST(cy + 1),
    ].sort((a, b) => a.utc - b.utc);

    let currentTermIdx = 0;
    for (let i = 0; i < allTerms.length; i++) {
      if (allTerms[i].utc <= utcMs) currentTermIdx = i;
      else break;
    }
    const currTerm = allTerms[currentTermIdx];
    const nextTerm = allTerms[currentTermIdx + 1] || currTerm;

    const mOrder = currTerm.idx;
    const mBranch = (mOrder + 2) % 12;
    const mStem = (((yStem % 5) * 2 + 2) + mOrder) % 10;

    let dayTargetUtc = Date.UTC(cy, cm - 1, cd);
    if (!unknownTime && ch === 23 && !useYajasi) {
      dayTargetUtc += 86400000;
    }
    const baseUtc = Date.UTC(2000, 0, 1);
    const diffDays = Math.round((dayTargetUtc - baseUtc) / 86400000);
    const dayGanji = ((54 + diffDays) % 60 + 60) % 60;
    const dStem = dayGanji % 10;
    const dBranch = dayGanji % 12;

    let hStem = null, hBranch = null;
    if (!unknownTime) {
      hBranch = Math.floor((ch + 1) / 2) % 12;
      const stemBase = ch === 23 && useYajasi ? (dStem + 1) % 10 : dStem;
      hStem = (((stemBase % 5) * 2) + hBranch) % 10;
    }

    const pillars = {
      hour: unknownTime
        ? null
        : {
            stem: hStem, branch: hBranch,
            stemChar: STEMS[hStem], branchChar: BRANCHES[hBranch],
            stemHanja: STEMS_HANJA[hStem], branchHanja: BRANCHES_HANJA[hBranch],
            stemEl: STEM_ELEMENT[hStem], branchEl: BRANCH_ELEMENT[hBranch],
            stemSipsin: getSipsin(dStem, hStem),
            branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[hBranch]),
          },
      day: {
        stem: dStem, branch: dBranch,
        stemChar: STEMS[dStem], branchChar: BRANCHES[dBranch],
        stemHanja: STEMS_HANJA[dStem], branchHanja: BRANCHES_HANJA[dBranch],
        stemEl: STEM_ELEMENT[dStem], branchEl: BRANCH_ELEMENT[dBranch],
        stemSipsin: '일간(나)',
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[dBranch]),
      },
      month: {
        stem: mStem, branch: mBranch,
        stemChar: STEMS[mStem], branchChar: BRANCHES[mBranch],
        stemHanja: STEMS_HANJA[mStem], branchHanja: BRANCHES_HANJA[mBranch],
        stemEl: STEM_ELEMENT[mStem], branchEl: BRANCH_ELEMENT[mBranch],
        stemSipsin: getSipsin(dStem, mStem),
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[mBranch]),
      },
      year: {
        stem: yStem, branch: yBranch,
        stemChar: STEMS[yStem], branchChar: BRANCHES[yBranch],
        stemHanja: STEMS_HANJA[yStem], branchHanja: BRANCHES_HANJA[yBranch],
        stemEl: STEM_ELEMENT[yStem], branchEl: BRANCH_ELEMENT[yBranch],
        stemSipsin: getSipsin(dStem, yStem),
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[yBranch]),
      },
    };

    const elCounts = [0, 0, 0, 0, 0];
    ['year', 'month', 'day', 'hour'].forEach((k) => {
      if (pillars[k]) {
        elCounts[pillars[k].stemEl] += 1;
        elCounts[pillars[k].branchEl] += 1;
      }
    });

    const isYangYear = yStem % 2 === 0;
    const isForward = (isYangYear && gender === 'M') || (!isYangYear && gender === 'F');
    const diffMs = isForward ? nextTerm.utc - utcMs : utcMs - currTerm.utc;
    const diffDaysForDaeun = Math.max(0, diffMs / 86400000);
    const daeunStartAge = Math.max(1, Math.min(10, Math.round(diffDaysForDaeun / 3) || 1));

    const daeunList = [];
    for (let i = 1; i <= 10; i++) {
      const dir = isForward ? i : -i;
      const ds = ((mStem + dir) % 10 + 10) % 10;
      const db = ((mBranch + dir) % 12 + 12) % 12;
      const startAge = daeunStartAge + (i - 1) * 10;
      daeunList.push({
        index: i,
        startAge,
        endAge: startAge + 9,
        startYear: y + startAge - 1,
        stem: ds,
        branch: db,
        text: STEMS[ds] + BRANCHES[db],
        hanja: STEMS_HANJA[ds] + BRANCHES_HANJA[db],
        stemEl: STEM_ELEMENT[ds],
        branchEl: BRANCH_ELEMENT[db],
        stemSipsin: getSipsin(dStem, ds),
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[db]),
      });
    }

    const sajuCore = {
      birthYear: y, birthMonth: m, birthDay: d,
      birthHour: unknownTime ? null : hh,
      birthMinute: unknownTime ? null : mm,
      sajuYear, gender, isForward, daeunStartAge,
      monthOrder: mOrder, termName: currTerm.name,
      utcMs, currTermUtc: currTerm.utc, nextTermUtc: nextTerm.utc,
      pillars, elCounts, daeunList,
    };

    const startPoint = window.CycleEngine
      ? window.CycleEngine.getStartPoint(sajuCore, cycleOptions)
      : {
          t0: ((mOrder * 5) + (dStem * 2)) % 60,
          period: 60,
          mode: 'fallback',
          modeLabel: '임시 폴백',
          reason: 'cycleEngine.js 미로드 상태',
          meta: {},
        };

    return {
      ...sajuCore,
      startPoint,
      naturalStartPhase: startPoint.t0,
    };
  },

  getSeunForYear(saju, year) {
    const stem = ((year - 4) % 10 + 10) % 10;
    const branch = ((year - 4) % 12 + 12) % 12;
    return {
      year,
      stem,
      branch,
      text: STEMS[stem] + BRANCHES[branch],
      hanja: STEMS_HANJA[stem] + BRANCHES_HANJA[branch],
      stemEl: STEM_ELEMENT[stem],
      branchEl: BRANCH_ELEMENT[branch],
      stemSipsin: getSipsin(saju.pillars.day.stem, stem),
      branchSipsin: getSipsin(saju.pillars.day.stem, BRANCH_MAIN_STEM[branch]),
    };
  },

  getWolunListForYear(saju, year) {
    const seunStem = ((year - 4) % 10 + 10) % 10;
    return SOLAR_TERMS_12.map((t, mIdx) => {
      const stem = (((seunStem % 5) * 2 + 2) + mIdx) % 10;
      const branch = (mIdx + 2) % 12;
      return {
        monthIdx: mIdx,
        termName: t.name,
        approxMonth: t.approxMonth,
        stem,
        branch,
        text: STEMS[stem] + BRANCHES[branch],
        hanja: STEMS_HANJA[stem] + BRANCHES_HANJA[branch],
        stemEl: STEM_ELEMENT[stem],
        branchEl: BRANCH_ELEMENT[branch],
        stemSipsin: getSipsin(saju.pillars.day.stem, stem),
        branchSipsin: getSipsin(saju.pillars.day.stem, BRANCH_MAIN_STEM[branch]),
      };
    });
  },

  analyzeRelations: analyzeMyeongriRelations,

  getAgeState(saju, age, solarMonthIdx, cycleOptions) {
    if (!saju) return null;
    const currentDate = cycleOptions && cycleOptions.currentDate ? cycleOptions.currentDate : null;
    const solarCtx = currentDate ? getSolarContextForDate(currentDate) : null;
    const currentYear = currentDate ? Number(currentDate.slice(0, 4)) : saju.birthYear + Math.max(0, Math.round(age));
    const seunYear = solarCtx ? solarCtx.sajuYear : currentYear;
    const seunStem = ((seunYear - 4) % 10 + 10) % 10;
    const seunBranch = ((seunYear - 4) % 12 + 12) % 12;

    let daeun = saju.daeunList[0];
    for (const d of saju.daeunList) {
      if (age >= d.startAge) daeun = d;
    }

    const rawMIdx = solarCtx ? solarCtx.monthIdx : solarMonthIdx;
    const mIdx = ((rawMIdx % 12) + 12) % 12;
    const wolStem = (((seunStem % 5) * 2 + 2) + mIdx) % 10;
    const wolBranch = (mIdx + 2) % 12;
    const termInfo = SOLAR_TERMS_12[mIdx];

    const chungTargets = [saju.pillars.day.branch, saju.pillars.month.branch, daeun.branch];
    const hasSeunChung = chungTargets.some((b) => isChung(b, seunBranch));
    const hasWolChung = isChung(saju.pillars.day.branch, wolBranch);

    const seun = {
      stem: seunStem, branch: seunBranch,
      text: STEMS[seunStem] + BRANCHES[seunBranch],
      hanja: STEMS_HANJA[seunStem] + BRANCHES_HANJA[seunBranch],
      stemEl: STEM_ELEMENT[seunStem], branchEl: BRANCH_ELEMENT[seunBranch],
      sipsin: getSipsin(saju.pillars.day.stem, seunStem),
    };
    const wolun = {
      stem: wolStem, branch: wolBranch,
      text: STEMS[wolStem] + BRANCHES[wolBranch],
      termName: termInfo.name, monthIdx: mIdx,
    };

    const baseState = { daeun, seun, wolun, hasSeunChung, hasWolChung };

    const evaluated = window.CycleEngine
      ? window.CycleEngine.evaluate(saju, age, mIdx, baseState, cycleOptions)
      : (() => {
          const phase60 = ((saju.naturalStartPhase + age) % 60 + 60) % 60;
          const cycleSeason =
            phase60 < 15 ? 'spring' : phase60 < 30 ? 'summer' : phase60 < 45 ? 'autumn' : 'winter';
          const cyclePhase =
            phase60 < 15 ? '봄 · 생(生)' : phase60 < 30 ? '여름 · 장(長)' : phase60 < 45 ? '가을 · 수(收)' : '겨울 · 장(藏)';
          return {
            startPoint: saju.startPoint || { t0: saju.naturalStartPhase, period: 60, mode: 'fallback', modeLabel: '임시 폴백', reason: 'cycleEngine.js 미로드' },
            period: 60, phase60,
            cycleWave: -Math.cos((2 * Math.PI * phase60) / 60),
            cyclePhase, cycleSeason,
            temp: cycleSeason === 'winter' ? -5 : cycleSeason === 'summer' ? 28 : 14,
            wind: 12,
            moodTag: 'fallback',
            moodTitle: 'cycleEngine.js 연결 대기 중',
            moodDesc: 'index.html과 같은 폴더에 cycleEngine.js를 두면 기산점 엔진이 연동됩니다.',
          };
        })();

    return {
      age: Number(Number(age).toFixed(1)),
      currentYear, seunYear, currentDate,
      daeun, seun, wolun, hasSeunChung, hasWolChung,
      startPoint: evaluated.startPoint,
      period: evaluated.period,
      phase60: evaluated.phase60,
      cycleWave: evaluated.cycleWave,
      cyclePhase: evaluated.cyclePhase,
      cycleSeason: evaluated.cycleSeason,
      cycleTerm24: evaluated.cycleTerm24 || null,
      temp: evaluated.temp,
      wind: evaluated.wind,
      moodTag: evaluated.moodTag,
      moodTitle: evaluated.moodTitle,
      moodDesc: evaluated.moodDesc,
    };
  },
};

window.SajuEngine = SajuEngine;
