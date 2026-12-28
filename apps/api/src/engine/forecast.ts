import { prepare, ganjiIdx, ganjiKo, mainStem, tenGod, SajuInputError, decadeTimeline } from './index.ts';
import { calendarSummary } from './calendarSummary.ts';
import { ipchun, nextJeol, seoulOffset } from './calendar.ts';
import { focusWords, partners, paceWords, situations, monthlyAdvice } from '../rules/forecastContent.ts';
import { STEMS, BRANCHES, ELEMENTS, BRANCH_ELEMENT, TEN_GOD_GROUPS } from './tables.ts';
import { LABELS } from '../shared/labels.ts';
import type { SajuInput, SajuOptions } from '../shared/contracts.ts';
import { tojeong } from './tojeong.ts';
import { forecastYears } from '../shared/forecastYears.ts';
import { balance, interactions, POLICY_VERSION, type Chart } from './forecastPolicy.ts';
import { themes, topics, seasons, practices, roles, relationAdvice, emphasis, links, CONTENT_VERSION } from '../rules/forecastContent.ts';

const terms = ['소한','입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설'];
const monthlyFields = [
  ['wealth','재물운'], ['love','애정운'], ['work','직업운'], ['social','친구·대인관계'], ['health','건강운'],
] as const;
function wall(ms: number) {
  return new Date(ms + seoulOffset(ms)).toISOString().slice(0, 16).replace('T', ' ');
}

const pillar = (idx: number) => ({ stem: STEMS[idx % 10], branch: BRANCHES[idx % 12] });
const positions: Record<string,string> = { year: '연주', month: '월주', day: '일주', hour: '시주', decade: '대운', annual: '세운', monthly: '월운' };
const describe = (hit: ReturnType<typeof interactions>[number]) =>
  hit.positions.map(k => positions[k]).join('·') + ' ' + hit.kind;

// 대운 시작과 끝은 반올림한 대운수가 아닌 엔진의 실제 교체 시각으로 비교한다.
export function segments(chart: Chart, start: number, end: number) {
  const list = chart.daewoon.list;
  const { starts, limit, indexAt } = decadeTimeline(list);
  const cuts = [start, ...[...starts,limit].filter(t => t > start && t < end), end];
  return cuts.slice(0,-1).map((t,i) => {
    const idx = indexAt(t);
    const decade = idx < 0 ? null : list[idx];
    return { start: wall(t), end: wall(cuts[i+1]), decade, label: decade ? decade.ganjiKo + ' 대운' :
      t < starts[0] ? '첫 대운 전' : '대운 계산 범위 밖' };
  });
}

function readingMode(candidates: ReturnType<typeof balance>['candidates'], elements: string[]): keyof typeof emphasis {
  if (!candidates) return 'neutral';
  const main = elements.includes(candidates.yong);
  const helper = elements.includes(candidates.hui);
  if (elements.includes(candidates.gi)) return main || helper ? 'mixed' : 'gi';
  return main ? 'yong' : helper ? 'hui' : 'neutral';
}

