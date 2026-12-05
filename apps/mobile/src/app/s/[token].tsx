// SCR-SHARE-02 공유 링크 열람 (PRD §3.2): 로그인 없이, 결과 화면과 같은 모양으로 보여 주고 내 사주 보기로 유도
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, C } from '../../components/ui';
import { ReadingError, loadMatchDraft, openShare, saveMatchDraft, seoulToday, track } from '../../lib/saju';
import type { Shared } from '../../lib/saju';
import { useTodayRefresh } from '../../lib/useTodayRefresh';
import { ResultBody } from '../result';

export default function SharedScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [shared, setShared] = useState<Shared>();
  const [failed, setFailed] = useState<'NOT_FOUND' | 'OTHER'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setShared(undefined);
    setFailed(undefined);
    openShare(token, controller.signal)
      .then(s => {
        if (controller.signal.aborted) return;
        setShared(s);
        track('result_view', { source: 'share' });
      })
      .catch(e => {
        if (!controller.signal.aborted) setFailed(e instanceof ReadingError && e.errors[0]?.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'OTHER');
      });
    return () => controller.abort();
  }, [token, attempt]);

  const refresh = useCallback(async (signal: AbortSignal) => {
    try {
      const next = await openShare(token, signal);
      const date = next.reading.chart.today?.date;
      if (!signal.aborted && date === seoulToday()) setShared(next);
      return date;
    } catch (e) {
      if (!signal.aborted && e instanceof ReadingError && e.errors[0]?.code === 'NOT_FOUND') setFailed('NOT_FOUND');
      throw e;
    }
  }, [token]);
  const todayRefreshFailed = useTodayRefresh(shared?.reading.chart.today?.date, refresh, !!shared && !failed);

  if (failed) {
    return (
      <View style={st.empty}>
        <Text style={st.h2}>{failed === 'NOT_FOUND' ? '열 수 없는 링크입니다' : '결과를 불러오지 못했습니다'}</Text>
        <Text style={st.body}>
          {failed === 'NOT_FOUND'
            ? '공유한 지 30일이 지났거나, 공유한 사람이 사주를 삭제했을 수 있어요.'
            : '인터넷 연결을 확인하고 다시 열어 주세요.'}
        </Text>
        {failed === 'OTHER' && <Button label="다시 시도" onPress={() => setAttempt(v => v + 1)} />}
        <Button variant={failed === 'OTHER' ? 'secondary' : 'primary'} label="내 사주 보기" onPress={() => router.replace('/')} />
      </View>
    );
  }
  if (!shared) return <View style={st.empty}><ActivityIndicator color={C.ink2} accessibilityLabel="공유된 사주를 불러오는 중" /></View>;
  // 이 사람을 "상대" 칸에 넣고 궁합 고르기로 ("나" 칸은 대표 사주 · 최근 본 사주로 채워짐). 생년월일시는 서버만 안다
  const matchWithThisPerson = async () => {
    await saveMatchDraft({ ...(await loadMatchDraft()), b: { shareToken: token, name: shared.profile.name } });
    router.push('/match');
  };
  return <ResultBody saved={shared} shared onMatch={matchWithThisPerson} todayRefreshFailed={todayRefreshFailed} />;
}

const st = StyleSheet.create({
  empty: { flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  h2: { fontSize: 20, fontWeight: '700', color: C.ink, textAlign: 'center' },
  body: { fontSize: 15, color: C.ink2, lineHeight: 23, textAlign: 'center', maxWidth: 360 },
});
