import { DAY } from './calendar.ts';
import type { prepare } from './index.ts';

type Daily = ReturnType<typeof prepare>['daily'];
type Day = ReturnType<Daily>;
type Field = 'total' | keyof Day['areas'];

function summarize(days: Day[]) {
  if (!days.length) return null;
  const metric = (key: Field) => {
    const value = (day: Day) => key === 'total' ? day.score : day.areas[key];
    const best = days.reduce((a,b) => value(a) >= value(b) ? a : b);
    const sum = days.reduce((n,day) => n + value(day),0);
    return { average: Math.round(sum * 10 / days.length) / 10, peak: best.date };
  };
  return { days: days.length, total: metric('total'), wealth: metric('wealth'), love: metric('love'),
    work: metric('work'), health: metric('health'), social: metric('social') };
}

// 양력 월과 연간 평균 모두 캘린더의 서울 정오 점수를 사용한다. 출생 전 날짜는 분모에서도 뺀다.
export function calendarSummary(year: number, birth: number, daily: Daily) {
  const days: Day[] = [];
  const months = Array.from({length:12}, (_,i) => {
    const offset = days.length;
    for (let date = Math.max(birth,Date.UTC(year,i,1)); date < Date.UTC(year,i+1,1); date += DAY) {
      days.push(daily(date));
    }
    return summarize(days.slice(offset));
  });
  return { year, annual: summarize(days), months };
}
