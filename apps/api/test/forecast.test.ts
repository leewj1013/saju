import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast } from '../src/engine/forecast.ts';
import { tojeong } from '../src/engine/tojeong.ts';
import { STEMS, STEM_KO, BRANCHES, BRANCH_KO } from '../src/engine/tables.ts';
import { calculate } from '../src/engine/index.ts';
import { DEFAULT_OPTIONS } from '../src/shared/contracts.ts';
import { forecastYears } from '../src/shared/forecastYears.ts';

const now = Date.UTC(2026, 11, 27);
const profile = { gender: 'M', calendar: 'SOLAR', birthDate: '1990-01-01', birthTime: '14:30', regionCode: '11' } as const;

test('연운은 입춘, 월운은 소한부터 대설까지 연속된 절입 구간을 쓴다', () => {
  const a = forecast(profile, DEFAULT_OPTIONS, 2026, now);
  const b = forecast(profile, DEFAULT_OPTIONS, 2027, now);
  assert.equal(a.annual.end, b.annual.start);
  assert.equal(a.months[11].end, b.months[0].start);
  assert.equal(b.annual.start, b.months[1].start);
  assert.equal(b.annual.ganji, '정미');
  assert.equal(b.months[0].ganji, '신축');
  assert.equal(b.months[1].ganji, '임인');
  for (const [i,m] of b.months.entries()) {
    assert.equal(m.month, i + 1);
    if (i) assert.equal(b.months[i-1].end, m.start);
    const mid = calculate({ ...profile, birthDate: m.start.slice(0,7) + '-15' }, DEFAULT_OPTIONS, Date.UTC(2028,0,1));
    const pillar = mid.chart.pillars.month!;
    assert.equal(m.ganji, STEM_KO[STEMS.indexOf(pillar.stem)] + BRANCH_KO[BRANCHES.indexOf(pillar.branch)]);
  }
});

test('서울 새해 경계와 음양력 동일 생일, 출생 시간 미상', () => {
  const instant = Date.UTC(2026,11,31,15);
  assert.deepEqual(forecast(profile, DEFAULT_OPTIONS, 2026, instant), forecast(profile, DEFAULT_OPTIONS, 2026, instant - 1));
  assert.equal(forecast(profile, DEFAULT_OPTIONS, 2026, instant - 1).year, 2026);
  const solar = forecast(profile, DEFAULT_OPTIONS, 2027, now);
  const lunar = forecast({ ...profile, calendar: 'LUNAR', birthDate: '1989-12-05' }, DEFAULT_OPTIONS, 2027, now);
  assert.deepEqual(solar, lunar);
  const unknown = forecast({ ...profile, birthTime: null }, DEFAULT_OPTIONS, 2027, now);
  assert.equal(unknown.hourKnown, false);
  assert.deepEqual(unknown.tojeong, solar.tojeong);
});

test('서울 자정에 미리보기, 신년 기본값, 돌아보기, 윤년 종료를 화면과 서버가 함께 전환한다', () => {
  for (const [date, visible, primary] of [
    ['2026-09-30', [2026], 2026],
    ['2026-10-01', [2026, 2027], 2026],
    ['2026-11-30', [2026, 2027], 2026],
    ['2026-12-01', [2026, 2027], 2027],
    ['2026-12-31', [2026, 2027], 2027],
    ['2027-01-01', [2027, 2026], 2027],
    ['2027-02-28', [2027, 2026], 2027],
    ['2027-03-01', [2027], 2027],
    ['2027-12-01', [2027, 2028], 2028],
    ['2028-02-29', [2028, 2027], 2028],
    ['2028-03-01', [2028], 2028],
  ] as [string, number[], number][]) {
    const { current, years, defaultYear } = forecastYears(date);
    assert.deepEqual(years, visible);
    assert.equal(defaultYear, primary);
    const midnight = Date.parse(date + 'T00:00:00+09:00');
    for (const t of [midnight, midnight + 86400000 - 1]) {
      for (const y of [current - 1, current, current + 1]) {
        const read = () => forecast(profile, DEFAULT_OPTIONS, y, t);
        if (visible.includes(y)) assert.equal(read().year, y);
        else assert.throws(read, /YEAR_OUT_OF_RANGE/);
      }
    }
  }
});

