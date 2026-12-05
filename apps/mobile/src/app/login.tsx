// 로그인 화면: 위에 로고, 아래에 비회원 로그인 · Google 로그인
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, C, ErrorText } from '../components/ui';
import { loadLast, startGoogleLogin } from '../lib/saju';

const LOGO = require('../../assets/images/logo.jpg');
const GOOGLE_G = require('../../assets/images/google-g.png');

export default function LoginScreen() {
  const { login } = useLocalSearchParams<{ login?: string }>();
  const { width, height } = useWindowDimensions();
  const logoSize = Math.min(width * 0.62, height * 0.36, 270);
  const googleReady = Platform.OS === 'web'; // 앱 스토어 빌드용 로그인은 아직 없음
  const [hasRecent, setHasRecent] = useState(false);
  useEffect(() => {
    let active = true;
    loadLast().then(saved => { if (active) setHasRecent(!!saved); });
    return () => { active = false; };
  }, []);

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.content}>
      <View style={st.top}>
        <Image source={LOGO} style={{ width: logoSize, height: logoSize }} resizeMode="contain" accessibilityLabel="사주 四柱" />
      </View>

      <View style={st.bottom}>
        {login === 'failed' && <ErrorText>Google 로그인에 실패했습니다. 다시 시도하거나 비회원으로 시작해 주세요.</ErrorText>}

        <Button label="사주 바로 보기" onPress={() => router.replace('/input')} />
        {hasRecent && <Button variant="secondary" label="최근 사주 다시 보기" onPress={() => router.push('/result')} />}

        <Pressable
          onPress={() => startGoogleLogin('/input')}
          disabled={!googleReady}
          accessibilityRole="button" accessibilityLabel="Google 계정으로 로그인" accessibilityState={{ disabled: !googleReady }}
          style={({ pressed }) => [st.button, st.google, pressed && st.pressed, !googleReady && st.disabled]}
        >
          <Image source={GOOGLE_G} style={st.googleIcon} accessibilityIgnoresInvertColors />
          <Text style={st.googleText}>Google 계정으로 로그인</Text>
        </Pressable>

        <Text style={st.note}>
          {googleReady
            ? '비회원으로 본 결과는 이 기기에만 남고, 로그인하면 보관함에 저장할 수 있어요.'
            : '앱에서의 Google 로그인은 준비 중입니다.'}
        </Text>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 24 },
  top: { alignItems: 'center' },
  bottom: { width: '100%', maxWidth: 400, alignSelf: 'center', gap: 12 },
  button: { minHeight: 52, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  // Google 브랜드 가이드의 흰색 버튼: 흰 바탕 · 회색 테두리 · 진한 글자
  google: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775' },
  googleIcon: { width: 22, height: 22 },
  googleText: { fontSize: 16, fontWeight: '600', color: '#1F1F1F' },
  note: { fontSize: 13, lineHeight: 19, color: C.ink2, textAlign: 'center', marginTop: 4 },
});
