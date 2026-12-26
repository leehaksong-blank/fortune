/* ============================================================================
 * myeongriView.jsx — 트랙 A: 정통 명리학 전용 뷰 (8자·오행·십성·대운·세운·월운·합충형파해)
 * ============================================================================ */

const REL_BADGE_STYLE = {
  '합': 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
  '삼합': 'bg-teal-500/25 border-teal-400/60 text-teal-100',
  '반합': 'bg-teal-500/15 border-teal-400/40 text-teal-200',
  '충': 'bg-rose-500/25 border-rose-400/60 text-rose-200',
  '형': 'bg-orange-500/25 border-orange-400/60 text-orange-200',
  '파': 'bg-amber-500/20 border-amber-400/50 text-amber-200',
  '해': 'bg-violet-500/20 border-violet-400/50 text-violet-200',
};

function MyeongriView({
  activePerson,
  saju,
  peopleCount,
  onOpenNewPerson,
  onOpenLoadModal,
  onSwitchToCycle,
  onGoHome,
}) {
  const todayYear = new Date().getFullYear();

  // 현재 연도가 속한 대운 자동 초기 선택
  const initialDaeunIdx = React.useMemo(() => {
    if (!saju) return 0;
    const ageNow = todayYear - saju.birthYear + 1;
    let idx = 0;
    saju.daeunList.forEach((d, i) => {
      if (ageNow >= d.startAge) idx = i;
    });
    return idx;
  }, [saju?.birthYear, saju?.daeunList]);

  const [selectedDaeunIdx, setSelectedDaeunIdx] = React.useState(initialDaeunIdx);
  const [selectedYear, setSelectedYear] = React.useState(todayYear);
  const [selectedMonthIdx, setSelectedMonthIdx] = React.useState(() => getSolarContextForDate(getTodayDateStr()).monthIdx);

  React.useEffect(() => {
    if (!saju) return;
    setSelectedDaeunIdx(initialDaeunIdx);
    const d = saju.daeunList[initialDaeunIdx] || saju.daeunList[0];
    if (todayYear >= d.startYear && todayYear <= d.startYear + 9) {
      setSelectedYear(todayYear);
    } else {
      setSelectedYear(d.startYear);
    }
  }, [activePerson?.id, initialDaeunIdx]);

  if (!activePerson || !saju) return null;

  const activeDaeun = saju.daeunList[selectedDaeunIdx] || saju.daeunList[0];
  const seunYears = Array.from({ length: 10 }, (_, i) => activeDaeun.startYear + i);
  const seunList = seunYears.map((yr) => SajuEngine.getSeunForYear(saju, yr));
  const activeSeun = seunList.find((s) => s.year === selectedYear) || seunList[0];
  const wolunList = SajuEngine.getWolunListForYear(saju, activeSeun.year);
  const activeWolun = wolunList[selectedMonthIdx] || wolunList[0];

  const relations = React.useMemo(
    () => SajuEngine.analyzeRelations(saju, activeDaeun, activeSeun, activeWolun),
    [saju, activeDaeun, activeSeun, activeWolun]
  );

  const totalEl = saju.elCounts.reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-slate-950 via-[#0b1220] to-slate-950 text-slate-100 flex flex-col">
      {/* 상단 내비게이션 */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onGoHome}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-slate-200"
            >
              🏠 초기 화면
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold">
                  트랙 A · 정통 명리학
                </span>
                <h1 className="text-sm sm:text-base font-black text-white">{activePerson.name}</h1>
                <span className="text-[11px] text-slate-400">
                  ({activePerson.gender === 'M' ? '남' : '여'} · {activePerson.birthDate} {activePerson.unknownTime ? '시간미상' : activePerson.birthTime})
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenNewPerson}
              className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
            >
              ➕ 새 사람
            </button>
            <button
              type="button"
              onClick={onOpenLoadModal}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white"
            >
              📂 불러오기 ({peopleCount})
            </button>
            <button
              type="button"
              onClick={onSwitchToCycle}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-xs font-bold"
            >
              🌿 자연순환 트랙 →
            </button>
          </div>
        </div>
      </header>

      {/* 메인 본문 */}
      <main className="max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 space-y-5 flex-1">
        {/* 1행: 사주 4주 8자 + 오행 분포 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 4주 8자 원국 */}
          <section className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-white">사주 원국 (4주 8자 · 십성)</h2>
              <span className="text-[11px] text-slate-400">
                절기 {saju.termName} · {saju.isForward ? '대운 순행' : '대운 역행'} ({saju.daeunStartAge}대운)
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 text-center">
              {[
                ['시주 (時)', saju.pillars.hour],
                ['일주 (日·나)', saju.pillars.day],
                ['월주 (月·격국)', saju.pillars.month],
                ['년주 (年·뿌리)', saju.pillars.year],
              ].map(([label, p]) => (
                <div key={label} className="p-3 rounded-xl bg-slate-950/70 border border-white/10">
                  <div className="text-[11px] text-slate-400 mb-1.5">{label}</div>
                  {p ? (
                    <>
                      <div className="text-[11px] font-semibold text-amber-200/90 mb-1">{p.stemSipsin}</div>
                      <div className={`py-2.5 rounded-xl border font-black text-xl sm:text-2xl ${ELEMENT_STYLE[p.stemEl].bg} ${ELEMENT_STYLE[p.stemEl].border} ${ELEMENT_STYLE[p.stemEl].text}`}>
                        {p.stemChar} <span className="text-xs sm:text-sm font-medium opacity-80">{p.stemHanja}</span>
                      </div>
                      <div className={`py-2.5 rounded-xl border font-black text-xl sm:text-2xl mt-2 ${ELEMENT_STYLE[p.branchEl].bg} ${ELEMENT_STYLE[p.branchEl].border} ${ELEMENT_STYLE[p.branchEl].text}`}>
                        {p.branchChar} <span className="text-xs sm:text-sm font-medium opacity-80">{p.branchHanja}</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-300 mt-1.5">{p.branchSipsin}</div>
                    </>
                  ) : (
                    <div className="py-12 text-xs text-slate-500">시간 미상</div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 오행 분포 & 메모 */}
          <section className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-white/10 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h2 className="text-sm font-black text-white">오행 밸런스 (목·화·토·금·수)</h2>
              <div className="space-y-2.5">
                {ELEMENTS.map((el, idx) => {
                  const count = saju.elCounts[idx];
                  const pct = Math.round((count / totalEl) * 100);
                  return (
                    <div key={el} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-bold ${ELEMENT_STYLE[idx].text}`}>
                          {el} ({ELEMENT_HANJA[idx]})
                        </span>
                        <span className="text-slate-300 tabular-nums">
                          {count}개 ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: ELEMENT_STYLE[idx].hex }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {activePerson.memo && (
              <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 text-xs text-slate-300 leading-relaxed">
                <div className="text-[10px] font-bold text-slate-400 mb-1">연구 메모</div>
                {activePerson.memo}
              </div>
            )}
          </section>
        </div>

        {/* 2행: 대운 (10년) → 세운 (1년) → 월운 (절기월) */}
        <section className="p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-black text-white">1. 대운 흐름 (10년 단위)</h2>
              <span className="text-xs text-amber-300 font-bold">
                선택 대운: {activeDaeun.text}({activeDaeun.hanja}) · {activeDaeun.startAge}~{activeDaeun.endAge}세 ({activeDaeun.startYear}~{activeDaeun.startYear + 9}년)
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {saju.daeunList.map((d, idx) => {
                const isSel = idx === selectedDaeunIdx;
                return (
                  <button
                    key={d.index}
                    type="button"
                    onClick={() => {
                      setSelectedDaeunIdx(idx);
                      setSelectedYear(d.startYear);
                    }}
                    className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                      isSel
                        ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-300'
                        : 'bg-slate-950/60 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">{d.startAge}세</div>
                    <div className={`text-base font-black mt-0.5 ${ELEMENT_STYLE[d.stemEl].text}`}>{d.text[0]}</div>
                    <div className={`text-base font-black ${ELEMENT_STYLE[d.branchEl].text}`}>{d.text[1]}</div>
                    <div className="text-[9px] text-slate-400 mt-0.5">{d.stemSipsin}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 세운 (선택 대운의 10년) */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-black text-slate-200">2. 세운 ({activeDaeun.startYear}~{activeDaeun.startYear + 9}년)</h3>
              <span className="text-xs text-sky-300 font-bold">
                선택 세운: {activeSeun.year}년 {activeSeun.text}({activeSeun.hanja}) · {activeSeun.stemSipsin}/{activeSeun.branchSipsin}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {seunList.map((s) => {
                const isSel = s.year === activeSeun.year;
                const isTodayYr = s.year === todayYear;
                return (
                  <button
                    key={s.year}
                    type="button"
                    onClick={() => setSelectedYear(s.year)}
                    className={`relative p-2 rounded-xl border text-center transition cursor-pointer ${
                      isSel
                        ? 'bg-sky-500/25 border-sky-400 ring-1 ring-sky-300'
                        : 'bg-slate-950/60 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {isTodayYr && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" title="올해" />}
                    <div className="text-[10px] text-slate-400 tabular-nums">{s.year}</div>
                    <div className="text-sm font-black mt-0.5">
                      <span className={ELEMENT_STYLE[s.stemEl].text}>{s.text[0]}</span>
                      <span className={ELEMENT_STYLE[s.branchEl].text}>{s.text[1]}</span>
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">{s.stemSipsin}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 월운 (12절기월) */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-black text-slate-200">3. {activeSeun.year}년 월운 (12절기월)</h3>
              <span className="text-xs text-emerald-300 font-bold">
                선택 월운: {activeWolun.termName}월 · {activeWolun.text}({activeWolun.hanja}) · {activeWolun.stemSipsin}/{activeWolun.branchSipsin}
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {wolunList.map((w) => {
                const isSel = w.monthIdx === activeWolun.monthIdx;
                return (
                  <button
                    key={w.monthIdx}
                    type="button"
                    onClick={() => setSelectedMonthIdx(w.monthIdx)}
                    className={`p-1.5 rounded-lg border text-center transition cursor-pointer ${
                      isSel
                        ? 'bg-emerald-500/25 border-emerald-400 ring-1 ring-emerald-300'
                        : 'bg-slate-950/60 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="text-[9px] text-slate-400">{w.approxMonth}월·{w.termName}</div>
                    <div className="text-xs font-black mt-0.5">
                      <span className={ELEMENT_STYLE[w.stemEl].text}>{w.text[0]}</span>
                      <span className={ELEMENT_STYLE[w.branchEl].text}>{w.text[1]}</span>
                    </div>
                    <div className="text-[9px] text-slate-400">{w.stemSipsin}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3행: 합·충·형·파·해 관계 분석 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-3">
            <h2 className="text-sm font-black text-white">원국 내부 합 · 충 · 형 · 파 · 해</h2>
            {relations.natal.length === 0 ? (
              <p className="text-xs text-slate-400">원국 내 주요 합·충·형·파·해 작용이 뚜렷하지 않습니다.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {relations.natal.map((r, i) => (
                  <div key={i} className={`px-2.5 py-1.5 rounded-xl border text-xs ${REL_BADGE_STYLE[r.type] || 'bg-slate-800 border-white/15 text-slate-200'}`}>
                    <div className="font-bold">[{r.scope} {r.type}] {r.label}</div>
                    <div className="text-[10px] opacity-85 mt-0.5">{r.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="p-4 sm:p-5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-3">
            <h2 className="text-sm font-black text-white">
              운(대운 {activeDaeun.text} · 세운 {activeSeun.text} · 월운 {activeWolun.text}) × 원국 작용
            </h2>
            {relations.transit.length === 0 ? (
              <p className="text-xs text-slate-400">선택한 대운·세운·월운과 원국 간 주요 합·충·형·파·해 작용이 없습니다.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {relations.transit.map((r, i) => (
                  <div key={i} className={`px-2.5 py-1.5 rounded-xl border text-xs ${REL_BADGE_STYLE[r.type] || 'bg-slate-800 border-white/15 text-slate-200'}`}>
                    <div className="font-bold">[{r.scope} {r.type}] {r.label}</div>
                    <div className="text-[10px] opacity-85 mt-0.5">{r.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
