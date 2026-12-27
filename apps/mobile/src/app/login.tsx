import { DataControls } from '../components/DataControls';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, C, ErrorText } from '../components/ui';
import { features, fetchMe, startGoogleLogin } from '../lib/saju';

const GOOGLE_G = require('../../assets/images/google-g.png');

export default function LoginScreen() {
  const { login } = useLocalSearchParams<{ login?: string }>();
  const [googleReady, setGoogleReady] = useState(false); // 앱 스토어 빌드용 로그인은 아직 없음
  const [member, setMember] = useState(false);
  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') features().then(f => { if (active) setGoogleReady(f.google); }).catch(() => {});
    if (Platform.OS === 'web') fetchMe().then(me => { if (active) setMember(!!me); });
    return () => { active = false; };
  }, []);

  return (
    <ScrollView style={st.screen} contentContainerStyle={st.content}>
      <View style={st.bottom}>
        <Text style={{ color: C.ink, fontSize: 22, fontWeight: '700' }}>{member ? '내 계정' : '기기 설정'}</Text>
        {login === 'failed' && <ErrorText>Google 로그인에 실패했습니다. 다시 시도하거나 비회원으로 시작해 주세요.</ErrorText>}

        {member && <Button label="내 보관함 열기" onPress={() => router.push('/archive')} />}
        {googleReady && !member && <Pressable
          onPress={() => startGoogleLogin('/')}
          disabled={!googleReady}
          accessibilityRole="button" accessibilityLabel="Google 계정으로 로그인" accessibilityState={{ disabled: !googleReady }}
          style={({ pressed }) => [st.button, st.google, pressed && st.pressed, !googleReady && st.disabled]}
        >
          <Image source={GOOGLE_G} style={st.googleIcon} accessibilityIgnoresInvertColors />
          <Text style={st.googleText}>Google 계정으로 로그인</Text>
        </Pressable>}

        <Text style={st.note}>
          저장을 끄면 새로고침하거나 앱을 종료할 때 최근 결과가 사라집니다.
        </Text>
        <DataControls member={member} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { flexGrow: 1, padding: 20, gap: 24 },
  bottom: { width: '100%', backgroundColor: C.surface, borderRadius: 18, padding: 20, maxWidth: 560, alignSelf: 'center', gap: 12 },
  button: { minHeight: 52, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  // Google 브랜드 가이드의 흰색 버튼: 흰 바탕 · 회색 테두리 · 진한 글자
  google: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775' },
  googleIcon: { width: 22, height: 22 },
  googleText: { fontSize: 16, fontWeight: '600', color: '#1F1F1F' },
  note: { fontSize: 13, lineHeight: 19, color: C.ink2, textAlign: 'center', marginTop: 4 },
});
