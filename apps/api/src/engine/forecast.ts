import { calculate, ganjiIdx, ganjiKo, mainStem, tenGod, SajuInputError } from './index.ts';
import { ipchun, nextJeol, seoulOffset } from './calendar.ts';
import { STEMS, BRANCHES, TEN_GOD_GROUPS } from './tables.ts';
import { LABELS } from '../shared/labels.ts';
import type { SajuInput, SajuOptions } from '../shared/contracts.ts';
import { tojeong } from './tojeong.ts';

const terms = ['소한','입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설'];
const themes = [
  ['협력과 독립', '함께할 일과 스스로 결정할 일을 가르는 힘이 중요합니다.', '주변의 속도에 휘둘리지 않도록 자신의 기준을 먼저 세워 보세요.'],
  ['표현과 창작', '머릿속에 있던 생각을 눈에 보이는 결과로 옮길 때입니다.', '하고 싶은 이야기가 많아도 상대가 필요한 것부터 들려주세요.'],
  ['결실과 관리', '시작한 일에서 실제로 무엇이 남았는지 돌아보는 흐름입니다.', '크기보다 꾸준히 관리할 수 있는 범위를 살펴보세요.'],
  ['책임과 신뢰', '사람들이 기대하는 역할과 맡은 책임이 또렷해지는 흐름입니다.', '부탁을 받으면 기한과 권한까지 함께 확인하세요.'],
  ['배움과 회복', '이미 가진 지식을 다시 읽고 익숙한 방식을 다듬기 좋습니다.', '준비가 길어지면 배운 내용을 한 번 직접 써 보세요.'],
];
// 절기별 상황과 월간의 십성에 맞는 실천을 조합한다.
const seasons = [
  '작년에 미뤄 둔 일 하나를 골라', '올해 꼭 해 보고 싶은 일을 정해', '새로 관심을 둔 분야에서',
  '봄에 시작한 일을 돌아보며', '주변과 함께하는 일에서', '상반기에 공들인 일을 골라',
  '하반기 계획을 세우며', '잠시 멈춰 두었던 일에서', '가을에 마무리할 일을 두고',
  '남은 석 달을 계획하며', '연말을 앞두고', '한 해를 돌아보며',
];
const practices = [
  '혼자 맡을 부분과 나눌 부분을 구분해 보세요.',
  '생각을 사진이나 짧은 글로 남겨 보세요.',
  '시간과 비용이 얼마나 들었는지 적어 보세요.',
  '중요한 약속의 확인 날짜를 잡아 두세요.',
  '경험이 있는 사람에게 한 가지를 물어보세요.',
  '서로 도울 수 있는 부분을 찾아보세요.',
  '작은 결과물부터 보여 주고 반응을 들어 보세요.',
  '기대한 결과와 실제로 얻은 것을 비교해 보세요.',
  '완료 기준을 한 줄로 적어 보세요.',
  '다시 참고할 만한 자료를 추려 보세요.',
];
// 분야별로 타고난 성향, 연간 주제에 따른 실천, 주의점을 구분한다.
const topics = [
  {
    title: '재물운', group: 2, strong: '시간과 비용을 실제 성과에 연결하는 데 관심이 큰 편입니다.', soft: '돈의 흐름을 눈에 보이게 기록할 때 선택 기준을 잡기 쉽습니다.',
    actions: ['공동 경비는 모임 전에 각자 부담할 범위를 정해 보세요.', '취미에 든 재료비와 시간을 함께 기록해 보세요.', '지난달 예상과 실제로 남은 금액의 차이를 확인하세요.', '매달 같은 날 나가는 비용을 달력에 모아 보세요.', '결제 내역에서 잘 모르는 항목 한 가지를 찾아보세요.'],
    caution: '한 번의 큰 지출만큼 반복되는 작은 지출도 살펴보세요.',
  },
  {
    title: '애정운', group: 1, strong: '생각과 감정을 솔직하게 나누는 순간에 친밀감을 느끼기 쉽습니다.', soft: '말보다 작은 배려로 마음을 전하는 자신을 발견할 수 있습니다.',
    actions: ['서로 따로 보내고 싶은 시간부터 물어보세요.', '고마웠던 장면을 구체적으로 묘사해 보세요.', '비용보다 두 사람이 좋아하는 경험을 중심으로 약속을 잡아 보세요.', '기다리게 될 때에는 먼저 짧은 연락을 남겨 보세요.', '상대가 요즘 빠져 있는 것에 대해 질문해 보세요.'],
    caution: '답장이 늦을 때 혼자 결론을 내리기보다 상대의 사정을 먼저 들어 보세요.',
  },
  {
    title: '결혼운', group: 3, strong: '서로의 약속을 분명하게 정할 때 함께할 미래가 편안해집니다.', soft: '작은 생활 습관부터 맞춰 가는 과정에서 서로의 기대를 알아갈 수 있습니다.',
    actions: ['집안일을 누가 맡고 언제 바꿀지 이야기해 보세요.', '함께 살고 싶은 하루의 모습을 각자 그려 보세요.', '공동생활비와 각자 자유롭게 쓸 몫을 구분해 보세요.', '가족 행사와 휴일을 보내는 방식을 미리 의논하세요.', '의견이 다를 때 대화를 다시 시작할 신호를 정해 보세요.'],
    caution: '결혼 시기를 단정하기보다 두 사람이 원하는 생활이 맞는지 확인하세요.',
  },
  {
    title: '직업운', group: 3, strong: '책임과 평가 기준이 또렷한 환경에서 집중하기 쉽습니다.', soft: '일의 순서와 방법을 직접 정해 볼 여지가 동기가 될 수 있습니다.',
    actions: ['함께 일할 사람과 업무의 경계를 맞춰 보세요.', '최근 해결한 문제를 짧은 사례로 정리해 보세요.', '성과를 보여 줄 수 있는 전후 차이를 기록하세요.', '상사나 동료와 이번 분기의 우선순위를 맞춰 보세요.', '관심 직무에 필요한 기술 한 가지를 골라 실습해 보세요.'],
    caution: '직함과 실제로 맡게 될 일 사이에 차이가 있는지 살펴보세요.',
  },
  {
    title: '사업운', group: 1, strong: '새로운 제안이나 시제품으로 반응을 얻는 과정에서 강점이 드러납니다.', soft: '익숙한 고객의 불편을 하나씩 줄이는 방식이 잘 맞을 수 있습니다.',
    actions: ['협업 전에 각자 책임질 결과물을 적어 보세요.', '시제품을 보여 주고 가장 불편했던 점을 물어보세요.', '상품별로 들어가는 시간과 비용을 나란히 비교해 보세요.', '반복 문의에 대한 응대 순서를 정리하세요.', '다시 찾아온 고객에게 돌아온 이유를 들어 보세요.'],
    caution: '좋은 반응이 실제 주문으로 이어지는지도 따로 확인하세요.',
  },
  {
    title: '친구·대인관계', group: 0, strong: '비슷한 관심사를 나누는 사람들과 함께할 때 활력을 얻기 쉽습니다.', soft: '넓은 모임보다 한 사람과 나누는 깊은 대화가 편할 수 있습니다.',
    actions: ['늘 모임을 준비하는 사람과 역할을 나눠 보세요.', '친구에게 평소 좋아하는 활동을 함께하자고 제안해 보세요.', '서로 부담 없는 만남의 장소를 골라 보세요.', '지키기 어려운 약속이라면 대안을 먼저 건네 보세요.', '조언이 필요한지 그저 들어 주길 바라는지 물어보세요.'],
    caution: '친하다는 이유로 상대의 동의를 건너뛰지 마세요.',
  },
  {
    title: '건강운', group: 4, strong: '조용히 쉬는 시간을 확보할 때 하루의 리듬을 돌아보기 좋습니다.', soft: '바쁜 날에도 쉴 틈을 의식적으로 남겨 두는 것이 주제입니다.',
    actions: ['가까운 사람과 부담 없는 산책 시간을 정해 보세요.', '하루를 마치며 기분이 좋았던 순간을 적어 보세요.', '휴식에 쓰고 싶은 시간을 먼저 일정표에 남겨 보세요.', '연달아 잡은 일정 사이에 잠시 멈출 여유를 두세요.', '하루 중 가장 편안했던 시간대를 기록해 보세요.'],
    caution: '생활 습관을 돌아보는 풀이입니다. 증상이나 질병 위험을 판단할 수 없습니다.',
  },
];

