// 시간대 · 음양력 · 절기. 벽시계 값은 "UTC로 표기한 ms"로 다룬다 (getUTC*로 읽음).
import KoreanLunarCalendar from 'korean-lunar-calendar';
import TERMS from '../../data/solar_terms.json' with { type: 'json' };

export * from '../shared/time.ts';

const klc = new KoreanLunarCalendar();

/** 음력 → 양력 [y, m, d]. 라이브러리가 없는 날짜에도 true를 줄 수 있어 역변환으로 확인한다 */
export function lunarToSolar(y: number, m: number, d: number, leap: boolean): [number, number, number] | 'LEAP_MONTH_NOT_EXIST' | 'DATE_NOT_EXIST' {
  if (!klc.setLunarDate(y, m, d, leap)) {
    return leap && !klc.setLunarDate(y, m, 1, true) ? 'LEAP_MONTH_NOT_EXIST' : 'DATE_NOT_EXIST';
  }
  const s = klc.getSolarCalendar();
  klc.setSolarDate(s.year, s.month, s.day);
  const back = klc.getLunarCalendar();
  if (back.year !== y || back.month !== m || back.day !== d || back.intercalation !== leap) return 'DATE_NOT_EXIST';
  return [s.year, s.month, s.day];
}

export function solarToLunar(y: number, m: number, d: number): { year: number; month: number; day: number; intercalation: boolean } {
  klc.setSolarDate(y, m, d);
  const lunar = klc.getLunarCalendar();
  return { ...lunar, intercalation: !!lunar.intercalation };
}

/** [절입 UTC ms, 월지 idx], 시간순. scripts/gen-solar-terms.ts로 생성 */
export const terms = TERMS as [number, number][];

/** instant 이전(포함) 마지막 절 → 현재 월 */
export const lastJeol = (utc: number) => terms.findLast(t => t[0] <= utc)!;
/** instant 이후 첫 절 */
export const nextJeol = (utc: number) => terms.find(t => t[0] > utc)!;
/** 해당 연도 입춘 */
export const ipchun = (year: number) => terms.find(t => t[1] === 2 && new Date(t[0]).getUTCFullYear() === year)!;
