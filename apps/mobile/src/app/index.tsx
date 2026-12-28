import { views } from '../components/ForecastPanel';
import { forecastYears } from '../../../api/src/shared/forecastYears.ts';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, ErrorText } from '../components/ui';
import { loadLast, loadJournal, requestReading, seoulToday, type Journal, type Saved } from '../lib/saju';
import { useTodayRefresh } from '../lib/useTodayRefresh';

const services = [
  ['detail', '정통사주', '성향과 재물·직업·연애운', '#E2EFE7', '#216559'],
  ['chart', '만세력', '사주 원국과 오행의 균형', '#FAEEDC', '#90632D'],
  ['match', '궁합', '연인·가족·친구와의 관계', '#F7E7E4', '#A54F46'],
] as const;

function SymbolMark({ kind, color }: { kind: string; color: string }) {
  const line = { borderColor: color, borderWidth: 1.8 };
  if (kind === 'match') return <View style={{ flexDirection: 'row', transform: [{ rotate: '-22deg' }] }}>
    <View style={[line, s.ring]} /><View style={[line, s.ring, { marginLeft: -7 }]} />
  </View>;
  if (kind === 'chart') return <View style={{ width: 23, flexWrap: 'wrap', gap: 3, flexDirection: 'row' }}>
    {[0,1,2,3].map(n => <View key={n} style={[line, { width: 10, height: 10, borderRadius: 2 }, n === 1 && { backgroundColor: color }]} />)}
  </View>;
  return <View style={[line, { width: 22, height: 26, borderRadius: 4, padding: 4, gap: 4 }]}>
    <View style={{ height: 2, backgroundColor: color }} />
    <View style={{ height: 2, backgroundColor: color, width: 7 }} />
  </View>;
}

