import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, C, ErrorText, Sheet } from '../components/ui';
import { CalendarGrid, Trend, fields, scoreOf, type Field } from '../components/CalendarGrid';
import { loadLast, loadJournal, rememberResults, requestCalendar, seoulToday, updateDay, LABELS,
  type Saved, type Journal, type CalendarDay, type DayEntry } from '../lib/saju';
import { useTodayRefresh } from '../lib/useTodayRefresh';
import { forecastYears } from '../../../api/src/shared/forecastYears.ts';

const keys = Object.keys(fields) as Field[];
const dateLabel = (date: string) => Number(date.slice(5,7)) + '월 ' + Number(date.slice(-2)) + '일';
const guidance = {
  wealth: ['비용과 시간을 비교해 우선순위를 정해 보세요.', '예정에 없던 지출은 한 번 더 살펴보세요.'],
  love: ['마음을 담아 작은 고마움을 전해 보세요.', '답을 재촉하기보다 먼저 이야기를 들어 보세요.'],
  work: ['미뤄 둔 일 하나를 골라 초안을 만들어 보세요.', '마감 시간을 확인하고 중요한 일부터 마쳐 보세요.'],
  health: ['기분 좋게 이어갈 수 있는 일상 습관을 돌아보세요.', '일정 사이에 편히 쉴 시간을 남겨 보세요.'],
  social: ['반가운 사람에게 먼저 안부를 건네 보세요.', '서로 기대하는 바가 같은지 확인해 보세요.'],
};

export default function CalendarScreen() {
  const { date: initial, field, from } = useLocalSearchParams<{ date?: string; field?: string; from?: string }>();
  const [saved, setSaved] = useState<Saved | null>();
  useFocusEffect(useCallback(() => {
    let active = true;
    loadLast().then(value => { if (active) setSaved(value); });
    return () => { active = false; setSaved(undefined); };
  }, []));
  if (saved === undefined) return <ActivityIndicator color={C.brand} />;
  if (!saved) return <View style={s.empty}>
    <Text style={s.title}>사주를 먼저 입력해 주세요</Text>
    <Button label="사주 입력하기" onPress={() => router.replace('/input?view=calendar')} />
  </View>;
  return <Month saved={saved} initial={initial} initialField={keys.find(k => k === field) ?? 'total'} fromReport={from === 'forecast'} />;
}

