import { BRANCH_ELEMENT, ELEMENT_KO, TWELVE_STAGES } from './tables.ts';

const TODAY_GROUP_KO: Record<string, string> = {
  BIGEOP: '비겁', SIKSANG: '식상', JAESEONG: '재성', GWANSEONG: '관성', INSEONG: '인성',
};
const TODAY_GROUP_ACTION: Record<string, [string, string]> = {
  BIGEOP: ['믿을 만한 동료 한 사람에게 의견을 물어보세요', '혼자 하던 일 하나를 동료와 상의해 보세요'],
  SIKSANG: ['떠오른 아이디어를 한 줄 적어 보세요', '미뤄 둔 생각을 짧은 초안으로 옮겨 보세요'],
  JAESEONG: ['미뤄 둔 지출 내역 하나를 정리해 보세요', '오늘 쓸 돈의 한도를 먼저 정해 보세요'],
  GWANSEONG: ['오늘 맡은 일의 마감 시간을 확인해 보세요', '중요한 약속 하나를 일정표에 적어 보세요'],
  INSEONG: ['오늘 필요한 정보 하나를 찾아보세요', '궁금한 점 하나를 적어 조언을 구해 보세요'],
};

type Day = {
  idx: number; strength: number; ratios: number[]; stage: string;
  stemGroup: string; branchGroup: string;
  dayStemCombine: boolean; dayBranchCombine: boolean; dayBranchClash: boolean;
  monthly: number; annual: number; decade: number | null;
};

// 앱의 해석 가중치. 십이운성 순서대로 활동과 휴식의 정도를 나타낸다.
const activity = [0.78, -0.25, 0.52, 0.9, 1, 0.08, -0.48, -0.82, -0.34, -1, 0.18, 0.4];
const stemElement = (idx: number) => Math.floor(idx % 10 / 2);
const branchElement = (idx: number) => BRANCH_ELEMENT[idx % 12];

// 운의 오행이 일진을 생하거나 같은 기운이면 가점, 극하거나 소모하면 감점.
function alignment(day: number, period: number) {
  const flow = (a: number, b: number) => [0.65, 1, -1, -0.55, -0.3][(a - b + 5) % 5];
  return 0.42 * flow(stemElement(day), stemElement(period))
    + 0.58 * flow(branchElement(day), branchElement(period));
}

