import { tojeongReadings, TOJEONG_VERSION } from '../rules/tojeongContent.ts';
import { lunarToSolar, DAY } from './calendar.ts';

// 간지 수와 윤달·작은달 처리 기준은 docs/forecast.md 참조.
const stem = [10,9,8,7,6,10,9,8,7,6];
const yearBranch = [10,12,9,9,12,8,8,12,11,11,12,10];
const remainder = (value: number, divisor: number) => value % divisor || divisor;


function range(year: number, month: number, leap: boolean) {
  const start = lunarToSolar(year, month, 1, leap);
  if (!Array.isArray(start)) return null;
  const days = Array.isArray(lunarToSolar(year, month, 30, leap)) ? 30 : 29;
  const first = Date.UTC(start[0], start[1]-1, start[2]);
  const format = (ms: number) => new Date(ms).toISOString().slice(0,10);
  return { start: format(first), end: format(first + (days-1)*DAY) };
}

// 같은 음력 해의 달력은 모든 사용자에게 공통이다. 출생 정보는 캐시하지 않는다.
const calendar = new Map<number, ReturnType<typeof buildCalendar>>();
function buildCalendar(year: number) {
  return Array.from({length: 12}, (_,i) => ({
    regular: range(year, i+1, false), leap: range(year, i+1, true),
  }));
}

export function tojeong(year: number, lunar: { date: string; isLeapMonth: boolean }) {
  const [born, month, birthday] = lunar.date.split('-').map(Number);
  const age = year - born + 1;
  const days = Array.isArray(lunarToSolar(year, month, 30, false)) ? 30 : 29;
  const day = Math.min(days, birthday);
  const date = lunarToSolar(year, month, day, false);
  if (age < 1 || !Array.isArray(date)) return null;
  const y = (year - 4) % 60;
  const m = (y % 5 * 12 + month + 1) % 60;
  const d = (Date.UTC(date[0], date[1] - 1, date[2]) / DAY + 2440588 + 49) % 60;
  const tae = stem[y % 10] + yearBranch[y % 12];
  const wol = stem[m % 10] + 8 - m % 6;
  const il = stem[d % 10] + yearBranch[d % 12] - 2;
  const a = remainder(age + tae, 8);
  const b = remainder(days + wol, 6);
  const c = remainder(day + il, 3);
  const reading = tojeongReadings.get('' + a + b + c)!;
  const dates = calendar.get(year) ?? buildCalendar(year);
  calendar.set(year,dates);
  return {
    ...reading, year, version: TOJEONG_VERSION,
    months: reading.months.map((m,i) => ({ ...m, ...dates[i] })),
    age, month, day, days, tae, wol, il, leap: lunar.isLeapMonth, adjusted: birthday !== day,
  };
}
