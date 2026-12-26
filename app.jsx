/* ============================================================================
 * 운명 파노라마 v1.10 — 24절기 한글 파일명(01_입춘~24_대한) & 모바일 전용 배경 자동 인식 + 24절기 해설 모달
 * - 1차 만세력 엔진: 태양 황경(Meeus 근사) 기반 12절기 입절, 진태양시(-30분), 야자시,
 *   4주 8자, 십신, 오행 분포, 10년 대운(순행/역행), 세운, 월운, 지지 충 판별
 * - 인물 DB: localStorage 저장/불러오기/수정/삭제 + JSON 내보내기/가져오기
 * - 시네마틱 2D 파노라마 캔버스: 사계절·체감온도·바람 물리·자연음 합성
 * - 24절기 자연순환운명학 해설 모달: solar_terms_24.json 연동
 * ============================================================================ */

const { useState, useEffect, useRef, useMemo, useCallback } = React;

// ============================================================================
// 1. 사주 명리 상수 및 천문 절기 엔진 (SajuEngine)
// ============================================================================
const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
const STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
const BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 오행 인덱스: 0=목, 1=화, 2=토, 3=금, 4=수
const ELEMENTS = ['목', '화', '토', '금', '수'];
const ELEMENT_HANJA = ['木', '火', '土', '金', '水'];
const STEM_ELEMENT = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
// 지지 본기 천간 인덱스 (십신 계산용)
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

// 12절기 정보 (인월=0 ~ 축월=11)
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

// Meeus 근사식: UTC ms -> 태양 황경(도, 0~360)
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

// 특정 연도의 절기 입절 UTC ms 계산 (뉴턴-랩슨 반복)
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
    // 태양은 하루 약 0.9856도 이동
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
  // 해당 양력 연도의 12절기 목록 (소한 포함, 시간순 정렬)
  const list = [
    { ...SOLAR_TERMS_12[11], utc: findSolarTermUTC(year, 285, 1, 6), sajuYearOffset: -1 }, // 1월 소한
    ...SOLAR_TERMS_12.slice(0, 11).map((t) => ({
      ...t,
      utc: findSolarTermUTC(year, t.lon, t.approxMonth, t.approxDay),
      sajuYearOffset: 0,
    })),
  ];
  return list;
}

// KST 기준 특정 연도의 입춘 날짜 (YYYY-MM-DD)
function getIpchunDateKST(year) {
  const ipchunUtc = findSolarTermUTC(year, 315, 2, 4);
  const kst = new Date(ipchunUtc + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 특정 양력 날짜(YYYY-MM-DD, 정오 KST 기준)의 실제 사주 연도 및 절기월 인덱스(0=인월 ~ 11=축월)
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

// 안전한 로컬 날짜 더하기 (CycleEngine 미로드 폴백용)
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

// 24절기 계절별 버튼 스타일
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

    // 입력 KST(UTC+9) -> UTC ms 변환
    let kstMs = Date.UTC(y, m - 1, d, hh, mm, 0);
    if (!unknownTime && adjust30min) {
      kstMs -= 30 * 60 * 1000; // 진태양시 보정 (-30분)
    }
    const utcMs = kstMs - 9 * 3600 * 1000;

    // 보정된 KST 날짜/시간 추출
    const kstDate = new Date(kstMs);
    const cy = kstDate.getUTCFullYear();
    const cm = kstDate.getUTCMonth() + 1;
    const cd = kstDate.getUTCDate();
    const ch = kstDate.getUTCHours();

    // 1. 입춘 및 12절기 비교
    const ipchunUtc = findSolarTermUTC(cy, 315, 2, 4);
    const isBeforeIpchun = utcMs < ipchunUtc;
    const sajuYear = isBeforeIpchun ? cy - 1 : cy;

    // 년주
    const yStem = ((sajuYear - 4) % 10 + 10) % 10;
    const yBranch = ((sajuYear - 4) % 12 + 12) % 12;

    // 월주 (이전/현재/다음 절기 탐색)
    const termsPrev = getYearSolarTermsKST(cy - 1);
    const termsCurr = getYearSolarTermsKST(cy);
    const termsNext = getYearSolarTermsKST(cy + 1);
    const allTerms = [...termsPrev, ...termsCurr, ...termsNext].sort((a, b) => a.utc - b.utc);

    let currentTermIdx = 0;
    for (let i = 0; i < allTerms.length; i++) {
      if (allTerms[i].utc <= utcMs) currentTermIdx = i;
      else break;
    }
    const currTerm = allTerms[currentTermIdx];
    const nextTerm = allTerms[currentTermIdx + 1] || currTerm;

    const mOrder = currTerm.idx; // 인월=0 ~ 축월=11
    const mBranch = (mOrder + 2) % 12;
    const mStem = (((yStem % 5) * 2 + 2) + mOrder) % 10;

    // 일주 (2000-01-01 = 무오일, 인덱스 54)
    let dayTargetUtc = Date.UTC(cy, cm - 1, cd);
    if (!unknownTime && ch === 23 && !useYajasi) {
      dayTargetUtc += 86400000;
    }
    const baseUtc = Date.UTC(2000, 0, 1);
    const diffDays = Math.round((dayTargetUtc - baseUtc) / 86400000);
    const dayGanji = ((54 + diffDays) % 60 + 60) % 60;
    const dStem = dayGanji % 10;
    const dBranch = dayGanji % 12;

    // 시주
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
            stem: hStem,
            branch: hBranch,
            stemChar: STEMS[hStem],
            branchChar: BRANCHES[hBranch],
            stemHanja: STEMS_HANJA[hStem],
            branchHanja: BRANCHES_HANJA[hBranch],
            stemEl: STEM_ELEMENT[hStem],
            branchEl: BRANCH_ELEMENT[hBranch],
            stemSipsin: getSipsin(dStem, hStem),
            branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[hBranch]),
          },
      day: {
        stem: dStem,
        branch: dBranch,
        stemChar: STEMS[dStem],
        branchChar: BRANCHES[dBranch],
        stemHanja: STEMS_HANJA[dStem],
        branchHanja: BRANCHES_HANJA[dBranch],
        stemEl: STEM_ELEMENT[dStem],
        branchEl: BRANCH_ELEMENT[dBranch],
        stemSipsin: '일간(나)',
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[dBranch]),
      },
      month: {
        stem: mStem,
        branch: mBranch,
        stemChar: STEMS[mStem],
        branchChar: BRANCHES[mBranch],
        stemHanja: STEMS_HANJA[mStem],
        branchHanja: BRANCHES_HANJA[mBranch],
        stemEl: STEM_ELEMENT[mStem],
        branchEl: BRANCH_ELEMENT[mBranch],
        stemSipsin: getSipsin(dStem, mStem),
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[mBranch]),
      },
      year: {
        stem: yStem,
        branch: yBranch,
        stemChar: STEMS[yStem],
        branchChar: BRANCHES[yBranch],
        stemHanja: STEMS_HANJA[yStem],
        branchHanja: BRANCHES_HANJA[yBranch],
        stemEl: STEM_ELEMENT[yStem],
        branchEl: BRANCH_ELEMENT[yBranch],
        stemSipsin: getSipsin(dStem, yStem),
        branchSipsin: getSipsin(dStem, BRANCH_MAIN_STEM[yBranch]),
      },
    };

    // 오행 분포
    const elCounts = [0, 0, 0, 0, 0];
    ['year', 'month', 'day', 'hour'].forEach((k) => {
      if (pillars[k]) {
        elCounts[pillars[k].stemEl] += 1;
        elCounts[pillars[k].branchEl] += 1;
      }
    });

    // 대운 계산 (순행/역행 + 대운수)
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

    // 1차 만세력 결과 (2차 CycleEngine 기산점 계산에 필요한 원시 값 포함)
    const sajuCore = {
      birthYear: y,
      birthMonth: m,
      birthDay: d,
      birthHour: unknownTime ? null : hh,
      birthMinute: unknownTime ? null : mm,
      sajuYear,
      gender,
      isForward,
      daeunStartAge,
      monthOrder: mOrder,
      termName: currTerm.name,
      utcMs,
      currTermUtc: currTerm.utc,
      nextTermUtc: nextTerm.utc,
      pillars,
      elCounts,
      daeunList,
    };

    // 2차 자연순환 기산점(t0)은 cycleEngine.js 에 위임 (미로드 시 임시 폴백)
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

  getAgeState(saju, age, solarMonthIdx, cycleOptions) {
    if (!saju) return null;
    const currentDate = cycleOptions && cycleOptions.currentDate ? cycleOptions.currentDate : null;
    const solarCtx = currentDate ? getSolarContextForDate(currentDate) : null;
    const currentYear = currentDate ? Number(currentDate.slice(0, 4)) : saju.birthYear + Math.max(0, Math.round(age));
    const seunYear = solarCtx ? solarCtx.sajuYear : currentYear;
    const seunStem = ((seunYear - 4) % 10 + 10) % 10;
    const seunBranch = ((seunYear - 4) % 12 + 12) % 12;

    // 해당 나이의 대운 (출생 전이면 첫 대운 전 참고용으로 1대운 표시)
    let daeun = saju.daeunList[0];
    for (const d of saju.daeunList) {
      if (age >= d.startAge) daeun = d;
    }

    // 해당 시점의 실제 절기월(0=입춘/인월 ~ 11=소한/축월)의 월운
    const rawMIdx = solarCtx ? solarCtx.monthIdx : solarMonthIdx;
    const mIdx = ((rawMIdx % 12) + 12) % 12;
    const wolStem = (((seunStem % 5) * 2 + 2) + mIdx) % 10;
    const wolBranch = (mIdx + 2) % 12;
    const termInfo = SOLAR_TERMS_12[mIdx];

    // 지지 충(沖) 판별 (1차 만세력 관계 신호)
    const chungTargets = [saju.pillars.day.branch, saju.pillars.month.branch, daeun.branch];
    const hasSeunChung = chungTargets.some((b) => isChung(b, seunBranch));
    const hasWolChung = isChung(saju.pillars.day.branch, wolBranch);

    const seun = {
      stem: seunStem,
      branch: seunBranch,
      text: STEMS[seunStem] + BRANCHES[seunBranch],
      hanja: STEMS_HANJA[seunStem] + BRANCHES_HANJA[seunBranch],
      stemEl: STEM_ELEMENT[seunStem],
      branchEl: BRANCH_ELEMENT[seunBranch],
      sipsin: getSipsin(saju.pillars.day.stem, seunStem),
    };

    const wolun = {
      stem: wolStem,
      branch: wolBranch,
      text: STEMS[wolStem] + BRANCHES[wolBranch],
      termName: termInfo.name,
      monthIdx: mIdx,
    };

    const baseState = { daeun, seun, wolun, hasSeunChung, hasWolChung };

    // 2차 자연순환 엔진(cycleEngine.js)에 평가 위임 (미로드 시 안전한 임시 폴백)
    const evaluated = window.CycleEngine
      ? window.CycleEngine.evaluate(saju, age, mIdx, baseState, cycleOptions)
      : (() => {
          const phase60 = ((saju.naturalStartPhase + age) % 60 + 60) % 60;
          const cycleSeason =
            phase60 < 15 ? 'spring' : phase60 < 30 ? 'summer' : phase60 < 45 ? 'autumn' : 'winter';
          const cyclePhase =
            phase60 < 15
              ? '봄 · 생(生)'
              : phase60 < 30
              ? '여름 · 장(長)'
              : phase60 < 45
              ? '가을 · 수(收)'
              : '겨울 · 장(藏)';
          return {
            startPoint: saju.startPoint || { t0: saju.naturalStartPhase, period: 60, mode: 'fallback', modeLabel: '임시 폴백', reason: 'cycleEngine.js 미로드' },
            period: 60,
            phase60,
            cycleWave: -Math.cos((2 * Math.PI * phase60) / 60),
            cyclePhase,
            cycleSeason,
            temp: cycleSeason === 'winter' ? -5 : cycleSeason === 'summer' ? 28 : 14,
            wind: hasSeunChung ? 34 : 12,
            moodTag: 'fallback',
            moodTitle: 'cycleEngine.js 연결 대기 중',
            moodDesc: 'index.html 과 같은 폴더에 cycleEngine.js 를 올리면 사용자 정의 기산점 엔진이 연동됩니다.',
          };
        })();

    return {
      age: Number(Number(age).toFixed(1)),
      currentYear,
      seunYear,
      currentDate,
      daeun,
      seun,
      wolun,
      hasSeunChung,
      hasWolChung,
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

// ============================================================================
// 2. 인물 저장소 (PersonDB — localStorage + JSON Export/Import)
// ============================================================================
const STORAGE_KEY = 'fate_panorama_people_v1';

const DEFAULT_PEOPLE = [
  {
    id: 'preset-winter-tree',
    name: '겨울 큰나무 (샘플)',
    birthDate: '1986-12-18',
    birthTime: '06:30',
    gender: 'M',
    adjust30min: true,
    useYajasi: false,
    unknownTime: false,
    memo: '한겨울 자월(子月)의 큰나무 기운. 내실과 축적 후 봄 대운에서 크게 개화하는 흐름.',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'preset-spring-sun',
    name: '봄의 태양 (샘플)',
    birthDate: '1992-03-21',
    birthTime: '11:45',
    gender: 'F',
    adjust30min: true,
    useYajasi: false,
    unknownTime: false,
    memo: '춘분 무렵 따뜻한 묘월(卯月)의 밝은 기운. 탐색과 확장이 활발한 에너지.',
    createdAt: '2026-01-02T00:00:00Z',
  },
  {
    id: 'preset-autumn-gem',
    name: '가을 보석 (샘플)',
    birthDate: '1979-09-25',
    birthTime: '17:20',
    gender: 'M',
    adjust30min: true,
    useYajasi: false,
    unknownTime: false,
    memo: '청명한 유월(酉月)의 수확과 결단 기운. 정교한 구조화·분석에 강점.',
    createdAt: '2026-01-03T00:00:00Z',
  },
];

const PersonDB = {
  loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PEOPLE));
        return DEFAULT_PEOPLE;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PEOPLE;
    } catch {
      return DEFAULT_PEOPLE;
    }
  },
  saveAll(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('저장 실패:', e);
    }
  },
};

