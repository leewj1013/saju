import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast } from '../src/engine/forecast.ts';
import { tojeong } from '../src/engine/tojeong.ts';
import { STEMS, STEM_KO, BRANCHES, BRANCH_KO } from '../src/engine/tables.ts';
import { calculate } from '../src/engine/index.ts';
import { DEFAULT_OPTIONS } from '../src/shared/contracts.ts';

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
  assert.throws(() => forecast(profile, DEFAULT_OPTIONS, 2026, instant));
  assert.equal(forecast(profile, DEFAULT_OPTIONS, 2026, instant - 1).year, 2026);
  const solar = forecast(profile, DEFAULT_OPTIONS, 2027, now);
  const lunar = forecast({ ...profile, calendar: 'LUNAR', birthDate: '1989-12-05' }, DEFAULT_OPTIONS, 2027, now);
  assert.deepEqual(solar, lunar);
  const unknown = forecast({ ...profile, birthTime: null }, DEFAULT_OPTIONS, 2027, now);
  assert.equal(unknown.hourKnown, false);
  assert.deepEqual(unknown.tojeong, solar.tojeong);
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
    assert.equal(new Set(r.areas.map(a => a.title)).size, 7);
    assert.equal(new Set(r.areas.map(a => a.action)).size, 7);
    for (const area of r.areas) assert.ok(area.months.length && area.trait && area.caution);
  }
});
