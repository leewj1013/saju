import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { openDay } from './YearComparison';
import type { Forecast } from '../lib/saju';
import { Button, C } from './ui';

type Month = Forecast['months'][number];
type Jump = (month: number) => void;

export function YearChart({ report, select, current }: { report: Forecast; select: Jump; current?: number }) {
  const [width, setWidth] = useState(0);
  const rows = width >= 528 ? [report.months] : [report.months.slice(0,6),report.months.slice(6)];
  return <View style={s.block} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <Text style={s.heading}>월별 흐름 · {report.year}년</Text>
    {rows.map(row => <View key={row[0].month} style={s.row}>
      {row.map(({ month, stats }) => {
        const active = current === month;
        const best = month === report.overview.opportunity;
        return <Pressable key={month} disabled={!stats} accessibilityRole="button"
          accessibilityState={{ selected: active, disabled: !stats }}
          accessibilityLabel={month + '월 상세 보기'} accessibilityHint={stats ? '월평균 ' + stats.score + '점' : '출생 전'}
          style={({pressed}) => [s.barCell, active && s.selected, pressed && {opacity:0.7}]}
          onPress={() => select(month)}>
          <Text style={[s.number, active && s.white]}>{stats?.score.toFixed(1) ?? '–'}</Text>
          <View style={s.track}>
            <View style={[s.fill, { height: stats ? Math.max(2, (stats.score - 45) * 1.6) : 0,
              backgroundColor: active ? C.surface : best ? C.brand : '#78AA99' }]} />
          </View>
          <Text style={[s.number,active && s.white]}>{month}월</Text>
        </Pressable>;
      })}
    </View>)}
    <Text style={s.hint}>양력 월평균 · 45~95점 척도 · 막대를 눌러 월별 풀이 보기</Text>
  </View>;
}

export function Timing({ up, down, select }: { up?: number; down?: number; select: Jump }) {
  if (!up && !down) return null;
  return <View style={[s.row,{gap:8}]}>
    {[up,down].map((m,i) => m && <Pressable key={i} accessibilityRole="button" onPress={() => select(m)}
      style={({pressed}) => [s.window, pressed && {opacity:0.65}]}>
      <Text style={s.hint}>{i ? '점검할 시기' : '활용할 시기'}</Text>
      <Text style={s.heading}>{m}월　›</Text>
    </Pressable>)}
  </View>;
}

export function AnnualSummary({ report, select }: { report: Forecast; select: Jump }) {
  const {overview} = report;
  return <View style={s.block}>
    <Text style={s.heading}>지난해와 달라진 점</Text>
    <Text style={s.body}>{overview.comparison}</Text>
    {overview.halves.map((h,i) => h && <View key={i} style={s.half}>
      <Text style={s.heading}>{i ? '하반기' : '상반기'}</Text>
      <Text style={s.body}>{h.text}</Text>
    </View>)}
    <Text style={s.heading}>도움을 주고받는 방법</Text>
    <Text style={s.body}>{overview.partner}</Text>
    <Timing up={overview.opportunity} down={overview.caution} select={select} />
    <Text style={s.hint}>월평균을 기준으로 골랐어요. 1월은 입춘 전이라 전년 세운을 따릅니다.</Text>
  </View>;
}

export function MonthlyFields({ flow, summary }: { flow: Month; summary: Forecast['comparison']['selected']['annual'] }) {
  const {stats} = flow;
  if (!stats) return <Text style={s.hint}>출생 전에는 일별 점수를 제공하지 않습니다.</Text>;
  return <View style={s.block}>
    <Text style={s.heading}>이달의 다섯 분야</Text>
    <Text style={s.hint}>양력 {flow.month}월 {stats.days}일간 평균 · 월운과 관련 있는 분야에 표시했어요.</Text>
    {stats.fields.map(f => <Pressable key={f.title} style={s.field} accessibilityRole="button"
      accessibilityLabel={f.title + ' 최고점 날짜 보기'} onPress={() => summary && openDay(summary[f.key].peak,f.key)}>
      <View style={[s.row,{ alignItems:'center',gap:6,flexWrap:'wrap' }]}>
        <Text style={s.heading}>{f.title}</Text>
        {f.active && <Text style={s.badge}>월운 연관</Text>}
        <Text style={[s.heading,{marginLeft:'auto'}]}>{f.score.toFixed(1)}점 ›</Text>
      </View>
      <Text style={s.body}>{f.text}</Text>
    </Pressable>)}
    <Button variant="secondary" label={flow.month + '월 ' + Number(stats.peak.slice(-2)) + '일 · 최고점 날짜 보기'}
      onPress={() => openDay(stats.peak)} />
  </View>;
}

export function Situation({ topic }: { topic: Forecast['areas'][number] }) {
  const [value,setValue] = useState('');
  const choices = Object.keys(topic.situations);
  if (!choices.length) return null;
  return <View style={s.block}>
    <Text style={s.heading}>내 상황에 맞춰 보기</Text>
    <View style={[s.row,{flexWrap:'wrap',gap:6}]}>
      {choices.map(k => <Pressable key={k} accessibilityRole="button" accessibilityState={{selected:k === value}}
        onPress={() => setValue(k === value ? '' : k)} style={[s.option,k === value && s.selected]}>
        <Text style={[s.heading,k === value && s.white]}>{k}</Text>
      </Pressable>)}
    </View>
    {!!value && <Text style={s.body}>{topic.situations[value]}</Text>}
  </View>;
}

const s = StyleSheet.create({
  block: { gap: 12 },
  row: { flexDirection: 'row' },
  heading: { color: C.brand, fontSize: 15, fontWeight: '700' },
  body: { color: C.ink, fontSize: 16, lineHeight: 25 },
  hint: { color: C.ink2, fontSize: 13, lineHeight: 20 },
  barCell: { flex: 1, alignItems:'center', paddingVertical: 8, borderRadius: 10, gap: 6 },
  track: { height: 80, width: 14, backgroundColor: '#89AB9E30', justifyContent: 'flex-end', borderRadius: 8 },
  fill: { borderRadius: 8 },
  selected: { backgroundColor: C.brand },
  number: { fontSize: 12, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] },
  white: { color: C.surface },
  half: { borderLeftWidth: 3, borderLeftColor: C.rule, paddingLeft: 12, gap: 4 },
  window: { flex:1, padding:14, borderRadius:12, backgroundColor:C.tint, gap:4 },
  field: { borderTopWidth: 1, borderColor: C.ruleSoft, paddingTop: 12, gap: 5 },
  badge: { fontSize:11, color:C.brand, backgroundColor:C.tint, padding:4, borderRadius:6 },
  option: { paddingHorizontal: 12, minHeight: 44, backgroundColor:C.tint, borderRadius:10, justifyContent:'center' },
});
