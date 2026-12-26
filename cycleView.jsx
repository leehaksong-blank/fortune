/* ============================================================================
 * cycleView.jsx — 트랙 B: 자연순환운명학 24절기 파노라마 전용 뷰
 * - 정통 명리학 요소(대운·세운·월운·충)를 분리하고 60년 순환·24절기·입춘 기산점에 집중
 * ============================================================================ */

function CycleView({
  activePerson,
  peopleCount,
  onOpenNewPerson,
  onOpenLoadModal,
  onSwitchToMyeongri,
  onGoHome,
}) {
  const [cursorDateStr, setCursorDateStr] = React.useState(() => getTodayDateStr());
  const [anchorDateOverride, setAnchorDateOverride] = React.useState(null);
  const [isAutoTravel, setIsAutoTravel] = React.useState(false);
  const [cinemaMode, setCinemaMode] = React.useState(false);
  const [soundOn, setSoundOn] = React.useState(false);
  const [useTermBg, setUseTermBg] = React.useState(true);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = React.useState(0);
  const [viewCycleNum, setViewCycleNum] = React.useState(0);
  const scrubResidualDaysRef = React.useRef(0);

  const { isMobile, isPortrait, isTouch, isCompactHeight } = useDeviceProfile();
  const [mobileHudOpen, setMobileHudOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const activeTermBtnRef = React.useRef(null);

  // 24절기 해설 JSON 상태
  const [termsGuide, setTermsGuide] = React.useState(null);
  const [termsGuideError, setTermsGuideError] = React.useState(false);
  const [showTermGuideModal, setShowTermGuideModal] = React.useState(false);

  React.useEffect(() => {
    fetch('./solar_terms_24.json')
      .then((res) => { if (!res.ok) throw new Error('JSON load failed'); return res.json(); })
      .then((json) => { setTermsGuide(json); setTermsGuideError(false); })
      .catch(() => setTermsGuideError(true));
  }, []);

  const saju = React.useMemo(
    () => SajuEngine.calculate(activePerson, { candidateIndex: selectedCandidateIdx }),
    [activePerson, selectedCandidateIdx]
  );

  const defaultAnchorDate = React.useMemo(() => {
    const chosen = saju?.startPoint?.selectedCandidate || saju?.startPoint?.candidates?.[0];
    const yr = chosen?.years?.after?.[0]?.year || saju?.birthYear || 2000;
    return getIpchunDateKST(yr);
  }, [saju?.birthYear, selectedCandidateIdx, saju?.startPoint?.selectedCandidate?.idx60]);

  const anchorDate = anchorDateOverride || defaultAnchorDate;

  const age = React.useMemo(() => {
    const birthDate = activePerson?.birthDate;
    if (!birthDate) return 0;
    if (window.CycleEngine?.diffMonthsBetweenDates) {
      return window.CycleEngine.diffMonthsBetweenDates(birthDate, cursorDateStr) / 12;
    }
    return (Number(cursorDateStr.slice(0, 4)) || 2026) - (Number(birthDate.slice(0, 4)) || 2000);
  }, [activePerson?.birthDate, cursorDateStr]);

  const sliderAge = Math.max(0, Math.min(100, age));

  React.useEffect(() => {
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

  React.useEffect(() => {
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

  const solarCtx = React.useMemo(() => getSolarContextForDate(cursorDateStr), [cursorDateStr]);

  const ageState = React.useMemo(
    () =>
      SajuEngine.getAgeState(saju, age, solarCtx.monthIdx, {
        candidateIndex: selectedCandidateIdx,
        anchorDate,
        currentDate: cursorDateStr,
      }),
    [saju, age, solarCtx.monthIdx, selectedCandidateIdx, anchorDate, cursorDateStr]
  );

  const anchorAge = React.useMemo(() => {
    const birthDate = activePerson?.birthDate;
    if (!birthDate) return 0;
    if (window.CycleEngine?.diffMonthsBetweenDates) {
      return window.CycleEngine.diffMonthsBetweenDates(birthDate, anchorDate) / 12;
    }
    return Number(anchorDate.slice(0, 4)) - Number(birthDate.slice(0, 4));
  }, [activePerson?.birthDate, anchorDate]);

  const period = ageState?.period || saju?.startPoint?.period || 60;
  const stepYears = period / 24;
  const stepMonths = stepYears * 12;
  const currentCycleNumber = ageState?.cycleTerm24?.cycleNumber ?? 0;

  React.useEffect(() => { setViewCycleNum(currentCycleNumber); }, [currentCycleNumber]);

  const schedule24 = React.useMemo(() => {
    if (window.CycleEngine?.buildCycle24Schedule) {
      const list = window.CycleEngine.buildCycle24Schedule(anchorDate, viewCycleNum, period);
      const birthDate = activePerson?.birthDate;
      return list.map((item) => {
        const startAge = birthDate
          ? window.CycleEngine.diffMonthsBetweenDates(birthDate, item.startDate) / 12
          : item.offsetYears;
        return { ...item, startAge: Number(startAge.toFixed(1)) };
      });
    }
    return [];
  }, [anchorDate, viewCycleNum, period, activePerson?.birthDate]);

  const activeClimate = React.useMemo(() => {
    if (!ageState) return { season: 'spring', temp: 16, wind: 10 };
    return { season: ageState.cycleSeason, temp: ageState.temp, wind: ageState.wind };
  }, [ageState]);

  const activeTermIdx = ageState?.cycleTerm24?.idx ?? null;
  const activeBgUrl = useTermBackgroundUrl(activeTermIdx, useTermBg, isPortrait);
  const hasCustomBg = Boolean(activeBgUrl);
  const currentTermGuide = termsGuide?.terms?.[activeTermIdx] || null;

  useAmbientSound(soundOn, activeClimate.wind);

  React.useEffect(() => {
    if (isMobile && activeTermBtnRef.current?.scrollIntoView) {
      activeTermBtnRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [isMobile, activeTermIdx, viewCycleNum]);

  const handleScrubAge = React.useCallback((delta) => {
    setIsAutoTravel(false);
    scrubResidualDaysRef.current += delta * 365.2425;
    const wholeDays = Math.trunc(scrubResidualDaysRef.current);
    if (wholeDays === 0) return;
    scrubResidualDaysRef.current -= wholeDays;

    setCursorDateStr((prev) => {
      const next = window.CycleEngine ? window.CycleEngine.addDaysToDateStr(prev, wholeDays) : prev;
      const ny = Number(next.slice(0, 4));
      return ny < 1800 || ny > 2200 ? prev : next;
    });
  }, []);

  const handleSelectAnchorYear = React.useCallback((candidateIdx, year) => {
    const ipchunStr = getIpchunDateKST(year);
    setSelectedCandidateIdx(candidateIdx);
    setAnchorDateOverride(ipchunStr);
    setCursorDateStr(ipchunStr);
    setIsAutoTravel(false);
  }, []);

  const handleSetCustomAnchorDate = React.useCallback((dateStr) => {
    if (!dateStr || !window.CycleEngine?.parseDateStr(dateStr)) return;
    setAnchorDateOverride(dateStr);
    setCursorDateStr(dateStr);
    setIsAutoTravel(false);
  }, []);

  const handleStep24 = React.useCallback((dir) => {
    if (!window.CycleEngine) return;
    const monthsFromAnchor = window.CycleEngine.diffMonthsBetweenDates(anchorDate, cursorDateStr);
    const slotFloat = monthsFromAnchor / stepMonths;
    const targetStep = dir > 0 ? Math.floor(slotFloat + 0.01) + 1 : Math.ceil(slotFloat - 0.01) - 1;
    const nextStr = window.CycleEngine.addMonthsToDateStr(anchorDate, targetStep * stepMonths);
    const ny = Number(nextStr.slice(0, 4));
    if (ny < 1800 || ny > 2200) return;
    setCursorDateStr(nextStr);
    setIsAutoTravel(false);
  }, [anchorDate, cursorDateStr, stepMonths]);

  const handleJumpTerm24 = React.useCallback((termIdx) => {
    if (!window.CycleEngine) return;
    const targetStep = viewCycleNum * 24 + termIdx;
    const nextStr = window.CycleEngine.addMonthsToDateStr(anchorDate, targetStep * stepMonths);
    const ny = Number(nextStr.slice(0, 4));
    if (ny < 1800 || ny > 2200) return;
    setCursorDateStr(nextStr);
    setIsAutoTravel(false);
  }, [anchorDate, viewCycleNum, stepMonths]);

  const handleJumpAge = React.useCallback((targetAge) => {
    if (!activePerson?.birthDate) return;
    const months = Math.round(targetAge * 12);
    const nextStr = window.CycleEngine
      ? window.CycleEngine.addMonthsToDateStr(activePerson.birthDate, months)
      : fallbackAddMonths(activePerson.birthDate, months);
    setCursorDateStr(nextStr);
    setIsAutoTravel(false);
  }, [activePerson?.birthDate]);

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden select-none">
      <TermBackgroundLayer bgUrl={activeBgUrl} />
      <PanoramaCanvas
        climate={activeClimate}
        age={age}
        termIdx={activeTermIdx}
        hasCustomBg={hasCustomBg}
        enableDrag={!isTouch}
        onScrubAge={handleScrubAge}
      />

      {cinemaMode && (
        <button
          onClick={() => setCinemaMode(false)}
          className="fixed top-4 right-4 z-40 px-3.5 py-2 rounded-full bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-xs font-bold text-white backdrop-blur-md shadow-lg"
        >
          👁️ UI 다시 보기
        </button>
      )}

      {!cinemaMode && (
        <div
          className={`pointer-events-none fixed inset-0 z-20 w-full max-w-full overflow-hidden flex flex-col justify-between ${isMobile ? 'p-2.5 gap-2' : 'p-3 sm:p-5 gap-2'}`}
          style={isMobile ? { paddingTop: 'max(0.625rem, env(safe-area-inset-top))', paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' } : undefined}
        >
          {/* 상단 바 */}
          {isMobile ? (
            <div className="pointer-events-auto relative space-y-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-xl">
                <div className="flex items-center gap-2 min-w-0">
                  <button type="button" onClick={onGoHome} className="px-2 py-1 rounded-lg bg-slate-800 text-xs">🏠</button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 font-bold shrink-0">자연순환</span>
                      <span className="text-xs font-black text-white truncate max-w-[100px]">{activePerson?.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">{activePerson?.birthDate}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => setShowTermGuideModal(true)} className="px-2 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-[11px] font-bold">📖</button>
                  <button type="button" onClick={() => setCinemaMode(true)} className="px-2 py-1.5 rounded-xl bg-slate-900/80 border border-white/15 text-slate-200 text-[11px] font-bold">👁️</button>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${mobileMenuOpen ? 'bg-emerald-400 text-slate-950 border-emerald-300' : 'bg-slate-900/80 border-white/20 text-white'}`}
                  >
                    {mobileMenuOpen ? '✕' : '☰ 메뉴'}
                  </button>
                </div>
              </div>

              {mobileMenuOpen && (
                <div className="p-3 rounded-2xl bg-slate-950/90 border border-white/15 backdrop-blur-lg shadow-2xl grid grid-cols-2 gap-1.5">
                  <button onClick={() => { onOpenNewPerson(); setMobileMenuOpen(false); }} className="px-3 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold">➕ 새 사람</button>
                  <button onClick={() => { onOpenLoadModal(); setMobileMenuOpen(false); }} className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-white text-xs font-bold">📂 불러오기 ({peopleCount})</button>
                  <button onClick={() => { setShowTermGuideModal(true); setMobileMenuOpen(false); }} className="px-3 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-xs font-bold">📖 24절기 해설</button>
                  <button onClick={() => setUseTermBg((v) => !v)} className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold">{useTermBg ? '🖼️ 절기배경 ON' : '🖼️ 기본풍경'}</button>
                  <button onClick={() => setSoundOn((v) => !v)} className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold">{soundOn ? '🔊 자연음 ON' : '🔇 자연음'}</button>
                  <button onClick={() => { onSwitchToMyeongri(); setMobileMenuOpen(false); }} className="px-3 py-2 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-100 text-xs font-bold">🧭 정통 명리 →</button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
              <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/60 border border-white/15 backdrop-blur-md shadow-xl">
                <button type="button" onClick={onGoHome} className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-200">
                  🏠 초기 화면
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-bold">트랙 B · 자연순환운명학</span>
                    <span className="text-sm font-black text-white">{activePerson?.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {activePerson?.birthDate} · 기준 입춘 <b>{anchorDate}</b>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button onClick={onOpenNewPerson} className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shadow-lg">➕ 새 사람</button>
                <button onClick={onOpenLoadModal} className="px-3 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-white text-xs font-bold backdrop-blur-md">📂 불러오기 ({peopleCount})</button>
                <button onClick={() => setShowTermGuideModal(true)} className="px-3 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/60 text-emerald-100 text-xs font-bold backdrop-blur-md">📖 24절기 해설</button>
                <button onClick={() => setSoundOn((v) => !v)} className={`px-3 py-2 rounded-xl border text-xs font-bold backdrop-blur-md ${soundOn ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100' : 'bg-slate-950/65 border-white/20 text-slate-200'}`}>{soundOn ? '🔊 자연음 ON' : '🔇 자연음'}</button>
                <button onClick={() => setUseTermBg((v) => !v)} className={`px-3 py-2 rounded-xl border text-xs font-bold backdrop-blur-md ${useTermBg && hasCustomBg ? 'bg-amber-500/25 border-amber-400/70 text-amber-100' : 'bg-slate-950/65 border-white/20 text-slate-200'}`}>{useTermBg ? (hasCustomBg ? '🖼️ 절기배경 ON' : '🖼️ 절기배경') : '🖼️ 기본풍경'}</button>
                <button onClick={() => setCinemaMode(true)} className="px-3 py-2 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 border border-white/20 text-slate-200 text-xs font-bold backdrop-blur-md">👁️ 풍경만</button>
                <button onClick={onSwitchToMyeongri} className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-bold backdrop-blur-md">🧭 정통 명리 →</button>
              </div>
            </div>
          )}

          {/* 중단: 자연순환 24절기 HUD */}
          {isMobile ? (
            <div className="flex flex-col justify-end flex-1 min-h-0">
              {ageState && !mobileHudOpen && (
                <button type="button" onClick={() => setMobileHudOpen(true)} className="pointer-events-auto self-start flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 border border-white/15 backdrop-blur-md shadow-lg text-left">
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${(TERM24_SEASON_STYLE[ageState.cycleSeason] || TERM24_SEASON_STYLE.spring).badge}`}>
                    {ageState.cycleTerm24 ? `${getCycleLabel(currentCycleNumber)} · ${ageState.cycleTerm24.name}(${ageState.cycleTerm24.idx + 1}/24)` : ageState.cyclePhase}
                  </span>
                  <span className="text-[11px] font-bold text-white">{ageState.age >= 0 ? `만 ${ageState.age}세` : `${ageState.age}년`}</span>
                  <span className="text-[10px] text-emerald-300 font-bold">상세 ▴</span>
                </button>
              )}
              {ageState && mobileHudOpen && (
                <div className="pointer-events-auto w-full max-h-[48dvh] overflow-y-auto scroll-touch-y p-3.5 rounded-2xl bg-slate-950/80 border border-white/15 backdrop-blur-md shadow-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-black text-emerald-300 text-xs">{cursorDateStr}</span>
                      <span className="text-[11px] text-slate-300">{ageState.age >= 0 ? `만 ${ageState.age}세` : `출생 전 ${Math.abs(ageState.age)}년`}</span>
                    </div>
                    <button type="button" onClick={() => setMobileHudOpen(false)} className="px-2 py-0.5 rounded-lg bg-slate-800 text-[10px] font-bold text-slate-200">접기 ▾</button>
                  </div>
                  {currentTermGuide && (
                    <div className="text-xs text-emerald-200 font-semibold leading-relaxed">
                      {currentTermGuide.oneLineSummary}
                    </div>
                  )}
                  {ageState.startPoint?.candidates?.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[10px] text-slate-400">입춘 기산점 후보 (연도 탭 = 기준 입춘 설정)</div>
                      {ageState.startPoint.candidates.map((c) => {
                        const isSelected = c.index === selectedCandidateIdx;
                        return (
                          <div key={c.key} className={`flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg border text-[10px] ${isSelected ? 'bg-emerald-500/20 border-emerald-400/60' : 'bg-slate-900/65 border-white/10'}`}>
                            <button type="button" onClick={() => { setSelectedCandidateIdx(c.index); setAnchorDateOverride(null); }} className={`px-1.5 py-0.5 rounded font-black ${isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>
                              {c.index === 0 ? '①' : '②'} {c.text}
                            </button>
                            {[...c.years.before, ...c.years.after].map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button key={y.year} type="button" onClick={() => handleSelectAnchorYear(c.index, y.year)} className={`px-1.5 py-0.5 rounded font-bold ${isAnchor ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-sky-100'}`}>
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
            <div className="flex flex-wrap items-end justify-between gap-3 my-auto min-h-0">
              {ageState && (
                <div className={`pointer-events-auto max-w-md p-4 rounded-2xl bg-slate-950/60 border border-white/15 backdrop-blur-md shadow-xl ${isCompactHeight ? 'max-h-[48vh] overflow-y-auto' : ''}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-black text-emerald-300 text-sm">{cursorDateStr}</span>
                      <span className="text-[11px] text-slate-300">{ageState.age >= 0 ? `만 ${ageState.age}세` : `출생 전 ${Math.abs(ageState.age)}년`}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${(TERM24_SEASON_STYLE[ageState.cycleSeason] || TERM24_SEASON_STYLE.spring).badge}`}>
                      {ageState.cycleTerm24 ? `${getCycleLabel(currentCycleNumber)} · ${ageState.cycleTerm24.name}(${ageState.cycleTerm24.idx + 1}/24) · ${ageState.cyclePhase}` : `${period}년 순환: ${ageState.cyclePhase}`}
                    </span>
                  </div>

                  {/* 현재 절기 한 줄 요약 & 호운/귀인 배지 */}
                  {currentTermGuide && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-900/75 border border-white/10 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {currentTermGuide.isGoodLuck && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-bold">✨ 호운 30년</span>}
                        {currentTermGuide.noblePerson && <span className="px-1.5 py-0.5 rounded bg-violet-500/25 border border-violet-400/40 text-violet-200 text-[10px] font-bold">🌟 {currentTermGuide.noblePerson}</span>}
                        <button type="button" onClick={() => setShowTermGuideModal(true)} className="ml-auto text-[10px] font-bold text-emerald-300 hover:underline">자세히 보기 →</button>
                      </div>
                      <p className="text-xs text-slate-100 font-medium leading-relaxed">{currentTermGuide.oneLineSummary}</p>
                    </div>
                  )}

                  {/* 입춘 기산점 후보 */}
                  {ageState.startPoint?.candidates?.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-white/10 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>입춘 기산점 후보 (이전 1 · 이후 2)</span>
                        <span className="text-emerald-300/90">연도 클릭 = 그 해 입춘으로 설정</span>
                      </div>
                      {ageState.startPoint.candidates.map((c) => {
                        const isSelected = c.index === selectedCandidateIdx;
                        return (
                          <div key={c.key} className={`flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] transition ${isSelected ? 'bg-emerald-500/15 border-emerald-400/60' : 'bg-slate-900/65 border-white/10 hover:border-white/25'}`}>
                            <button type="button" onClick={() => { setSelectedCandidateIdx(c.index); setAnchorDateOverride(null); }} className={`px-1.5 py-0.5 rounded font-black text-[11px] ${isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>
                              {c.index === 0 ? '①' : '②'} {c.text}
                            </button>
                            {c.years.before.map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button key={y.year} type="button" onClick={() => handleSelectAnchorYear(c.index, y.year)} className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${isAnchor ? 'bg-emerald-400 text-slate-950 ring-1 ring-emerald-200' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'}`}>
                                  {y.year}({y.ageDiff})
                                </button>
                              );
                            })}
                            <span className="text-slate-600 text-[10px]">|</span>
                            {c.years.after.map((y) => {
                              const isAnchor = anchorDate.startsWith(String(y.year) + '-');
                              return (
                                <button key={y.year} type="button" onClick={() => handleSelectAnchorYear(c.index, y.year)} className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${isAnchor ? 'bg-emerald-400 text-slate-950 ring-1 ring-emerald-200' : 'bg-sky-500/25 text-sky-100 hover:bg-sky-400 hover:text-slate-950'}`}>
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
                      경과 <b>{ageState.cycleTerm24 ? `${ageState.cycleTerm24.offsetYearsFromAnchor >= 0 ? '+' : ''}${ageState.cycleTerm24.offsetYearsFromAnchor}년` : `${ageState.phase60}`}</b>
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10">
                    <div className="text-xs font-bold text-white">{ageState.moodTitle}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed mt-1">{ageState.moodDesc}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 하단 도크: 24절기 바 */}
          <div className={`pointer-events-auto w-full min-w-0 max-w-full shrink-0 rounded-2xl bg-slate-950/75 border border-white/15 backdrop-blur-md shadow-2xl ${isMobile ? 'p-2.5 space-y-2' : 'p-3 space-y-2'}`}>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button onClick={() => setIsAutoTravel((v) => !v)} className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${isAutoTravel ? 'bg-rose-500 text-white' : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'}`}>
                {isAutoTravel ? '⏸ 정지' : '▶ 자동'}
              </button>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => handleStep24(-1)} className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-100 whitespace-nowrap">◀ -{stepYears}년</button>
                <button type="button" onClick={() => handleStep24(1)} className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-100 whitespace-nowrap">+{stepYears}년 ▶</button>
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-white whitespace-nowrap">
                {cursorDateStr}
                <span className="text-[10px] text-slate-400 ml-1">({age >= 0 ? `${age.toFixed(1)}세` : `${age.toFixed(1)}년`})</span>
              </span>

              {!isMobile && (
                <input type="range" min="0" max="100" step="0.5" value={sliderAge} onChange={(e) => handleJumpAge(Number(e.target.value))} className="age-slider flex-1 min-w-[110px]" />
              )}

              {!isMobile && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-emerald-300 font-bold whitespace-nowrap">기준 입춘</span>
                  <input type="date" min="1850-01-01" max="2150-12-31" value={anchorDate} onChange={(e) => handleSetCustomAnchorDate(e.target.value)} className="px-2 py-1 rounded-lg bg-slate-800 border border-emerald-400/40 text-[11px] text-white" />
                  {anchorDateOverride && anchorDateOverride !== defaultAnchorDate && (
                    <button type="button" onClick={() => { setAnchorDateOverride(null); setCursorDateStr(defaultAnchorDate); setIsAutoTravel(false); }} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10px] text-slate-300">복귀</button>
                  )}
                </div>
              )}
            </div>

            {isMobile && (
              <div className="flex items-center gap-2">
                <input type="range" min="0" max="100" step="0.5" value={sliderAge} onChange={(e) => handleJumpAge(Number(e.target.value))} className="age-slider flex-1" />
                <input type="date" min="1850-01-01" max="2150-12-31" value={anchorDate} onChange={(e) => handleSetCustomAnchorDate(e.target.value)} aria-label="기준 입춘 날짜" className="px-1.5 py-0.5 rounded-lg bg-slate-800 border border-emerald-400/40 text-[10px] text-white" />
              </div>
            )}

            {schedule24.length > 0 && (
              <div className="w-full min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1">
                    {(anchorAge > 0.5 || currentCycleNumber < 0 || viewCycleNum < 0) && (
                      <button type="button" onClick={() => setViewCycleNum(-1)} className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${viewCycleNum === -1 ? 'bg-slate-200 text-slate-950 border-white' : 'bg-slate-900/80 text-slate-300 border-white/15'}`}>
                        이전 주기
                      </button>
                    )}
                    {[{ num: 0, label: isMobile ? '1주기' : '1주기 (0~60년)' }, { num: 1, label: isMobile ? '2주기' : '2주기 (60~120년)' }].map((tab) => {
                      const isTabActive = viewCycleNum === tab.num;
                      const isCurrentHere = currentCycleNumber === tab.num;
                      return (
                        <button key={tab.num} type="button" onClick={() => setViewCycleNum(tab.num)} className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${isTabActive ? 'bg-emerald-400 text-slate-950 border-emerald-200' : 'bg-slate-900/80 text-slate-300 border-white/15 hover:bg-slate-800'}`}>
                          {tab.label}
                          {isCurrentHere && <span className={`ml-1 inline-block w-1.5 h-1.5 rounded-full align-middle ${isTabActive ? 'bg-slate-950' : 'bg-emerald-400'}`} />}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[10px] text-slate-400 tabular-nums hidden sm:inline">
                    {getCycleLabel(viewCycleNum)}: {schedule24[0]?.startDate} ({formatCompactAge(schedule24[0]?.startAge)}) ~ {schedule24[23]?.endDate}
                  </span>
                </div>

                <div className={isMobile ? 'flex w-full min-w-0 items-center gap-1.5 overflow-x-auto scroll-touch-x pb-1' : 'grid grid-cols-6 sm:grid-cols-12 gap-1'}>
                  {schedule24.map((t) => {
                    const isActive = ageState?.cycleTerm24?.idx === t.idx && currentCycleNumber === viewCycleNum;
                    const st = TERM24_SEASON_STYLE[t.season] || TERM24_SEASON_STYLE.spring;
                    return (
                      <button
                        key={`${viewCycleNum}-${t.idx}`}
                        ref={isActive ? activeTermBtnRef : null}
                        type="button"
                        onClick={() => handleJumpTerm24(t.idx)}
                        className={`${isMobile ? 'shrink-0 min-w-[58px] py-1.5 px-1.5' : 'py-1 px-0.5'} rounded-lg border leading-tight transition cursor-pointer ${isActive ? st.active : st.idle}`}
                      >
                        <div className="text-[10px] font-black">{t.name}</div>
                        <div className={`text-[9px] tabular-nums ${isActive ? 'text-slate-900 font-bold' : 'opacity-80'}`}>{formatCompactAge(t.startAge)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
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
