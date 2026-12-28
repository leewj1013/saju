import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast } from '../src/engine/forecast.ts';
import { lunarToSolar, solarToLunar } from '../src/engine/calendar.ts';
import { calculate, calendarDays, YEAR } from '../src/engine/index.ts';
import { DEFAULT_OPTIONS } from '../src/shared/contracts.ts';

const profile = { gender:'M', calendar:'SOLAR', birthDate:'1990-01-01', birthTime:'14:30', regionCode:'11' } as const;

test('한국천문연구원 달력 표본과 양음력 양방향 변환 및 추석 일주가 일치한다', () => {
  for (const [year, month, day, lunarMonth, lunarDay] of [[2026,9,25,8,15],[2027,2,7,1,1]]) {
    assert.deepEqual(solarToLunar(year,month,day), {year,month:lunarMonth,day:lunarDay,intercalation:false});
    assert.deepEqual(lunarToSolar(year,lunarMonth,lunarDay,false), [year,month,day]);
  }
  const {chart} = calculate({...profile,birthDate:'2026-09-25'},DEFAULT_OPTIONS,Date.UTC(2027,6,1));
  assert.equal(chart.pillars.day.stem,'IM');
  assert.equal(chart.pillars.day.branch,'IN');
});

test('마지막 대운 종료 경계에서 원국·일진·연간 풀이에 대운이 남지 않는다', () => {
  const senior = {...profile,birthDate:'1900-01-01'};
  const now = Date.UTC(2027,5,1);
  const chart = calculate(senior,DEFAULT_OPTIONS,now).chart;
  const end = Date.parse(chart.daewoon.list.at(-1)!.startAt) + 10*YEAR;
  assert.equal(calculate(senior,DEFAULT_OPTIONS,end-1).chart.daewoon.current?.order,10);
  assert.equal(calculate(senior,DEFAULT_OPTIONS,end).chart.daewoon.current,null);
  assert.equal(chart.daewoon.current,null);
  const r = forecast(senior,DEFAULT_OPTIONS,2027,now);
  assert.ok(r.annual.timing.every(t => t.name === '대운 계산 범위 밖' && t.group === null));
  const days = calendarDays(senior,DEFAULT_OPTIONS,'2027-06',now);
  assert.equal(days[0].score,chart.today.score);
  assert.ok(days.every(day=>day.points.every(point=>!point.label.includes('대운'))));
});

test('1월 돌아보기에서도 실제 양력 출생연도 이전 보고서를 만들지 않는다', () => {
  const now = Date.UTC(2027,0,20);
  const baby = {...profile,birthDate:'2027-01-02'};
  assert.throws(()=>forecast(baby,DEFAULT_OPTIONS,2026,now),/BEFORE_BIRTH/);
  assert.equal(forecast(baby,DEFAULT_OPTIONS,2027,now).comparison.previous.annual,null);
});

test('3개 연도 × 60일주 × 남녀의 월별 문구, 연도 비교, 시기 및 누락 검사', () => {
  for (const year of [2026,2027,2028]) for (let i=0;i<60;i++) for (const gender of ['M','F'] as const) {
    const birthDate = new Date(Date.UTC(1990,0,i+1)).toISOString().slice(0,10);
    const birthTime = [null,'23:35','14:30'][i%3];
    const r = forecast({...profile,birthDate,birthTime,gender},DEFAULT_OPTIONS,year,Date.UTC(year,5,1));
    const sample = [year,i,gender].join('/');
    assert.equal(new Set(r.overview.keywords).size,3,sample);
    assert.notEqual(r.overview.opportunity,r.overview.caution,sample);
    assert.equal(new Set(r.months.map(m=>m.text)).size,12,sample);
    assert.ok(r.annual.timing.every(t=>!t.advice || !r.overview.comparison.includes(t.advice)),sample);
    for(const m of r.months) {
      assert.ok(m.timing.every(t=>!t.advice || !m.relation.includes(t.advice)),sample);
      assert.equal(m.stats?.fields.length,5,sample);
      assert.ok(m.stats?.fields.every(f=>f.text?.trim() && f.score>=45 && f.score<=95),sample);
    }
    for (const field of r.months[0].stats!.fields) {
      assert.equal(new Set(r.months.map(m=>m.stats!.fields.find(f=>f.key===field.key)!.text)).size,12,sample);
    }
    for (const a of r.areas) {
      assert.ok(a.months.includes(a.opportunity),sample);
      assert.notEqual(a.opportunity,a.cautionMonth,sample);
    }
    assert.doesNotMatch(JSON.stringify(r),/NaN|undefined|\{\{|\uFFFD/,sample);
  }
});
