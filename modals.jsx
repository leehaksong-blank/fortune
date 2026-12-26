/* ============================================================================
 * modals.jsx — 공용 인물 입력/불러오기 모달, 기둥 미니카드, 24절기 해설 모달
 * ============================================================================ */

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
  const [form, setForm] = React.useState(
    initialPerson || {
      id: '', name: '', birthDate: '1990-05-15', birthTime: '09:30',
      gender: 'M', adjust30min: true, useYajasi: false, unknownTime: false, memo: '',
    }
  );

  const previewSaju = React.useMemo(() => SajuEngine.calculate(form), [form]);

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
                type="date" min="1900-01-01" max="2100-12-31"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">출생 시각 (00~23시)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  disabled={form.unknownTime}
                  value={(form.birthTime || '09:30').split(':')[0] || '09'}
                  onChange={(e) => {
                    const mm = (form.birthTime || '09:30').split(':')[1] || '00';
                    setForm({ ...form, birthTime: `${e.target.value}:${mm}` });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white disabled:opacity-40"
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
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-800 border border-white/15 text-sm text-white disabled:opacity-40"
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
              <input type="checkbox" checked={form.adjust30min} onChange={(e) => setForm({ ...form, adjust30min: e.target.checked })} className="accent-sky-400" />
              진태양시 보정 (-30분)
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.useYajasi} onChange={(e) => setForm({ ...form, useYajasi: e.target.checked })} className="accent-sky-400" />
              야자시 적용
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.unknownTime} onChange={(e) => setForm({ ...form, unknownTime: e.target.checked })} className="accent-sky-400" />
              출생 시간 모름
            </label>
          </div>

          {previewSaju && (
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>실시간 8자 미리보기 (절기: {previewSaju.termName})</span>
                <span className="text-sky-300">
                  {previewSaju.isForward ? '대운 순행' : '대운 역행'} · {previewSaju.daeunStartAge}대운
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[['시주', previewSaju.pillars.hour], ['일주', previewSaju.pillars.day], ['월주', previewSaju.pillars.month], ['년주', previewSaju.pillars.year]].map(([title, p]) => (
                  <div key={title} className="p-2 rounded-lg bg-slate-900 border border-white/10">
                    <div className="text-[10px] text-slate-400">{title}</div>
                    {p ? (
                      <>
                        <div className={`text-sm font-black mt-1 ${ELEMENT_STYLE[p.stemEl].text}`}>{p.stemChar}({p.stemHanja})</div>
                        <div className="text-[10px] text-slate-400">{p.stemSipsin}</div>
                        <div className={`text-sm font-black mt-1 ${ELEMENT_STYLE[p.branchEl].text}`}>{p.branchChar}({p.branchHanja})</div>
                        <div className="text-[10px] text-slate-400">{p.branchSipsin}</div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 py-4">시간 미상</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-300 mb-1">연구 메모</label>
            <textarea
              rows={2}
              value={form.memo}
              onChange={(e) => setForm({ ...form, memo: e.target.value })}
              placeholder="선택 사항: 주요 특징이나 기록해 둘 내용"
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300 hover:bg-slate-700">취소</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-bold text-slate-950">저장</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LoadPeopleModal({ people, activeId, onSelect, onEdit, onDelete, onImport, onClose }) {
  const [query, setQuery] = React.useState('');
  const fileInputRef = React.useRef(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter((p) => p.name.toLowerCase().includes(q) || p.birthDate.includes(q) || (p.memo || '').toLowerCase().includes(q));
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
          <h2 className="text-base font-bold text-white">📂 공통 인물 저장소 ({people.length}명)</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="p-4 border-b border-white/10 flex flex-wrap items-center gap-2">
          <input
            type="text" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="이름, 생년월일, 메모 검색..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-slate-800 border border-white/15 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button onClick={handleExportJSON} className="px-3 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs hover:bg-emerald-500/30">⬇ JSON 백업</button>
          <button onClick={() => fileInputRef.current?.click()} className="px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs hover:bg-amber-500/30">⬆ JSON 복원</button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
        </div>

        <div className="p-4 overflow-y-auto scroll-touch-y space-y-2.5 flex-1 min-h-0">
          {filtered.map((p) => {
            const s = SajuEngine.calculate(p);
            const isActive = p.id === activeId;
            return (
              <div key={p.id} className={`p-3.5 rounded-xl border transition flex flex-wrap items-center justify-between gap-3 ${isActive ? 'bg-sky-500/15 border-sky-400/60' : 'bg-slate-800/70 border-white/10 hover:border-white/25'}`}>
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{p.gender === 'M' ? '남' : '여'}</span>
                    <span className="text-xs text-slate-400">{p.birthDate} {p.unknownTime ? '(시간미상)' : p.birthTime}</span>
                  </div>
                  {s && (
                    <div className="text-xs text-sky-300 mt-1 font-medium">
                      {s.pillars.year.stemChar}{s.pillars.year.branchChar}년 · {s.pillars.month.stemChar}{s.pillars.month.branchChar}월 ·{' '}
                      <span className="text-amber-300 font-bold">{s.pillars.day.stemChar}{s.pillars.day.branchChar}일</span>
                      {s.pillars.hour ? ` · ${s.pillars.hour.stemChar}${s.pillars.hour.branchChar}시` : ''}
                    </div>
                  )}
                  {p.memo && <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{p.memo}</p>}
                </div>

                <div className="flex items-center gap-1.5">
                  <button onClick={() => { onSelect(p.id); onClose(); }} className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold">선택</button>
                  <button onClick={() => onEdit(p)} className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200">수정</button>
                  <button
                    onClick={() => {
                      if (people.length <= 1) { alert('최소 1명의 인물은 남아 있어야 합니다.'); return; }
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
          {filtered.length === 0 && <div className="text-center text-xs text-slate-400 py-10">검색 결과가 없습니다.</div>}
        </div>
      </div>
    </div>
  );
}

function SolarTermGuideModal({ guideData, loadError, initialTermIdx, activeTermIdx, onJumpTerm, onClose }) {
  const safeInitial = Number.isInteger(initialTermIdx) ? initialTermIdx : 0;
  const [selectedIdx, setSelectedIdx] = React.useState(safeInitial);
  const [activeTab, setActiveTab] = React.useState('detail');

  React.useEffect(() => {
    setSelectedIdx(Number.isInteger(initialTermIdx) ? initialTermIdx : 0);
  }, [initialTermIdx]);

  React.useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (activeTab === 'detail' && e.key === 'ArrowLeft') setSelectedIdx((i) => (i + 23) % 24);
      if (activeTab === 'detail' && e.key === 'ArrowRight') setSelectedIdx((i) => (i + 1) % 24);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  const terms = guideData?.terms || [];
  const overview = guideData?.meta?.overview || null;
  const term = terms[selectedIdx] || null;
  const seasonStyle = TERM24_SEASON_STYLE[term?.season] || TERM24_SEASON_STYLE.spring;

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl rounded-2xl bg-slate-900/95 border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white truncate">
              📖 {guideData?.meta?.title || '24절기 자연순환운명학 해설'}
            </h2>
            <div className="flex items-center gap-1 ml-1 shrink-0">
              <button type="button" onClick={() => setActiveTab('detail')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${activeTab === 'detail' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>절기별 해설</button>
              <button type="button" onClick={() => setActiveTab('overview')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${activeTab === 'overview' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>순환 구조</button>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-lg px-1">✕</button>
        </div>

        {!guideData ? (
          <div className="p-8 text-center text-xs text-slate-300">
            {loadError ? (
              <div className="space-y-2">
                <div className="text-rose-300 font-bold">solar_terms_24.json 파일을 불러오지 못했습니다.</div>
                <p className="text-slate-400">index.html과 같은 폴더에 <code>solar_terms_24.json</code>을 두고 서버 환경에서 열어주세요.</p>
              </div>
            ) : '24절기 해설 데이터를 불러오는 중...'}
          </div>
        ) : activeTab === 'overview' && overview ? (
          <div className="p-5 overflow-y-auto scroll-touch-y space-y-4 flex-1 min-h-0 text-xs text-slate-200">
            <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
              <div className="text-xs font-bold text-emerald-300">다층 순환 원리</div>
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
                    <div className="font-bold text-emerald-300">{ax.term}({ax.hanja}) · +{ax.offsetYears}년</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{ax.role}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                <div className="font-bold text-white">주요 대칭 및 극점 (Pivot Point)</div>
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  {overview.pivotPoints?.map((p) => <li key={p.axis}><b className="text-slate-100">{p.axis}:</b> {p.pair}</li>)}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-slate-950/70 border border-white/10 space-y-2">
                <div className="font-bold text-white">생산·성장 4단계</div>
                <ul className="space-y-1.5 text-[11px] text-slate-300">
                  {overview.productionStages?.map((st) => <li key={st.stage}><b className="text-amber-300">{st.stage}:</b> {st.range}</li>)}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="px-4 py-2.5 border-b border-white/10 bg-slate-950/60">
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                {terms.map((t) => {
                  const st = TERM24_SEASON_STYLE[t.season] || TERM24_SEASON_STYLE.spring;
                  const isSel = t.idx === selectedIdx;
                  const isCurrent = t.idx === activeTermIdx;
                  return (
                    <button key={t.idx} type="button" onClick={() => setSelectedIdx(t.idx)} className={`relative py-1 px-1 rounded-md border text-[10px] font-bold transition cursor-pointer ${isSel ? st.active : st.idle}`}>
                      {t.name}
                      {isCurrent && <span title="현재 파노라마 위치" className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-white ring-1 ring-slate-950" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {term && (
              <div className="p-5 overflow-y-auto scroll-touch-y space-y-4 flex-1 min-h-0">
                <div className="p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${seasonStyle.badge}`}>{term.seasonKo} · {term.order}/24</span>
                      <h3 className="text-lg sm:text-xl font-black text-white">{term.name} <span className="text-sm font-semibold text-slate-300">({term.hanja})</span></h3>
                      <span className="text-xs text-slate-400">+{term.offsetYears}년 · {term.approxDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setSelectedIdx((i) => (i + 23) % 24)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200">◀</button>
                      <button type="button" onClick={() => setSelectedIdx((i) => (i + 1) % 24)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200">▶</button>
                      {onJumpTerm && selectedIdx !== activeTermIdx && (
                        <button type="button" onClick={() => { onJumpTerm(selectedIdx); onClose(); }} className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold">
                          이 절기로 이동
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-emerald-200 leading-relaxed">{term.oneLineSummary}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {term.isGoodLuck && <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold">✨ 호운(好運) 30년 구간</span>}
                    {term.noblePerson && <span className="px-2 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/50 text-violet-200 text-[10px] font-bold">🌟 {term.noblePerson}</span>}
                    {term.keywords?.map((kw) => <span key={kw} className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-white/10 text-slate-300 text-[10px]">#{kw}</span>)}
                  </div>
                </div>

                {term.spedy77?.points?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                    <div className="text-xs font-bold text-emerald-300">🌱 60년 순환 핵심 포인트</div>
                    <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-disc pl-4">
                      {term.spedy77.points.map((pt, i) => <li key={i}>{pt}</li>)}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {term.hohodang?.coreConcept?.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                      <div className="text-xs font-bold text-sky-300">🌤️ 자연 · 계절 이미지</div>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                        {term.hohodang.coreConcept.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                  {term.hohodang?.fateInterpretation?.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                      <div className="text-xs font-bold text-amber-300">🧭 자연순환운명학 해석</div>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                        {term.hohodang.fateInterpretation.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                </div>

                {term.hohodang?.macroContext?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-2">
                    <div className="text-xs font-bold text-rose-300">🌏 국운 · 경제 · 증시 사례</div>
                    <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                      {term.hohodang.macroContext.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                )}

                {term.hohodang?.quotes?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300 px-1">💬 대표 인용구</div>
                    {term.hohodang.quotes.map((q, i) => (
                      <blockquote key={i} className="p-3.5 rounded-xl bg-slate-800/60 border-l-2 border-emerald-400 text-xs text-slate-200 leading-relaxed">
                        <p>“{q.text}”</p>
                        <footer className="mt-1.5 text-[10px] text-slate-400">— [{q.date}] {q.title}</footer>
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
