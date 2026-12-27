import { strengthBand, daewoonNumber } from '../src/engine/policy.ts';
import { MONTH_BRANCH_OH_WEIGHT, STRENGTH_WEIGHT } from '../src/engine/tables.ts';
import { DEFAULT_OPTIONS } from '../src/shared/contracts.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/engine/index.ts';
import { BRANCHES, REGION_LON } from '../src/engine/tables.ts';
import { birthSlots } from '../src/shared/time.ts';

for (const date of ['1988-07-01','1988-05-08','1988-10-09','1956-01-01','1990-01-01']) {
  test(date + ' 시간대 선택과 시주 일치', () => {
    for (const longitudeCorrection of [true,false]) {
      const slots = birthSlots(Date.parse(date), REGION_LON['11'], longitudeCorrection);
      assert.equal(slots.length,12);
      for (const [i,slot] of slots.entries()) {
        const {chart} = calculate({gender:'M',calendar:'SOLAR',isLeapMonth:false,birthDate:date,birthTime:slot.center,regionCode:'11'}, {jasiMode:'UNIFIED',longitudeCorrection});
        assert.equal(chart.pillars.hour?.branch,BRANCHES[i]);
      }
    }
  });
}

test('기본 자시·경도 설정과 대운수·신강약 경계 고정', () => {
  assert.deepEqual(DEFAULT_OPTIONS, { jasiMode: 'UNIFIED', longitudeCorrection: true });
  assert.deepEqual([0,1.49,1.5,3.5].map(daewoonNumber), [1,1,2,4]);
  assert.deepEqual([24,25,44,45,55,56,74,75].map(strengthBand),
    ['VERY_WEAK','WEAK','WEAK','BALANCED','BALANCED','STRONG','STRONG','VERY_STRONG']);
  assert.equal(MONTH_BRANCH_OH_WEIGHT, 1.5);
  assert.deepEqual(STRENGTH_WEIGHT, { monthBranch: 30, dayBranch: 15, monthStem: 12, hourStem: 12, hourBranch: 12, yearStem: 10, yearBranch: 9 });
});

test('서울 서머타임 오시의 양쪽 경계와 기존 오류 시각', () => {
  const slot = birthSlots(Date.parse('1988-07-01'), REGION_LON['11'], true)[6];
  assert.equal(slot.range, '12:33–14:32');
  assert.equal(slot.center, '13:33');
  for (const [birthTime, expected] of [['12:32','SA'], ['12:33','O'], ['14:32','O'], ['14:33','MI']]) {
    const { chart } = calculate({ gender: 'M', calendar: 'SOLAR', birthDate: '1988-07-01', birthTime, regionCode: '11' }, DEFAULT_OPTIONS);
    assert.equal(chart.pillars.hour?.branch, expected);
  }
});
