import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { fields, type Field } from './CalendarGrid';
import type { Forecast } from '../lib/saju';
import { C } from './ui';

type Summary = Forecast['comparison']['selected']['annual'];

export function openDay(date: string, field: Field = 'total') {
  router.push({ pathname: '/calendar', params: { date, field, from: 'forecast' } });
}

function change(before: Summary, after: Summary, field: Field) {
  if (!before || !after) return '—';
  const diff = Math.round((after[field].average - before[field].average) * 10) / 10;
  return (diff > 0 ? '+' : '') + diff.toFixed(1);
}

export function YearComparison({ report }: { report: Forecast }) {
  const { previous, selected } = report.comparison;
  const [open,setOpen] = useState(false);
  const [field,setField] = useState<Field>('total');
  if (!selected.annual) return null;
  const old = previous.annual;
  const current = selected.annual;
  return <View style={s.comparison}>
    <Pressable accessibilityRole="button" accessibilityLabel="연도별 점수 비교" aria-expanded={open} accessibilityState={{expanded:open}}
      onPress={() => setOpen(!open)} style={s.header}>
      <View style={s.grow}>
        <Text style={s.label}>{fields[field]} · 연간 평균</Text>
        <Text style={s.score}>{current[field].average.toFixed(1)}점</Text>
      </View>
      <View style={s.grow}>
        <Text style={s.label}>{previous.year}년 대비</Text>
        <Text style={s.score}>{old ? change(old,current,field) + '점' : '—'}</Text>
      </View>
      <Text style={s.link}>{open ? '접기  −' : '비교  ＋'}</Text>
    </Pressable>
    {open && <View style={s.detail}>
      <View style={s.wrap}>
        {(Object.keys(fields) as Field[]).map(k => <Pressable key={k} accessibilityRole="button"
          accessibilityLabel={fields[k] + ' 연도 비교'} aria-selected={k===field} accessibilityState={{selected:k===field}} onPress={() => setField(k)}
          style={[s.filter, k===field && s.active]}>
          <Text style={[s.link, k===field && s.white]}>{fields[k]}</Text>
        </Pressable>)}
      </View>
      <View style={s.line}>
        {['기간',previous.year+'년',selected.year+'년','차이'].map(t => <Text key={t} style={[s.cell,s.label]}>{t}</Text>)}
      </View>
      {[current,...selected.months].map((now,i) => {
        const then = i === 0 ? old : previous.months[i-1];
        const name = i === 0 ? '연간' : i + '월';
        return <View style={[s.line,i===0 && s.highlight]} key={i}>
          <Text style={[s.cell,s.label]}>{name}</Text>
          {[then,now].map((v,j) => <Pressable key={j} style={s.value} disabled={!v}
            accessibilityValue={{text:v ? v[field].average.toFixed(1) + '점' : '출생 전'}} accessibilityRole="button" accessibilityLabel={(j ? selected : previous).year+'년 '+name+' '+fields[field]+' 최고점 날짜 보기'}
            onPress={() => v && openDay(v[field].peak,field)}>
            <Text style={[s.number, v && s.under]}>{v ? v[field].average.toFixed(1) : '—'}</Text>
          </Pressable>)}
          <Text style={[s.cell,s.number]}>{change(then,now,field)}</Text>
        </View>;
      })}
      <Text style={s.hint}>양력 기준 일별 점수의 평균입니다. 숫자를 누르면 해당 기간의 최고점 날짜로 이동합니다. 출생 전은 제외하고 비교할 값이 없으면 —로 표시합니다.</Text>
      <Text style={s.hint}>{previous.year}년 {old?.days ?? 0}일 · {selected.year}년 {current.days}일</Text>
      <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={s.close}>
        <Text style={s.link}>비교 접기</Text>
      </Pressable>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  comparison: {borderRadius:16, borderWidth:1, borderColor:C.rule, overflow:'hidden'},
  header: {flexDirection:'row', alignItems:'center', backgroundColor:C.tint, paddingHorizontal:14, paddingVertical:16, gap:6},
  grow: {flex:1,gap:5},
  score: {fontSize:21, fontWeight:'700', color:C.ink, fontVariant:['tabular-nums']},
  label: {fontSize:12, fontWeight:'600', color:C.ink2},
  link: {fontSize:14, fontWeight:'700', color:C.brand},
  white: {color:C.surface},
  detail: {padding:10,gap:2,backgroundColor:C.surface},
  wrap: {flexDirection:'row',flexWrap:'wrap',gap:4,marginBottom:10},
  filter: {flexGrow:1,flexBasis:'28%',minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:9,backgroundColor:C.ground},
  active: {backgroundColor:C.brand},
  line: {flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:C.ruleSoft,minHeight:32},
  cell: {flex:1,textAlign:'center'},
  number: {fontSize:14,color:C.ink,fontVariant:['tabular-nums']},
  value: {flex:1,minHeight:44,alignItems:'center',justifyContent:'center'},
  under: {textDecorationLine:'underline',color:C.brand},
  highlight: {backgroundColor:C.tint},
  hint: {fontSize:12,lineHeight:19,color:C.ink2,marginTop:6},
  close: {minHeight:44,justifyContent:'center',alignItems:'center'},
});
