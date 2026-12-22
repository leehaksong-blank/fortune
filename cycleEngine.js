/* ============================================================================
 * cycleEngine.js — 2차: 자연순환 기산점(t0) & 60년 24절기(2.5년/칸) 엔진 (v0.3)
 *
 * [1차 기산점 후보군 산출 규칙]
 * 1. 기준 재료: 일간(pillars.day.stem) + 월지(pillars.month.branch)
 * 2. 음양 일치 ((dayStem % 2) === (monthBranch % 2)):
 *    - 월지 그대로 사용 -> 후보 1 = 일간 + 월지
 * 3. 음양 불일치 (60갑자 연도에 없음):
 *    - 성별 + 년간 음양으로 월지 이동 (대운 순·역행 saju.isForward 와 동일)
 *      · 남 + 양간 / 여 + 음간 (순행) -> 월지의 뒤의 글자 (+1)
 *      · 남 + 음간 / 여 + 양간 (역행) -> 월지의 앞의 글자 (-1)
 *    - 후보 1 = 일간 + 이동된 월지
 * 4. 후보 2 (반대 · 충): 후보 1에서 지지 +6 (60갑자 +30년 차이)
 * 5. 연도 산출: 태어난 년도(birthYear) 기준 뒤로(이전) 1개, 앞으로(이후) 2개
 *
 * [시간점 -> 입춘 & 60년 24절기 분할]
 * - 선택한 시간점(anchorDate, YYYY-MM-DD)이 곧 '입춘(0번, +0.0년)'이 됨
 * - 60년(기본 주기)을 24절기로 등분 -> 1칸당 2.5년 (30개월)
 * - 앞뒤 1칸 이동 = ±2.5년 (±30개월) 이동
 *
 * [설계 원칙]
 * - 브라우저 직접 실행(GitHub Pages) 호환을 위해 import/export 문을 쓰지 않고
 *   전역 객체 window.CycleEngine 에 등록합니다.
 * - 차후 후보 1 vs 후보 2 자동 판별 기준은 selectCandidate() 함수에 추가합니다.
 * ============================================================================ */

