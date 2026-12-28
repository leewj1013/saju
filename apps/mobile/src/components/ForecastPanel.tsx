import { AnnualSummary, YearChart, MonthlyFields, Timing, Situation } from './ForecastReport';
import { YearComparison, openDay } from './YearComparison';
import { useCallback, useEffect, useState } from 'react';
import { forecastYears } from '../../../api/src/shared/forecastYears.ts';
import { useTodayRefresh } from '../lib/useTodayRefresh';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, C, ErrorText } from './ui';
import { requestForecast, seoulToday, type Forecast, type Saved } from '../lib/saju';

export const views = [
  ['annual', '신년운세'], ['month', '월별 운세'], ['area', '분야별 운세'], ['tojeong', '토정비결'],
] as const;
export function forecastLabel(view?: string) {
  return views.find(([key]) => key === view)?.[1];
}

function Choice({ text, active, onPress, label = text, grid = false }: {
  text: string; active: boolean; onPress: () => void; label?: string; grid?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-selected={active} accessibilityState={{ selected: active }}
    onPress={onPress} style={({ pressed }) => [s.choice, grid && s.gridCell, active && s.selected, pressed && { opacity: 0.7 }]}>
    <Text style={[s.choiceText, active && { color: C.surface }]}>{text}</Text>
  </Pressable>;
}

function ReadingBlock({ title, body }: { title: string; body: string }) {
  return <View style={{ gap: 5 }}><Text style={s.label}>{title}</Text><Text style={s.body}>{body}</Text></View>;
}

function FlowDetails({ report, flow }: { report: Forecast; flow: Forecast['annual'] }) {
  const [expanded, setExpanded] = useState(false);
  const origin = report.origin;
  const monthly = 'month' in flow;
  return <View style={s.note}>
    <Text style={s.label}>{monthly ? '대운과 세운으로 본 이달' : '대운으로 본 한 해'}</Text>
    {flow.timing.map((part, i) => <View key={part.start} style={{ gap: 5 }}>
      {flow.timing.length > 1 && <Text style={s.meta}>{i === 0 ? '시작부터' : part.start + '부터'}{!report.hourKnown ? ' (추정)' : ''}</Text>}
      <Text style={s.body}>{part.context}</Text>
      {!!part.advice && <Text style={s.body}>{part.advice}</Text>}
    </View>)}
    {flow.mode !== 'neutral' && <Text style={s.body}>{flow.balanceAdvice}</Text>}
    <Button size="sm" variant="secondary" label={expanded ? '풀이 근거 접기' : '내 사주와 풀이 근거 보기'}
      expanded={expanded} onPress={() => setExpanded(!expanded)} />
    {expanded && <>
      <Text style={s.label}>{origin.summary}</Text>
      <Text style={s.meta}>월지 가중치 적용 · {origin.distribution}</Text>
      <Text style={s.body}>{origin.explanation}</Text>
      {!!origin.relations.length && <Text style={s.meta}>원국　{origin.relations.join(', ')}</Text>}
      <Text style={s.label}>{flow.basis}</Text>
      {!!flow.added.length && <Text style={s.meta}>원국에 없던 오행　{flow.added.join('·')}</Text>}
      {!!flow.relations.length && <Text style={s.meta}>{flow.relations.join(', ')}</Text>}
      {flow.timing.map(part => part.relations.length ? <Text key={part.start} style={s.meta}>
        {part.name}　{part.relations.join(', ')}
      </Text> : null)}
      <Text style={s.meta}>{flow.start} ~ {flow.end} (서울)</Text>
      <Text style={s.meta}>앱의 오행 균형 기준으로 해석한 참고용 풀이입니다. 학파에 따라 판단이 달라질 수 있습니다.</Text>
    </>}
  </View>;
}

function Tojeong({ data, today, birth }: { data: Forecast['tojeong']; today: string; birth: string }) {
  const [expanded, setExpanded] = useState(false);
  const [picked, setPicked] = useState<number>();
  if (!data) return <Text style={s.body}>해당 연도의 음력 생일을 계산할 수 없습니다.</Text>;
  const current = data.months.find(m => m.regular && m.regular.start <= today && today <= (m.leap ?? m.regular).end);
  const selected = picked ?? current?.month ?? 1;
  const flow = data.months[selected - 1];
  return <>
    <Text style={s.meta}>{data.year}년 토정비결  ·  현대식 풀이</Text>
    <Text style={s.title}>괘 번호 {data.code}　{data.title}</Text>
    <Text style={s.body}>{data.summary}</Text>
    <ReadingBlock title="해 볼 일" body={data.action} />
    <ReadingBlock title="마음에 둘 점" body={data.caution} />
    <Text style={s.label}>음력으로 보는 열두 달</Text>
    <View style={s.row}>
      {data.months.map(m => <Pressable key={m.month} accessibilityRole="button"
        accessibilityLabel={'음력 ' + m.month + '월 풀이'} aria-selected={m.month === selected} accessibilityState={{selected:m.month === selected}}
        onPress={() => setPicked(m.month)} style={[s.choice,s.lunar,m.month === selected && s.selected]}>
        <Text style={[s.choiceText,m.month === selected && {color:C.surface}]}>{m.month}월</Text>
      </Pressable>)}
    </View>
    <View style={s.note}>
      <Text style={s.label}>음력 {selected}월 · {flow.title}</Text>
      {flow.regular && <Text style={s.meta}>양력 {flow.regular.start} ~ {flow.regular.end}</Text>}
      {flow.leap && <Text style={s.meta}>윤{selected}월도 같은 풀이를 적용해요. 양력 {flow.leap.start} ~ {flow.leap.end}</Text>}
      <Text style={s.body}>{flow.text}</Text>
      <ReadingBlock title="이달의 실천" body={flow.action} />
      {[flow.regular, flow.leap].map((range,i) => range && range.end >= birth &&
        <Button key={range.start} size="sm" variant="secondary" label={(i ? '윤' : '음력 ') + selected + '월 캘린더 보기'}
          onPress={() => openDay(range.start < birth ? birth : range.start)} />)}
    </View>
    <Text style={s.meta}>음력 생일로 구한 괘에 앱에서 작성한 현대식 해설을 붙였습니다. 월별 내용은 전통 원문의 번역이 아닙니다.</Text>
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://sajusulsa.com/free/tojeong/gwae')}>
      <Text style={s.label}>사주술사에서 괘별 첫 구절 보기 ↗</Text>
    </Pressable>
    <Button size="sm" variant="secondary" label={expanded ? '계산 근거 접기' : '괘 계산 근거 보기'} expanded={expanded} onPress={() => setExpanded(!expanded)} />
    {expanded && <View style={s.note}>
      <Text style={s.body}>상괘　세는나이 {data.age} + 태세수 {data.tae} → {data.code[0]}</Text>
      <Text style={s.body}>중괘　{data.month}월 길이 {data.days} + 월건수 {data.wol} → {data.code[1]}</Text>
      <Text style={s.body}>하괘　생일 {data.day} + 일진수 {data.il} → {data.code[2]}</Text>
      <Text style={s.meta}>각 합을 8, 6, 3으로 나눈 나머지를 씁니다. 나누어떨어지면 나눈 수를 씁니다.</Text>
      {data.leap && <Text style={s.meta}>윤달은 같은 숫자의 평달을 적용했습니다.</Text>}
      {data.adjusted && <Text style={s.meta}>해당 달에 30일이 없어 29일로 계산했습니다.</Text>}
    </View>}
  </>;
}

export function ForecastPanel({ saved, initial, initialPeriod }: { saved: Saved; initial?: string; initialPeriod?: string }) {
  const {width} = useWindowDimensions();
  const wide = width >= 700;
  const [date, setDate] = useState(seoulToday);
  useTodayRefresh(date, useCallback(async () => {
    const today = seoulToday();
    setDate(today);
    return today;
  }, []), true);
  const { current, month: currentMonth, years: allowed, defaultYear } = forecastYears(date);
  const birth = saved.reading.converted?.solarDate ?? '1900-01-01';
  const years = allowed.filter(y => y >= Number(birth.slice(0,4)));
  const period = date.slice(0, 7);
  const [selection, setSelection] = useState<{ period: string; year: number; month: number } | undefined>(() => {
    if (initial !== 'month' || typeof initialPeriod !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(initialPeriod)) return;
    const [y,m] = initialPeriod.split('-').map(Number);
    if (years.includes(y) && initialPeriod >= birth.slice(0,7)) return {period,year:y,month:m};
  });
  const selected = selection?.period === period ? selection : undefined;
  const year = selected?.year ?? defaultYear;
  const firstMonth = year === Number(birth.slice(0,4)) ? Number(birth.slice(5,7)) : 1;
  const month = Math.max(firstMonth,selected?.month ?? (year === current ? currentMonth : 1));
  const [section, setSection] = useState(forecastLabel(initial) ? initial : 'annual');
  const [area, setArea] = useState(0);
  const [report, setReport] = useState<Forecast>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    setError(false);
    setReport(undefined);
    requestForecast(saved, year, controller.signal)
      .then(data => { if (live) setReport(data); })
      .catch(() => { if (live) setError(true); })
      .finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); controller.abort(); };
  }, [saved, year, retry]);
  const pickMonth = (m: number) => { setSelection({ period, year, month: m }); setSection('month'); };
  const flow = report?.months[month - 1];
  const topic = report?.areas[area];
  const best = topic?.opportunity ? report?.comparison.selected.months[topic.opportunity-1]?.[topic.field] : null;
  return <View style={{ gap: 14 }}>
    {years.length === 1 ? <Text style={s.label}>{current}년 올해의 운세</Text> :
      <View style={s.row}>
        {years.map(y => <Choice key={y} text={y + (y < current ? '년 돌아보기' : '년')} active={year === y}
          onPress={() => setSelection({ period, year: y, month: y === current ? currentMonth : 1 })} />)}
      </View>}
    {year < current && <Text style={s.meta}>지난해 운세는 2월 말까지 다시 볼 수 있어요.</Text>}
    <View style={s.row}>
      {views.map(([key, name]) => <Choice key={key} text={name} active={section === key}
        grid={!wide} onPress={() => setSection(key)} />)}
    </View>
    {error ? <View style={s.card}>
      <ErrorText>운세를 불러오지 못했어요. 연결을 확인해 주세요.</ErrorText>
      <Button label="다시 시도" onPress={() => setRetry(n => n + 1)} />
    </View> : !report || report.year !== year || !flow || !topic ? <ActivityIndicator accessibilityLabel="운세 계산 중" color={C.brand} /> :
      <View style={[s.card, !wide && {padding:14}]}>
        {section === 'annual' && <>
          <View style={s.hero}>
            <Text style={s.eyebrow}>{year}년  ·  {report.annual.ganji}년  ·  입춘 기준</Text>
            <Text accessibilityRole="header" style={s.headline}>{report.annual.title}</Text>
            <View style={s.row}>{report.overview.keywords.map(word => <Text key={word} style={s.tag}>{word}</Text>)}</View>
          </View>
          {year === current && currentMonth <= 2 && <Text style={s.meta}>
            {year}년 입춘({report.annual.start.slice(5)}, 서울) 전까지는 {year - 1}년 세운이 적용됩니다.
          </Text>}
          <Text style={s.body}>{report.annual.text}</Text>
          {!!report.annual.relation && <Text style={s.body}>{report.annual.relation}</Text>}
          <View style={[s.stack,width >= 980 && s.split]}>
            <View style={[s.stack,width >= 980 && s.column]}>
              <YearComparison report={report} />
              <YearChart report={report} select={pickMonth} />
            </View>
            <View style={width >= 980 && s.column}><AnnualSummary report={report} select={pickMonth} /></View>
          </View>
          <FlowDetails report={report} flow={report.annual} />
        </>}
        {section === 'month' && <>
          <View style={[s.stack,width >= 980 && s.split]}>
            <View style={[s.stack,width >= 980 && s.column]}>
              <YearChart report={report} select={pickMonth} current={month} />
              {flow.stats && <Text style={s.label}>{month}월 평균 {flow.stats.score.toFixed(1)}점</Text>}
              <Text style={s.meta}>{year}년 {month}월  ·  {flow.ganji}월  ·  {flow.term}부터</Text>
              <Text style={s.title}>{flow.title}</Text>
              <Text style={s.body}>{flow.text}</Text>
              {!!flow.relation && <Text style={s.body}>{flow.relation}</Text>}
              <ReadingBlock title="이달에 해 볼 일" body={flow.action} />
              <FlowDetails key={month} report={report} flow={flow} />
              <Text style={s.meta}>절입 전에는 이전 달의 풀이가 적용됩니다.</Text>
            </View>
            <View style={width >= 980 && s.column}>
              <MonthlyFields flow={flow} summary={report.comparison.selected.months[month-1]} />
            </View>
          </View>
        </>}
        {section === 'area' && <>
          <View style={s.row}>
            {report.areas.map((a,i) => <Pressable key={a.title} accessibilityRole="button" aria-selected={i===area} accessibilityState={{selected:i===area}}
              style={[s.topic,wide && {flexBasis:'18%'},i===area && s.selected]} onPress={() => setArea(i)}>
              <Text style={[s.topicName,i===area && {color:C.surface}]}>{a.title}</Text>
            </Pressable>)}
          </View>
          <Text style={s.title}>{year}년 {topic.title}</Text>
          <Text style={s.meta}>{topic.basis}</Text>
          <ReadingBlock title="타고난 성향" body={topic.trait} />
          <ReadingBlock title="한 해의 흐름" body={topic.outlook} />
          <Situation key={topic.title} topic={topic} />
          <Timing up={topic.opportunity} down={topic.cautionMonth} select={pickMonth} />
          {!!topic.opportunity && <Text style={s.meta}>관련 월의 {topic.scoreLabel} 월평균을 기준으로 골랐어요.</Text>}
          {best && <Button label={topic.opportunity + '월 ' + topic.scoreLabel + ' 최고점 날짜 보기'} variant="secondary"
            onPress={() => openDay(best.peak,topic.field)} />}
          <View style={[s.stack,wide && s.split]}>
            <View style={[s.note,wide && s.column]}><ReadingBlock title="상반기" body={topic.first} /></View>
            <View style={[s.note,wide && s.column]}><ReadingBlock title="하반기" body={topic.second} /></View>
          </View>
          <ReadingBlock title={year < current ? '돌아볼 점' : '해 볼 일'} body={topic.action} />
          <ReadingBlock title="유의할 점" body={topic.caution} />
          {topic.months.length > 0 && <>
          <Text style={s.label}>관련 기운이 들어오는 달</Text>
          <View style={s.row}>{topic.months.map(m => <Choice key={m} text={m + '월'} active={false} onPress={() => pickMonth(m)} />)}</View>
          <Text style={s.meta}>해당 십성이 월의 천간이나 지지에 나타나는 시기입니다. 월을 누르면 풀이로 이동합니다.</Text>
          </>}
        </>}
        {section === 'tojeong' && <Tojeong key={year} data={report.tojeong} today={date} birth={birth} />}
        {!report.hourKnown && section !== 'tojeong' && <Text style={s.meta}>출생 시간을 몰라 시주를 제외하고 풀이했습니다.</Text>}
      </View>}
  </View>;
}

