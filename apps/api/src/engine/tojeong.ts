import { lunarToSolar, DAY } from './calendar.ts';

// 간지 수와 윤달·작은달 처리 기준은 docs/forecast.md 참조.
const stem = [10,9,8,7,6,10,9,8,7,6];
const yearBranch = [10,12,9,9,12,8,8,12,11,11,12,10];
const remainder = (value: number, divisor: number) => value % divisor || divisor;

const themes = [
  ['첫걸음', '처음부터 큰 결실을 기대하기보다 작게 시작한 일을 반복하는 해입니다.'],
  ['동행', '누구와 함께하느냐에 따라 같은 일의 무게가 달라집니다. 서로 잘하는 일을 나눠 보세요.'],
  ['표현', '오래 품어 온 생각이 대화를 만나 구체적인 모양을 갖춥니다. 초안을 먼저 보여 주세요.'],
  ['갈림길', '여러 선택지가 남는다면 되돌리기 쉬운 것부터 경험해 보는 편이 좋습니다.'],
  ['균형', '도와달라는 부탁이 많아져도 자신의 몫을 남겨 두어야 관계가 오래갑니다.'],
  ['정리', '이미 시작한 일에서 끝맺지 못한 부분을 찾아보세요. 마무리가 다음 시도의 자리를 만듭니다.'],
  ['배움', '익숙한 일을 다른 사람의 방식으로 해 보면 미처 보지 못한 장점이 드러납니다.'],
  ['결실', '쌓아 온 경험을 다른 사람에게 설명하면서 자신만의 기준이 뚜렷해집니다.'],
];
const means = [
  '바쁜 주에도 지킬 수 있는 작은 습관을 정하세요.',
  '오래 연락하지 못한 사람에게 안부를 먼저 전해 보세요.',
  '집과 일터에서 반복되는 불편 하나를 고쳐 보세요.',
  '변경할 수 없는 일정부터 달력에 남기고 빈 시간을 확보하세요.',
  '의견이 갈리면 공통으로 원하는 결과를 먼저 적어 보세요.',
  '한 달이 끝날 때 잘한 선택과 다시 해 볼 일을 하나씩 남겨 보세요.',
];
const cautions = [
  '처음 들은 제안에는 바로 답하기보다 하루의 여유를 두세요.',
  '상대가 당연히 알고 있을 거라 여긴 약속일수록 말로 확인하세요.',
  '끝이 가까워졌을 때 작은 누락이 생기기 쉬우니 마지막 확인을 따로 잡으세요.',
];

export function tojeong(year: number, lunar: { date: string; isLeapMonth: boolean }) {
  const [born, month, birthday] = lunar.date.split('-').map(Number);
  const age = year - born + 1;
  const days = Array.isArray(lunarToSolar(year, month, 30, false)) ? 30 : 29;
  const day = Math.min(days, birthday);
  const date = lunarToSolar(year, month, day, false);
  if (age < 1 || !Array.isArray(date)) return null;
  const y = (year - 4) % 60;
  const m = (y % 5 * 12 + month + 1) % 60;
  const d = (Date.UTC(date[0], date[1] - 1, date[2]) / DAY + 2440588 + 49) % 60;
  const tae = stem[y % 10] + yearBranch[y % 12];
  const wol = stem[m % 10] + 8 - m % 6;
  const il = stem[d % 10] + yearBranch[d % 12] - 2;
  const a = remainder(age + tae, 8);
  const b = remainder(days + wol, 6);
  const c = remainder(day + il, 3);
  return {
    code: '' + a + b + c, title: themes[a-1][0], summary: themes[a-1][1],
    action: means[b-1], caution: cautions[c-1],
    age, month, day, days, tae, wol, il, leap: lunar.isLeapMonth, adjusted: birthday !== day,
  };
}
