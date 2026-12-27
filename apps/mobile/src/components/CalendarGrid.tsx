import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CalendarDay, Journal } from '../lib/saju';
import { C } from './ui';

export const fields = {
  total: '종합', wealth: '재물', love: '애정', work: '직업', health: '건강', social: '대인',
};
export type Field = keyof typeof fields;
export const scoreOf = (d: CalendarDay, field: Field) => field === 'total' ? d.score : d.areas[field];
type Props = {
  days: CalendarDay[]; field: Field; date: string; select: (date: string) => void;
};

export function CalendarGrid({ days, field, date, select, today, journal }: Props & { today: string; journal: Journal }) {
  const first = new Date(days[0].date).getUTCDay() + Number(days[0].date.slice(-2)) - 1;
  const weeks = Math.ceil((first + days.length) / 7);
  return <View style={{ gap: 4 }}>
    <View style={s.row}>
      {Array.from('일월화수목금토').map((name, i) => <Text key={name} style={[s.week, !i && s.red]}>{name}</Text>)}
    </View>
    {Array.from({ length: weeks }, (_, w) => <View key={w} style={s.row}>
      {Array.from({ length: 7 }, (_, i) => {
        const day = days[w * 7 + i - first];
        if (!day) return <View key={i} style={s.blank} />;
        const active = date === day.date;
        const entry = journal[day.date];
        const score = scoreOf(day, field);
        const now = today === day.date;
        return <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: active }}
          accessibilityLabel={day.date + ' ' + fields[field] + ' ' + score + '점' + (entry?.favorite ? ' 즐겨찾기' : '') + (entry?.note ? ' 일기' : '')}
          onPress={() => select(day.date)}
          style={({ pressed }) => [s.cell, score >= 82 && s.high, now && s.now, active && s.active, pressed && s.pressed]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1 }}>
            <Text style={[s.number, !i && s.red, active && s.white]}>{Number(day.date.slice(-2))}</Text>
            {entry?.favorite && <Text style={[s.star, active && s.white]}>★</Text>}
          </View>
          <Text style={[s.score, active && s.white]}>{score}</Text>
          {!!entry?.note && <View style={[s.dot, active && { backgroundColor: 'white' }]} />}
        </Pressable>;
      })}
    </View>)}
    <View style={[s.row, { justifyContent: 'space-between', marginTop: 8 }]}>
      <Text style={s.hint}>▢ 오늘　★ 즐겨찾기　● 일기</Text>
      <Text style={s.hint}>연녹색 82점 이상</Text>
    </View>
  </View>;
}

export function Trend({ days, field, date, select }: Props) {
  const values = days.map(d => scoreOf(d, field));
  const best = values.indexOf(Math.max(...values));
  const mean = Math.round(values.reduce((a,b) => a+b, 0) / values.length);
  return <View style={{ gap: 12 }}>
    <View style={[s.row, { justifyContent: 'space-between', alignItems: 'center' }]}>
      <Text style={s.heading}>{fields[field]} 추이</Text>
      <Text style={s.hint}>평균 {mean}점　최고 {values[best]}점</Text>
    </View>
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <View style={{ justifyContent: 'space-between', height: 112 }}>
        <Text style={s.hint}>100</Text><Text style={s.hint}>50</Text><Text style={s.hint}>0</Text>
      </View>
      <View style={{ flex: 1 }}>
        {[0, 50, 100].map(n => <View key={n} style={[s.line, { top: n * 1.12 }]} />)}
        <View style={{ flexDirection: 'row', height: 112 }}>
          {days.map((d, i) => <Pressable key={d.date} accessibilityRole="button" accessibilityLabel={d.date + ' 그래프 ' + values[i] + '점'}
            style={s.barSlot} onPress={() => select(d.date)}>
            <View style={[s.bar, { height: values[i] * 1.12, backgroundColor: d.date === date ? C.brand : i === best ? '#BD8842' : '#95C0B5' }]} />
          </Pressable>)}
        </View>
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 5 }]}>
          {(days.length <= 2 ? days : [days[0], days[Math.floor(days.length / 2)], days[days.length-1]]).map((d,i) =>
            <Text key={i} style={s.hint}>{Number(d.date.slice(-2))}일</Text>)}
        </View>
      </View>
    </View>
    <Pressable accessibilityRole="button" onPress={() => select(days[best].date)} style={s.best}>
      <Text style={s.score}>최고점 날짜 보기　{Number(days[best].date.slice(-2))}일  ›</Text>
    </Pressable>
  </View>;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  blank: { flex: 1 },
  week: { flex: 1, textAlign: 'center', color: C.ink2, fontSize: 13, paddingVertical: 6 },
  cell: { flex: 1, minHeight: 55, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: 'transparent' },
  number: { fontSize: 13, color: C.ink2 },
  star: { fontSize: 10, color: '#996126' },
  red: { color: '#AC4938' },
  score: { color: C.brand, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: C.ink },
  high: { backgroundColor: '#E4F2E7' },
  now: { borderColor: C.brand },
  active: { backgroundColor: C.brand },
  white: { color: 'white' },
  pressed: { opacity: 0.65 },
  hint: { fontSize: 12, color: C.ink2 },
  heading: { fontSize: 18, fontWeight: '700', color: C.ink },
  line: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: C.ruleSoft },
  barSlot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '72%', maxWidth: 16, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  best: { minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: C.tint, borderRadius: 12 },
});
