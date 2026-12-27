import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button, C } from './ui';
import { DataControls } from './DataControls';
import { loadLast, loadMatch, personName, startGoogleLogin } from '../lib/saju';

export function LocalArchive({ login }: { login: boolean }) {
  const [recent, setRecent] = useState<string>();
  const [pair, setPair] = useState<string>();
  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([loadLast(), loadMatch()]).then(([one, two]) => {
      if (!active) return;
      setRecent(one ? (one.profile.name || '이름 없음') : undefined);
      setPair(two ? (two.a.profile.name || '나') + ' · ' + (personName(two.b) || '상대') : undefined);
    });
    return () => { active = false; };
  }, []));
  return <ScrollView style={{ backgroundColor: C.ground }} contentContainerStyle={{ padding: 20 }}>
    <View style={{ gap: 18, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <Text style={{ fontSize: 23, fontWeight: '700', color: C.ink }}>최근 본 결과</Text>
      {recent && <Button label={'사주  ·  ' + recent} onPress={() => router.push('/result')} />}
      {pair && <Button label={'궁합  ·  ' + pair} onPress={() => router.push('/match-result')} />}
      {!pair && !recent && <Button label="첫 사주 보기" onPress={() => router.push('/input')} />}
      <Text style={{ color: C.ink2, lineHeight: 22 }}>이 기기에서 마지막으로 본 사주와 궁합이 각각 한 건씩 표시됩니다.</Text>
      {login && <Button variant="secondary" label="Google로 로그인해 보관함 열기" onPress={() => startGoogleLogin('/archive')} />}
      <DataControls onClear={() => { setRecent(undefined); setPair(undefined); }} />
    </View>
  </ScrollView>;
}