export function scoreDay(d: Day) {
  type Actions = [string, string];
  const factors: { delta: number; label: string; detail: string; actions: Actions }[] = [];
  const add = (delta: number, label: string, detail: string, actions: Actions) => {
    if (delta) factors.push({ delta, label, detail, actions });
  };
  // 일진 30 = 십성 16 + 십이운성 14. 중화 부근에서는 십성의 영향만 점진적으로 줄인다.
  const support = Math.tanh((50 - d.strength) / 19);
  for (const group of new Set([d.stemGroup, d.branchGroup])) {
    const weight = (group === d.stemGroup ? 9 : 0) + (group === d.branchGroup ? 7 : 0);
    const delta = weight * support * (group === 'BIGEOP' || group === 'INSEONG' ? 1 : -1);
    const name = TODAY_GROUP_KO[group];
    add(delta, delta > 0 ? name + '의 기운' : name + '의 기운에 주의',
      '오늘의 ' + name + (delta > 0 ? ' 기운이 사주의 균형을 돕습니다.' : ' 기운이 한쪽으로 치우치기 쉽습니다.'),
      delta > 0 ? TODAY_GROUP_ACTION[group] : ['새 일을 늘리기 전에 오늘 할 일 하나를 먼저 정해 보세요', '이미 잡힌 약속과 여유 시간을 먼저 살펴보세요']);
  }
  const pace = activity[TWELVE_STAGES.indexOf(d.stage)];
  add(14 * pace, pace > 0 ? '활동에 힘이 실리는 날' : '속도 조절',
    pace > 0 ? '일간과 오늘 지지의 관계를 보면 움직일 힘이 실리는 날입니다.' : '오늘은 활동량을 조절하며 힘을 아껴 두기 좋습니다.',
    pace > 0 ? ['미뤄 온 일을 15분만 시작해 보세요', '오전에 가장 중요한 일부터 진행해 보세요'] : ['일정 사이에 짧은 휴식을 넣어 보세요', '급하지 않은 약속 하나를 미뤄 보세요']);

  // 오행 20. 없는 오행뿐 아니라 평균(20%)에 비해 적거나 많은 정도도 반영.
  const s = stemElement(d.idx), b = branchElement(d.idx);
  for (const e of new Set([s, b])) {
    const weight = (e === s ? 11 : 0) + (e === b ? 9 : 0);
    const delta = weight * Math.tanh((0.2 - d.ratios[e]) / 0.15);
    const name = ELEMENT_KO[e];
    add(delta, name + (delta > 0 ? ' 기운 보완' : ' 기운 집중'),
      '오늘 일진에 ' + name + ' 기운이 들어와 ' + (delta > 0 ? '원국의 약한 부분을 채웁니다.' : '이미 강한 기운이 더 두드러집니다.'),
      delta > 0 ? ['평소와 다른 방법을 한 가지 시도해 보세요', '새로 떠오른 생각을 메모해 보세요'] : ['결정 전에 다른 의견을 들어 보세요', '한 가지 일에 시간을 너무 많이 쓰지 않도록 마감 시간을 정해 보세요']);
  }

  // 합충 15. 일간 합과 일지 합이 겹치면 합산 한도를 적용.
  if (d.dayStemCombine) add(d.dayBranchCombine ? 4 : 8, '일간과 합', '새로운 제안에 귀를 기울이기 좋은 흐름입니다.', ['관심 가는 제안에 조건을 한 가지 물어보세요', '미뤄 둔 연락 한 건을 가볍게 보내 보세요']);
  if (d.dayBranchCombine) add(11, '일지와 합', '가까운 사람과 호흡을 맞추기 좋은 흐름입니다.', ['가까운 사람에게 작은 부탁 하나를 꺼내 보세요', '함께할 일의 역할을 먼저 상의해 보세요']);
  if (d.dayBranchClash) add(-15, '일지와 충', '가까운 사람과 일정이나 약속이 엇갈리기 쉬운 흐름입니다.', ['바뀐 일정이 있다면 상대에게 한 번 더 확인해 보세요', '중요한 약속의 시간과 장소를 다시 확인해 보세요']);

  for (const [name, period, weight] of [['월운', d.monthly, 15], ['세운', d.annual, 10], ['대운', d.decade, 10]] as const) {
    if (period === null) continue;
    const delta = weight * alignment(d.idx, period);
    add(delta, name + (delta > 0 ? '의 도움' : '과의 마찰'),
      name + '과 오늘 일진의 오행을 비교하면 ' + (delta > 0 ? '힘을 보태는 쪽이 우세합니다.' : '힘이 소모되는 쪽이 우세합니다.'),
      delta > 0 ? ['장기 계획에서 오늘 끝낼 수 있는 일을 골라 보세요', '준비해 둔 계획을 한 단계 진행해 보세요'] : ['기존 계획에서 무리한 부분을 줄여 보세요', '새로운 결정은 한 번 더 검토해 보세요']);
  }

  const total = factors.reduce((sum, f) => sum + f.delta, 0);
  // 45~95 사이에서 부드럽게 포화시켜 극단값에 몰리지 않게 한다.
  const scaled = (value: number) => Math.round(70 + 25 * Math.tanh(value / 34));
  const score = scaled(total);
  const band = score >= 82 ? 'TODAY_GREAT' : score >= 70 ? 'TODAY_GOOD' : score >= 58 ? 'TODAY_FAIR' : 'TODAY_CARE';

  // 공통 흐름에 분야별 십성, 관계 및 활동성을 반영한다.
  const focus = (group: string) => (d.stemGroup === group ? 10 : 0) + (d.branchGroup === group ? 8 : 0) - 3.6;
  const bond = (d.dayBranchCombine ? 10 : d.dayBranchClash ? -10 : 0) + (d.dayStemCombine ? 6 : 0);
  const areas = {
    wealth: scaled(total + focus('JAESEONG') + focus('SIKSANG') * 0.5),
    love: scaled(total + bond + focus('SIKSANG')),
    work: scaled(total + focus('GWANSEONG') + pace * 5),
    health: scaled(total + focus('INSEONG') + pace * 8),
    social: scaled(total + focus('BIGEOP') + bond * 0.6),
  };

  factors.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const first = factors.find(f => (f.delta > 0) === (score >= 70)) ?? factors[0];
  const second = factors.find(f => f !== first && (f.label === '일지와 합' || f.label === '일지와 충'))
    ?? factors.find(f => f !== first);
  const points = [first, second].filter(f => f !== undefined).map(f => ({
    label: f.label, tone: f.delta > 0 ? 'good' as const : 'care' as const, detail: f.detail, actions: f.actions,
  }));
  return { score, band, points, areas };
}