// ============================================================================
// 3. 시네마틱 2D 파노라마 캔버스 (살아 숨 쉬는 사계절 풍경)
// ============================================================================
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

const SEASON_PALETTES = {
  winter: {
    skyTop: [8, 16, 36],
    skyMid: [22, 42, 76],
    skyBot: [68, 102, 142],
    mtFar: [30, 48, 78],
    mtMid: [45, 68, 102],
    groundTop: [208, 226, 244],
    groundBot: [148, 178, 210],
    treeColor: [44, 68, 92],
    foliage: [215, 232, 248],
  },
  spring: {
    skyTop: [46, 118, 198],
    skyMid: [118, 184, 232],
    skyBot: [252, 222, 206],
    mtFar: [86, 128, 164],
    mtMid: [62, 118, 108],
    groundTop: [82, 162, 102],
    groundBot: [42, 102, 68],
    treeColor: [78, 54, 44],
    foliage: [252, 188, 208],
  },
  summer: {
    skyTop: [14, 96, 196],
    skyMid: [54, 158, 236],
    skyBot: [188, 232, 248],
    mtFar: [48, 118, 128],
    mtMid: [32, 116, 84],
    groundTop: [54, 148, 74],
    groundBot: [24, 86, 48],
    treeColor: [64, 46, 32],
    foliage: [42, 158, 76],
  },
  autumn: {
    skyTop: [58, 42, 86],
    skyMid: [168, 86, 74],
    skyBot: [244, 176, 102],
    mtFar: [104, 66, 74],
    mtMid: [132, 68, 52],
    groundTop: [176, 108, 52],
    groundBot: [96, 52, 30],
    treeColor: [68, 42, 30],
    foliage: [226, 108, 46],
  },
};

// 24절기 커스텀 배경 이미지 자동 탐지 (01_입춘 ~ 24_대한 한글 파일명 우선 + 숫자 폴백)
// - 세로(모바일) 화면: mobile_01_입춘 -> mobile_01 -> 01_입춘 -> 01 순으로 탐색
// - 가로(PC/태블릿 가로) 화면: 01_입춘 -> 01 순으로 탐색
const TERM_24_NAMES = [
  '입춘', '우수', '경칩', '춘분', '청명', '곡우',
  '입하', '소만', '망종', '하지', '소서', '대서',
  '입추', '처서', '백로', '추분', '한로', '상강',
  '입동', '소설', '대설', '동지', '소한', '대한',
];
const TERM_BG_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'];
const termBgResolveCache = new Map(); // `${mode}_${termIdx}` -> Promise<string | null>

