import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MatchDraft, SavedMatch, Saved } from './saju';

const PREF = 'saju.remember';
const memory = new Map<string, string>();
export const rememberResults = async () => (await AsyncStorage.getItem(PREF)) !== 'off';
export async function setRememberResults(enabled: boolean) {
  if (!enabled) await clearLast();
  await AsyncStorage.setItem(PREF, enabled ? 'on' : 'off');
  memory.clear();
}
async function write(key: string, value: string) {
  if (await rememberResults()) await AsyncStorage.setItem(key, value);
  else memory.set(key, value);
}
const DRAFT_KEY = 'saju.matchDraft';
const MATCH_KEY = 'saju.lastMatch';
async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = (await rememberResults()) ? await AsyncStorage.getItem(key) : memory.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export const loadMatchDraft = async (): Promise<MatchDraft> => (await readJson<MatchDraft>(DRAFT_KEY)) ?? { relation: 'PARTNER' };
export const saveMatchDraft = (draft: MatchDraft) => write(DRAFT_KEY, JSON.stringify(draft));
export const loadMatch = () => readJson<SavedMatch>(MATCH_KEY);
export const saveMatch = (saved: SavedMatch) => write(MATCH_KEY, JSON.stringify(saved));

/** 서울 기준 오늘 날짜 YYYY-MM-DD. 기기에 저장된 결과의 오늘의 운세가 지난 날짜인지 판단할 때 쓴다 */
export const seoulToday = () => new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);

// 비회원은 기기에 최근 1건만 보관 (PRD §3.3)
const LAST_KEY = 'saju.lastReading';
export const saveLast = (saved: Saved) => write(LAST_KEY, JSON.stringify(saved));
/** 기기에 남은 결과 · 궁합 삭제: 비회원으로 새로 시작할 때 · 로그아웃할 때 (공용 기기에서 앞사람 정보가 남지 않게) */
export async function clearLast() {
  await journalQueue;
  memory.clear();
  await AsyncStorage.multiRemove([LAST_KEY, DRAFT_KEY, MATCH_KEY, JOURNAL_KEY]);
}
export const loadLast = () => readJson<Saved>(LAST_KEY);

const JOURNAL_KEY = 'saju.journals.v1';
export type DayEntry = { favorite?: boolean; note?: string };
export type Journal = Record<string, DayEntry>;
type Journals = Record<string, Journal>;

// 달력 표기(양력/음력)나 계산 옵션이 바뀌어도 동일한 사람의 기록을 찾는다.
function personKey(saved: Saved) {
  const p = saved.profile;
  return JSON.stringify([p.name.trim(), p.gender, saved.reading.converted?.solarDate ?? p.birthDate,
    p.birthTime, p.regionCode]);
}

async function readJournals(): Promise<Journals> {
  const raw = await rememberResults() ? await AsyncStorage.getItem(JOURNAL_KEY) : memory.get(JOURNAL_KEY);
  return raw ? JSON.parse(raw) : {};
}
let journalQueue = Promise.resolve();
export async function loadJournal(saved: Saved): Promise<Journal> {
  await journalQueue;
  return (await readJournals())[personKey(saved)] ?? {};
}

export function updateDay(saved: Saved, date: string, patch: DayEntry): Promise<Journal> {
  const task = journalQueue.then(async () => {
    const all = await readJournals();
    const key = personKey(saved);
    const journal = all[key] ?? {};
    const entry = { ...journal[date], ...patch };
    if (entry.note !== undefined) entry.note = entry.note.trim().slice(0, 500);
    if (entry.favorite || entry.note) journal[date] = entry;
    else delete journal[date];
    if (Object.keys(journal).length) all[key] = journal;
    else delete all[key];
    await write(JOURNAL_KEY, JSON.stringify(all));
    return journal;
  });
  journalQueue = task.then(() => {}, () => {});
  return task;
}
