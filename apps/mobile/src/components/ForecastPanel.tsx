import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, C, ErrorText } from './ui';
import { requestForecast, seoulToday, type Forecast, type Saved } from '../lib/saju';

export const views = [
  ['annual', '신년운세'], ['month', '월별 운세'], ['area', '분야별 운세'], ['tojeong', '토정비결'],
] as const;
export function forecastLabel(view?: string) {
  return views.find(([key]) => key === view)?.[1];
}

function Choice({ text, active, onPress, label = text, grid = false, monthCell = false }: {
  text: string; active: boolean; onPress: () => void; label?: string; grid?: boolean; monthCell?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}
    onPress={onPress} style={({ pressed }) => [s.choice, grid && s.gridCell, monthCell && s.monthCell, active && s.selected, pressed && { opacity: 0.7 }]}>
    <Text style={[s.choiceText, active && { color: C.surface }]}>{text}</Text>
  </Pressable>;
}

function ReadingBlock({ title, body }: { title: string; body: string }) {
  return <View style={{ gap: 5 }}><Text style={s.label}>{title}</Text><Text style={s.body}>{body}</Text></View>;
}

function Tojeong({ data }: { data: Forecast['tojeong'] }) {
  const [expanded, setExpanded] = useState(false);
  if (!data) return <Text style={s.body}>해당 연도의 음력 생일을 계산할 수 없습니다.</Text>;
  return <>
    <Text style={s.meta}>토정비결  ·  현대식 풀이</Text>
    <Text style={s.title}>괘 번호 {data.code}　{data.title}</Text>
    <Text style={s.body}>{data.summary}</Text>
    <ReadingBlock title="해 볼 일" body={data.action} />
    <ReadingBlock title="마음에 둘 점" body={data.caution} />
    <Text style={s.meta}>음력 생일로 구한 상·중·하괘에 앱에서 작성한 해석을 붙였습니다.</Text>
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

export function ForecastPanel({ saved, initial }: { saved: Saved; initial?: string }) {
  const wide = useWindowDimensions().width >= 700;
  const date = seoulToday();
  const current = Number(date.slice(0, 4));
  const [year, setYear] = useState(current);
  const [section, setSection] = useState(forecastLabel(initial) ? initial : 'annual');
  const [month, setMonth] = useState(Number(date.slice(5, 7)));
  const [area, setArea] = useState(0);
  const [report, setReport] = useState<Forecast>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (year < current) { setYear(current); return; }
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
  }, [saved, year, current, retry]);
  const pickMonth = (m: number) => { setMonth(m); setSection('month'); };
  const flow = report?.months[month - 1];
  const topic = report?.areas[area];
  return <View style={{ gap: 14 }}>
    <View style={s.row}>
      {[current, current + 1].map(y => <Choice key={y} text={y + '년'} active={year === y}
        onPress={() => { setYear(y); setMonth(y === current ? Number(date.slice(5, 7)) : 1); }} />)}
    </View>
    <View style={s.row}>
      {views.map(([key, name]) => <Choice key={key} text={name} active={section === key}
        grid={!wide} onPress={() => setSection(key)} />)}
    </View>
    {error ? <View style={s.card}>
      <ErrorText>운세를 불러오지 못했어요. 연결을 확인해 주세요.</ErrorText>
      <Button label="다시 시도" onPress={() => setRetry(n => n + 1)} />
    </View> : !report || report.year !== year || !flow || !topic ? <ActivityIndicator accessibilityLabel="운세 계산 중" color={C.brand} /> :
      <View style={s.card}>
        {section === 'annual' && <>
          <Text style={s.meta}>{year}년  ·  {report.annual.ganji}년  ·  입춘 기준</Text>
          <Text style={s.title}>{report.annual.title}</Text>
          <Text style={s.body}>{report.annual.text}</Text>
          {!!report.annual.relation && <Text style={s.body}>{report.annual.relation}</Text>}
          <View style={s.note}>
            <Text style={s.label}>{report.annual.basis}</Text>
            <Text style={s.meta}>{report.annual.start} ~ {report.annual.end} (서울)</Text>
          </View>
          <Text style={s.label}>분기별 주요 흐름</Text>
          {[0, 3, 6, 9].map(i => <View key={i} style={s.row}>
            {report.months.slice(i, i + 3).map(m => <Pressable key={m.month} accessibilityRole="button"
              accessibilityLabel={m.month + '월 상세 보기'} onPress={() => pickMonth(m.month)} style={s.monthBox}>
              <Text style={s.label}>{m.month}월</Text><Text style={s.meta}>{m.title}</Text>
            </Pressable>)}
          </View>)}
          <Text style={s.meta}>월별 표는 양력 1~12월 절입 기준입니다. 입춘 전인 1월은 전년의 세운을 따릅니다.</Text>
        </>}
        {section === 'month' && <>
          <View style={s.row}>
            {report.months.map(m => <Choice monthCell key={m.month} text={m.month + '월'} active={month === m.month}
              onPress={() => pickMonth(m.month)} />)}
          </View>
          <Text style={s.meta}>{year}년 {month}월  ·  {flow.ganji}월  ·  {flow.term}부터</Text>
          <Text style={s.title}>{flow.title}</Text>
          <Text style={s.body}>{flow.text}</Text>
          {!!flow.relation && <Text style={s.body}>{flow.relation}</Text>}
          <ReadingBlock title="이달에 해 볼 일" body={flow.action} />
          <View style={s.note}>
            <Text style={s.label}>{flow.basis}</Text>
            <Text style={s.meta}>{flow.start} ~ {flow.end} (서울)</Text>
            <Text style={s.meta}>절입 전에는 이전 달의 풀이가 적용됩니다.</Text>
          </View>
        </>}
        {section === 'area' && <>
          <View style={s.row}>
            {report.areas.map((a,i) => <Choice key={a.title} text={a.title} active={i === area} onPress={() => setArea(i)} />)}
          </View>
          <Text style={s.title}>{year}년 {topic.title}</Text>
          <Text style={s.meta}>{topic.basis}</Text>
          <Text style={s.body}>{topic.trait}</Text>
          <ReadingBlock title="올해 해 볼 일" body={topic.action} />
          <ReadingBlock title="유의할 점" body={topic.caution} />
          <Text style={s.label}>관련 기운이 들어오는 달</Text>
          <View style={s.row}>{topic.months.map(m => <Choice key={m} text={m + '월'} active={false} onPress={() => pickMonth(m)} />)}</View>
          <Text style={s.meta}>해당 십성이 월의 천간이나 지지에 나타나는 시기입니다. 월을 누르면 풀이로 이동합니다.</Text>
        </>}
        {section === 'tojeong' && <Tojeong data={report.tojeong} />}
        {!report.hourKnown && section !== 'tojeong' && <Text style={s.meta}>출생 시간을 몰라 시주를 제외하고 풀이했습니다.</Text>}
      </View>}
  </View>;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, backgroundColor: C.surface, borderWidth: 1, borderColor: C.ruleSoft, borderRadius: 12 },
  monthCell: { flexBasis: '21%', paddingHorizontal: 2 },
  gridCell: { flexBasis: '45%' },
  choiceText: { color: C.ink, fontSize: 15, fontWeight: '600' },
  selected: { backgroundColor: C.brand, borderColor: C.brand },
  card: { padding: 18, gap: 14, borderRadius: 18, borderWidth: 1, borderColor: C.ruleSoft, backgroundColor: C.surface },
  title: { fontSize: 23, fontWeight: '700', color: C.ink },
  body: { fontSize: 16, lineHeight: 26, color: C.ink },
  label: { fontSize: 15, fontWeight: '700', color: C.brand },
  meta: { fontSize: 13, lineHeight: 20, color: C.ink2 },
  note: { backgroundColor: C.ground, borderRadius: 12, padding: 14, gap: 6 },
  monthBox: { flex: 1, borderRadius: 12, backgroundColor: C.tint, paddingVertical: 12, alignItems: 'center', gap: 4 },
});