(function (global) {
  'use strict';

  const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  const STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  const BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  // 24절기 목록 (입춘=0 ~ 대한=23, 60년 기준 한 칸당 2.5년 = 30개월)
  const SOLAR_TERMS_24 = [
    { idx: 0,  name: '입춘', hanja: '立春', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: true },
    { idx: 1,  name: '우수', hanja: '雨水', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: false },
    { idx: 2,  name: '경칩', hanja: '驚蟄', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: true },
    { idx: 3,  name: '춘분', hanja: '春分', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: false },
    { idx: 4,  name: '청명', hanja: '淸明', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: true },
    { idx: 5,  name: '곡우', hanja: '穀雨', season: 'spring', seasonLabel: '봄 · 생(生)', isJeol: false },
    { idx: 6,  name: '입하', hanja: '立夏', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: true },
    { idx: 7,  name: '소만', hanja: '小滿', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: false },
    { idx: 8,  name: '망종', hanja: '芒種', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: true },
    { idx: 9,  name: '하지', hanja: '夏至', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: false },
    { idx: 10, name: '소서', hanja: '小暑', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: true },
    { idx: 11, name: '대서', hanja: '大暑', season: 'summer', seasonLabel: '여름 · 장(長)', isJeol: false },
    { idx: 12, name: '입추', hanja: '立秋', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: true },
    { idx: 13, name: '처서', hanja: '處暑', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: false },
    { idx: 14, name: '백로', hanja: '白露', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: true },
    { idx: 15, name: '추분', hanja: '秋分', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: false },
    { idx: 16, name: '한로', hanja: '寒露', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: true },
    { idx: 17, name: '상강', hanja: '霜降', season: 'autumn', seasonLabel: '가을 · 수(收)', isJeol: false },
    { idx: 18, name: '입동', hanja: '立冬', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: true },
    { idx: 19, name: '소설', hanja: '小雪', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: false },
    { idx: 20, name: '대설', hanja: '大雪', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: true },
    { idx: 21, name: '동지', hanja: '冬至', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: false },
    { idx: 22, name: '소한', hanja: '小寒', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: true },
    { idx: 23, name: '대한', hanja: '大寒', season: 'winter', seasonLabel: '겨울 · 장(藏)', isJeol: false },
  ];

  // --------------------------------------------------------------------------
  // [A] 실험·가중치 설정값 (규칙 수정 시 이 블록부터 조정)
  // --------------------------------------------------------------------------
  const DEFAULT_CONFIG = {
    version: 'v0.3-24terms-anchor',

    // 기본 순환 주기 (60년 고정 / 비교군 검증 시 48, 50, 72 등 대입 가능)
    period: 60,

    // 기산점(t0) 계산 모드:
    //   'custom'      : 일간 + 월지 1차 후보군 규칙 (현재 기본값)
    //   'placeholder' : 초기 임시 공식 (월지 순서 + 일간)
    //   'manual'      : options.manualT0 값으로 강제 지정
    //   'random'      : 시드 기반 무작위 대조군 (백테스팅 비교용)
    startPointMode: 'custom',

    // 후보별 연도 표시 개수 (태어난 년도 기준)
    yearRange: {
      beforeCount: 1, // 출생 이전(뒤로) 1개
      afterCount: 2,  // 출생 이후(앞으로) 2개
    },

    // 4계절 기본 구간 (24절기 6칸씩 = 15년씩)
    seasonRatios: [
      { key: 'spring', label: '봄 · 생(生)', start: 0.0,  end: 0.25 },
      { key: 'summer', label: '여름 · 장(長)', start: 0.25, end: 0.50 },
      { key: 'autumn', label: '가을 · 수(收)', start: 0.50, end: 0.75 },
      { key: 'winter', label: '겨울 · 장(藏)', start: 0.75, end: 1.00 },
    ],

    // 체감 온도 · 풍속 계산 파라미터 (E(t) + 계절 기본값)
    seasonBaseTemp: { spring: 15, summer: 31, autumn: 12, winter: -7 },
    monthBaseTemp: [4, 10, 16, 22, 27, 32, 28, 21, 13, 5, -3, -9], // 인월(0) ~ 축월(11)
    elementTempMod: [1, 5, 0, -2, -5], // 목(0), 화(1), 토(2), 금(3), 수(4)
    branchElements: [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4], // 자(0) ~ 해(11)

    weights: {
      cycleSeasonTemp: 0.52,
      monthTemp: 0.36,
      daeunTemp: 0.6,
      seunTemp: 0.4,
      baseWind: 8,
      seunChungWind: 26,
      wolChungWind: 14,
      winterWindBonus: 9,
      autumnWindBonus: 6,
    },
  };

  // 작은 유틸: 음수 안전 나머지 연산
  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  // 날짜 유틸 (타임존 오차 없는 YYYY-MM-DD 순수 정수 계산)
  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function parseDateStr(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some((v) => !Number.isFinite(v))) return null;
    const [y, m, d] = parts;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    return { y, m, d: Math.min(d, daysInMonth(y, m)) };
  }

  function formatDateStr(y, m, d) {
    const yy = String(y).padStart(4, '0');
    const mm = String(m).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function addMonthsToDateStr(dateStr, deltaMonths) {
    const parsed = parseDateStr(dateStr);
    if (!parsed) return dateStr || '2000-02-04';
    const intMonths = Math.floor(deltaMonths);
    const fracMonths = deltaMonths - intMonths;
    const total = (parsed.y * 12 + (parsed.m - 1)) + intMonths;
    const ny = Math.floor(total / 12);
    const nm = mod(total, 12) + 1;
    const nd = Math.min(parsed.d, daysInMonth(ny, nm));

    if (Math.abs(fracMonths) < 1e-6) {
      return formatDateStr(ny, nm, nd);
    }
    const extraDays = Math.round(fracMonths * 30.4375);
    const dt = new Date(Date.UTC(ny, nm - 1, nd) + extraDays * 86400000);
    return formatDateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  function addDaysToDateStr(dateStr, deltaDays) {
    const parsed = parseDateStr(dateStr);
    if (!parsed) return dateStr || '2000-02-04';
    const dt = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d) + Math.round(deltaDays) * 86400000);
    return formatDateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  // 두 날짜(YYYY-MM-DD) 사이의 개월 수 (end - start)
  // 월말 보정 포함: 예) 2024-02-29 -> 2029-02-28 === 정확히 60.0개월
  function diffMonthsBetweenDates(startStr, endStr) {
    const a = parseDateStr(startStr);
    const b = parseDateStr(endStr);
    if (!a || !b) return 0;

    let monthDiff = (b.y - a.y) * 12 + (b.m - a.m);
    const aIsLast = a.d === daysInMonth(a.y, a.m);
    const bIsLast = b.d === daysInMonth(b.y, b.m);
    let dayDiff = 0;

    if (a.d === b.d || (bIsLast && a.d > b.d) || (aIsLast && bIsLast)) {
      dayDiff = 0;
    } else {
      dayDiff = b.d - a.d;
    }

    const baseDays = daysInMonth(b.y, b.m) || 30;
    return monthDiff + dayDiff / baseDays;
  }

  // 기준 시간점(anchorDate) 기준으로 특정 cycleNumber(0=기준 주기, -1=이전 60년, +1=다음 60년)의 24절기 표 생성
  function buildCycle24Schedule(anchorDateStr, cycleNumber, period) {
    const p = typeof period === 'number' && period > 0 ? period : 60;
    const cNum = typeof cycleNumber === 'number' ? cycleNumber : 0;
    const stepYears = p / 24;          // 60년 기준 2.5년
    const stepMonths = stepYears * 12; // 60년 기준 30개월

    return SOLAR_TERMS_24.map((term) => {
      const step = cNum * 24 + term.idx;
      const startMonths = step * stepMonths;
      const endMonths = (step + 1) * stepMonths;
      const startDate = addMonthsToDateStr(anchorDateStr, startMonths);
      const endDate = addMonthsToDateStr(anchorDateStr, endMonths);
      return {
        ...term,
        step,
        cycleNumber: cNum,
        stepYears,
        stepMonths,
        offsetYears: Number((step * stepYears).toFixed(2)),
        offsetYearsInCycle: Number((term.idx * stepYears).toFixed(2)),
        startDate,
        endDate,
        startYM: startDate.slice(0, 7).replace('-', '.'),
      };
    });
  }

  // 결정적(재현 가능한) 의사난수: 백테스팅 무작위 대조군(random t0)용
  function seededPseudoRandom(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  // 60갑자 인덱스(0~59) -> 간지 정보
  function getGanjiInfo(idx60) {
    const normalized = mod(idx60, 60);
    const stem = normalized % 10;
    const branch = normalized % 12;
    return {
      idx60: normalized,
      stem,
      branch,
      text: STEMS[stem] + BRANCHES[branch],
      hanja: STEMS_HANJA[stem] + BRANCHES_HANJA[branch],
    };
  }

  // 태어난 년도(birthYear) 기준: 뒤로(이전) beforeCount개, 앞으로(이후) afterCount개 산출
  function getCandidateYears(birthYear, targetIdx60, beforeCount, afterCount) {
    const bCount = typeof beforeCount === 'number' ? beforeCount : 1;
    const aCount = typeof afterCount === 'number' ? afterCount : 2;
    const birthIdx60 = mod(birthYear - 4, 60);
    const diffForward = mod(targetIdx60 - birthIdx60, 60); // 0 ~ 59
    const firstAfterYear = birthYear + diffForward;        // >= birthYear

    const before = [];
    for (let k = bCount; k >= 1; k--) {
      const year = firstAfterYear - 60 * k;
      before.push({
        year,
        ageDiff: year - birthYear,
        relation: 'before',
      });
    }

    const after = [];
    for (let k = 0; k < aCount; k++) {
      const year = firstAfterYear + 60 * k;
      after.push({
        year,
        ageDiff: year - birthYear,
        relation: 'after',
      });
    }

    return {
      before,
      after,
      all: [...before, ...after],
    };
  }

  // --------------------------------------------------------------------------
  // [B] 주기 함수 T = getPeriod(saju, options)
  // --------------------------------------------------------------------------
  function getPeriod(saju, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    if (typeof cfg.periodOverride === 'number' && cfg.periodOverride > 0) {
      return cfg.periodOverride;
    }
    return cfg.period;
  }

  // --------------------------------------------------------------------------
  // [C-1] 1차 기산점 후보군 2개(기본 / 반대·충) + 해당 연도 목록 생성
  // --------------------------------------------------------------------------
  function buildStartPointCandidates(saju, config) {
    const cfg = config || DEFAULT_CONFIG;
    const yearRange = cfg.yearRange || DEFAULT_CONFIG.yearRange;
    const birthYear = saju.birthYear || 2000;
    const birthIdx60 = mod(birthYear - 4, 60);

    const dayStem = saju.pillars.day.stem;
    const monthBranch = saju.pillars.month.branch;
    const yearStem = saju.pillars.year.stem;
    const isYangYear = yearStem % 2 === 0;
    const isForward = typeof saju.isForward === 'boolean'
      ? saju.isForward
      : (isYangYear && saju.gender === 'M') || (!isYangYear && saju.gender === 'F');

    const dayIsYang = dayStem % 2 === 0;
    const monthIsYang = monthBranch % 2 === 0;
    const parityMatch = dayIsYang === monthIsYang;

    const shift = parityMatch ? 0 : (isForward ? 1 : -1);
    const effBranch = mod(monthBranch + shift, 12);

    const primaryIdx60 = mod(6 * dayStem - 5 * effBranch, 60);
    const oppositeIdx60 = mod(primaryIdx60 + 30, 60);

    const buildItem = (index, key, label, idx60) => {
      const info = getGanjiInfo(idx60);
      const t0 = mod(birthIdx60 - idx60, 60);
      const years = getCandidateYears(birthYear, idx60, yearRange.beforeCount, yearRange.afterCount);
      return {
        index,
        key,
        label,
        ...info,
        t0,
        years,
      };
    };

    const primary = buildItem(0, 'primary', '후보 1 (기본)', primaryIdx60);
    const opposite = buildItem(1, 'opposite', '후보 2 (반대·충)', oppositeIdx60);

    const rawPairText = STEMS[dayStem] + BRANCHES[monthBranch];
    const genderLabel = saju.gender === 'M' ? '남' : '여';
    const yearYYLabel = isYangYear ? '양간' : '음간';
    const shiftLabel = shift === 1 ? '뒤(+1)' : '앞(-1)';

    const derivationText = parityMatch
      ? `일간 ${STEMS[dayStem]}(${dayIsYang ? '양' : '음'}) + 월지 ${BRANCHES[monthBranch]}(${monthIsYang ? '양' : '음'}) → 음양 일치 → ${primary.text} / ${opposite.text}`
      : `일간 ${STEMS[dayStem]}(${dayIsYang ? '양' : '음'}) + 월지 ${BRANCHES[monthBranch]}(${monthIsYang ? '양' : '음'}) → ${rawPairText} 없음 · ${genderLabel}+${yearYYLabel}(${isForward ? '순행' : '역행'}) → 월지 ${shiftLabel} ${BRANCHES[effBranch]} → ${primary.text} / ${opposite.text}`;

    return {
      candidates: [primary, opposite],
      derivation: {
        dayStem,
        monthBranch,
        rawPairText,
        parityMatch,
        isYangYear,
        isForward,
        shift,
        effBranch,
        effBranchChar: BRANCHES[effBranch],
        text: derivationText,
      },
      derivationText,
    };
  }

  // --------------------------------------------------------------------------
  // [C-2] 후보 1 vs 후보 2 판별 슬롯 (차후 2차 판별 로직 작성 위치)
  // --------------------------------------------------------------------------
  function selectCandidate(saju, candidates, options) {
    if (options && (options.candidateIndex === 0 || options.candidateIndex === 1)) {
      return {
        index: options.candidateIndex,
        selectedBy: 'user_toggle',
        note: '화면 선택',
      };
    }

    /* ------------------------------------------------------------------------
     * TODO: 차후 후보 1 vs 후보 2 자동 판별 로직을 여기에 구현하세요.
     * ---------------------------------------------------------------------- */
    return {
      index: 0,
      selectedBy: 'default_primary',
      note: '판별 규칙 대기 중 (기본: 후보 1)',
    };
  }

  // --------------------------------------------------------------------------
  // [C-3] ★ 기산점 함수 t0 = getStartPoint(saju, options)
  // --------------------------------------------------------------------------
  function getStartPoint(saju, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    const period = getPeriod(saju, cfg);
    const mode = cfg.startPointMode || 'custom';

    if (!saju || !saju.pillars) {
      return {
        t0: 0,
        period,
        mode,
        modeLabel: '기본값',
        reason: '사주 데이터 없음',
        selectedIndex: 0,
        selectedCandidate: null,
        candidates: [],
        derivation: null,
        meta: {},
      };
    }

    const monthOrder = saju.monthOrder ?? mod(saju.pillars.month.branch - 2, 12);
    const dayStem = saju.pillars.day.stem;
    const candidateBundle = buildStartPointCandidates(saju, cfg);

    if (mode === 'manual' && typeof cfg.manualT0 === 'number') {
      const t0 = mod(cfg.manualT0, period);
      return {
        t0,
        period,
        mode: 'manual',
        modeLabel: '수동 지정',
        reason: `manualT0=${cfg.manualT0} 적용`,
        selectedIndex: 0,
        selectedCandidate: candidateBundle.candidates[0],
        candidates: candidateBundle.candidates,
        derivation: candidateBundle.derivation,
        meta: { monthOrder, dayStem },
      };
    }

    if (mode === 'random') {
      const seed = (saju.birthYear || 2000) * 10000 + (saju.birthMonth || 1) * 100 + (saju.birthDay || 1);
      const t0 = Math.floor(seededPseudoRandom(seed) * period);
      return {
        t0,
        period,
        mode: 'random',
        modeLabel: '무작위 대조군',
        reason: '시드 기반 가짜 기산점(검증 비교용)',
        selectedIndex: 0,
        selectedCandidate: candidateBundle.candidates[0],
        candidates: candidateBundle.candidates,
        derivation: candidateBundle.derivation,
        meta: { seed },
      };
    }

    if (mode === 'custom') {
      const selection = selectCandidate(saju, candidateBundle.candidates, options);
      const chosen = candidateBundle.candidates[selection.index] || candidateBundle.candidates[0];
      const t0 = mod(chosen.t0, period);

      return {
        t0,
        period,
        mode: 'custom',
        modeLabel: '일간+월지 1차 후보',
        reason: candidateBundle.derivationText,
        selectedIndex: chosen.index,
        selectedBy: selection.selectedBy,
        selectionNote: selection.note,
        selectedCandidate: chosen,
        candidates: candidateBundle.candidates,
        derivation: candidateBundle.derivation,
        meta: {
          monthOrder,
          dayStem,
          daeunStartAge: saju.daeunStartAge,
          isForward: saju.isForward,
        },
      };
    }

    const t0 = mod(monthOrder * 5 + dayStem * 2, period);
    return {
      t0,
      period,
      mode: 'placeholder',
      modeLabel: '임시 공식',
      reason: '월지 순서(×5) + 일간(×2) 기반 임시 위상',
      selectedIndex: 0,
      selectedCandidate: candidateBundle.candidates[0],
      candidates: candidateBundle.candidates,
      derivation: candidateBundle.derivation,
      meta: { monthOrder, dayStem },
    };
  }

  // --------------------------------------------------------------------------
  // [D] 외부 환경 함수 E(t) = getEnvironment(...)
  // --------------------------------------------------------------------------
  function getEnvironment({ solarMonthIdx, daeun, seunBranch, hasSeunChung, hasWolChung, cycleSeason }, config) {
    const cfg = config || DEFAULT_CONFIG;
    const w = cfg.weights;
    const mIdx = mod(solarMonthIdx, 12);
    const monthTemp = cfg.monthBaseTemp[mIdx];
    const daeunEl = daeun ? daeun.branchEl : 0;
    const seunEl = seunBranch !== null && seunBranch !== undefined ? cfg.branchElements[seunBranch] : 0;

    const envTempDelta =
      monthTemp * w.monthTemp +
      cfg.elementTempMod[daeunEl] * w.daeunTemp +
      cfg.elementTempMod[seunEl] * w.seunTemp;

    let wind = w.baseWind + (hasSeunChung ? w.seunChungWind : 0) + (hasWolChung ? w.wolChungWind : 0);
    if (cycleSeason === 'winter') wind += w.winterWindBonus;
    if (cycleSeason === 'autumn') wind += w.autumnWindBonus;

    return {
      monthIdx: mIdx,
      monthTemp,
      daeunEl,
      seunEl,
      envTempDelta,
      wind,
    };
  }

  // --------------------------------------------------------------------------
  // [E] 통합 평가 함수 evaluate(...)
  //     options.anchorDate / options.currentDate 전달 시:
  //       선택된 anchorDate 가 '입춘(0번)'이 되고 60년을 24절기(2.5년/칸)로 분할 평가
  // --------------------------------------------------------------------------
  function evaluate(saju, age, solarMonthIdx, baseState, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    const startPoint = getStartPoint(saju, options);
    const period = startPoint.period;
    const stepYears = period / 24;          // 60년 -> 2.5년
    const stepMonths = stepYears * 12;      // 60년 -> 30개월

    const anchorDate = options && parseDateStr(options.anchorDate) ? options.anchorDate : null;
    const currentDate = options && parseDateStr(options.currentDate) ? options.currentDate : null;

    let phase;
    let yearsFromAnchor = null;
    let monthsFromAnchor = null;
    let cycleNumber = 0;

    if (anchorDate && currentDate) {
      monthsFromAnchor = diffMonthsBetweenDates(anchorDate, currentDate);
      yearsFromAnchor = monthsFromAnchor / 12;
      phase = mod(yearsFromAnchor, period);
      cycleNumber = Math.floor((monthsFromAnchor + 0.01) / (period * 12));
    } else {
      phase = mod(startPoint.t0 + age, period);
      yearsFromAnchor = phase;
      monthsFromAnchor = phase * 12;
    }

    const phaseNorm = phase / period; // 0.0 ~ 1.0
    const slot24 = mod(Math.floor(phase / stepYears + 1e-4), 24);
    const term24Base = SOLAR_TERMS_24[slot24];
    const step = cycleNumber * 24 + slot24;

    const cycleTerm24 = {
      ...term24Base,
      step,
      cycleNumber,
      stepYears,
      stepMonths,
      offsetYearsFromAnchor: Number(yearsFromAnchor.toFixed(2)),
      offsetYearsInCycle: Number((slot24 * stepYears).toFixed(2)),
      anchorDate,
      currentDate,
      slotStartDate: anchorDate ? addMonthsToDateStr(anchorDate, step * stepMonths) : null,
      slotEndDate: anchorDate ? addMonthsToDateStr(anchorDate, (step + 1) * stepMonths) : null,
    };

    const cycleSeason = term24Base.season;
    const cyclePhase = term24Base.seasonLabel;
    const cycleWave = -Math.cos(2 * Math.PI * phaseNorm);

    const environment = getEnvironment(
      {
        solarMonthIdx,
        daeun: baseState.daeun,
        seunBranch: baseState.seun.branch,
        hasSeunChung: baseState.hasSeunChung,
        hasWolChung: baseState.hasWolChung,
        cycleSeason,
      },
      cfg
    );

    const temp = Math.round(cfg.seasonBaseTemp[cycleSeason] * cfg.weights.cycleSeasonTemp + environment.envTempDelta);
    const wind = environment.wind;

    let moodTag = 'stable';
    let moodTitle = '평온한 순환의 시기';
    let moodDesc = '계절의 리듬에 맞춰 꾸준히 씨앗을 가꾸기 좋은 안정적인 기류입니다.';

    if (baseState.hasSeunChung) {
      moodTag = 'chung_wind';
      moodTitle = '강풍 · 변동과 돌파의 기류';
      moodDesc = `올해 세운(${baseState.seun.text})에 충(沖)이 걸려 변화의 바람이 강합니다. 무리한 확장보다 방향 점검과 유연한 대응이 유리합니다.`;
    } else if (temp <= 1) {
      moodTag = 'winter_store';
      moodTitle = '한겨울 · 저장과 내실의 시간';
      moodDesc = '차가운 공기가 감도는 저장기입니다. 바깥 원정보다 체력 회복, 지식 축적, 다음 봄을 위한 설계에 보너스가 붙습니다.';
    } else if (temp >= 26) {
      moodTag = 'summer_expand';
      moodTitle = '한여름 · 확장과 과열 경계';
      moodDesc = '태양 에너지가 정점에 달한 성장기입니다. 추진력과 성과가 극대화되지만 체력·멘탈 과열 관리가 핵심 변수입니다.';
    } else if (cycleSeason === 'autumn') {
      moodTag = 'autumn_harvest';
      moodTitle = '가을 · 수확과 가지치기';
      moodDesc = '선선한 바람 속에 결실을 거두는 시기입니다. 그동안 벌여둔 일을 자산화하고 불필요한 가지를 정리할 때입니다.';
    } else if (cycleSeason === 'spring') {
      moodTag = 'spring_seed';
      moodTitle = '봄 · 탐색과 파종의 아침';
      moodDesc = '안개가 걷히고 새싹이 돋는 오르막입니다. 작은 시도와 새로운 배움, 인맥의 씨앗을 뿌리기에 최적의 날씨입니다.';
    }

    return {
      engineVersion: cfg.version,
      startPoint,
      period,
      phase60: Number(phase.toFixed(2)),
      phaseNorm: Number(phaseNorm.toFixed(4)),
      cycleWave: Number(cycleWave.toFixed(4)),
      cyclePhase,
      cycleSeason,
      cycleTerm24,
      temp,
      wind,
      moodTag,
      moodTitle,
      moodDesc,
      environment,
    };
  }

  // --------------------------------------------------------------------------
  // [F] 임상/검증 DB 기록용 스냅샷 헬퍼
  // --------------------------------------------------------------------------
  function buildBacktestRecord(person, saju, age, solarMonthIdx, evaluated, actualEventTags) {
    return {
      personId: person?.id || null,
      birthDate: person?.birthDate || null,
      gender: saju?.gender || null,
      pillars: saju?.pillars
        ? {
            year: saju.pillars.year.stemChar + saju.pillars.year.branchChar,
            month: saju.pillars.month.stemChar + saju.pillars.month.branchChar,
            day: saju.pillars.day.stemChar + saju.pillars.day.branchChar,
            hour: saju.pillars.hour ? saju.pillars.hour.stemChar + saju.pillars.hour.branchChar : null,
          }
        : null,
      age: Number(age.toFixed ? age.toFixed(2) : age),
      solarMonthIdx,
      engineVersion: evaluated?.engineVersion || DEFAULT_CONFIG.version,
      startPointMode: evaluated?.startPoint?.mode || null,
      selectedCandidate: evaluated?.startPoint?.selectedCandidate?.text || null,
      anchorDate: evaluated?.cycleTerm24?.anchorDate || null,
      currentDate: evaluated?.cycleTerm24?.currentDate || null,
      term24: evaluated?.cycleTerm24?.name || null,
      t0: evaluated?.startPoint?.t0 ?? null,
      period: evaluated?.period ?? null,
      phase: evaluated?.phase60 ?? null,
      cycleSeason: evaluated?.cycleSeason || null,
      cycleWave: evaluated?.cycleWave ?? null,
      moodTag: evaluated?.moodTag || null,
      actualEventTags: Array.isArray(actualEventTags) ? actualEventTags : [],
    };
  }

  // 전역 등록 (app.jsx에서 window.CycleEngine 으로 호출)
  global.CycleEngine = {
    config: DEFAULT_CONFIG,
    SOLAR_TERMS_24,
    daysInMonth,
    parseDateStr,
    formatDateStr,
    addMonthsToDateStr,
    addDaysToDateStr,
    diffMonthsBetweenDates,
    buildCycle24Schedule,
    getPeriod,
    getGanjiInfo,
    getCandidateYears,
    buildStartPointCandidates,
    selectCandidate,
    getStartPoint,
    getEnvironment,
    evaluate,
    buildBacktestRecord,
  };
})(window);