function probeImageUrl(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

function resolveTermBackgroundUrl(termIdx, preferMobile = false) {
  if (!Number.isInteger(termIdx) || termIdx < 0 || termIdx > 23) {
    return Promise.resolve(null);
  }
  const cacheKey = `${preferMobile ? 'm' : 'd'}_${termIdx}`;
  if (termBgResolveCache.has(cacheKey)) {
    return termBgResolveCache.get(cacheKey);
  }
  const numStr = String(termIdx + 1).padStart(2, '0');
  const termName = TERM_24_NAMES[termIdx] || '';
  const named = termName ? `${numStr}_${termName}` : numStr;
  const prefixes = preferMobile
    ? [`mobile_${named}`, `mobile_${numStr}`, named, numStr]
    : [named, numStr];

  const promise = (async () => {
    for (const prefix of prefixes) {
      const encoded = encodeURIComponent(prefix);
      for (const ext of TERM_BG_EXTENSIONS) {
        const url = `./backgrounds/${encoded}.${ext}`;
        const ok = await probeImageUrl(url);
        if (ok) return url;
      }
    }
    return null;
  })();
  termBgResolveCache.set(cacheKey, promise);
  return promise;
}

function useTermBackgroundUrl(termIdx, enabled, preferMobile = false) {
  const [bgUrl, setBgUrl] = useState(null);

  useEffect(() => {
    if (!enabled || !Number.isInteger(termIdx) || termIdx < 0 || termIdx > 23) {
      setBgUrl(null);
      return;
    }
    let cancelled = false;
    resolveTermBackgroundUrl(termIdx, preferMobile).then((url) => {
      if (!cancelled) setBgUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [termIdx, enabled, preferMobile]);

  return bgUrl;
}

// 24절기 배경 이미지 크로스페이드 레이어 (캔버스 뒤쪽 z-0)
function TermBackgroundLayer({ bgUrl }) {
  const [slots, setSlots] = useState({ a: null, b: null, active: 'a' });

  useEffect(() => {
    if (!bgUrl) return;
    setSlots((prev) => {
      const currentUrl = prev.active === 'a' ? prev.a : prev.b;
      if (currentUrl === bgUrl) return prev;
      if (prev.active === 'a') {
        return { a: prev.a, b: bgUrl, active: 'b' };
      }
      return { a: bgUrl, b: prev.b, active: 'a' };
    });
  }, [bgUrl]);

  const showA = Boolean(bgUrl && slots.active === 'a' && slots.a);
  const showB = Boolean(bgUrl && slots.active === 'b' && slots.b);

  return (
    <div className="fixed inset-0 z-0 w-full h-full pointer-events-none overflow-hidden bg-[#070b14]">
      {slots.a && (
        <img
          src={slots.a}
          alt=""
          draggable={false}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
            showA ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      {slots.b && (
        <img
          src={slots.b}
          alt=""
          draggable={false}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
            showB ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      {/* HUD 가독성을 위한 은은한 상·하단 비네팅 */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          bgUrl ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(7,11,20,0.34) 0%, rgba(7,11,20,0.04) 28%, rgba(7,11,20,0.06) 70%, rgba(7,11,20,0.42) 100%)',
        }}
      />
    </div>
  );
}

// 디바이스 자동 인식 훅 (화면 너비 + 터치 포인터 감지)
function useDeviceProfile() {
  const getProfile = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const isTouch =
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        'ontouchstart' in window ||
        (navigator && navigator.maxTouchPoints > 0));
    return {
      isMobile: w < 768,
      isPortrait: h > w,
      isTouch: Boolean(isTouch),
      isCompactHeight: h < 740,
    };
  };

  const [profile, setProfile] = useState(getProfile);

  useEffect(() => {
    const onResize = () => setProfile(getProfile());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return profile;
}

function PanoramaCanvas({ climate, age, termIdx = null, hasCustomBg = false, enableDrag = true, onScrubAge }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    target: climate,
    curr: { temp: 15, wind: 10, winter: 0, spring: 1, summer: 0, autumn: 0, chung: 0, bgAlpha: hasCustomBg ? 1 : 0 },
    age: age,
    termIdx: termIdx,
    hasCustomBg: hasCustomBg,
    scrollX: age * 38,
    particles: [],
    stars: [],
    birds: [],
    lightning: 0,
    isDragging: false,
    lastX: 0,
  });

  useEffect(() => {
    stateRef.current.target = climate;
  }, [climate]);

  useEffect(() => {
    stateRef.current.age = age;
  }, [age]);

  useEffect(() => {
    stateRef.current.termIdx = termIdx;
    stateRef.current.hasCustomBg = hasCustomBg;
  }, [termIdx, hasCustomBg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const initEntities = (w, h) => {
      const s = stateRef.current;
      s.stars = Array.from({ length: 110 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.55,
        r: Math.random() * 1.6 + 0.4,
        phase: Math.random() * Math.PI * 2,
      }));
      s.particles = Array.from({ length: 140 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 1.5,
        vy: Math.random() * 1.8 + 0.6,
        size: Math.random() * 4 + 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.08,
      }));
      s.birds = Array.from({ length: 7 }, (_, i) => ({
        x: Math.random() * w,
        y: h * (0.16 + Math.random() * 0.18),
        speed: 0.7 + Math.random() * 0.6,
        wing: i * 0.8,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initEntities(window.innerWidth, window.innerHeight);
    };
    resize();
    window.addEventListener('resize', resize);

    const blendRGB = (key, weights) => {
      const seasons = ['winter', 'spring', 'summer', 'autumn'];
      let r = 0, g = 0, b = 0;
      for (const sn of seasons) {
        const w = weights[sn];
        const col = SEASON_PALETTES[sn][key];
        r += col[0] * w;
        g += col[1] * w;
        b += col[2] * w;
      }
      return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    };

    let t = 0;
    const render = () => {
      t += 0.016;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const s = stateRef.current;
      const tgt = s.target;

      // 계절 가중치 부드러운 보간 (타임랩스 전환 효과)
      const targetWeights = {
        winter: tgt.season === 'winter' ? 1 : 0,
        spring: tgt.season === 'spring' ? 1 : 0,
        summer: tgt.season === 'summer' ? 1 : 0,
        autumn: tgt.season === 'autumn' ? 1 : 0,
      };
      s.curr.winter = lerp(s.curr.winter, targetWeights.winter, 0.04);
      s.curr.spring = lerp(s.curr.spring, targetWeights.spring, 0.04);
      s.curr.summer = lerp(s.curr.summer, targetWeights.summer, 0.04);
      s.curr.autumn = lerp(s.curr.autumn, targetWeights.autumn, 0.04);
      s.curr.temp = lerp(s.curr.temp, tgt.temp, 0.05);
      s.curr.wind = lerp(s.curr.wind, tgt.wind, 0.05);
      s.curr.chung = lerp(s.curr.chung, tgt.chung ? 1 : 0, 0.05);
      s.curr.bgAlpha = lerp(s.curr.bgAlpha, s.hasCustomBg ? 1 : 0, 0.08);
      s.scrollX = lerp(s.scrollX, s.age * 42, 0.08);

      ctx.clearRect(0, 0, w, h);

      const weights = {
        winter: s.curr.winter,
        spring: s.curr.spring,
        summer: s.curr.summer,
        autumn: s.curr.autumn,
      };
      const sumW = weights.winter + weights.spring + weights.summer + weights.autumn || 1;
      Object.keys(weights).forEach((k) => (weights[k] /= sumW));

      const windForce = s.curr.wind * 0.035;
      const proceduralAlpha = Math.max(0, 1 - s.curr.bgAlpha);

      // 커스텀 24절기 배경 이미지가 없을 때만 기본 2D 파노라마 풍경(1~9) 렌더링
      if (proceduralAlpha > 0.015) {
        ctx.save();
        ctx.globalAlpha = proceduralAlpha;

      // 1. 하늘 그라데이션
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
      skyGrad.addColorStop(0, blendRGB('skyTop', weights));
      skyGrad.addColorStop(0.55, blendRGB('skyMid', weights));
      skyGrad.addColorStop(1, blendRGB('skyBot', weights));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. 겨울 밤하늘 별 & 오로라
      if (weights.winter > 0.15) {
        ctx.save();
        for (const st of s.stars) {
          const alpha = weights.winter * (0.4 + 0.6 * Math.sin(t * 2 + st.phase));
          ctx.fillStyle = `rgba(235, 248, 255, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // 오로라 리본
        for (let band = 0; band < 2; band++) {
          ctx.beginPath();
          const baseY = h * (0.18 + band * 0.08);
          for (let x = 0; x <= w; x += 24) {
            const y = baseY + Math.sin(x * 0.005 + t * 0.7 + band * 2) * 28 + Math.cos(x * 0.012 - t * 0.5) * 14;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineTo(w, baseY + 110);
          ctx.lineTo(0, baseY + 110);
          ctx.closePath();
          const aurGrad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 110);
          aurGrad.addColorStop(0, `rgba(56, 232, 188, ${(0.24 * weights.winter).toFixed(3)})`);
          aurGrad.addColorStop(0.5, `rgba(96, 165, 250, ${(0.16 * weights.winter).toFixed(3)})`);
          aurGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = aurGrad;
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. 태양 / 달 & 빛내림(God Rays)
      const sunX = w * 0.76 - (s.scrollX % 200) * 0.1;
      const sunY = h * (0.2 + weights.winter * 0.06 + weights.autumn * 0.14);
      if (weights.summer > 0.15 || weights.spring > 0.15 || weights.autumn > 0.15) {
        const sunPower = Math.max(weights.summer, weights.spring * 0.8, weights.autumn * 0.85);
        const sunRadius = 36 + weights.summer * 22;
        const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, sunRadius * 5.2);
        glow.addColorStop(0, `rgba(255, 250, 224, ${(0.95 * sunPower).toFixed(2)})`);
        glow.addColorStop(0.25, `rgba(255, 210, 128, ${(0.45 * sunPower).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius * 5.2, 0, Math.PI * 2);
        ctx.fill();

        // 봄·여름 대각선 빛내림
        if (weights.spring + weights.summer > 0.25) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let r = 0; r < 4; r++) {
            const rayGrad = ctx.createLinearGradient(sunX, sunY, sunX - 240 - r * 110, h * 0.85);
            rayGrad.addColorStop(0, `rgba(255, 248, 214, ${(0.14 * (weights.spring + weights.summer)).toFixed(3)})`);
            rayGrad.addColorStop(1, 'rgba(255, 248, 214, 0)');
            ctx.fillStyle = rayGrad;
            ctx.beginPath();
            ctx.moveTo(sunX - 10, sunY);
            ctx.lineTo(sunX + 20, sunY);
            ctx.lineTo(sunX - 180 - r * 120, h * 0.9);
            ctx.lineTo(sunX - 280 - r * 120, h * 0.9);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 4. 원경 · 중경 산맥 (패럴랙스 스크롤)
      const drawMountains = (speed, baseH, amp, freq, color, snowCap) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 14) {
          const wx = x + s.scrollX * speed;
          const y =
            h * baseH -
            Math.sin(wx * freq) * amp -
            Math.cos(wx * freq * 2.1) * (amp * 0.42) -
            Math.sin(wx * freq * 0.45) * (amp * 0.55);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        if (snowCap > 0.25) {
          ctx.strokeStyle = `rgba(236, 246, 255, ${(0.55 * snowCap).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      };

      drawMountains(0.18, 0.62, 68, 0.0032, blendRGB('mtFar', weights), weights.winter);
      drawMountains(0.38, 0.7, 52, 0.0048, blendRGB('mtMid', weights), weights.winter * 0.7);

      // 5. 겨울 결빙 호수 / 여름 아지랑이 수면
      const horizonY = h * 0.73;
      const lakeGrad = ctx.createLinearGradient(0, horizonY, 0, h * 0.84);
      if (weights.winter > 0.4) {
        lakeGrad.addColorStop(0, `rgba(146, 198, 238, ${(0.55 * weights.winter).toFixed(2)})`);
        lakeGrad.addColorStop(1, `rgba(210, 234, 252, ${(0.75 * weights.winter).toFixed(2)})`);
      } else {
        lakeGrad.addColorStop(0, 'rgba(56, 128, 176, 0.25)');
        lakeGrad.addColorStop(1, 'rgba(30, 82, 124, 0.15)');
      }
      ctx.fillStyle = lakeGrad;
      ctx.fillRect(0, horizonY, w, h * 0.12);

      // 6. 전경 대지 (언덕)
      const groundGrad = ctx.createLinearGradient(0, h * 0.74, 0, h);
      groundGrad.addColorStop(0, blendRGB('groundTop', weights));
      groundGrad.addColorStop(1, blendRGB('groundBot', weights));
      ctx.beginPath();
      ctx.moveTo(0, h);
      const groundYAt = (x) => {
        const wx = x + s.scrollX * 0.85;
        return h * 0.79 + Math.sin(wx * 0.0055) * 18 + Math.cos(wx * 0.011) * 8;
      };
      for (let x = 0; x <= w; x += 12) {
        ctx.lineTo(x, groundYAt(x));
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = groundGrad;
      ctx.fill();

      // 7. 바람에 흔들리는 나무들
      const treeSpacing = 210;
      const startTree = Math.floor((s.scrollX * 0.85 - 200) / treeSpacing);
      const endTree = startTree + Math.ceil(w / treeSpacing) + 3;
      const trunkColor = blendRGB('treeColor', weights);
      const leafColor = blendRGB('foliage', weights);

      for (let i = startTree; i <= endTree; i++) {
        const worldX = i * treeSpacing;
        const sx = worldX - s.scrollX * 0.85;
        if (sx < -80 || sx > w + 80) continue;
        const sy = groundYAt(sx) + 4;
        const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const treeH = 54 + seed * 42;
        const sway = Math.sin(t * (1.8 + windForce * 0.8) + i) * (4 + windForce * 16);

        ctx.strokeStyle = trunkColor;
        ctx.lineWidth = 4 + seed * 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sway * 0.4, sy - treeH * 0.5, sx + sway, sy - treeH);
        ctx.stroke();

        // 수관 (잎/꽃/눈)
        ctx.fillStyle = leafColor;
        ctx.beginPath();
        ctx.arc(sx + sway, sy - treeH, 20 + seed * 14, 0, Math.PI * 2);
        ctx.arc(sx + sway - 14, sy - treeH + 8, 14 + seed * 8, 0, Math.PI * 2);
        ctx.arc(sx + sway + 14, sy - treeH + 6, 15 + seed * 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. 여행자 캐릭터 (화면 중앙 약간 왼쪽)
      const charX = w * 0.42;
      const charY = groundYAt(charX);
      const walkBob = Math.abs(Math.sin(s.scrollX * 0.08 + t * 2.5)) * 3;
      const cloakSway = 10 + windForce * 18 + Math.sin(t * 5) * 4;

      // 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(charX, charY + 2, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 망토
      ctx.fillStyle = weights.winter > 0.4 ? '#1e293b' : '#334155';
      ctx.beginPath();
      ctx.moveTo(charX - 4, charY - 34 - walkBob);
      ctx.lineTo(charX + 6, charY - 34 - walkBob);
      ctx.quadraticCurveTo(charX - cloakSway * 0.6, charY - 14 - walkBob, charX - cloakSway, charY - 4 - walkBob);
      ctx.lineTo(charX + 8, charY - 4 - walkBob);
      ctx.closePath();
      ctx.fill();

      // 머리
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(charX + 1, charY - 40 - walkBob, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // 겨울 등불 & 하얀 입김
      if (weights.winter > 0.3) {
        const lx = charX + 12;
        const ly = charY - 22 - walkBob;
        const lanternGlow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 48);
        lanternGlow.addColorStop(0, `rgba(255, 220, 120, ${(0.9 * weights.winter).toFixed(2)})`);
        lanternGlow.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = lanternGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 48, 0, Math.PI * 2);
        ctx.fill();

        // 입김
        const puffPhase = (t * 0.8) % 1;
        ctx.fillStyle = `rgba(240, 249, 255, ${((1 - puffPhase) * 0.45 * weights.winter).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(charX + 8 + puffPhase * 18, charY - 39 - puffPhase * 10 - walkBob, 3 + puffPhase * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. 봄 새 떼
      if (weights.spring > 0.3) {
        ctx.strokeStyle = `rgba(30, 41, 59, ${(0.65 * weights.spring).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        for (const b of s.birds) {
          b.x += b.speed;
          if (b.x > w + 20) b.x = -20;
          const flap = Math.sin(t * 7 + b.wing) * 5;
          ctx.beginPath();
          ctx.moveTo(b.x - 7, b.y + flap);
          ctx.quadraticCurveTo(b.x - 3, b.y - 4, b.x, b.y);
          ctx.quadraticCurveTo(b.x + 3, b.y - 4, b.x + 7, b.y + flap);
          ctx.stroke();
        }
      }

        ctx.restore();
      }

      // 10. 날씨 파티클 (눈 / 봄비 / 벚꽃잎 / 낙엽 / 여름 빛가루 — 커스텀 배경 위에도 투명 오버레이)
      const isRainTerm = s.hasCustomBg && (s.termIdx === 1 || s.termIdx === 5 || s.termIdx === 10); // 우수·곡우·소서
      const isIpchunCold = s.hasCustomBg && s.termIdx === 0; // 입춘: 겨울 여운의 잔눈/서리
      const particleOpacityScale = s.hasCustomBg ? 0.68 : 1.0;

      for (const p of s.particles) {
        if (isRainTerm) {
          p.x += -1.2 - windForce * 2.2;
          p.y += p.vy * 4.2 + 5.5;
        } else {
          p.x += p.vx - windForce * 3.8;
          p.y += p.vy + (weights.winter > 0.4 || isIpchunCold ? 0.45 : 0.2);
        }
        p.rot += p.vrot;
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y > h + 20) {
          p.y = -20;
          p.x = Math.random() * w;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        if (isRainTerm) {
          ctx.strokeStyle = `rgba(220, 236, 248, ${(0.42 * particleOpacityScale).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-2.5 - windForce * 1.5, 11 + p.size * 1.8);
          ctx.stroke();
        } else if (isIpchunCold) {
          ctx.fillStyle = `rgba(232, 244, 255, ${(0.62 * particleOpacityScale).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.rotate(p.rot);
          if (weights.winter >= 0.35) {
            ctx.fillStyle = `rgba(240, 248, 255, ${(0.85 * weights.winter * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else if (weights.spring >= 0.35) {
            ctx.fillStyle = `rgba(255, 200, 220, ${(0.85 * weights.spring * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 0.9, p.size * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (weights.autumn >= 0.35) {
            ctx.fillStyle = `rgba(234, 118, 42, ${(0.85 * weights.autumn * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // 여름 반짝이는 빛가루
            ctx.fillStyle = `rgba(255, 248, 190, ${(0.45 * weights.summer * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 11. 강풍 바람결 & 충(沖) 번개 효과
      if (s.curr.wind > 18) {
        const alpha = Math.min(0.45, (s.curr.wind - 16) / 60);
        ctx.strokeStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 6; i++) {
          const wy = ((i * 137 + t * 40) % (h * 0.75)) + 40;
          const wx = w - (((t * 480 + i * 260) % (w + 300)) - 150);
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx - 60, wy - 10, wx - 130, wy + 4);
          ctx.stroke();
        }
      }

      if (s.curr.chung > 0.45) {
        if (Math.random() < 0.012) s.lightning = 1;
        if (s.lightning > 0.02) {
          ctx.fillStyle = `rgba(224, 242, 254, ${(s.lightning * 0.32).toFixed(2)})`;
          ctx.fillRect(0, 0, w, h);
          s.lightning *= 0.84;
        }
      }

      // 12. 겨울 화면 가장자리 서리 비네팅 / 여름 열기 틴트
      if (weights.winter > 0.35) {
        const frost = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
        frost.addColorStop(0, 'rgba(200, 230, 255, 0)');
        frost.addColorStop(1, `rgba(186, 224, 255, ${(0.28 * weights.winter).toFixed(2)})`);
        ctx.fillStyle = frost;
        ctx.fillRect(0, 0, w, h);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // 캔버스 드래그로 나이(파노라마) 스크롤 (PC 마우스 전용, 모바일 터치 오작동 방지)
  const handlePointerDown = (e) => {
    if (!enableDrag) return;
    stateRef.current.isDragging = true;
    stateRef.current.lastX = e.clientX;
  };
  const handlePointerMove = (e) => {
    if (!enableDrag || !stateRef.current.isDragging) return;
    const dx = e.clientX - stateRef.current.lastX;
    stateRef.current.lastX = e.clientX;
    onScrubAge(-dx * 0.06);
  };
  const handlePointerUp = () => {
    stateRef.current.isDragging = false;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`fixed inset-0 z-10 w-full h-full ${
        enableDrag ? 'cursor-grab active:cursor-grabbing touch-none' : 'pointer-events-none'
      }`}
    />
  );
}

// ============================================================================
// 4. Web Audio 자연음 합성기 (바람/환경음)
// ============================================================================
function useAmbientSound(enabled, windSpeed) {
  const ctxRef = useRef(null);
  const filterRef = useRef(null);
  const gainRef = useRef(null);

  useEffect(() => {
    if (enabled) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioCtx();
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 320;
        filter.Q.value = 1.4;

        const gain = audioCtx.createGain();
        gain.gain.value = 0.06;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start();

        ctxRef.current = audioCtx;
        filterRef.current = filter;
        gainRef.current = gain;
      } catch (e) {
        console.warn('Web Audio 미지원:', e);
      }
    } else if (ctxRef.current) {
      ctxRef.current.close();
      ctxRef.current = null;
    }
    return () => {
      if (ctxRef.current) {
        ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, [enabled]);

  useEffect(() => {
    if (filterRef.current && gainRef.current) {
      filterRef.current.frequency.value = 220 + windSpeed * 12;
      gainRef.current.gain.value = Math.min(0.16, 0.03 + windSpeed * 0.0025);
    }
  }, [windSpeed]);
}

// ============================================================================
// 5. 서브 UI 컴포넌트: 기둥 배지, 인물 입력 모달, 인물 불러오기 모달, 명식 상세 모달, 24절기 해설 모달
// ============================================================================
function PillarMiniCard({ label, pillar }) {
  if (!pillar) {
    return (
      <div className="flex flex-col items-center px-2 py-1 rounded-lg bg-slate-900/50 border border-white/10 min-w-[44px]">
        <span className="text-[10px] text-slate-400">{label}</span>
        <span className="text-xs font-bold text-slate-500 mt-0.5">미상</span>
      </div>
    );
  }
  const sStyle = ELEMENT_STYLE[pillar.stemEl];
  const bStyle = ELEMENT_STYLE[pillar.branchEl];
  return (
    <div className="flex flex-col items-center px-1.5 py-1 rounded-lg bg-slate-900/60 border border-white/15 min-w-[44px]">
      <span className="text-[9px] text-slate-400 mb-0.5">{label}</span>
      <div className={`w-7 h-6 flex items-center justify-center rounded text-xs font-bold border ${sStyle.bg} ${sStyle.border} ${sStyle.text}`}>
        {pillar.stemChar}
      </div>
      <div className={`w-7 h-6 flex items-center justify-center rounded text-xs font-bold border mt-0.5 ${bStyle.bg} ${bStyle.border} ${bStyle.text}`}>
        {pillar.branchChar}
      </div>
    </div>
  );
}

function PersonFormModal({ initialPerson, onSave, onClose }) {
  const [form, setForm] = useState(
    initialPerson || {
      id: '',
      name: '',
      birthDate: '1990-05-15',
      birthTime: '09:30',
      gender: 'M',
      adjust30min: true,
      useYajasi: false,
      unknownTime: false,
      memo: '',
    }
  );

  const previewSaju = useMemo(() => SajuEngine.calculate(form), [form]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      alert('이름(또는 별칭)을 입력해 주세요.');
      return;
    }
    onSave({
      ...form,
      id: form.id || `person-${Date.now()}`,
      name: form.name.trim(),
      createdAt: form.createdAt || new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-base font-bold text-white">
            {initialPerson ? '✏️ 인물 정보 수정' : '➕ 새 사람 입력 / 8자 계산'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80dvh] overflow-y-auto scroll-touch-y">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">이름 / 별칭</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="예: 홍길동"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">성별 (대운 순·역행)</label>
              <div className="grid grid-cols-2 gap-2">
                {['M', 'F'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setForm({ ...form, gender: g })}
                    className={`py-2 rounded-lg text-xs font-bold border transition ${
                      form.gender === g
                        ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                        : 'bg-slate-800 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {g === 'M' ? '남성 (男)' : '여성 (女)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">양력 생년월일</label>
              <input
                type="date"
                min="1900-01-01"
                max="2100-12-31"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">출생 시각 (24시간제 00~23시)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  disabled={form.unknownTime}
                  value={(form.birthTime || '09:30').split(':')[0] || '09'}
                  onChange={(e) => {
                    const mm = (form.birthTime || '09:30').split(':')[1] || '00';
                    setForm({ ...form, birthTime: `${e.target.value}:${mm}` });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white disabled:opacity-40 focus:outline-none focus:border-sky-400"
                >
                  {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => (
                    <option key={h} value={h}>{h}시</option>
                  ))}
                </select>
                <select
                  disabled={form.unknownTime}
                  value={(form.birthTime || '09:30').split(':')[1] || '00'}
                  onChange={(e) => {
                    const hh = (form.birthTime || '09:30').split(':')[0] || '09';
                    setForm({ ...form, birthTime: `${hh}:${e.target.value}` });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white disabled:opacity-40 focus:outline-none focus:border-sky-400"
                >
                  {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => (
                    <option key={m} value={m}>{m}분</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-300 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.adjust30min}
                onChange={(e) => setForm({ ...form, adjust30min: e.target.checked })}
                className="accent-sky-400"
              />
              진태양시 보정 (-30분)
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.useYajasi}
                onChange={(e) => setForm({ ...form, useYajasi: e.target.checked })}
                className="accent-sky-400"
              />
              야자시 적용
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.unknownTime}
                onChange={(e) => setForm({ ...form, unknownTime: e.target.checked })}
                className="accent-sky-400"
              />
              출생 시간 모름
            </label>
          </div>

          {/* 실시간 8자 미리보기 */}
          {previewSaju && (
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>실시간 8자 미리보기 (절기: {previewSaju.termName})</span>
                <span className="text-sky-300">
                  {previewSaju.isForward ? '대운 순행' : '대운 역행'} · {previewSaju.daeunStartAge}대운
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['시주', previewSaju.pillars.hour],
                  ['일주', previewSaju.pillars.day],
                  ['월주', previewSaju.pillars.month],
                  ['년주', previewSaju.pillars.year],
                ].map(([title, p]) => (
                  <div key={title} className="p-2 rounded-lg bg-slate-900 border border-white/10">
                    <div className="text-[10px] text-slate-400">{title}</div>
                    {p ? (
                      <>
                        <div className={`text-sm font-black mt-1 ${ELEMENT_STYLE[p.stemEl].text}`}>
                          {p.stemChar}({p.stemHanja})
                        </div>
                        <div className="text-[10px] text-slate-400">{p.stemSipsin}</div>
                        <div className={`text-sm font-black mt-1 ${ELEMENT_STYLE[p.branchEl].text}`}>
                          {p.branchChar}({p.branchHanja})
                        </div>
                        <div className="text-[10px] text-slate-400">{p.branchSipsin}</div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 py-4">시간 미상</div>
                    )}
                  </div>
                ))}
              </div>

              {previewSaju.startPoint?.candidates?.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5 text-[11px]">
                  <div className="text-slate-400">
                    기산점 1차 후보 <span className="text-slate-500">({previewSaju.startPoint.reason})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {previewSaju.startPoint.candidates.map((c) => (
                      <div key={c.key} className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sky-300">
                            {c.label}: {c.text}년({c.hanja})
                          </span>
                          <span className="text-[10px] text-slate-400">t₀ {c.t0}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="text-slate-500">이전</span>
                          {c.years.before.map((y) => (
                            <span key={y.year} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              {y.year}({y.ageDiff})
                            </span>
                          ))}
                          <span className="text-slate-500 ml-1">이후</span>
                          {c.years.after.map((y) => (
                            <span key={y.year} className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 font-semibold">
                              {y.year}({y.ageDiff}세)
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1">연구 메모 (임상 특징 등)</label>
            <textarea
              rows={2}
              value={form.memo}
              onChange={(e) => setForm({ ...form, memo: e.target.value })}
              placeholder="선택 사항: 주요 특징이나 기록해 둘 내용"
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300 hover:bg-slate-700"
            >
              취소
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-bold text-slate-950"
            >
              저장 후 파노라마 보기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LoadPeopleModal({ people, activeId, onSelect, onEdit, onDelete, onImport, onClose }) {
  const [query, setQuery] = useState('');
  const fileInputRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.birthDate.includes(q) ||
        (p.memo || '').toLowerCase().includes(q)
    );
  }, [people, query]);

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(people, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fate_panorama_db_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed)) throw new Error('형식 오류');
        onImport(parsed);
        alert(`${parsed.length}명의 인물 데이터를 불러왔습니다.`);
      } catch {
        alert('올바른 JSON 백업 파일이 아닙니다.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-base font-bold text-white">📂 인물 저장소 ({people.length}명)</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="p-4 border-b border-white/10 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름, 생년월일, 메모 검색..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button
            onClick={handleExportJSON}
            className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs hover:bg-emerald-500/30"
          >
            ⬇ JSON 백업
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs hover:bg-amber-500/30"
          >
            ⬆ JSON 복원
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="p-4 overflow-y-auto scroll-touch-y space-y-2.5 flex-1 min-h-0">
          {filtered.map((p) => {
            const s = SajuEngine.calculate(p);
            const isActive = p.id === activeId;
            return (
              <div
                key={p.id}
                className={`p-3.5 rounded-xl border transition flex flex-wrap items-center justify-between gap-3 ${
                  isActive
                    ? 'bg-sky-500/15 border-sky-400/60'
                    : 'bg-slate-800/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                      {p.gender === 'M' ? '남' : '여'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {p.birthDate} {p.unknownTime ? '(시간미상)' : p.birthTime}
                    </span>
                  </div>
                  {s && (
                    <div className="text-xs text-sky-300 mt-1 font-medium">
                      {s.pillars.year.stemChar}{s.pillars.year.branchChar}년 ·{' '}
                      {s.pillars.month.stemChar}{s.pillars.month.branchChar}월 ·{' '}
                      <span className="text-amber-300 font-bold">
                        {s.pillars.day.stemChar}{s.pillars.day.branchChar}일
                      </span>
                      {s.pillars.hour ? ` · ${s.pillars.hour.stemChar}${s.pillars.hour.branchChar}시` : ''}
                    </div>
                  )}
                  {p.memo && <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{p.memo}</p>}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      onSelect(p.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                  >
                    불러오기
                  </button>
                  <button
                    onClick={() => onEdit(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200"
                  >
                    수정
                  </button>
                  <button
                    onClick={() => {
                      if (people.length <= 1) {
                        alert('최소 1명의 인물은 남아 있어야 합니다.');
                        return;
                      }
                      if (confirm(`'${p.name}' 데이터를 삭제할까요?`)) onDelete(p.id);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-xs text-rose-300"
                  >
                    삭제
                  </button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="text-center text-xs text-slate-400 py-10">검색 결과가 없습니다.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailModal({ person, saju, currentAge, selectedCandidateIdx, activeAnchorDate, onSelectCandidate, onSelectAnchorYear, onJumpAge, onClose }) {
  if (!person || !saju) return null;
  const totalEl = saju.elCounts.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white">📊 {person.name} — 명식 및 대운 상세</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              양력 {person.birthDate} {person.unknownTime ? '시간 미상' : person.birthTime} ·{' '}
              {person.gender === 'M' ? '남성' : '여성'} · 절기 {saju.termName} ·{' '}
              {saju.isForward ? '순행' : '역행'} ({saju.daeunStartAge}대운)
            </p>
            <p className="text-[11px] text-sky-300/90 mt-1">
              기산점 t₀: <b>{saju.startPoint?.t0 ?? saju.naturalStartPhase}</b> / 주기 {saju.startPoint?.period ?? 60}년 ·{' '}
              {saju.startPoint?.modeLabel || '임시 공식'} ({saju.startPoint?.reason || ''})
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="p-5 overflow-y-auto scroll-touch-y space-y-5 flex-1 min-h-0">
          {/* 4주 8자 상세 */}
          <div className="grid grid-cols-4 gap-2.5 text-center">
            {[
              ['시주 (時)', saju.pillars.hour],
              ['일주 (日·나)', saju.pillars.day],
              ['월주 (月·계절)', saju.pillars.month],
              ['년주 (年·뿌리)', saju.pillars.year],
            ].map(([label, p]) => (
              <div key={label} className="p-3 rounded-xl bg-slate-950/70 border border-white/10">
                <div className="text-[11px] text-slate-400 mb-2">{label}</div>
                {p ? (
                  <>
                    <div className="text-[11px] text-slate-300 mb-1">{p.stemSipsin}</div>
                    <div className={`py-2 rounded-lg border font-black text-xl ${ELEMENT_STYLE[p.stemEl].bg} ${ELEMENT_STYLE[p.stemEl].border} ${ELEMENT_STYLE[p.stemEl].text}`}>
                      {p.stemChar} <span className="text-sm font-medium opacity-80">{p.stemHanja}</span>
                    </div>
                    <div className={`py-2 rounded-lg border font-black text-xl mt-1.5 ${ELEMENT_STYLE[p.branchEl].bg} ${ELEMENT_STYLE[p.branchEl].border} ${ELEMENT_STYLE[p.branchEl].text}`}>
                      {p.branchChar} <span className="text-sm font-medium opacity-80">{p.branchHanja}</span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-1">{p.branchSipsin}</div>
                  </>
                ) : (
                  <div className="py-10 text-xs text-slate-500">미상</div>
                )}
              </div>
            ))}
          </div>

          {/* 기산점 1차 후보 (일간 + 월지 · 이전 1개 / 이후 2개) */}
          {saju.startPoint?.candidates?.length > 0 && (
            <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  🧭 자연순환 기산점 1차 후보 (출생 {saju.birthYear}년 기준 · 이전 1개 / 이후 2개)
                </span>
                <span className="text-[11px] text-slate-400">
                  연도 클릭 시 해당 해 입춘으로 설정 · 이동
                </span>
              </div>
              <div className="text-[11px] text-sky-300/90 bg-slate-900/80 px-3 py-2 rounded-lg border border-white/5">
                {saju.startPoint.reason}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {saju.startPoint.candidates.map((c) => {
                  const isSelected = c.index === selectedCandidateIdx;
                  return (
                    <div
                      key={c.key}
                      className={`p-3 rounded-xl border transition ${
                        isSelected
                          ? 'bg-sky-500/15 border-sky-400/70 ring-1 ring-sky-400/40'
                          : 'bg-slate-900/80 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] text-slate-400">{c.label}</div>
                          <div className="text-base font-black text-white mt-0.5">
                            {c.text}년 <span className="text-xs font-medium text-slate-300">({c.hanja})</span>
                          </div>
                        </div>
                        <button
                          onClick={() => onSelectCandidate(c.index)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            isSelected
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          {isSelected ? '적용 중' : '이 후보 적용'}
                        </button>
                      </div>

                      <div className="mt-2.5 space-y-1.5 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] text-slate-400 min-w-[46px]">이전(1)</span>
                          {c.years.before.map((y) => {
                            const isAnchor = activeAnchorDate && activeAnchorDate.startsWith(String(y.year) + '-');
                            return (
                              <button
                                key={y.year}
                                type="button"
                                onClick={() => {
                                  onSelectAnchorYear(c.index, y.year);
                                  onClose();
                                }}
                                title={`${y.year}년 입춘을 기준 시간점으로 설정`}
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                                  isAnchor
                                    ? 'bg-emerald-400 text-slate-950 border-emerald-200 ring-1 ring-emerald-200'
                                    : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
                                }`}
                              >
                                {y.year}년 ({y.ageDiff}년)
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] text-sky-300 min-w-[46px]">이후(2)</span>
                          {c.years.after.map((y) => {
                            const isAnchor = activeAnchorDate && activeAnchorDate.startsWith(String(y.year) + '-');
                            return (
                              <button
                                key={y.year}
                                type="button"
                                onClick={() => {
                                  onSelectAnchorYear(c.index, y.year);
                                  onClose();
                                }}
                                title={`${y.year}년 입춘을 기준 시간점으로 설정하고 이동`}
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-bold transition cursor-pointer ${
                                  isAnchor
                                    ? 'bg-emerald-400 text-slate-950 border-emerald-200 ring-1 ring-emerald-200'
                                    : 'bg-sky-500/20 border-sky-400/50 text-sky-100 hover:bg-sky-400 hover:text-slate-950'
                                }`}
                              >
                                {y.year}년 ({y.ageDiff}세)
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="mt-2 text-[10px] text-slate-400">
                        출생 시 초기 위상 t₀ = <b>{c.t0}</b> · 60갑자 #{c.idx60 + 1}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 오행 분포 바 */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10">
            <div className="text-xs font-bold text-slate-200 mb-3">오행 밸런스 분포</div>
            <div className="grid grid-cols-5 gap-2">
              {ELEMENTS.map((el, idx) => {
                const count = saju.elCounts[idx];
                const pct = Math.round((count / totalEl) * 100);
                return (
                  <div key={el} className="flex flex-col items-center">
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mb-1.5">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: ELEMENT_STYLE[idx].hex }}
                      />
                    </div>
                    <span className={`text-xs font-bold ${ELEMENT_STYLE[idx].text}`}>
                      {el}({ELEMENT_HANJA[idx]})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {count}개 ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 10년 대운표 (클릭 시 해당 나이 이동) */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-200">10년 대운 흐름 (클릭하면 해당 나이로 이동)</span>
              <span className="text-[11px] text-slate-400">현재 {Math.round(currentAge)}세</span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {saju.daeunList.map((d) => {
                const isCurrent = currentAge >= d.startAge && currentAge <= d.endAge;
                return (
                  <button
                    key={d.index}
                    onClick={() => {
                      onJumpAge(d.startAge);
                      onClose();
                    }}
                    className={`p-2 rounded-lg border text-center transition ${
                      isCurrent
                        ? 'bg-sky-500/25 border-sky-400 ring-1 ring-sky-400'
                        : 'bg-slate-900 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">{d.startAge}세</div>
                    <div className={`text-sm font-black mt-0.5 ${ELEMENT_STYLE[d.stemEl].text}`}>
                      {d.text[0]}
                    </div>
                    <div className={`text-sm font-black ${ELEMENT_STYLE[d.branchEl].text}`}>
                      {d.text[1]}
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">{d.stemSipsin}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SolarTermGuideModal({
  guideData,
  loadError,
  initialTermIdx,
  activeTermIdx,
  onJumpTerm,
  onClose,
}) {
  const safeInitial = Number.isInteger(initialTermIdx) ? initialTermIdx : 0;
  const [selectedIdx, setSelectedIdx] = useState(safeInitial);
  const [activeTab, setActiveTab] = useState('detail'); // 'detail' | 'overview'

  useEffect(() => {
    setSelectedIdx(Number.isInteger(initialTermIdx) ? initialTermIdx : 0);
  }, [initialTermIdx]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (activeTab === 'detail' && e.key === 'ArrowLeft') {
        setSelectedIdx((i) => (i + 23) % 24);
      }
      if (activeTab === 'detail' && e.key === 'ArrowRight') {
        setSelectedIdx((i) => (i + 1) % 24);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  const terms = guideData?.terms || [];
  const overview = guideData?.meta?.overview || null;
  const term = terms[selectedIdx] || null;
  const seasonStyle =
    TERM24_SEASON_STYLE[term?.season] || TERM24_SEASON_STYLE.spring;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
      >
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white truncate">
              📖 {guideData?.meta?.title || '24절기 자연순환운명학 해설'}
            </h2>
            <div className="flex items-center gap-1 ml-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('detail')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  activeTab === 'detail'
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                절기별 해설
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  activeTab === 'overview'
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                순환 구조
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white text-lg px-1"
          >
            ✕
          </button>
        </div>

        {/* 로딩 / 에러 처리 */}
        {!guideData ? (
          <div className="p-8 text-center text-xs text-slate-300">
            {loadError ? (
              <div className="space-y-2">
                <div className="text-rose-300 font-bold">
                  solar_terms_24.json 파일을 불러오지 못했습니다.
                </div>
                <p className="text-slate-400">
                  index.html과 같은 폴더에 <code>solar_terms_24.json</code>을 두고 로컬 서버(또는 배포 환경)에서 열어주세요.
                </p>
              </div>
            ) : (
              '24절기 해설 데이터를 불러오는 중...'
            )}
          </div>
        ) : activeTab === 'overview' && overview ? (
          /* 탭 2: 60년·360년 순환 구조 개요 */
          <div className="p-5 overflow-y-auto scroll-touch-y space-y-4 flex-1 min-h-0 text-xs text-slate-200">
            <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
              <div className="text-xs font-bold text-sky-300">다층 순환 원리</div>
              <p className="leading-relaxed text-slate-300">{overview.multiLayerCycle}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/25 space-y-1.5">
                <div className="font-bold text-emerald-300">정신의 계절 (봄·여름)</div>
                <p className="text-slate-300 leading-relaxed">{overview.halfCycleSplit?.springSummer}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/25 space-y-1.5">
                <div className="font-bold text-amber-300">물질의 계절 (가을·겨울)</div>
                <p className="text-slate-300 leading-relaxed">{overview.halfCycleSplit?.autumnWinter}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-sky-950/30 border border-sky-500/25 space-y-1">
                <div className="font-bold text-sky-300">호운(好運) 30년</div>
                <p className="text-slate-200">{overview.halfCycleSplit?.goodLuck30Years}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10 space-y-1">
                <div className="font-bold text-slate-300">비운(非運)·침잠 30년</div>
                <p className="text-slate-300">{overview.halfCycleSplit?.quiet30Years}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5">
              <div className="font-bold text-white">4대 축 (입춘 · 입하 · 입추 · 입동)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {overview.fourAxes?.map((ax) => (
                  <div key={ax.term} className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                    <div className="font-bold text-sky-300">
                      {ax.term}({ax.hanja}) · +{ax.offsetYears}년
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{ax.role}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                <div className="font-bold text-white">주요 대칭 및 극점 (Pivot Point)</div>
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  {overview.pivotPoints?.map((p) => (
                    <li key={p.axis}>
                      <b className="text-slate-100">{p.axis}:</b> {p.pair}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                <div className="font-bold text-white">생산·성장 4단계</div>
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  {overview.productionStages?.map((st) => (
                    <li key={st.stage}>
                      <b className="text-amber-300">{st.stage}:</b> {st.range}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          /* 탭 1: 24절기 개별 해설 */
          <>
            {/* 상단 24절기 빠른 선택 바 */}
            <div className="px-4 py-2.5 border-b border-white/10 bg-slate-950/60 space-y-1.5">
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                {terms.map((t) => {
                  const st = TERM24_SEASON_STYLE[t.season] || TERM24_SEASON_STYLE.spring;
                  const isSel = t.idx === selectedIdx;
                  const isCurrent = t.idx === activeTermIdx;
                  return (
                    <button
                      key={t.idx}
                      type="button"
                      onClick={() => setSelectedIdx(t.idx)}
                      className={`relative py-1 px-1 rounded-md border text-[10px] font-bold transition cursor-pointer ${
                        isSel ? st.active : st.idle
                      }`}
                    >
                      {t.name}
                      {isCurrent && (
                        <span
                          title="현재 파노라마 위치"
                          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-white ring-1 ring-slate-950"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 본문 스크롤 영역 */}
            {term && (
              <div className="p-5 overflow-y-auto scroll-touch-y space-y-4 flex-1 min-h-0">
                {/* 절기 타이틀 카드 */}
                <div className="p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${seasonStyle.badge}`}>
                        {term.seasonKo} · {term.order}/24
                      </span>
                      <h3 className="text-lg sm:text-xl font-black text-white">
                        {term.name} <span className="text-sm font-semibold text-slate-300">({term.hanja})</span>
                      </h3>
                      <span className="text-xs text-slate-400">
                        +{term.offsetYears}년 · {term.approxDate}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedIdx((i) => (i + 23) % 24)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                        title="이전 절기 (←)"
                      >
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIdx((i) => (i + 1) % 24)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                        title="다음 절기 (→)"
                      >
                        ▶
                      </button>
                      {onJumpTerm && selectedIdx !== activeTermIdx && (
                        <button
                          type="button"
                          onClick={() => {
                            onJumpTerm(selectedIdx);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                        >
                          이 절기로 이동
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-sky-200 leading-relaxed">
                    {term.oneLineSummary}
                  </p>

                  {/* 배지 & 키워드 */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {term.isGoodLuck && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold">
                        ✨ 호운(好運) 30년 구간
                      </span>
                    )}
                    {term.noblePerson && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/50 text-violet-200 text-[10px] font-bold">
                        🌟 {term.noblePerson}
                      </span>
                    )}
                    {term.keywords?.map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-white/10 text-slate-300 text-[10px]"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 섹션 1: 자연순환 핵심 포인트 (spedy77) */}
                {term.spedy77?.points?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                    <div className="text-xs font-bold text-emerald-300">🌱 60년 순환 핵심 포인트</div>
                    <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-disc pl-4">
                      {term.spedy77.points.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 섹션 2: 호호당 자연·계절 이미지 & 운명학적 해석 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {term.hohodang?.coreConcept?.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                      <div className="text-xs font-bold text-sky-300">🌤️ 자연 · 계절 이미지</div>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                        {term.hohodang.coreConcept.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {term.hohodang?.fateInterpretation?.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                      <div className="text-xs font-bold text-amber-300">🧭 자연순환운명학 해석</div>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                        {term.hohodang.fateInterpretation.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* 섹션 3: 국운 · 경제 · 증시 사례 */}
                {term.hohodang?.macroContext?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                    <div className="text-xs font-bold text-rose-300">🌏 국운 · 경제 · 증시 사례</div>
                    <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                      {term.hohodang.macroContext.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 섹션 4: 대표 인용구 */}
                {term.hohodang?.quotes?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300 px-1">💬 대표 인용구</div>
                    {term.hohodang.quotes.map((q, i) => (
                      <blockquote
                        key={i}
                        className="p-3.5 rounded-xl bg-slate-800/60 border-l-2 border-sky-400 text-xs text-slate-200 leading-relaxed"
                      >
                        <p>“{q.text}”</p>
                        <footer className="mt-1.5 text-[10px] text-slate-400">
                          — [{q.date}] {q.title}
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 6. 메인 앱 (App)
// ============================================================================
function App() {
  const [people, setPeople] = useState(() => PersonDB.loadAll());
  const [activeId, setActiveId] = useState(() => PersonDB.loadAll()[0]?.id || '');
  const [cursorDateStr, setCursorDateStr] = useState(() => getTodayDateStr());
  const [anchorDateOverride, setAnchorDateOverride] = useState(null); // 직접 선택한 입춘 시간점(YYYY-MM-DD)
  const [isAutoTravel, setIsAutoTravel] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [useTermBg, setUseTermBg] = useState(true); // 24절기 커스텀 배경(backgrounds/01~24) 사용 여부
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState(0);
  const [viewCycleNum, setViewCycleNum] = useState(0); // 하단 24절기 탭 (-1=이전 주기, 0=1주기, 1=2주기)
  const scrubResidualDaysRef = useRef(0);

  // 디바이스 자동 인식 & 모바일 전용 UI 상태
  const { isMobile, isPortrait, isTouch, isCompactHeight } = useDeviceProfile();
  const [mobileHudOpen, setMobileHudOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeTermBtnRef = useRef(null);

  // 모달 상태
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // 24절기 해설 JSON 상태
  const [termsGuide, setTermsGuide] = useState(null);
  const [termsGuideError, setTermsGuideError] = useState(false);
  const [showTermGuideModal, setShowTermGuideModal] = useState(false);

  useEffect(() => {
    fetch('./solar_terms_24.json')
      .then((res) => {
        if (!res.ok) throw new Error('JSON load failed');
        return res.json();
      })
      .then((json) => {
        setTermsGuide(json);
        setTermsGuideError(false);
      })
      .catch(() => setTermsGuideError(true));
  }, []);

  const activePerson = useMemo(
    () => people.find((p) => p.id === activeId) || people[0],
    [people, activeId]
  );

  const saju = useMemo(
    () => SajuEngine.calculate(activePerson, { candidateIndex: selectedCandidateIdx }),
    [activePerson, selectedCandidateIdx]
  );

  // 기본 입춘 시간점(후보의 출생 후 첫 번째 해당 연도 입춘)
  const defaultAnchorDate = useMemo(() => {
    const chosen = saju?.startPoint?.selectedCandidate || saju?.startPoint?.candidates?.[0];
    const yr = chosen?.years?.after?.[0]?.year || saju?.birthYear || 2000;
    return getIpchunDateKST(yr);
  }, [saju?.birthYear, selectedCandidateIdx, saju?.startPoint?.selectedCandidate?.idx60]);

  const anchorDate = anchorDateOverride || defaultAnchorDate;

  // 현재 날짜 기준 정확한 나이(만 연수, 출생 전이면 음수 가능)
  const age = useMemo(() => {
    const birthDate = activePerson?.birthDate;
    if (!birthDate) return 0;
    if (window.CycleEngine && window.CycleEngine.diffMonthsBetweenDates) {
      return window.CycleEngine.diffMonthsBetweenDates(birthDate, cursorDateStr) / 12;
    }
    const by = Number(birthDate.slice(0, 4)) || 2000;
    const cy = Number(cursorDateStr.slice(0, 4)) || 2026;
    return cy - by;
  }, [activePerson?.birthDate, cursorDateStr]);

  const sliderAge = Math.max(0, Math.min(100, age));

  // 인물이 바뀔 때 오늘 날짜 및 기본 후보(0)·기본 입춘 시간점으로 세팅
  useEffect(() => {
    setSelectedCandidateIdx(0);
    setAnchorDateOverride(null);
    scrubResidualDaysRef.current = 0;
    if (activePerson?.birthDate) {
      const todayStr = getTodayDateStr();
      const maxStr = window.CycleEngine
        ? window.CycleEngine.addMonthsToDateStr(activePerson.birthDate, 100 * 12)
        : fallbackAddMonths(activePerson.birthDate, 100 * 12);
      if (todayStr < activePerson.birthDate) setCursorDateStr(activePerson.birthDate);
      else if (todayStr > maxStr) setCursorDateStr(maxStr);
      else setCursorDateStr(todayStr);
    }
  }, [activePerson?.id]);

  // 자동 여행 타이머 (3개월씩 = 0.25년씩 전진, 1절기 2.5년 ≈ 0.8초)
  useEffect(() => {
    if (!isAutoTravel || !activePerson?.birthDate) return;
    const birthStr = activePerson.birthDate;
    const maxStr = window.CycleEngine
      ? window.CycleEngine.addMonthsToDateStr(birthStr, 100 * 12)
      : fallbackAddMonths(birthStr, 100 * 12);

    const timer = setInterval(() => {
      setCursorDateStr((prev) => {
        const next = window.CycleEngine
          ? window.CycleEngine.addMonthsToDateStr(prev, 3)
          : fallbackAddMonths(prev, 3);
        return next > maxStr ? birthStr : next;
      });
    }, 80);
    return () => clearInterval(timer);
  }, [isAutoTravel, activePerson?.birthDate]);

  const solarCtx = useMemo(() => getSolarContextForDate(cursorDateStr), [cursorDateStr]);

  const ageState = useMemo(
    () =>
      SajuEngine.getAgeState(saju, age, solarCtx.monthIdx, {
        candidateIndex: selectedCandidateIdx,
        anchorDate,
        currentDate: cursorDateStr,
      }),
    [saju, age, solarCtx.monthIdx, selectedCandidateIdx, anchorDate, cursorDateStr]
  );

  // 기준 입춘의 출생 대비 나이(출생 전이면 음수)
  const anchorAge = useMemo(() => {
    const birthDate = activePerson?.birthDate;
    if (!birthDate) return 0;
    if (window.CycleEngine && window.CycleEngine.diffMonthsBetweenDates) {
      return window.CycleEngine.diffMonthsBetweenDates(birthDate, anchorDate) / 12;
    }
    return Number(anchorDate.slice(0, 4)) - Number(birthDate.slice(0, 4));
  }, [activePerson?.birthDate, anchorDate]);

  // 현재 주기의 60년 24절기(2.5년/칸) 일정표 (탭에서 선택한 viewCycleNum 기준)
  const period = ageState?.period || saju?.startPoint?.period || 60;
  const stepYears = period / 24;          // 60년 기준 2.5년
  const stepMonths = stepYears * 12;      // 60년 기준 30개월
  const currentCycleNumber = ageState?.cycleTerm24?.cycleNumber ?? 0;

  // 나이·날짜 이동으로 주기가 바뀌면 하단 탭도 현재 주기에 자동 동기화
  useEffect(() => {
    setViewCycleNum(currentCycleNumber);
  }, [currentCycleNumber]);

  const schedule24 = useMemo(() => {
    if (window.CycleEngine && window.CycleEngine.buildCycle24Schedule) {
      const list = window.CycleEngine.buildCycle24Schedule(anchorDate, viewCycleNum, period);
      const birthDate = activePerson?.birthDate;
      return list.map((item) => {
        const startAge = birthDate
          ? window.CycleEngine.diffMonthsBetweenDates(birthDate, item.startDate) / 12
          : item.offsetYears;
        return {
          ...item,
          startAge: Number(startAge.toFixed(1)),
        };
      });
    }
    return [];
  }, [anchorDate, viewCycleNum, period, activePerson?.birthDate]);

  // 캔버스에 전달할 최종 기후 상태
  const activeClimate = useMemo(() => {
    if (!ageState) return { season: 'spring', temp: 16, wind: 10, chung: false };
    return {
      season: ageState.cycleSeason,
      temp: ageState.temp,
      wind: ageState.wind,
      chung: ageState.hasSeunChung,
    };
  }, [ageState]);

  const activeTermIdx = ageState?.cycleTerm24?.idx ?? null;
  const activeBgUrl = useTermBackgroundUrl(activeTermIdx, useTermBg, isPortrait);
  const hasCustomBg = Boolean(activeBgUrl);

  useAmbientSound(soundOn, activeClimate.wind);

  // 모바일 가로 24절기 바: 선택된 절기가 바뀔 때 중앙으로 부드럽게 자동 스크롤
  useEffect(() => {
    if (isMobile && activeTermBtnRef.current && activeTermBtnRef.current.scrollIntoView) {
      activeTermBtnRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [isMobile, activeTermIdx, viewCycleNum]);

  const handleScrubAge = useCallback((delta) => {
    setIsAutoTravel(false);
    scrubResidualDaysRef.current += delta * 365.2425;
    const wholeDays = Math.trunc(scrubResidualDaysRef.current);
    if (wholeDays === 0) return;
    scrubResidualDaysRef.current -= wholeDays;

    setCursorDateStr((prev) => {
      const next = window.CycleEngine
        ? window.CycleEngine.addDaysToDateStr(prev, wholeDays)
        : prev;
      const ny = Number(next.slice(0, 4));
      if (ny < 1800 || ny > 2200) return prev;
      return next;
    });
  }, []);

  // 후보 연도 클릭 -> 해당 연도의 입춘일을 기준 시간점(입춘)으로 설정하고 즉시 이동
  const handleSelectAnchorYear = useCallback((candidateIdx, year) => {
    const ipchunStr = getIpchunDateKST(year);
    setSelectedCandidateIdx(candidateIdx);
    setAnchorDateOverride(ipchunStr);
    setCursorDateStr(ipchunStr);
    setIsAutoTravel(false);
  }, []);

  // 임의의 날짜 선택 -> 바로 그 날짜가 '입춘(0번)'이 되고 즉시 이동
  const handleSetCustomAnchorDate = useCallback((dateStr) => {
    if (!dateStr || !window.CycleEngine?.parseDateStr(dateStr)) return;
    setAnchorDateOverride(dateStr);
    setCursorDateStr(dateStr);
    setIsAutoTravel(false);
  }, []);

  // 24절기 한 칸 앞/뒤 이동 (±2.5년 = ±30개월)
  const handleStep24 = useCallback(
    (dir) => {
      if (!window.CycleEngine) return;
      const monthsFromAnchor = window.CycleEngine.diffMonthsBetweenDates(anchorDate, cursorDateStr);
      const slotFloat = monthsFromAnchor / stepMonths;
      const targetStep = dir > 0 ? Math.floor(slotFloat + 0.01) + 1 : Math.ceil(slotFloat - 0.01) - 1;
      const nextStr = window.CycleEngine.addMonthsToDateStr(anchorDate, targetStep * stepMonths);
      const ny = Number(nextStr.slice(0, 4));
      if (ny < 1800 || ny > 2200) return;
      setCursorDateStr(nextStr);
      setIsAutoTravel(false);
    },
    [anchorDate, cursorDateStr, stepMonths]
  );

  // 24절기 버튼 클릭 -> 선택한 주기 탭(1주기/2주기)의 해당 절기 시작 나이·날짜로 즉시 이동
  const handleJumpTerm24 = useCallback(
    (termIdx) => {
      if (!window.CycleEngine) return;
      const targetStep = viewCycleNum * 24 + termIdx;
      const nextStr = window.CycleEngine.addMonthsToDateStr(anchorDate, targetStep * stepMonths);
      const ny = Number(nextStr.slice(0, 4));
      if (ny < 1800 || ny > 2200) return;
      setCursorDateStr(nextStr);
      setIsAutoTravel(false);
    },
    [anchorDate, viewCycleNum, stepMonths]
  );

  // 나이(대운 등) 점프
  const handleJumpAge = useCallback(
    (targetAge) => {
      if (!activePerson?.birthDate) return;
      const months = Math.round(targetAge * 12);
      const nextStr = window.CycleEngine
        ? window.CycleEngine.addMonthsToDateStr(activePerson.birthDate, months)
        : fallbackAddMonths(activePerson.birthDate, months);
      setCursorDateStr(nextStr);
      setIsAutoTravel(false);
    },
    [activePerson?.birthDate]
  );

  const handleSavePerson = (saved) => {
    setPeople((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      PersonDB.saveAll(next);
      return next;
    });
    setActiveId(saved.id);
    setShowFormModal(false);
    setEditingPerson(null);
  };

  const handleDeletePerson = (id) => {
    setPeople((prev) => {
      const next = prev.filter((p) => p.id !== id);
      PersonDB.saveAll(next);
      if (activeId === id && next[0]) setActiveId(next[0].id);
      return next;
    });
  };

  const handleImportPeople = (importedList) => {
    setPeople((prev) => {
      const map = new Map(prev.map((p) => [p.id, p]));
      importedList.forEach((item) => {
        if (item && item.id && item.birthDate) map.set(item.id, item);
      });
      const next = Array.from(map.values());
      PersonDB.saveAll(next);
      return next;
    });
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden select-none">
      {/* 24절기별 커스텀 배경 이미지 (backgrounds/01~24.png|jpg|webp 크로스페이드) */}
      <TermBackgroundLayer bgUrl={activeBgUrl} />

      {/* 풀스크린 2D 시네마틱 파노라마 배경 / 커스텀 배경 위 투명 날씨 오버레이 */}
      <PanoramaCanvas
        climate={activeClimate}
        age={age}
        termIdx={activeTermIdx}
        hasCustomBg={hasCustomBg}
        enableDrag={!isTouch}
        onScrubAge={handleScrubAge}
      />

      {/* 시네마 모드 복귀 버튼 */}
      {cinemaMode && (
        <button
          onClick={() => setCinemaMode(false)}
          className="fixed top-4 right-4 z-40 px-3.5 py-2 rounded-full bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-xs font-bold text-white backdrop-blur-md shadow-lg"
        >
          👁️ UI 다시 보기
        </button>
      )}

      {/* HUD 레이어 (PC 와이드 / 모바일 터치 자동 전환) */}
      {!cinemaMode && (
        <div
          className={`pointer-events-none fixed inset-0 z-20 w-full max-w-full overflow-hidden flex flex-col justify-between ${
            isMobile ? 'p-2.5 gap-2' : 'p-3 sm:p-5 gap-2'
          }`}
          style={
            isMobile
              ? {
                  paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
                  paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
                }
              : undefined
          }
        >
          {/* ================= 상단 바 ================= */}
          {isMobile ? (
            <div className="pointer-events-auto relative space-y-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-xl">
                <button
                  type="button"
                  onClick={() => setShowDetailModal(true)}
                  className="flex items-center gap-2 text-left min-w-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white truncate max-w-[110px]">
                        {activePerson?.name}
                      </span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-sky-500/25 text-sky-200 font-bold shrink-0">
                        {activePerson?.gender === 'M' ? '남' : '여'}
                      </span>
                    </div>
                    {saju && (
                      <div className="text-[10px] text-sky-200/90 font-semibold truncate">
                        {saju.pillars.year.stemChar}{saju.pillars.year.branchChar} ·{' '}
                        {saju.pillars.month.stemChar}{saju.pillars.month.branchChar} ·{' '}
                        <span className="text-amber-300">
                          {saju.pillars.day.stemChar}{saju.pillars.day.branchChar}
                        </span>
                        {saju.pillars.hour ? ` · ${saju.pillars.hour.stemChar}${saju.pillars.hour.branchChar}` : ''}
                      </div>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setUseTermBg((v) => !v)}
                    className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                      useTermBg && hasCustomBg
                        ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                        : 'bg-slate-900/80 border-white/15 text-slate-200'
                    }`}
                    title="절기 배경 전환"
                  >
                    🖼️
                  </button>
                  <button
                    type="button"
                    onClick={() => setCinemaMode(true)}
                    className="px-2 py-1.5 rounded-xl bg-slate-900/80 border border-white/15 text-slate-200 text-[11px] font-bold"
                    title="풍경만 보기"
                  >
                    👁️
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                      mobileMenuOpen
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-slate-900/80 border-white/20 text-white'
                    }`}
                  >
                    {mobileMenuOpen ? '✕' : '☰ 메뉴'}
                  </button>
                </div>
              </div>

              {/* 모바일 펼침 메뉴 (기능 버튼) */}
              {mobileMenuOpen && (
                <div className="p-3 rounded-2xl bg-slate-950/90 border border-white/15 backdrop-blur-lg shadow-2xl space-y-2.5 max-h-[60dvh] overflow-y-auto scroll-touch-y">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        setEditingPerson(null);
                        setShowFormModal(true);
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold"
                    >
                      ➕ 새 사람 입력
                    </button>
                    <button
                      onClick={() => {
                        setShowLoadModal(true);
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-bold"
                    >
                      📂 불러오기 ({people.length})
                    </button>
                    <button
                      onClick={() => {
                        setShowDetailModal(true);
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-bold"
                    >
                      📊 명식 상세
                    </button>
                    <button
                      onClick={() => {
                        setShowTermGuideModal(true);
                        setMobileMenuOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-bold"
                    >
                      📖 24절기 해설
                    </button>
                    <button
                      onClick={() => setSoundOn((v) => !v)}
                      className={`col-span-2 px-3 py-2 rounded-xl border text-xs font-bold ${
                        soundOn
                          ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                          : 'bg-slate-800 border-white/15 text-slate-200'
                      }`}
                    >
                      {soundOn ? '🔊 자연음 ON' : '🔇 자연음'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* PC 상단 바: 인물 원국 + 컨트롤 */
            <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
              {/* 좌측: 현재 인물 & 4주 8자 */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/60 border border-white/15 backdrop-blur-md shadow-xl">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-white">{activePerson?.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 font-bold">
                      {activePerson?.gender === 'M' ? '남' : '여'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {activePerson?.birthDate} {activePerson?.unknownTime ? '시간미상' : activePerson?.birthTime}
                  </div>
                </div>

                {saju && (
                  <div className="flex items-center gap-1.5">
                    <PillarMiniCard label="시" pillar={saju.pillars.hour} />
                    <PillarMiniCard label="일" pillar={saju.pillars.day} />
                    <PillarMiniCard label="월" pillar={saju.pillars.month} />
                    <PillarMiniCard label="년" pillar={saju.pillars.year} />
                  </div>
                )}
              </div>

              {/* 우측: 주요 기능 버튼 */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setEditingPerson(null);
                    setShowFormModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shadow-lg transition"
                >
                  ➕ 새 사람 입력
                </button>
                <button
                  onClick={() => setShowLoadModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-white text-xs font-bold backdrop-blur-md"
                >
                  📂 불러오기 ({people.length})
                </button>
                <button
                  onClick={() => setShowDetailModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-white text-xs font-bold backdrop-blur-md"
                >
                  📊 명식 상세
                </button>
                <button
                  onClick={() => setShowTermGuideModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-white text-xs font-bold backdrop-blur-md"
                >
                  📖 24절기 해설
                </button>
                <button
                  onClick={() => setSoundOn((v) => !v)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold backdrop-blur-md transition ${
                    soundOn
                      ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                      : 'bg-slate-950/65 border-white/20 text-slate-200 hover:bg-slate-900/90'
                  }`}
                >
                  {soundOn ? '🔊 자연음 ON' : '🔇 자연음'}
                </button>
                <button
                  onClick={() => setUseTermBg((v) => !v)}
                  title={
                    hasCustomBg
                      ? `현재 적용 중: ${activeBgUrl}`
                      : 'backgrounds/01_입춘~24_대한(PC) 또는 mobile_01_입춘~24_대한(모바일) 파일을 넣으면 자동 적용됩니다'
                  }
                  className={`px-3 py-2 rounded-xl border text-xs font-bold backdrop-blur-md transition ${
                    useTermBg && hasCustomBg
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : useTermBg
                      ? 'bg-slate-950/65 border-white/20 text-slate-200 hover:bg-slate-900/90'
                      : 'bg-slate-950/65 border-white/15 text-slate-400 hover:bg-slate-900/90'
                  }`}
                >
                  {useTermBg ? (hasCustomBg ? '🖼️ 절기배경 ON' : '🖼️ 절기배경') : '🖼️ 기본풍경'}
                </button>
                <button
                  onClick={() => setCinemaMode(true)}
                  className="px-3 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-slate-200 text-xs font-bold backdrop-blur-md"
                >
                  👁️ 풍경만
                </button>
              </div>
            </div>
          )}

          {/* ================= 중단: 현재 분위기 & 체감 기후 HUD ================= */}
          {isMobile ? (
            <div className="flex flex-col justify-end flex-1 min-h-0">
              {ageState && !mobileHudOpen && (
                <button
                  type="button"
                  onClick={() => setMobileHudOpen(true)}
                  className="pointer-events-auto self-start flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-lg text-left"
                >
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                    (TERM24_SEASON_STYLE[ageState.cycleSeason] || TERM24_SEASON_STYLE.spring).badge
                  }`}>
                    {ageState.cycleTerm24
                      ? `${getCycleLabel(currentCycleNumber)} · ${ageState.cycleTerm24.name}(${ageState.cycleTerm24.idx + 1}/24)`
                      : ageState.cyclePhase}
                  </span>
                  <span className="text-[11px] font-bold text-white">
                    {ageState.age >= 0 ? `만 ${ageState.age}세` : `${ageState.age}년`}
                  </span>
                  <span className="text-[10px] text-sky-300 font-bold">상세 ▴</span>
                </button>
              )}

              {ageState && mobileHudOpen && (
                <div className="pointer-events-auto w-full max-h-[48dvh] overflow-y-auto scroll-touch-y p-3.5 rounded-2xl bg-slate-950/80 border border-white/15 backdrop-blur-md shadow-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-black text-sky-300 text-xs">{cursorDateStr}</span>
                      <span className="text-[11px] text-slate-300">
                        {ageState.age >= 0 ? `만 ${ageState.age}세` : `출생 전 ${Math.abs(ageState.age)}년`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileHudOpen(false)}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 text-[10px] font-bold text-slate-200"
                    >
                      접기 ▾
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      (TERM24_SEASON_STYLE[ageState.cycleSeason] || TERM24_SEASON_STYLE.spring).badge
                    }`}>
                      {ageState.cycleTerm24
                        ? `${getCycleLabel(currentCycleNumber)} · ${ageState.cycleTerm24.name}(${ageState.cycleTerm24.idx + 1}/24) · ${ageState.cyclePhase}`
                        : ageState.cyclePhase}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      대운 <b className="text-amber-300">{ageState.daeun.text}</b>
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      세운 <b className="text-emerald-300">{ageState.seun.text}</b>
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      월운 <b className="text-sky-300">{ageState.wolun.text}</b>
                    </span>
                  </div>

                  {/* 기산점 후보 */}
                  {ageState.startPoint?.candidates?.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[10px] text-slate-400">기산점 후보 (연도 탭 = 기준 입춘 설정)</div>
                      {ageState.startPoint.candidates.map((c) => {
                        const isSelected = c.index === selectedCandidateIdx;
                        return (
                          <div
                            key={c.key}
                            className={`flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg border text-[10px] ${
                              isSelected ? 'bg-sky-500/20 border-sky-400/60' : 'bg-slate-900/65 border-white/10'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCandidateIdx(c.index);
                                setAnchorDateOverride(null);
                              }}
                              className={`px-1.5 py-0.5 rounded font-black ${
                                isSelected ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                              }`}
                            >
                              {c.index === 0 ? '①' : '②'} {c.text}
                            </button>
                            {[...c.years.before, ...c.years.after].map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button
                                  key={y.year}
                                  type="button"
                                  onClick={() => handleSelectAnchorYear(c.index, y.year)}
                                  className={`px-1.5 py-0.5 rounded font-bold ${
                                    isAnchor
                                      ? 'bg-emerald-400 text-slate-950'
                                      : 'bg-slate-800 text-sky-100'
                                  }`}
                                >
                                  {y.year}({y.ageDiff >= 0 ? `${y.ageDiff}세` : y.ageDiff})
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/10">
                    <div className="text-xs font-bold text-white">{ageState.moodTitle}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed mt-1">{ageState.moodDesc}</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* PC 중단 좌측 HUD (노트북 등 낮은 화면에서도 안 잘리게 min-h-0 적용) */
            <div className="flex flex-wrap items-end justify-between gap-3 my-auto min-h-0">
              {ageState && (
                <div
                  className={`pointer-events-auto max-w-md p-4 rounded-2xl bg-slate-950/55 border border-white/15 backdrop-blur-md shadow-xl ${
                    isCompactHeight ? 'max-h-[48vh] overflow-y-auto' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-black text-sky-300 text-sm">{cursorDateStr}</span>
                      <span className="text-[11px] text-slate-300">
                        {ageState.age >= 0 ? `만 ${ageState.age}세` : `출생 전 ${Math.abs(ageState.age)}년`}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                      (TERM24_SEASON_STYLE[ageState.cycleSeason] || TERM24_SEASON_STYLE.spring).badge
                    }`}>
                      {ageState.cycleTerm24
                        ? `${getCycleLabel(currentCycleNumber)} · ${ageState.cycleTerm24.name}(${ageState.cycleTerm24.idx + 1}/24) · ${ageState.cyclePhase}`
                        : `${ageState.period || 60}년 순환: ${ageState.cyclePhase}`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
                    <span className="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      대운 <b className="text-amber-300">{ageState.daeun.text}</b>
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      세운 <b className="text-emerald-300">{ageState.seun.text}</b>
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-slate-900/80 border border-white/10 text-slate-200">
                      월운 <b className="text-sky-300">{ageState.wolun.text}</b> ({ageState.wolun.termName})
                    </span>
                  </div>

                  {/* 기산점 1차 후보 (이전 1개 · 이후 2개) */}
                  {ageState.startPoint?.candidates?.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>기산점 후보 (이전 1 · 이후 2)</span>
                        <span className="text-emerald-300/90">연도 클릭 = 그 해 입춘으로 설정</span>
                      </div>
                      {ageState.startPoint.candidates.map((c) => {
                        const isSelected = c.index === selectedCandidateIdx;
                        return (
                          <div
                            key={c.key}
                            className={`flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] transition ${
                              isSelected
                                ? 'bg-sky-500/20 border-sky-400/60'
                                : 'bg-slate-900/65 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCandidateIdx(c.index);
                                setAnchorDateOverride(null);
                              }}
                              title="날짜는 유지한 채 이 후보 기준으로 비교"
                              className={`px-1.5 py-0.5 rounded font-black text-[11px] transition ${
                                isSelected
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                              }`}
                            >
                              {c.index === 0 ? '①' : '②'} {c.text}
                            </button>

                            {c.years.before.map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button
                                  key={y.year}
                                  type="button"
                                  onClick={() => handleSelectAnchorYear(c.index, y.year)}
                                  title={`${y.year}년 입춘(${getIpchunDateKST(y.year)})을 기준 시간점으로 설정`}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer ${
                                    isAnchor
                                      ? 'bg-emerald-400 text-slate-950 ring-1 ring-emerald-200'
                                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                                  }`}
                                >
                                  {y.year}({y.ageDiff})
                                </button>
                              );
                            })}

                            <span className="text-slate-600 text-[10px]">|</span>

                            {c.years.after.map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button
                                  key={y.year}
                                  type="button"
                                  onClick={() => handleSelectAnchorYear(c.index, y.year)}
                                  title={`${y.year}년 입춘(${getIpchunDateKST(y.year)})을 기준 시간점으로 설정`}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                                    isAnchor
                                      ? 'bg-emerald-400 text-slate-950 ring-1 ring-emerald-200'
                                      : 'bg-sky-500/25 text-sky-100 hover:bg-sky-400 hover:text-slate-950'
                                  }`}
                                >
                                  {y.year}({y.ageDiff}세)
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-slate-200">
                    <span>🌡️ 체감 <b>{activeClimate.temp}°C</b></span>
                    <span>💨 풍속 <b>{Math.round(activeClimate.wind)} km/h</b></span>
                    <span className="text-emerald-200/95 text-[11px]">
                      입춘 <b>{anchorDate}</b> · 경과 <b>{ageState.cycleTerm24 ? `${ageState.cycleTerm24.offsetYearsFromAnchor >= 0 ? '+' : ''}${ageState.cycleTerm24.offsetYearsFromAnchor}년` : `${ageState.phase60}`}</b>
                    </span>
                    {activeClimate.chung && (
                      <span className="text-rose-300 font-bold">⚡ 지지 충(沖) 변동</span>
                    )}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/10">
                    <div className="text-xs font-bold text-white">{ageState.moodTitle}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed mt-1">
                      {ageState.moodDesc}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= 하단 도크: 시간점(입춘) · ±2.5년 이동 · 24절기 바 ================= */}
          <div className={`pointer-events-auto w-full min-w-0 max-w-full shrink-0 rounded-2xl bg-slate-950/75 border border-white/15 backdrop-blur-md shadow-2xl ${isMobile ? 'p-2.5 space-y-2' : 'p-3 space-y-2'}`}>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => setIsAutoTravel((v) => !v)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  isAutoTravel
                    ? 'bg-rose-500 text-white'
                    : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                }`}
              >
                {isAutoTravel ? '⏸ 정지' : '▶ 자동'}
              </button>

              {/* 한 칸(2.5년) 앞/뒤 이동 */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStep24(-1)}
                  className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-100 whitespace-nowrap transition"
                >
                  ◀ -{stepYears}년
                </button>
                <button
                  type="button"
                  onClick={() => handleStep24(1)}
                  className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-100 whitespace-nowrap transition"
                >
                  +{stepYears}년 ▶
                </button>
              </div>

              <span className="text-[11px] sm:text-xs font-bold text-white whitespace-nowrap">
                {cursorDateStr}
                <span className="text-[10px] text-slate-400 ml-1">
                  ({age >= 0 ? `${age.toFixed(1)}세` : `${age.toFixed(1)}년`})
                </span>
              </span>

              {!isMobile && (
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={sliderAge}
                  onChange={(e) => handleJumpAge(Number(e.target.value))}
                  className="age-slider flex-1 min-w-[110px]"
                />
              )}

              {/* 시간점(입춘) 날짜 직접 선택 */}
              {!isMobile && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-emerald-300 font-bold whitespace-nowrap">기준 입춘</span>
                  <input
                    type="date"
                    min="1850-01-01"
                    max="2150-12-31"
                    value={anchorDate}
                    onChange={(e) => handleSetCustomAnchorDate(e.target.value)}
                    title="선택한 날짜가 입춘(0번, +0.0년)이 되고 60년이 24절기(2.5년/칸)로 나뉩니다"
                    className="px-2 py-1 rounded-lg bg-slate-800 border border-emerald-400/40 text-[11px] text-white focus:outline-none focus:border-emerald-300"
                  />
                  {anchorDateOverride && anchorDateOverride !== defaultAnchorDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setAnchorDateOverride(null);
                        setCursorDateStr(defaultAnchorDate);
                        setIsAutoTravel(false);
                      }}
                      title={`후보 기본 입춘(${defaultAnchorDate})으로 복귀`}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10px] text-slate-300 whitespace-nowrap"
                    >
                      복귀
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 모바일 전용 슬라이더 줄 */}
            {isMobile && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={sliderAge}
                  onChange={(e) => handleJumpAge(Number(e.target.value))}
                  className="age-slider flex-1"
                />
                <input
                  type="date"
                  min="1850-01-01"
                  max="2150-12-31"
                  value={anchorDate}
                  onChange={(e) => handleSetCustomAnchorDate(e.target.value)}
                  aria-label="기준 입춘 날짜"
                  className="px-1.5 py-0.5 rounded-lg bg-slate-800 border border-emerald-400/40 text-[10px] text-white"
                />
              </div>
            )}

            {/* 60년 24절기 바: PC는 2줄×12칸 / 모바일은 1줄 가로 스와이프 */}
            {schedule24.length > 0 && (
              <div className="w-full min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1">
                    {(anchorAge > 0.5 || currentCycleNumber < 0 || viewCycleNum < 0) && (
                      <button
                        type="button"
                        onClick={() => setViewCycleNum(-1)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          viewCycleNum === -1
                            ? 'bg-slate-200 text-slate-950 border-white'
                            : 'bg-slate-900/80 text-slate-300 border-white/15 hover:bg-slate-800'
                        }`}
                      >
                        이전 주기
                        {currentCycleNumber === -1 && (
                          <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 align-middle" />
                        )}
                      </button>
                    )}
                    {[
                      { num: 0, label: isMobile ? '1주기' : '1주기 (0~60년)' },
                      { num: 1, label: isMobile ? '2주기' : '2주기 (60~120년)' },
                    ].map((tab) => {
                      const isTabActive = viewCycleNum === tab.num;
                      const isCurrentHere = currentCycleNumber === tab.num;
                      return (
                        <button
                          key={tab.num}
                          type="button"
                          onClick={() => setViewCycleNum(tab.num)}
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                            isTabActive
                              ? 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-sm'
                              : 'bg-slate-900/80 text-slate-300 border-white/15 hover:bg-slate-800'
                          }`}
                        >
                          {tab.label}
                          {isCurrentHere && (
                            <span
                              className={`ml-1 inline-block w-1.5 h-1.5 rounded-full align-middle ${
                                isTabActive ? 'bg-slate-950' : 'bg-emerald-400'
                              }`}
                              title="현재 나이가 속한 주기"
                            />
                          )}
                        </button>
                      );
                    })}
                    <span className="text-[10px] text-slate-400 ml-1 hidden md:inline">
                      한 칸 = <b className="text-slate-200">{stepYears}년</b> · 절기 클릭 시 해당 나이로 이동
                    </span>
                  </div>

                  <span className="text-[10px] text-slate-400 tabular-nums hidden sm:inline">
                    {getCycleLabel(viewCycleNum)}: {schedule24[0]?.startDate} ({formatCompactAge(schedule24[0]?.startAge)}) ~ {schedule24[23]?.endDate}
                  </span>
                  {isMobile && (
                    <span className="text-[10px] text-slate-400">← 옆으로 밀어 24절기 이동 →</span>
                  )}
                </div>

                <div
                  className={
                    isMobile
                      ? 'flex w-full min-w-0 items-center gap-1.5 overflow-x-auto scroll-touch-x pb-1'
                      : 'grid grid-cols-6 sm:grid-cols-12 gap-1'
                  }
                >
                  {schedule24.map((t) => {
                    const isActive = ageState?.cycleTerm24?.idx === t.idx && currentCycleNumber === viewCycleNum;
                    const st = TERM24_SEASON_STYLE[t.season] || TERM24_SEASON_STYLE.spring;
                    return (
                      <button
                        key={`${viewCycleNum}-${t.idx}`}
                        ref={isActive ? activeTermBtnRef : null}
                        type="button"
                        onClick={() => handleJumpTerm24(t.idx)}
                        title={`${getCycleLabel(viewCycleNum)} · ${t.name}(${t.hanja}) · ${formatCompactAge(t.startAge)} · ${t.startDate} ~ ${t.endDate} (기준 ${t.offsetYears >= 0 ? '+' : ''}${t.offsetYears}년)`}
                        className={`${
                          isMobile ? 'shrink-0 min-w-[58px] py-1.5 px-1.5' : 'py-1 px-0.5'
                        } rounded-lg border leading-tight transition cursor-pointer ${
                          isActive ? st.active : st.idle
                        }`}
                      >
                        <div className="text-[10px] font-black">{t.name}</div>
                        <div className={`text-[9px] tabular-nums ${isActive ? 'text-slate-900 font-bold' : 'opacity-80'}`}>
                          {formatCompactAge(t.startAge)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 모달들 */}
      {showFormModal && (
        <PersonFormModal
          initialPerson={editingPerson}
          onSave={handleSavePerson}
          onClose={() => {
            setShowFormModal(false);
            setEditingPerson(null);
          }}
        />
      )}

      {showLoadModal && (
        <LoadPeopleModal
          people={people}
          activeId={activePerson?.id}
          onSelect={(id) => {
            setActiveId(id);
          }}
          onEdit={(person) => {
            setShowLoadModal(false);
            setEditingPerson(person);
            setShowFormModal(true);
          }}
          onDelete={handleDeletePerson}
          onImport={handleImportPeople}
          onClose={() => setShowLoadModal(false)}
        />
      )}

      {showDetailModal && (
        <DetailModal
          person={activePerson}
          saju={saju}
          currentAge={age}
          selectedCandidateIdx={selectedCandidateIdx}
          activeAnchorDate={anchorDate}
          onSelectCandidate={(idx) => {
            setSelectedCandidateIdx(idx);
            setAnchorDateOverride(null);
          }}
          onSelectAnchorYear={handleSelectAnchorYear}
          onJumpAge={handleJumpAge}
          onClose={() => setShowDetailModal(false)}
        />
      )}

      {showTermGuideModal && (
        <SolarTermGuideModal
          guideData={termsGuide}
          loadError={termsGuideError}
          initialTermIdx={activeTermIdx}
          activeTermIdx={activeTermIdx}
          onJumpTerm={handleJumpTerm24}
          onClose={() => setShowTermGuideModal(false)}
        />
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
