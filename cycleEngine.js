/* ============================================================================
 * cycleEngine.js — 2차: 자연순환 기산점(t0) & 계절·기후 계산 엔진 뼈대
 *
 * [설계 원칙]
 * 1. 이 파일에는 1차 만세력(8자) 계산을 넣지 않고, 사주 엔진이 넘겨준 결과(saju)만 사용합니다.
 * 2. 브라우저 직접 실행(GitHub Pages) 호환을 위해 import/export 문을 쓰지 않고
 *    전역 객체 window.CycleEngine 에 등록합니다.
 * 3. 차후 유료·공개 전환 시 이 파일의 로직만 백엔드 서버(Node/Python)로 옮겨 보호합니다.
 *
 * [함수 구조]
 *   y(t) = f((t - t0) / T) + E(t)
 *   - getStartPoint(saju, options) : 기산점(t0, 시작 위상 0 ~ T-1) 산출
 *   - getPeriod(saju, options)     : 순환 주기(T) 반환 (기본 60년, 비교군 교체 가능)
 *   - getEnvironment(params)       : 외부 환경 E(t) (절기월·대운·세운·충) 계산
 *   - evaluate(saju, age, mIdx, baseState, options) : 최종 상태·체감기후·해설 생성
 * ============================================================================ */

(function (global) {
  'use strict';

  // --------------------------------------------------------------------------
  // [A] 실험·가중치 설정값 (규칙 수정 시 이 블록부터 조정)
  // --------------------------------------------------------------------------
  const DEFAULT_CONFIG = {
    version: 'v0.1-skeleton',

    // 기본 순환 주기 (60년 고정 / 비교군 검증 시 48, 50, 72 등 대입 가능)
    period: 60,

    // 기산점(t0) 계산 모드:
    //   'placeholder' : 현재 임시 공식 (월지 순서 + 일간) — 동작 확인용
    //   'custom'      : 직접 정의할 자연순환 기산점 공식 슬롯 (아래 TODO 수정)
    //   'manual'      : options.manualT0 값으로 강제 지정 (특정 위상 테스트)
    //   'random'      : 시드 기반 무작위 대조군 (백테스팅 비교용)
    startPointMode: 'placeholder',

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
  // [C] ★ 기산점 함수 t0 = getStartPoint(saju, options)
  //
  // 사용 가능한 saju 입력 필드:
  //   saju.birthYear, saju.birthMonth, saju.birthDay, saju.birthHour, saju.birthMinute
  //   saju.sajuYear, saju.gender ('M'|'F'), saju.isForward (bool), saju.daeunStartAge
  //   saju.monthOrder (인월=0 ~ 축월=11), saju.termName
  //   saju.pillars.year / month / day / hour:
  //     { stem(0~9), branch(0~11), stemChar, branchChar, stemEl(0~4), branchEl(0~4), stemSipsin, branchSipsin }
  //     (시간 미상일 때 saju.pillars.hour === null)
  //   saju.elCounts: [목, 화, 토, 금, 수] 개수 배열
  //   saju.utcMs, saju.currTermUtc, saju.nextTermUtc
  // --------------------------------------------------------------------------
  function getStartPoint(saju, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    const period = getPeriod(saju, cfg);
    const mode = cfg.startPointMode || 'placeholder';

    if (!saju || !saju.pillars) {
      return {
        t0: 0,
        period,
        mode,
        modeLabel: '기본값',
        reason: '사주 데이터 없음',
        meta: {},
      };
    }

    const monthOrder = saju.monthOrder ?? mod(saju.pillars.month.branch - 2, 12);
    const dayStem = saju.pillars.day.stem;

    // 1) 수동 지정 모드 (특정 t0 테스트용)
    if (mode === 'manual' && typeof cfg.manualT0 === 'number') {
      const t0 = mod(cfg.manualT0, period);
      return {
        t0,
        period,
        mode: 'manual',
        modeLabel: '수동 지정',
        reason: `manualT0=${cfg.manualT0} 적용`,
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
        meta: { seed },
      };
    }

    // 3) ★ 사용자 정의 기산점 공식 슬롯 (여기에 실제 자연순환 규칙을 작성)
    if (mode === 'custom') {
      /* ----------------------------------------------------------------------
       * TODO: 자연순환운명학 기산점(입춘점) 규칙 구현 영역
       *
       * 예시 아이디어(실제 공식 확정 시 교체):
       *   const yStem = saju.pillars.year.stem;
       *   const mBranch = saju.pillars.month.branch;
       *   const dBranch = saju.pillars.day.branch;
       *   const hBranch = saju.pillars.hour ? saju.pillars.hour.branch : null;
       *   const startAge = saju.daeunStartAge;
       *
       *   // 최종 반환값 t0는 0 ~ (period - 1) 범위로 정규화
       *   const t0 = mod(계산식, period);
       * -------------------------------------------------------------------- */
      const t0 = mod(monthOrder * 5 + dayStem * 2, period);
      return {
        t0,
        period,
        mode: 'custom',
        modeLabel: '사용자 공식 (미완성·임시값)',
        reason: 'TODO: cycleEngine.js의 custom 분기에 실제 기산점 공식을 입력하세요.',
        meta: {
          monthOrder,
          dayStem,
          daeunStartAge: saju.daeunStartAge,
          isForward: saju.isForward,
        },
      };
    }

    // 4) 기본 임시 공식 (기존 app.jsx 동작과 동일)
    const t0 = mod(monthOrder * 5 + dayStem * 2, period);
    return {
      t0,
      period,
      mode: 'placeholder',
      modeLabel: '임시 공식',
      reason: '월지 순서(×5) + 일간(×2) 기반 임시 위상',
      meta: { monthOrder, dayStem },
    };
  }

  // --------------------------------------------------------------------------
  // [D] 외부 환경 함수 E(t) = getEnvironment(...)
  //     (개인 60년 파동과 외부 절기·대운·세운·충 신호를 분리해 계산)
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
  //     saju + age + solarMonthIdx + baseState(대운/세운/월운/충) -> 화면·분석용 JSON
  // --------------------------------------------------------------------------
  function evaluate(saju, age, solarMonthIdx, baseState, options) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, options || {});
    const startPoint = getStartPoint(saju, cfg);
    const period = startPoint.period;

    // 위상 계산: (기산점 + 나이) mod T
    const phase = mod(startPoint.t0 + age, period);
    const phaseNorm = phase / period; // 0.0 ~ 1.0

    // 주기 1바퀴(T) 안에 상승·하강이 정확히 1번 끝나도록 2π 사용 (-1: 겨울 바닥 ~ +1: 여름 정점)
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

    // 분위기 문구 (추후 AI 통변 계층에 구조화 JSON으로 넘기기 좋은 기본 태그)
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
  // [F] 임상/검증 DB 기록용 스냅샷 헬퍼 (3년차 백테스팅 대비 뼈대)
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
    getStartPoint,
    getEnvironment,
    evaluate,
    buildBacktestRecord,
  };
})(window);