export default function Home() {
  const { width } = useWindowDimensions();
  const compact = width < 740;
  const { login } = useLocalSearchParams<{ login?: string }>();
  const [last, setLast] = useState<Saved | null>(null);
  const [journal, setJournal] = useState<Journal>({});
  const [date, setDate] = useState(seoulToday);
  const updateDay = useCallback(async () => {
    const d = seoulToday();
    setDate(d);
    return d;
  }, []);
  useTodayRefresh(date, updateDay, true);
  useFocusEffect(useCallback(() => {
    let active = true;
    const controller = new AbortController();
    loadLast().then(async saved => {
      if (!active) return;
      setLast(saved);
      setJournal({});
      if (!saved) return;
      loadJournal(saved).then(data => { if (active) setJournal(data); }).catch(() => {});
      if (saved.reading.chart.today?.date !== date) {
        try {
          const reading = await requestReading(saved.profile, saved.options, controller.signal);
          if (active) setLast({ ...saved, reading });
        } catch { /* 날짜가 지난 점수는 표시하지 않는다. */ }
      }
    });
    return () => { active = false; controller.abort(); };
  }, [date]));
  const favorites = Object.keys(journal).filter(k => journal[k].favorite).sort();
  const next = favorites.find(k => k >= date);
  const notes = Object.values(journal).filter(v => v.note).length;
  const d = new Date(date);
  const { defaultYear, current: thisYear, years } = forecastYears(date);
  const today = last?.reading.chart.today;
  const current = today?.date === date && typeof today.score === 'number';
  const open = (view: string) => {
    if (view === 'calendar' && last) router.push('/calendar');
    else if (view === 'match') router.push('/match');
    else router.push({ pathname: last ? '/result' : '/input', params: { view } });
  };
  return <SafeAreaView style={s.screen}>
    <ScrollView contentContainerStyle={[s.container, compact && { paddingHorizontal: 18 }]}>
      <View style={[s.nav, compact && { height: 72 }]}>
        <View style={s.row}>
          <Text style={s.brand}>사주</Text>
          <Text style={s.seal}>四柱</Text>
        </View>
        <View style={[s.row, { gap: compact ? 18 : 30 }]}>
          <Pressable accessibilityRole="button" style={s.link} onPress={() => router.push('/archive')}><Text style={s.navText}>보관함</Text></Pressable>
          <Pressable accessibilityRole="button" style={s.link} onPress={() => router.push('/login')}><Text style={s.navText}>계정 설정</Text></Pressable>
        </View>
      </View>
      {login === 'failed' && <ErrorText>로그인에 실패했습니다. 계정 설정에서 다시 시도해 주세요.</ErrorText>}
      <View style={[s.hero, compact && { minHeight: 254, padding: 23, borderRadius: 20 }]}>
        <Image accessible={false} source={require('../../assets/images/moon.png')} resizeMode="cover"
          style={{ position: 'absolute', top: 0, left: compact ? (width < 410 ? '-73%' : '-59%') : 0, height: '100%', width: compact ? '182%' : '100%' }} />
        {compact && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#092D335C' }]} />}
        <Text style={s.date}>{d.getUTCMonth()+1}월 {d.getUTCDate()}일  {'일월화수목금토'[d.getUTCDay()]}요일</Text>
        <Text accessibilityRole="header" style={[s.title, compact && { fontSize: 31 }]}>오늘의 운세</Text>
        <Text numberOfLines={1} style={[s.sub, compact && { fontSize: 14 }]}>{last ? (last.profile.name || '최근 사주') + (current ? '  ·  ' + today.score + '점' : '  ·  오늘의 흐름 확인하기') : compact ? '오늘의 흐름과 조언을 살펴보세요.' : '생년월일로 하루의 흐름을 살펴보세요.'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="오늘 운세 보기" onPress={() => open('today')} style={({ pressed }) => [s.cta, pressed && s.down]}>
          <Text style={s.ctaText}>오늘 운세 보기　→</Text>
        </Pressable>
      </View>
      <View style={s.calendar}>
        <Pressable accessibilityRole="button" accessibilityLabel="운세 캘린더" onPress={() => open('calendar')}
          style={({ pressed }) => [s.calendarLink, pressed && s.down]}>
          <View style={s.dateBox}><Text style={s.action}>{d.getUTCDate()}</Text></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.itemTitle}>운세 캘린더</Text>
            <Text style={s.hint}>{last ? '즐겨찾기 ' + favorites.length + '  ·  일기 ' + notes + (journal[date]?.note ? '  ·  오늘 기록 완료' : '') : '날짜별 점수와 나만의 운세 일기'}</Text>
          </View>
          <Text style={s.arrow}>›</Text>
        </Pressable>
        {next && <Pressable style={s.next} accessibilityRole="button" accessibilityLabel="다가오는 관심일"
          onPress={() => router.push({ pathname: '/calendar', params: { date: next } })}>
          <Text style={s.action}>★  {next === date ? '오늘' : next.replaceAll('-', '.')} 관심일 보기　›</Text>
        </Pressable>}
      </View>
      <View style={[s.heading, compact && { marginTop: 22 }]}>
        <Text accessibilityRole="header" style={s.h2}>사주 풀이</Text>
        <Pressable accessibilityRole="button" style={s.link} onPress={() => router.push('/input')}>
          <Text style={s.action}>＋ 새 사주 입력</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: compact ? 'column' : 'row', gap: compact ? 10 : 18 }}>
        {services.map(([key, title, hint, bg, color]) =>
          <Pressable key={key} accessibilityRole="button" accessibilityLabel={title} onPress={() => open(key)}
            style={({ pressed }) => [s.item, compact ? s.small : { flex: 1 }, pressed && s.down]}>
            <View style={[s.icon, { backgroundColor: bg }]}><SymbolMark kind={key} color={color} /></View>
            <View style={{ gap: 6, flexShrink: 1 }}>
              <Text style={s.itemTitle}>{title}</Text><Text style={s.hint}>{hint}</Text>
            </View>
            <Text style={[s.arrow, !compact && { position: 'absolute', right: 24, top: 23 }]}>›</Text>
          </Pressable>)}
      </View>
      <View style={[s.heading, compact && { marginTop: 18 }]}>
        <Text accessibilityRole="header" style={s.h2}>한 해의 운세</Text>
          <Text style={s.hint}>{defaultYear}년{defaultYear > thisYear ? ' 신년운세' :
            years.includes(thisYear + 1) ? ' · 내년 미리보기' : years.includes(thisYear - 1) ? ' · 지난해 돌아보기' : ''}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: compact ? 10 : 18 }}>
        {views.map(([key, title]) =>
          <Pressable key={key} accessibilityRole="button" accessibilityLabel={title} onPress={() => open(key)}
            style={({ pressed }) => [s.yearLink, compact && { flexBasis: '45%' }, pressed && s.down]}>
            <Text style={s.navText}>{title}</Text>
            <Text style={s.arrow}>›</Text>
          </Pressable>)}
      </View>
      {last && <Pressable accessibilityRole="button" onPress={() => router.push('/result')} style={s.recent}>
        <Text style={s.hint}>최근 본 사주</Text>
        <Text numberOfLines={1} style={[s.action, { flexShrink: 1 }]}>{last.profile.name || '이름 없음'}　다시 보기  ›</Text>
      </Pressable>}
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  container: { width: '100%', maxWidth: 1104, paddingHorizontal: 32, alignSelf: 'center', paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: { height: 94, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 28, color: C.ink, fontWeight: '800', letterSpacing: -1.5 },
  seal: { backgroundColor: '#AB493B', color: 'white', borderRadius: 4, padding: 3, fontSize: 12, fontWeight: '700' },
  link: { minHeight: 44, justifyContent: 'center' },
  navText: { fontSize: 15, color: C.ink, fontWeight: '600' },
  hero: { padding: 48, minHeight: 306, justifyContent: 'center', alignItems: 'flex-start', backgroundColor: '#103E40', borderRadius: 24, overflow: 'hidden' },
  date: { color: '#F3D9A7', fontSize: 15, fontWeight: '600' },
  title: { color: 'white', fontWeight: '700', fontSize: 42, letterSpacing: -1.6, marginTop: 12 },
  sub: { textShadowColor: '#0C3133', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 }, color: '#FFFFFF', fontSize: 16, marginTop: 9, maxWidth: '100%' },
  cta: { marginTop: 28, backgroundColor: '#FFF8E6', paddingHorizontal: 20, minHeight: 46, justifyContent: 'center', borderRadius: 12 },
  ctaText: { color: C.ink, fontSize: 15, fontWeight: '700' },
  heading: { marginTop: 32, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { color: C.ink, fontSize: 22, fontWeight: '700', letterSpacing: -0.6 },
  action: { color: C.brand, fontSize: 15, fontWeight: '600' },
  calendar: { marginTop: 16, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.ruleSoft, paddingHorizontal: 18 },
  calendarLink: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dateBox: { width: 38, height: 38, borderRadius: 9, borderWidth: 1, borderTopWidth: 7, borderColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  next: { borderTopWidth: 1, borderTopColor: C.ruleSoft, minHeight: 46, justifyContent: 'center' },
  yearLink: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.tint },
  item: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.ruleSoft, padding: 24, gap: 20, alignItems: 'flex-start' },
  small: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14 },
  icon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 17, height: 17, borderRadius: 10 },
  itemTitle: { fontSize: 19, color: C.ink, fontWeight: '700' },
  hint: { color: C.ink2, fontSize: 14, lineHeight: 20 },
  arrow: { color: C.ink3, fontSize: 25, marginLeft: 'auto' },
  down: { opacity: 0.72 },
  recent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 22 },
});
