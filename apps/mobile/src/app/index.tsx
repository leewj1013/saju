// 시작 로딩 화면: 로고를 보여 주는 동안 로그인 상태를 확인한다.
// 로그인돼 있으면 → 사주 정보 입력, 로그아웃 상태면 → 로그인 화면
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { fetchMe } from '../lib/saju';
import { Button, C } from '../components/ui';

const LOGO = require('../../assets/images/logo.jpg'); // 760px JPEG 67KB (같은 크기 PNG는 620KB)

export default function StartScreen() {
  // Google 로그인 콜백이 실패 · 취소로 돌아올 때 붙이는 ?login= 을 다음 화면으로 넘긴다
  const { login } = useLocalSearchParams<{ login?: string }>();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'slow' | 'error'>('loading');
  const { width, height } = useWindowDimensions();
  const size = Math.min(width * 0.62, height * 0.5, 340);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const slow = setTimeout(() => setStatus('slow'), 900);
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetchMe({ signal: controller.signal, strict: true })
      .then(me => {
        if (cancelled) return;
        const query = login ? `?login=${encodeURIComponent(login)}` : '';
        router.replace(me ? `/input${query}` : `/login${query}`);
      })
      .catch(() => { if (!cancelled) setStatus('error'); })
      .finally(() => { clearTimeout(slow); clearTimeout(timeout); });
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(slow);
      clearTimeout(timeout);
    };
  }, [attempt, login]);

  return (
    <View style={st.screen}>
      <Image source={LOGO} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel="사주 四柱" />
      {status === 'slow' && <Text style={st.note} accessibilityRole="progressbar" accessibilityLiveRegion="polite">로그인 상태를 확인하고 있어요</Text>}
      {status === 'error' && <View style={st.actions}>
        <Text style={st.note} accessibilityLiveRegion="polite">연결을 확인한 뒤 다시 시도해 주세요.</Text>
        <Button label="다시 시도" onPress={() => { setStatus('loading'); setAttempt(v => v + 1); }} />
        <Button variant="secondary" label="시작 화면으로" onPress={() => router.replace('/login')} />
      </View>}
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  actions: { width: '100%', maxWidth: 360, gap: 8 },
  note: { fontSize: 14, color: C.ink2, textAlign: 'center' },
});
