/* ============================================================================
 * personDb.js — 공통 인물 저장소 (localStorage + 기본 샘플)
 * ============================================================================ */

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

window.PersonDB = PersonDB;