export function forecast(profile: SajuInput, options: SajuOptions, year: number, now: number) {
  const date = new Date(now + seoulOffset(now)).toISOString().slice(0, 10);
  if (!forecastYears(date).years.includes(year))
    throw new SajuInputError([{ field: 'year', code: 'YEAR_OUT_OF_RANGE' }]);
  const { reading: { chart, converted }, daily } = prepare(profile, options, now);
  const birth = Date.parse(converted.solarDate);
  if (birth >= Date.UTC(year+1,0,1)) throw new SajuInputError([{ field: 'year', code: 'BEFORE_BIRTH' }]);
  const dm = STEMS.indexOf(chart.dm.stem);
  const base = balance(chart);
  const natal = interactions(chart.pillars);
  const label = (key: string) => LABELS[key];
  const candidates = base.candidates;
  const explanation = candidates
    ? '억부 기준 후보 · 용신 ' + label(candidates.yong) + ' · 희신 ' + label(candidates.hui) + ' · 기신 ' + label(candidates.gi)
    : chart.meta.hourKnown ? '중화 범위라 용신 후보를 정하지 않았습니다.' : '시주가 없어 용신 판정을 보류했습니다. 대운 전환은 추정 시점입니다.';
  const origin = {
    ...base, relations: natal.map(describe), explanation,
    summary: chart.dm.nameKo + ' 일간 · ' + label(base.strength.band) + ' · ' + base.dominant.map(label).join('·') + ' 비중이 가장 큼',
    distribution: ELEMENTS.map(e => label(e) + ' ' + Math.round(base.ratios[e] * 100) + '%').join(' · '),
  };
  const period = (index: number, start: number, end: number, seunYear: number, monthly = false) => {
    const [front, stemGod] = tenGod(dm, index % 10);
    const [back, branchGod] = tenGod(dm, mainStem(index % 12));
    const annualIdx = (seunYear - 4) % 60;
    const annualGroup = tenGod(dm, annualIdx % 10)[0];
    const focus = monthly ? 'monthly' : 'annual';
    const parts = { ...chart.pillars, annual: pillar(annualIdx), monthly: monthly ? pillar(index) : null };
    const hits = interactions(parts, focus);
    const elements = [ELEMENTS[Math.floor((index % 10) / 2)], ELEMENTS[BRANCH_ELEMENT[index % 12]]];
    const mode = readingMode(candidates, elements);
    const hit = hits.find(h => h.positions.includes('day')) ?? hits.find(h => h.positions.includes('annual') && monthly) ?? hits[0];
    const timing = segments(chart, start, end).map(({ start, end, decade, label: name }) => {
      const linksToLuck = decade ? interactions({ decade, annual: parts.annual, monthly: parts.monthly }, 'decade') : [];
      const decadeGroup = decade ? TEN_GOD_GROUPS.indexOf(decade.stemGroup) : null;
      const context = [
        decadeGroup === null ? name : name + '의 ' + themes[decadeGroup][0],
        ganjiKo(annualIdx) + '년의 ' + themes[annualGroup][0],
        ...(monthly ? [ganjiKo(index) + '월의 ' + themes[front][0]] : []),
      ].join(' → ');
      const parent = monthly ? annualGroup : decadeGroup;
      const primary = linksToLuck.find(h => h.positions.includes(focus) && h.kind !== hit?.kind);
      const advice = primary ? relationAdvice[primary.kind] : parent === null ? '' : links[(front - parent + 5) % 5];
      return { start, end, name, context, advice, relations: linksToLuck.map(describe), group: decadeGroup };
    });
    const count = chart.ss.count[stemGod];
    const tone = count >= 2 ? '원국에서 이미 두드러진 ' + label(stemGod) + '의 성향이 한층 강조됩니다.'
      : count === 1 ? '원국에도 있는 ' + label(stemGod) + '의 성향이 다시 드러나는 시기입니다.'
      : '원국에 드러나지 않았던 ' + label(stemGod) + '의 역할을 경험하는 시기로 풀이합니다.';
    const added = base.missing.filter(e => elements.includes(e));
    return {
      ganji: ganjiKo(index), front, back, stemGod, branchGod, title: roles[stemGod][0],
      start: wall(start), end: wall(end), seunYear, mode, timing, relations: hits.map(describe),
      basis: chart.dm.nameKo + ' 일간 · 천간 ' + label(stemGod) + ' · 지지 정기 ' + label(branchGod) + ' · 오행 ' + elements.map(label).join('·'),
      text: tone + ' ' + roles[stemGod][1] + ' ' + themes[back][front === back ? 1 : 2],
      added: added.map(label),
      balanceAdvice: emphasis[mode],
      relation: hit ? describe(hit) + ' · ' + relationAdvice[hit.kind] : '',
    };
  };
  const annual = period((year - 4) % 60, ipchun(year)[0], ipchun(year + 1)[0], year);
  const comparison = { selected: calendarSummary(year,birth,daily), previous: calendarSummary(year-1,birth,daily) };
  const seenAdvice = new Set<string>();
  const months = terms.map((term, i) => {
    const [start, branch] = nextJeol(Date.UTC(year, i, 1));
    const y = start < ipchun(year)[0] ? year - 1 : year;
    const idx = ganjiIdx(((y - 4) * 2 + 2 + (branch + 10) % 12) % 10, branch);
    const flow = period(idx, start, nextJeol(start)[0], y, true);
    const summary = comparison.selected.months[i];
    const stats = summary ? {
      score: summary.total.average, days: summary.days, peak: summary.total.peak,
      fields: monthlyFields.map(([key,title]) => {
        const topic = topics.find(t => t.title === title)!;
        const active = topic.group === flow.front || topic.group === flow.back;
        const primary = topic.actions[active ? flow.front : flow.back];
        const text = seenAdvice.has(primary) ? monthlyAdvice[key][i] : primary;
        seenAdvice.add(text);
        return { key, title, score: summary[key].average, active, text };
      }),
    } : null;
    return { ...flow, month: i + 1, term, stats,
      action: seasons[i] + ' ' + practices[flow.front + (idx % 2) * 5] };
  });
  const areas = topics.map(topic => {
    const group = TEN_GOD_GROUPS[topic.group];
    const count = chart.ss.group[group];
    const active = annual.timing.filter(t => t.group === topic.group);
    const overlap = active.length > 0 && [annual.front, annual.back].includes(topic.group);
    const context = overlap ? active.map(t => t.name).join('·') + '과 세운에 ' + label(group) + ' 기운이 겹칩니다.'
      : active.length ? active.map(t => t.name).join('·') + '에서 ' + label(group) + ' 기운이 이어집니다.' : '';
    const related = months.filter(m => m.stats && (m.front === topic.group || m.back === topic.group));
    const action = topic.actions[annual.front === topic.group ? annual.back : annual.front];
    const used = new Set([action]);
    const half = (start: number) => {
      const range = months.slice(start,start+6).filter(m => m.stats);
      const matches = related.filter(m => range.includes(m));
      const selected = matches[0] ?? range[0];
      if (!selected) return '출생 전 기간입니다.';
      const intro = matches.length ? matches.map(m => m.month + '월').join('·') + '에 ' + label(group) + ' 기운이 나타납니다.'
        : '기존 흐름을 점검하는 데 초점을 맞춰 보세요.';
      const other = selected.front === topic.group ? selected.back : selected.front;
      const advice = [other,selected.front,selected.back,annual.back,0,1,2,3,4]
        .map(i => topic.actions[i]).find(a => !used.has(a))!;
      used.add(advice);
      return intro + ' ' + advice;
    };
    const field = monthlyFields.find(([,title]) => title === topic.title);
    const ranked = related.map(m => ({
      month: m.month, score: m.stats!.fields.find(f => f.title === topic.title)?.score ?? m.stats!.score,
    })).sort((a,b) => b.score - a.score);
    const watch = ranked.length && ranked[0].score > ranked.at(-1)!.score ? ranked.at(-1) : undefined;
    return { title: topic.title, basis: '원국 ' + label(group) + ' ' + count + '개 · 세운 ' + label(TEN_GOD_GROUPS[annual.front]) + '·' + label(TEN_GOD_GROUPS[annual.back]),
      trait: count >= 2 ? topic.strong : topic.soft, action, caution: topic.caution,
      outlook: context || ([annual.front,annual.back].includes(topic.group)
        ? '세운에 ' + label(group) + ' 기운이 들어와 이 분야를 직접 살필 때입니다.'
        : '세운의 중심은 ' + themes[annual.front][0] + '입니다. 이 분야는 월별 흐름에 맞춰 조정해 보세요.'),
      first: half(0), second: half(6), opportunity: ranked[0]?.month, cautionMonth: watch?.month, field: field?.[0] ?? 'total' as const, scoreLabel: field?.[1] ?? '종합',
      situations: situations[topic.title] ?? {}, months: related.map(m => m.month) };
  });
  const previous = tenGod(dm, (year - 5) % 10)[0];
  const ordered = months.filter(m => m.stats).sort((a,b) => b.stats!.score - a.stats!.score);
  const halves = [0,6].map(start => {
    const range = months.slice(start,start+6).filter(m => m.stats);
    if (!range.length) return null;
    const key = ordered.find(m => range.includes(m))!;
    return { month: key.month, text: key.month + '월의 주제는 ‘' + key.title + '’입니다. ' + key.action };
  });
  const overview = {
    keywords: [focusWords[annual.front], annual.front === annual.back ? '집중' : focusWords[annual.back], paceWords[annual.mode]],
    comparison: previous === annual.front
      ? (year - 1) + '년에 이어 중심 주제는 ‘' + themes[previous][0] + '’입니다. 새 계획을 세우기 전에 지난 경험에서 이어 갈 일 한 가지를 골라 보세요.'
      : (year - 1) + '년의 주제는 ‘' + themes[previous][0] + '’, ' + year + '년의 주제는 ‘' + themes[annual.front][0] + '’입니다. '
        + (annual.timing.some(t => t.advice === links[(annual.front - previous + 5) % 5])
          ? '지난해에 쌓은 경험 중 올해의 주제에 맞는 사례를 하나 골라 보세요.' : links[(annual.front - previous + 5) % 5]),
    partner: partners[annual.back], halves, opportunity: ordered[0]?.month,
    caution: ordered.length && ordered[0].stats!.score > ordered.at(-1)!.stats!.score ? ordered.at(-1)?.month : undefined,
  };
  return { year, policyVersion: POLICY_VERSION, contentVersion: CONTENT_VERSION, origin, annual, overview, comparison,
    months, areas, tojeong: tojeong(year, converted.lunar), hourKnown: chart.meta.hourKnown };
}