test('2027 조견표 대조 및 윤달·작은달 적용', () => {
  const first = Array.from({ length: 12 }, (_, i) => tojeong(2027, { date: '1990-' + (i+1) + '-01', isLeapMonth: false })!);
  assert.deepEqual(first.map(x => x.wol), [13,11,14,12,16,14,12,15,13,11,15,13]);
  assert.deepEqual(first.map(x => x.code), ['162','151','111','161','132','112','162','122','161','153','132','113']);
  const leap = tojeong(2027, { date: '1990-05-30', isLeapMonth: true })!;
  assert.equal(leap.adjusted, true);
  assert.equal(leap.day, 29);
  assert.equal(leap.code, tojeong(2027, { date: '1990-05-29', isLeapMonth: false })?.code);
});

test('144개 괘의 상중하 조합에 빈 해석 없음', () => {
  const ids = new Set<string>();
  // 2027년은 중괘 4가 없어 두 연도를 합쳐 전 조합을 검증한다.
  for (const target of [2026, 2027]) for (let y = 1980; y < 1988; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 12; d++) {
    const result = tojeong(target, { date: [y,m,d].join('-'), isLeapMonth: false })!;
    assert.match(result.code, /^[1-8][1-6][1-3]$/);
    assert.ok(result.title && result.summary && result.action && result.caution);
    ids.add(result.code);
  }
  assert.equal(ids.size, 144);
});