function wall(ms: number) {
  return new Date(ms + seoulOffset(ms)).toISOString().slice(0, 16).replace('T', ' ');
}

export function forecast(profile: SajuInput, options: SajuOptions, year: number, now: number) {
  const current = new Date(now + seoulOffset(now)).getUTCFullYear();
  if (!Number.isInteger(year) || year < current || year > current + 1)
    throw new SajuInputError([{ field: 'year', code: 'YEAR_OUT_OF_RANGE' }]);
  const { chart, converted } = calculate(profile, options, now);
  const dm = STEMS.indexOf(chart.dm.stem);
  const db = BRANCHES.indexOf(chart.pillars.day!.branch);
  const period = (index: number) => {
    const branch = index % 12;
    const front = tenGod(dm, index % 10)[0];
    const back = tenGod(dm, mainStem(branch))[0];
    const clash = Math.abs(db - branch) === 6;
    const combine = (db + branch) % 12 === 1;
    return {
      ganji: ganjiKo(index), front, back, title: themes[front][0],
      basis: chart.dm.nameKo + ' 일간 · 천간 ' + LABELS[TEN_GOD_GROUPS[front]] + ' · 지지 ' + LABELS[TEN_GOD_GROUPS[back]],
      text: themes[front][1] + ' ' + themes[back][2],
      relation: clash ? '일지와 충을 이루어 일정이나 역할이 바뀔 때 여유를 두는 편이 좋습니다.'
        : combine ? '일지와 합을 이루어 함께할 사람과 마음을 맞추는 과정에 의미가 있습니다.' : '',
    };
  };
  const annual = period((year - 4) % 60);
  const months = terms.map((term, i) => {
    const [start, branch] = nextJeol(Date.UTC(year, i, 1));
    const y = start < ipchun(year)[0] ? year - 1 : year;
    const idx = ganjiIdx(((y - 4) * 2 + 2 + (branch + 10) % 12) % 10, branch);
    const flow = period(idx);
    return { ...flow, month: i + 1, term, start: wall(start), end: wall(nextJeol(start)[0]),
      action: seasons[i] + ' ' + practices[flow.front + (idx % 2) * 5] };
  });
  const areas = topics.map(topic => {
    const group = TEN_GOD_GROUPS[topic.group];
    const count = chart.ss.group[group];
    return { title: topic.title, basis: '원국 ' + LABELS[group] + ' ' + count + '개 · ' + year + '년 ' + LABELS[TEN_GOD_GROUPS[annual.front]],
      trait: count >= 2 ? topic.strong : topic.soft, action: topic.actions[annual.front], caution: topic.caution,
      months: months.filter(m => m.front === topic.group || m.back === topic.group).map(m => m.month) };
  });
  return { year, annual: { ...annual, start: wall(ipchun(year)[0]), end: wall(ipchun(year + 1)[0]) },
    months, areas, tojeong: tojeong(year, converted.lunar), hourKnown: chart.meta.hourKnown };
}