function Month({ saved, initial, initialField, fromReport }: { saved: Saved; initial?: string; initialField: Field; fromReport: boolean }) {
  const wide = useWindowDimensions().width >= 910;
  const [today, setToday] = useState(seoulToday);
  const birth = saved.reading.converted?.solarDate ?? '1900-01-01';
  const [date, setDate] = useState(() => initial && /^\d{4}-\d\d-\d\d$/.test(initial) &&
    initial >= birth && initial <= '2100-12-31' && Number.isFinite(Date.parse(initial)) &&
    new Date(initial).toISOString().slice(0,10) === initial ? initial : today);
  const [field, setField] = useState<Field>(initialField);
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [journal, setJournal] = useState<Journal>({});
  const [local, setLocal] = useState<boolean>();
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const contentY = useRef(0);
  const detailsY = useRef(0);
  function showFromGraph(key: string) {
    if (busy) return;
    select(key);
    scroll.current?.scrollTo({ y: Math.max(0, contentY.current + detailsY.current - 12), animated: true });
  }
  const month = date.slice(0,7);
  const [y,m] = month.split('-').map(Number);
  const entry = journal[date];
  const note = drafts[date] ?? entry?.note ?? '';
  const records = Object.keys(journal).sort().reverse();
  const day = days.find(d => d.date === date);
  const updateToday = useCallback(async () => {
    const next = seoulToday();
    setToday(next);
    return next;
  }, []);
  useTodayRefresh(today, updateToday, true);

  useEffect(() => {
    let active = true;
    Promise.all([loadJournal(saved), rememberResults()]).then(([data, enabled]) => {
      if (active) { setJournal(data); setLocal(enabled); }
    }).catch(() => { if (active) setProblem('기기 기록을 읽지 못했습니다. 화면을 다시 열어 주세요.'); });
    return () => { active = false; };
  }, [saved]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setFailed(false);
    setDays([]);
    const timer = setTimeout(() => controller.abort(), 12000);
    requestCalendar(saved, month, controller.signal).then(data => {
      if (active) setDays(data.days);
    }).catch(() => { if (active) setFailed(true); }).finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [saved, month, retry]);

  function select(value: string) {
    if (busy) return;
    setNotice('');
    setConfirmDelete(false);
    setDate(value);
  }
  function move(n: number) {
    const end = new Date(Date.UTC(y,m+n,0)).getUTCDate();
    const next = new Date(Date.UTC(y,m-1+n,Math.min(end,Number(date.slice(-2))))).toISOString().slice(0,10);
    select(next < birth ? birth : next);
  }
  async function save(patch: DayEntry) {
    setBusy(true);
    setProblem('');
    setNotice('');
    try {
      const next = await updateDay(saved, date, patch);
      setJournal(next);
      if (patch.note !== undefined) {
        setDrafts(({ [date]: _, ...rest }) => rest);
        setNotice(patch.note ? '일기를 저장했습니다.' : '일기를 삭제했습니다.');
        setConfirmDelete(false);
      }
    } catch { setProblem('저장하지 못했습니다. 기기 저장 공간을 확인하고 다시 시도하세요.'); }
    finally { setBusy(false); }
  }
  const disable = local === undefined || busy;
  return <ScrollView ref={scroll} style={s.screen} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    {fromReport && router.canGoBack() ?
      <Button variant="secondary" size="sm" label="보던 운세로 돌아가기" disabled={busy} onPress={() => router.back()} /> :
      forecastYears(today).years.includes(y) && <Button variant="secondary" size="sm"
        label={y + '년 ' + m + '월 운세 보기'} disabled={busy}
        onPress={() => router.push({pathname:'/result',params:{view:'month',period:month}})} />}
    <View style={s.between}>
      <Text numberOfLines={1} style={[s.title, { flexShrink: 1 }]}>{saved.profile.name || '최근 사주'}의 운세</Text>
      <Button size="sm" variant="secondary" label={'내 기록 ' + records.length} disabled={disable} onPress={() => setSheet(true)} />
    </View>
    <View onLayout={e => { contentY.current = e.nativeEvent.layout.y; }} style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
      <View style={[s.stack, wide && { flex: 1.18 }]}>
        <View style={s.card}>
          <View style={s.between}>
            <Pressable style={s.arrow} accessibilityRole="button" accessibilityLabel="이전 달" disabled={month <= birth.slice(0,7) || busy} onPress={() => move(-1)}>
              <Text style={[s.chevron, month <= birth.slice(0,7) && s.dim]}>‹</Text>
            </Pressable>
            <Text style={s.title}>{y}년 {m}월</Text>
            <Pressable style={s.arrow} accessibilityRole="button" accessibilityLabel="다음 달" disabled={month >= '2100-12' || busy} onPress={() => move(1)}>
              <Text style={[s.chevron, month >= '2100-12' && s.dim]}>›</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={s.arrow} onPress={() => select(today)}><Text style={s.link}>오늘</Text></Pressable>
          </View>
          <View style={s.tabs}>
            {keys.map(k => <Pressable key={k} accessibilityRole="tab" accessibilityLabel={fields[k]} aria-selected={field === k} accessibilityState={{ selected: field === k }}
              style={[s.tab, field === k && s.on]} onPress={() => setField(k)}>
              <Text style={[s.tabText, field === k && s.link]}>{fields[k]}</Text>
            </Pressable>)}
          </View>
          {failed ? <>
            <ErrorText>달력을 불러오지 못했습니다.</ErrorText>
            <Button label="다시 시도" onPress={() => setRetry(n => n+1)} />
          </> : !day ? <ActivityIndicator style={{ minHeight: 300 }} color={C.brand} /> :
            <CalendarGrid days={days} field={field} date={date} select={select} today={today} journal={journal} />}
        </View>
        {wide && day && <View style={s.card}><Trend days={days} date={date} field={field} select={showFromGraph} /></View>}
      </View>
      <View onLayout={e => { detailsY.current = e.nativeEvent.layout.y; }} style={[s.stack, wide && { flex: 1 }]}>
        {day && <View style={[s.card, { backgroundColor: '#EAF4EE' }]}>
          <View style={s.between}>
            <Text style={s.title}>{dateLabel(date)} · {day.ganjiKo}일</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={entry?.favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              disabled={disable} style={s.arrow} onPress={() => save({ favorite: !entry?.favorite })}>
              <Text style={s.link}>{entry?.favorite ? '★ 관심일' : '☆ 관심일'}</Text>
            </Pressable>
          </View>
          <Text style={s.score}>{fields[field]} {scoreOf(day,field)}점</Text>
          <Text style={s.meta}>{field !== 'total' && '종합 ' + day.score + '점 · '}{LABELS[day.band]} · 전날 대비 {day.change > 0 ? '+' : ''}{day.change}점</Text>
          {field !== 'total' && <Text style={s.body}>{guidance[field][scoreOf(day, field) >= 70 ? 0 : 1]}</Text>}
          <Text style={s.link}>종합 점수의 근거</Text>
          {day.points.map(p => <Text key={p.label} style={s.body}>{p.detail.replaceAll('오늘', '이날')}</Text>)}
          <Text style={s.link}>해 볼 일</Text>
          <Text style={s.body}>{day.advice.replaceAll('오늘', '이날')}</Text>
        </View>}
        <View style={s.card}>
          <View style={s.between}><Text style={s.title}>{dateLabel(date)} 일기</Text><Text style={s.meta}>{note.length} / 500</Text></View>
          <TextInput multiline maxLength={500} style={s.input} textAlignVertical="top" accessibilityLabel="운세 일기"
            placeholder="이날 있었던 일과 기분을 남겨 보세요." placeholderTextColor={C.ink3}
            value={note} editable={!disable} onChangeText={v => { setNotice(''); setConfirmDelete(false); setDrafts(old => ({ ...old, [date]: v })); }} />
          <Text style={s.meta}>{local ? '이 기기에만 저장됩니다. 로그아웃이나 기기 기록 삭제 시 함께 지워집니다.' :
            '기기 저장이 꺼져 있어 새로고침하거나 앱을 종료하면 기록이 사라집니다.'}</Text>
          {note.trim() !== (entry?.note ?? '') && !confirmDelete && <Text style={s.meta}>화면을 나가기 전에 일기를 저장해 주세요.</Text>}
          <ErrorText>{problem}</ErrorText>
          {!!notice && <Text accessibilityLiveRegion="polite" style={s.link}>{notice}</Text>}
          {confirmDelete && <Text style={s.body}>이날의 일기를 삭제할까요?</Text>}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!!entry?.note && <Button variant="secondary" disabled={disable} label={confirmDelete ? '취소' : '일기 삭제'} onPress={() => setConfirmDelete(!confirmDelete)} />}
            <View style={{ flex: 1 }}><Button label={confirmDelete ? '삭제 확인' : '일기 저장'}
              disabled={disable || (!confirmDelete && (!note.trim() || note.trim() === entry?.note))}
              onPress={() => save({ note: confirmDelete ? '' : note.trim() })} /></View>
          </View>
        </View>
        {!wide && day && <View style={s.card}><Trend days={days} date={date} field={field} select={showFromGraph} /></View>}
      </View>
    </View>
    <Text style={s.meta}>서울 날짜 기준 · 전통 명리 해석을 바탕으로 산정한 참고용 점수입니다.</Text>
    <Sheet title="즐겨찾기와 일기" visible={sheet} onClose={() => setSheet(false)}>
      {!records.length && <Text style={s.body}>날짜를 고르고 관심일을 표시하거나 일기를 저장해 보세요.</Text>}
      <ScrollView>
        {records.map(key => <Pressable key={key} style={s.record} accessibilityRole="button" accessibilityLabel={key + ' 기록 열기'}
          onPress={() => { select(key); setSheet(false); scroll.current?.scrollTo({ y: 0 }); }}>
          <Text style={s.link}>{key}　{journal[key].favorite ? '★' : ''}</Text>
          {!!journal[key].note && <Text numberOfLines={1} style={s.meta}>{journal[key].note}</Text>}
        </Pressable>)}
      </ScrollView>
    </Sheet>
  </ScrollView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  page: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 14, paddingBottom: 56, gap: 14 },
  stack: { width: '100%', gap: 14 },
  card: { backgroundColor: C.surface, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: C.ruleSoft, gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'space-between' },
  title: { fontSize: 19, color: C.ink, fontWeight: '700' },
  score: { fontSize: 27, color: C.brand, fontWeight: '700' },
  arrow: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  chevron: { fontSize: 28, color: C.brand },
  dim: { opacity: 0.3 },
  tabs: { flexDirection: 'row', borderRadius: 12, backgroundColor: C.ground, padding: 3 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  on: { backgroundColor: C.tint },
  tabText: { fontSize: 14, color: C.ink2 },
  link: { fontSize: 14, fontWeight: '700', color: C.brand },
  body: { fontSize: 15, lineHeight: 23, color: C.ink },
  meta: { fontSize: 13, lineHeight: 20, color: C.ink2 },
  input: { minHeight: 100, borderRadius: 12, padding: 12, fontSize: 16, lineHeight: 23, borderWidth: 1, borderColor: C.rule, color: C.ink },
  empty: { flex: 1, justifyContent: 'center', gap: 16, padding: 22 },
  record: { paddingVertical: 12, gap: 4, borderBottomWidth: 1, borderBottomColor: C.ruleSoft },
});
