import type { calculate } from './index.ts';
import { BRANCHES, ELEMENTS, STEMS } from './tables.ts';

export type Chart = ReturnType<typeof calculate>['chart'];
export const POLICY_VERSION = 'balance-1';
export type Pillar = { stem: string; branch: string };

// 억부만 반영하는 편집 기준. 중화와 시주 미상은 후보 판정을 보류한다.
export function balance(chart: Chart) {
  const dm = ELEMENTS.indexOf(chart.dm.element);
  const e = (offset: number) => ELEMENTS[(dm + offset) % 5];
  const band = chart.strength.band;
  const weak = band === 'WEAK' || band === 'VERY_WEAK';
  const candidates = !chart.meta.hourKnown || band === 'BALANCED' ? null :
    weak ? { yong: e(4), hui: e(0), gi: e(3) } : { yong: e(1), hui: e(2), gi: e(4) };
  const max = Math.max(...Object.values(chart.oh.ratio));
  return {
    strength: chart.strength, candidates, missing: chart.oh.missing,
    dominant: ELEMENTS.filter(k => chart.oh.ratio[k] === max),
    ratios: chart.oh.ratio,
  };
}

// 중복되는 관계도 보존한다. 삼형은 세 지지가 모두 모일 때만 별도 판정한다.
export function pairRelations(a: Pillar, b: Pillar) {
  const x = BRANCHES.indexOf(a.branch), y = BRANCHES.indexOf(b.branch);
  const result: string[] = [];
  if (Math.abs(STEMS.indexOf(a.stem) - STEMS.indexOf(b.stem)) === 5) result.push('천간합');
  if ((x + y) % 12 === 1) result.push('육합');
  if (Math.abs(x - y) === 6) result.push('충');
  if ((x + y) % 12 === 7 && x !== y) result.push('해');
  if ([[0,9],[1,4],[2,11],[3,6],[5,8],[7,10]].some(([i,j]) => Math.min(x,y) === i && Math.max(x,y) === j)) result.push('파');
  if ((x === 0 && y === 3) || (x === 3 && y === 0)) result.push('형');
  if (x === y && [4,6,9,11].includes(x)) result.push('자형');
  return result;
}

export function interactions(parts: Record<string, Pillar | null>, focus?: string) {
  const entries = Object.entries(parts).filter((p): p is [string, Pillar] => !!p[1]);
  const hits: { positions: string[]; kind: string }[] = [];
  for (const [i, [key, a]] of entries.entries()) {
    for (const [other, b] of entries.slice(i + 1)) {
      if (focus && key !== focus && other !== focus) continue;
      for (const kind of pairRelations(a, b)) hits.push({ positions: [key, other], kind });
    }
  }
  for (const trio of [['IN','SA','SHIN'], ['CHUK','SUL','MI']]) {
    const positions = entries.filter(([,p]) => trio.includes(p.branch));
    if (focus && !positions.some(([key]) => key === focus)) continue;
    if (new Set(positions.map(([,p]) => p.branch)).size === 3)
      hits.push({ positions: positions.map(([key]) => key), kind: '삼형' });
  }
  return hits;
}
