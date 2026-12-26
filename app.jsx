/* ============================================================================
 * app.jsx — 투트랙 진입 게이트 (정통 명리학 / 자연순환운명학 완전 분리) + 공통 인물 상태
 * ============================================================================ */

const { useState, useMemo } = React;

function HomeGate({
  activePerson,
  saju,
  peopleCount,
  onSelectTrack,
  onOpenNewPerson,
  onOpenLoadModal,
}) {
  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-br from-slate-950 via-[#0b1324] to-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl space-y-6">
        {/* 타이틀 */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-slate-300">
            운명 파노라마 · Two-Track Architecture
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            어느 관점으로 살펴볼까요?
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            두 체계를 섞지 않고 독립된 화면으로 제공합니다. 인물 정보는 양쪽 트랙에서 공통으로 유지됩니다.
          </p>
        </div>

        {/* 현재 선택된 인물 바 */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">현재 인물</span>
                <span className="text-sm sm:text-base font-black text-white">{activePerson?.name}</span>
                <span className="text-xs text-slate-400">
                  ({activePerson?.gender === 'M' ? '남' : '여'} · {activePerson?.birthDate} {activePerson?.unknownTime ? '시간미상' : activePerson?.birthTime})
                </span>
              </div>
              {saju && (
                <div className="text-xs text-slate-300 mt-1">
                  {saju.pillars.year.stemChar}{saju.pillars.year.branchChar}년 ·{' '}
                  {saju.pillars.month.stemChar}{saju.pillars.month.branchChar}월 ·{' '}
                  <b className="text-amber-300">{saju.pillars.day.stemChar}{saju.pillars.day.branchChar}일</b>
                  {saju.pillars.hour ? ` · ${saju.pillars.hour.stemChar}${saju.pillars.hour.branchChar}시` : ''}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewPerson}
              className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition"
            >
              ➕ 새 사람 입력
            </button>
            <button
              type="button"
              onClick={onOpenLoadModal}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white text-xs font-bold transition"
            >
              📂 인물 변경 ({peopleCount})
            </button>
          </div>
        </div>

        {/* 투트랙 선택 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* 트랙 A: 정통 명리학 */}
          <button
            type="button"
            onClick={() => onSelectTrack('myeongri')}
            className="group text-left p-6 rounded-3xl bg-gradient-to-br from-amber-950/35 via-slate-900/90 to-slate-950 border border-amber-400/30 hover:border-amber-300 shadow-2xl transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold">
                  Track A · 정통 명리학
                </span>
                <span className="text-2xl">🧭</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white group-hover:text-amber-200 transition">
                사주 8자 · 명리 분석
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                4주 8자 원국을 중심으로 오행 밸런스, 십성 구조, 10년 대운·세운·월운과
                합·충·형·파·해의 구체적 작용을 분석합니다.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['4주 8자', '오행 분포', '십성', '대운·세운·월운', '합·충·형·파·해'].map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/10 text-[11px] text-amber-200/90">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs font-bold text-amber-300">
              <span>정통 명리 화면으로 들어가기</span>
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>

          {/* 트랙 B: 자연순환운명학 */}
          <button
            type="button"
            onClick={() => onSelectTrack('cycle')}
            className="group text-left p-6 rounded-3xl bg-gradient-to-br from-emerald-950/35 via-slate-900/90 to-slate-950 border border-emerald-400/30 hover:border-emerald-300 shadow-2xl transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-5 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                  Track B · 자연순환운명학
                </span>
                <span className="text-2xl">🌿</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white group-hover:text-emerald-200 transition">
                24절기 60년 순환 파노라마
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                입춘 기산점을 기준으로 60년 순환을 24절기(2.5년/칸)로 나누어,
                호운·비운 30년 리듬과 절기별 풍경·해설을 탐험합니다.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['60년 순환', '24절기 파노라마', '입춘 기산점', '호운 30년', '24절기 해설'].map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-white/10 text-[11px] text-emerald-200/90">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs font-bold text-emerald-300">
              <span>자연순환 파노라마로 들어가기</span>
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [viewMode, setViewMode] = useState('home'); // 'home' | 'myeongri' | 'cycle'
  const [people, setPeople] = useState(() => PersonDB.loadAll());
  const [activeId, setActiveId] = useState(() => PersonDB.loadAll()[0]?.id || '');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const [showLoadModal, setShowLoadModal] = useState(false);

  const activePerson = useMemo(
    () => people.find((p) => p.id === activeId) || people[0],
    [people, activeId]
  );

  const baseSaju = useMemo(() => SajuEngine.calculate(activePerson), [activePerson]);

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

  const openNewPerson = () => {
    setEditingPerson(null);
    setShowFormModal(true);
  };

  return (
    <>
      {viewMode === 'home' && (
        <HomeGate
          activePerson={activePerson}
          saju={baseSaju}
          peopleCount={people.length}
          onSelectTrack={setViewMode}
          onOpenNewPerson={openNewPerson}
          onOpenLoadModal={() => setShowLoadModal(true)}
        />
      )}

      {viewMode === 'myeongri' && (
        <MyeongriView
          activePerson={activePerson}
          saju={baseSaju}
          peopleCount={people.length}
          onOpenNewPerson={openNewPerson}
          onOpenLoadModal={() => setShowLoadModal(true)}
          onSwitchToCycle={() => setViewMode('cycle')}
          onGoHome={() => setViewMode('home')}
        />
      )}

      {viewMode === 'cycle' && (
        <CycleView
          activePerson={activePerson}
          peopleCount={people.length}
          onOpenNewPerson={openNewPerson}
          onOpenLoadModal={() => setShowLoadModal(true)}
          onSwitchToMyeongri={() => setViewMode('myeongri')}
          onGoHome={() => setViewMode('home')}
        />
      )}

      {showFormModal && (
        <PersonFormModal
          initialPerson={editingPerson}
          onSave={handleSavePerson}
          onClose={() => { setShowFormModal(false); setEditingPerson(null); }}
        />
      )}

      {showLoadModal && (
        <LoadPeopleModal
          people={people}
          activeId={activePerson?.id}
          onSelect={(id) => setActiveId(id)}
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
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
