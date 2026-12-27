import { birthSlots, correctionAt, MIN } from '../../../api/src/shared/time.ts';
import KoreanLunarCalendar from 'korean-lunar-calendar';
// 코드표와 라벨은 API 원본을 그대로 쓴다 (metro.config.js)
import {
  BRANCHES, BRANCH_HANJA, REGION_LON,
} from '../../../api/src/engine/tables.ts';
import { LABELS } from '../../../api/src/shared/labels.ts';

import type { Profile } from '../../../api/src/shared/contracts.ts';
import { seoulToday } from './storage';

// ── 입력 검증 (PRD §7.1). 최종 판정은 서버가 하고, 여기서는 입력 중 안내만 한다
const klc = new KoreanLunarCalendar();
const RANGE_ERROR = '1900년 1월 1일부터 오늘까지 입력할 수 있습니다.';

function lunarToSolar(y: number, m: number, d: number, leap: boolean): [number, number, number] | null {
  if (!klc.setLunarDate(y, m, d, leap)) return null;
  const s = klc.getSolarCalendar();
  klc.setSolarDate(s.year, s.month, s.day);
  const back = klc.getLunarCalendar();
  return back.year === y && back.month === m && back.day === d && back.intercalation === leap ? [s.year, s.month, s.day] : null;
}

export const hasLeapMonth = (y: number, m: number) => y >= 1900 && m >= 1 && m <= 12 && klc.setLunarDate(y, m, 1, true);

/** digits: YYYYMMDD 8자리 */
export function checkDate(calendar: Profile['calendar'], leap: boolean, digits: string): { code?: string; error?: string; converted?: string; day?: number } {
  const y = +digits.slice(0, 4);
  const m = +digits.slice(4, 6);
  const d = +digits.slice(6, 8);
  const notExist = { code: 'DATE_NOT_EXIST', error: '존재하지 않는 날짜입니다.' };
  if (y < 1900) return { code: 'DATE_OUT_OF_RANGE', error: RANGE_ERROR };
  if (m < 1 || m > 12 || d < 1) return notExist;

  let solar: [number, number, number];
  if (calendar === 'SOLAR') {
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (d > days) return { code: 'DATE_NOT_EXIST', error: `${y}년 ${m}월은 ${days}일까지 있습니다.` };
    solar = [y, m, d];
  } else {
    if (leap && !hasLeapMonth(y, m)) return { code: 'LEAP_MONTH_NOT_EXIST', error: `${y}년에는 윤${m}월이 없습니다. 평달로 바꿔 주세요.` };
    const s = lunarToSolar(y, m, d, leap);
    if (!s) {
      return d === 30 && lunarToSolar(y, m, 29, leap)
        ? { code: 'DATE_NOT_EXIST', error: `음력 ${y}년 ${leap ? '윤' : ''}${m}월은 29일까지 있습니다.` }
        : notExist;
    }
    solar = s;
  }

  const today = seoulToday();
  const t = Date.UTC(solar[0], solar[1] - 1, solar[2]);
  if (t > Date.parse(today)) return { code: 'DATE_OUT_OF_RANGE', error: RANGE_ERROR };

  if (calendar === 'LUNAR') return { day: t, converted: `양력 ${solar[0]}년 ${solar[1]}월 ${solar[2]}일` };
  klc.setSolarDate(y, m, d);
  const l = klc.getLunarCalendar();
  return { day: t, converted: `음력 ${l.year}년 ${l.month}월 ${l.day}일${l.intercalation ? ' (윤달)' : ''}` };
}

/** digits: HHMM 4자리 */
export const checkTime = (digits: string) =>
  +digits.slice(0, 2) > 23 || +digits.slice(2, 4) > 59 ? '00:00부터 23:59 사이로 입력해 주세요.' : undefined;

// ── 지역 · 12지시
const REGION_NAMES: Record<string, string> = {
  '11': '서울특별시', '26': '부산광역시', '27': '대구광역시', '28': '인천광역시', '29': '광주광역시',
  '30': '대전광역시', '31': '울산광역시', '36': '세종특별자치시', '41': '경기도', '51': '강원특별자치도',
  '43': '충청북도', '44': '충청남도', '52': '전북특별자치도', '46': '전라남도', '47': '경상북도',
  '48': '경상남도', '50': '제주특별자치도',
};
export const REGIONS = Object.entries(REGION_NAMES).map(([code, name]) => ({ code, name }));
export const regionName = (code: string) => REGION_NAMES[code] ?? code;

export const correctionMin = (code: string, day: number, minute: number, enabled = true) => {
  const value = correctionAt(day + minute * MIN, REGION_LON[code], enabled);
  return value === null ? null : Math.round(value);
};
export const formatMin = (m: number | null) => m === null ? '없는 시각' : (m < 0 ? '−' : '+') + Math.abs(m) + '분';
export const hourSlots = (day: number, code: string, enabled: boolean) =>
  birthSlots(day, REGION_LON[code], enabled).map((slot, i) => ({
    ...slot, label: LABELS[BRANCHES[i]] + '시', hanja: BRANCH_HANJA[i],
  }));