const s = StyleSheet.create({
  stack: { gap: 16 },
  split: { flexDirection: 'row', gap: 24 },
  column: { flex: 1, minWidth: 0 },
  hero: { backgroundColor: '#103F3B', padding: 20, borderRadius: 16, gap: 12 },
  eyebrow: { color: '#CBE5D8', fontSize: 13, fontWeight: '600' },
  headline: { color: C.surface, fontSize: 26, fontWeight: '700' },
  tag: { color: '#F0FAF5', backgroundColor:'#28605A', paddingHorizontal:12, paddingVertical:6, borderRadius:20, fontSize:13 },
  topic: { flexBasis:'45%', flexGrow:1, minHeight:44, alignItems:'center', justifyContent:'center', backgroundColor:C.ground, borderRadius:12 },
  topicName: { fontSize:14, color:C.ink, fontWeight:'600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, backgroundColor: C.surface, borderWidth: 1, borderColor: C.ruleSoft, borderRadius: 12 },
  gridCell: { flexBasis: '45%' },
  lunar: { flexBasis: '21%', paddingHorizontal: 2 },
  choiceText: { color: C.ink, fontSize: 15, fontWeight: '600' },
  selected: { backgroundColor: C.brand, borderColor: C.brand },
  card: { padding: 18, gap: 14, borderRadius: 18, borderWidth: 1, borderColor: C.ruleSoft, backgroundColor: C.surface },
  title: { fontSize: 23, fontWeight: '700', color: C.ink },
  body: { fontSize: 16, lineHeight: 26, color: C.ink },
  label: { fontSize: 15, fontWeight: '700', color: C.brand },
  meta: { fontSize: 13, lineHeight: 20, color: C.ink2 },
  note: { backgroundColor: C.ground, borderRadius: 12, padding: 14, gap: 6 },
});
