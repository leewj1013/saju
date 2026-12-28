import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast, segments } from '../src/engine/forecast.ts';
import { interactions, pairRelations } from '../src/engine/forecastPolicy.ts';
import { calculate, YEAR } from '../src/engine/index.ts';
import { BRANCHES, TEN_GODS } from '../src/engine/tables.ts';
import { DEFAULT_OPTIONS } from '../src/shared/contracts.ts';
import { roles, topics, relationAdvice, themes, seasons, practices, links } from '../src/rules/forecastContent.ts';

const now = Date.UTC(2026,11,28);
const input = (birthDate: string, birthTime: string | null = '14:30') =>
  ({ birthDate, birthTime, gender: 'M', calendar: 'SOLAR', regionCode: '11' } as const);
const read = (date: string, time: string | null = '14:30') => forecast(input(date,time), DEFAULT_OPTIONS, 2027, now);

test('억부 후보 기준과 중화·시주 미상 보류', () => {
  const strong = read('1990-01-03').origin;
  assert.deepEqual(strong.strength, { score: 70, band: 'STRONG' });
  assert.deepEqual(strong.candidates, { yong: 'METAL', hui: 'WATER', gi: 'FIRE' });
  assert.deepEqual(strong.dominant, ['EARTH']);
  assert.deepEqual(strong.missing, ['WOOD','METAL']);
  assert.deepEqual(read('1990-01-05').origin.candidates, { yong: 'EARTH', hui: 'METAL', gi: 'FIRE' });
  assert.equal(read('1990-01-01').origin.candidates, null);
  const unknown = read('1990-01-03', null);
  assert.equal(unknown.origin.candidates, null);
  assert.equal(unknown.annual.mode, 'neutral');
  assert.doesNotMatch(JSON.stringify(unknown.origin.relations), /시주/);
  assert.match(unknown.origin.explanation, /추정/);
});

test('모든 지지 쌍의 대칭성, 중첩 관계, 자형과 완성된 삼형', () => {
  const p = (branch: string, stem = 'GAP') => ({ branch, stem });
  const pairs: Record<string, number> = {};
  for (const [i,x] of BRANCHES.entries()) for (const y of BRANCHES.slice(i)) {
    const list = pairRelations(p(x),p(y));
    assert.deepEqual(list, pairRelations(p(y),p(x)));
    for (const kind of list) pairs[kind] = (pairs[kind] ?? 0) + 1;
  }
  assert.deepEqual(pairs, { 육합:6, 충:6, 파:6, 해:6, 형:1, 자형:4 });
  assert.deepEqual(pairRelations(p('IN'),p('HAE','GI')), ['천간합','육합','파']);
  const partial = { day:p('IN'), year:p('SA'), hour:null };
  assert.ok(!interactions(partial).some(h => h.kind === '삼형'));
  assert.ok(interactions({ ...partial, annual:p('SHIN') }, 'annual').some(h => h.kind === '삼형'));
  assert.ok(!interactions({ ...partial, annual:p('SHIN'), monthly:p('JA') }, 'monthly').some(h => h.kind === '삼형'));
});

test('대운 전환이 연운과 월운을 같은 시각에 나누고 조회일에 따라 달라지지 않는다', () => {
  const date = '1990-01-27';
  const report = read(date);
  assert.deepEqual(report,forecast(input(date),DEFAULT_OPTIONS,2027,Date.UTC(2027,6,1)));
  assert.equal(report.months[0].seunYear,2026);
  assert.equal(report.months[1].seunYear,2027);
  for (const flow of [report.annual,report.months[3]]) {
    assert.deepEqual(flow.timing.map(t => t.name), ['갑술 대운','계유 대운']);
    assert.equal(flow.timing[0].start, flow.start);
    assert.equal(flow.timing[0].end, '2027-04-13 09:41');
    assert.equal(flow.timing[0].end, flow.timing[1].start);
    assert.equal(flow.timing[1].end, flow.end);
  }
  assert.ok(report.months[3].timing[0].relations.includes('대운·월운 충'));
  assert.ok(report.months[3].timing[1].relations.includes('대운·월운 육합'));
  assert.equal(read('2026-08-15').annual.timing[0].name,'첫 대운 전');
  const {chart} = calculate(input(date),DEFAULT_OPTIONS,now);
  const first = Date.parse(chart.daewoon.list[0].startAt);
  const end = Date.parse(chart.daewoon.list.at(-1)!.startAt) + 10 * YEAR;
  assert.equal(segments(chart,first-1,first)[0].decade,null);
  assert.equal(segments(chart,first,first+1)[0].decade?.order,1);
  assert.equal(segments(chart,end,end+1)[0].decade,null);
});

test('십성·합충형파해·분야별 콘텐츠와 해석 근거의 누락 검사', () => {
  assert.deepEqual(Object.keys(roles).sort(), TEN_GODS.flat().sort());
  assert.equal(new Set(Object.values(roles).map(v => v[0])).size,10);
  for (const k of ['천간합','육합','충','형','자형','삼형','파','해']) assert.ok(relationAdvice[k]?.trim());
  assert.deepEqual([themes.length,links.length,seasons.length,practices.length],[5,5,12,10]);
  for (const t of topics) assert.equal(t.actions.length,5);
  for (const text of [...Object.values(roles).flat(),...themes.flat(),...links,...seasons,...practices]) assert.ok(text.trim());
  for (let i=1;i<=60;i++) {
    const r = read(new Date(Date.UTC(1990,0,i)).toISOString().slice(0,10));
    for (const flow of [r.annual,...r.months]) {
      assert.ok(flow.title && flow.text && flow.balanceAdvice && flow.timing.length);
      for (const t of flow.timing) {
        assert.ok(t.context && t.advice);
        assert.ok(!flow.relation.includes(t.advice));
      }
    }
  }
});
