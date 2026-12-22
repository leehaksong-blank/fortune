/* ============================================================================
 * cycleEngine.js — 2차: 자연순환 기산점(t0) & 계절·기후 계산 엔진 (v0.2)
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

  // --------------------------------------------------------------------------
  // [A] 실험·가중치 설정값 (규칙 수정 시 이 블록부터 조정)
  // --------------------------------------------------------------------------
  const DEFAULT_CONFIG = {
    version: 'v0.2-daystem-monthbranch',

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

    // 4계절 기본 구간 (60년 주기 기준 비율: 0.0 ~ 1.0)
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
      // t0 = (birthYear의 60갑자 - 후보 60갑자) mod 60
      // => 해당 후보 연도(age = candidateYear - birthYear)에서 phase = mod(t0 + age, 60) === 0 (입춘 시작!)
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
    // 1) 화면에서 사용자가 직접 후보 1/2를 눌러 비교할 때 우선 적용
    if (options && (options.candidateIndex === 0 || options.candidateIndex === 1)) {
      return {
        index: options.candidateIndex,
        selectedBy: 'user_toggle',
        note: '화면 선택',
      };
    }

    /* ------------------------------------------------------------------------
     * TODO: 차후 후보 1 vs 후보 2 자동 판별 로직을 여기에 구현하세요.
     *
     * 사용 가능 재료:
     *   saju.pillars (year/month/day/hour), saju.elCounts, saju.daeunList,
     *   saju.daeunStartAge, saju.gender, saju.isForward, candidates[0], candidates[1]
     *
     * 반환: { index: 0 또는 1, selectedBy: 'auto_rule', note: '판별 근거' }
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

    // 1) 수동 지정 모드 (특정 t0 테스트용)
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

    // 2) 무작위 대조군 모드 (실증 비교·백테스팅용)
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

    // 3) ★ 일간 + 월지 기반 1차 후보군 공식 (현재 기본값)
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

    // 4) 초기 임시 공식 (placeholder)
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
  // --------------------------------------------------------------------------
  function evaluate(saju, age, solarMonthIdx, baseState, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    const startPoint = getStartPoint(saju, options);
    const period = startPoint.period;

    // 위상 계산: (기산점 + 나이) mod T
    const phase = mod(startPoint.t0 + age, period);
    const phaseNorm = phase / period; // 0.0 ~ 1.0

    // 주기 1바퀴(T) 안에 상승·하강이 정확히 1번 끝나도록 2π 사용
    const cycleWave = -Math.cos(2 * Math.PI * phaseNorm);

    // 4계절 구간 판별
    let seasonInfo = cfg.seasonRatios[0];
    for (const s of cfg.seasonRatios) {
      if (phaseNorm >= s.start && phaseNorm < s.end) {
        seasonInfo = s;
        break;
      }
    }
    const cycleSeason = seasonInfo.key;
    const cyclePhase = seasonInfo.label;

    // 외부 환경 E(t) 결합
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
      age: Math.round(age),
      solarMonthIdx,
      engineVersion: evaluated?.engineVersion || DEFAULT_CONFIG.version,
      startPointMode: evaluated?.startPoint?.mode || null,
      selectedCandidate: evaluated?.startPoint?.selectedCandidate?.text || null,
      candidateYears: evaluated?.startPoint?.selectedCandidate?.years?.all?.map((x) => x.year) || [],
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