test('60일주 × 2개 연도에서 분야별 내용과 월별 실천의 누락·중복 방지', () => {
  for (let day = 1; day <= 60; day++) for (const year of [2026,2027]) {
    const birthDate = new Date(Date.UTC(1990,0,day)).toISOString().slice(0,10);
    const r = forecast({ ...profile, birthDate }, DEFAULT_OPTIONS, year, now);
    assert.doesNotMatch(JSON.stringify(r), /undefined|NaN|\{\{/);
    assert.equal(new Set(r.months.map(m => m.action)).size, 12);
    assert.equal(new Set(r.areas.map(a => a.title)).size, 10);
    assert.equal(new Set(r.areas.map(a => a.action)).size, 10);
    for (const area of r.areas) assert.ok(area.months.length && area.trait && area.caution);
  }
});

test('2028년 윤년 그래프와 5개 분야 월평균·최고점 날짜는 캘린더와 일치한다', async () => {
  const { calendarDays } = await import('../src/engine/index.ts');
  const instant = Date.UTC(2027,11,28);
  const r = forecast(profile,DEFAULT_OPTIONS,2028,instant);
  assert.equal(r.months[1].stats?.days,29);
  for (const m of r.months) {
    const days = calendarDays(profile,DEFAULT_OPTIONS,'2028-' + String(m.month).padStart(2,'0'),instant);
    const stats = m.stats!;
    const mean = (values:number[]) => Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10;
    assert.equal(stats.days,days.length);
    assert.equal(stats.score,mean(days.map(d=>d.score)));
    assert.equal(stats.peak,days.reduce((a,b)=>a.score>=b.score?a:b).date);
    assert.equal(stats.fields.length,5);
    for (const f of stats.fields) assert.equal(f.score,mean(days.map(d=>d.areas[f.key])));
  }
  const scores = r.months.map(m=>m.stats!.score);
  assert.equal(scores[r.overview.opportunity-1],Math.max(...scores));
  assert.equal(scores[r.overview.caution!-1],Math.min(...scores));
  assert.equal(new Set(r.overview.keywords).size,3);
  assert.ok(r.overview.comparison.includes('2027'));
  assert.ok(r.overview.halves[0]!.month<=6 && r.overview.halves[1]!.month>=7);
});

test('분야별 관련 월만 비교하고 개인 상황은 지원 분야에만 제공한다', () => {
  const r = forecast(profile,DEFAULT_OPTIONS,2027,now);
  assert.equal(r.areas.filter(a=>Object.keys(a.situations).length).length,4);
  assert.equal(r.areas.filter(a=>a.scoreLabel==='종합').length,5);
  for (const a of r.areas) {
    const score = (month:number) => {
      const stats = r.months[month-1].stats!;
      return stats.fields.find(f=>f.title===a.title)?.score ?? stats.score;
    };
    assert.ok(a.outlook && a.first && a.second && !a.first.includes(a.action) && !a.second.includes(a.action));
    const scores = a.months.map(score);
    assert.ok(a.months.includes(a.opportunity));
    assert.equal(score(a.opportunity),Math.max(...scores));
    if (Math.min(...scores) === Math.max(...scores)) assert.equal(a.cautionMonth,undefined);
    else assert.equal(score(a.cautionMonth!),Math.min(...scores));
  }
});

test('출생 전 점수는 제외하고 생일이 포함된 달은 생일부터 계산한다', () => {
  const baby = {...profile, birthDate:'2026-12-21'};
  const r = forecast(baby,DEFAULT_OPTIONS,2026,now);
  assert.ok(r.months.slice(0,11).every(m=>!m.stats));
  assert.equal(r.months[11].stats?.days,11);
  assert.equal(r.overview.opportunity,12);
  assert.equal(r.overview.caution,undefined);
  assert.equal(r.overview.halves[0],null);
  assert.ok(r.areas.every(a=>a.months.every(m=>m===12)));
});

test('연도별 비교는 직전 해와 같은 서울 날짜별 점수를 쓰고 윤년의 366일을 모두 반영한다', async () => {
  const { calendarDays } = await import('../src/engine/index.ts');
  const instant = Date.UTC(2029,5,1);
  const {comparison} = forecast(profile,DEFAULT_OPTIONS,2029,instant);
  assert.equal(comparison.selected.annual!.days,365);
  assert.equal(comparison.previous.annual!.days,366);
  assert.equal(comparison.previous.months[1]!.days,29);
  assert.throws(() => forecast(profile,DEFAULT_OPTIONS,2028,instant),/YEAR_OUT_OF_RANGE/);
  for (const row of [comparison.previous,comparison.selected]) {
    const all = [];
    for (let i=0;i<12;i++) {
      const days = calendarDays(profile,DEFAULT_OPTIONS,row.year+'-'+String(i+1).padStart(2,'0'),instant);
      all.push(...days);
      for (const key of ['total','wealth','work','social','love','health'] as const) {
        const values = days.map(d => key === 'total' ? d.score : d.areas[key]);
        const peak = days[values.indexOf(Math.max(...values))].date;
        const average = Math.round(values.reduce((a,b)=>a+b,0)*10/days.length)/10;
        assert.deepEqual(row.months[i]![key],{peak,average});
      }
    }
    assert.equal(row.annual!.total.average,Math.round(all.reduce((s,d)=>s+d.score,0)*10/all.length)/10);
    assert.equal(row.annual!.work.peak,all.reduce((a,b)=>a.areas.work>=b.areas.work?a:b).date);
  }
});

test('출생 전 비교 기간은 비우고 출생 연도는 생일부터 계산한다', () => {
  const input = {...profile,birthDate:'2026-12-21'};
  const current = forecast(input,DEFAULT_OPTIONS,2026,now).comparison;
  const next = forecast(input,DEFAULT_OPTIONS,2027,now).comparison;
  assert.equal(current.previous.annual,null);
  assert.ok(current.previous.months.every(m => m===null));
  assert.equal(current.selected.annual!.days,11);
  assert.deepEqual(current.selected,next.previous);
});
