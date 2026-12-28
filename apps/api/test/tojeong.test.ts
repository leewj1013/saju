import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tojeong } from '../src/engine/tojeong.ts';
import { tojeongReadings } from '../src/rules/tojeongContent.ts';
import { DAY, solarToLunar } from '../src/engine/calendar.ts';

const birth = {date:'1990-01-01',isLeapMonth:false};

test('144괘 독립 표제와 총평, 1,728개 월별 내용 및 괘 안의 실천 중복 검사', () => {
  assert.equal(tojeongReadings.size,144);
  const entries = [...tojeongReadings.values()];
  for (const key of ['title','summary','subject','action','caution'] as const) {
    assert.equal(new Set(entries.map(r => r[key])).size,144,key);
  }
  const texts = new Set<string>();
  for (const entry of entries) {
    assert.match(entry.code,/^[1-8][1-6][1-3]$/);
    assert.equal(entry.months.length,12);
    assert.equal(new Set(entry.months.map(m => m.action)).size,12);
    for (const [i,m] of entry.months.entries()) {
      assert.equal(m.month,i+1);
      assert.ok(m.title && m.text.includes(entry.subject) && m.action?.trim());
      assert.doesNotMatch(m.text,/undefined|#|NaN/);
      texts.add(m.text);
    }
  }
  assert.equal(texts.size,1728);
});

test('음력 12개월은 설부터 다음 설 전날까지 연속이며 윤달도 따로 표시한다', () => {
  for (const year of [2025,2026,2027,2028]) {
    const reading = tojeong(year,birth)!;
    const next = tojeong(year+1,birth)!;
    let cursor = Date.parse(reading.months[0].regular!.start);
    for (const m of reading.months) {
      assert.ok(m.regular);
      for (const range of [m.regular,m.leap]) {
        if (!range) continue;
        assert.equal(Date.parse(range.start),cursor);
        const length = (Date.parse(range.end)-cursor)/DAY + 1;
        assert.ok(length === 29 || length === 30);
        for (const [solar,day] of [[range.start,1],[range.end,length]] as const) {
          const [y,mon,d] = solar.split('-').map(Number);
          const lunar = solarToLunar(y,mon,d);
          assert.deepEqual([lunar.year,lunar.month,lunar.day,lunar.intercalation],[year,m.month,day,range === m.leap]);
        }
        cursor = Date.parse(range.end)+DAY;
      }
    }
    assert.equal(cursor,Date.parse(next.months[0].regular!.start));
  }
  assert.deepEqual(tojeong(2025,birth)!.months[5].leap,{start:'2025-07-25',end:'2025-08-22'});
  assert.equal(tojeong(2027,birth)!.months[0].regular!.start,'2027-02-07');
});

test('2026·2027 조견표의 태세수 및 정월 초하루 괘와 해설 연결', () => {
  for (const [year,tae,code] of [[2026,16,'533'],[2027,19,'162']] as const) {
    const r = tojeong(year,birth)!;
    assert.equal(r.tae,tae);
    assert.equal(r.code,code);
    assert.equal(r.title,tojeongReadings.get(code)!.title);
    assert.equal(r.months[11].text,tojeongReadings.get(code)!.months[11].text);
  }
  assert.equal(tojeong(2026,{...birth,date:'2027-01-01'}),null);
});
