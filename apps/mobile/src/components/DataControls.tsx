import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Button, C } from './ui';
import { clearLast, rememberResults, revokeShares, setRememberResults } from '../lib/saju';

export function DataControls({ member = false, onClear }: { member?: boolean; onClear?: () => void }) {
  const [remember, setRemember] = useState<boolean>();
  const [pending, setPending] = useState<'local' | 'links' | 'off'>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    rememberResults().then(setRemember).catch(() => setMessage('저장 설정을 읽지 못했습니다.'));
  }, []);

  async function apply(action: 'links' | 'local' | 'off' | 'on') {
    setBusy(true);
    try {
      if (action === 'links') await revokeShares();
      else if (action === 'local') await clearLast();
      else {
        await setRememberResults(action === 'on');
        setRemember(action === 'on');
      }
      if (action === 'local' || action === 'off') onClear?.();
      setMessage(action === 'links' ? '사주와 궁합 공유를 모두 취소했습니다.' :
        action === 'on' ? '이제부터 기기에 저장합니다.' : '기기 기록을 삭제했습니다.');
      setPending(undefined);
    } catch { setMessage('처리하지 못했습니다. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  }
  return <View style={{ gap: 10, width: '100%' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: C.ink }}>이 기기에 최근 결과 저장</Text>
      <Switch accessibilityLabel="이 기기에 최근 결과 저장" value={remember ?? false}
        disabled={busy || remember === undefined} onValueChange={v => v ? void apply('on') : setPending('off')} />
    </View>
    {pending ? <>
      <Text style={{ color: C.ink2 }}>{pending === 'off' ? '기기 저장을 끄고 최근 결과와 모든 일기·즐겨찾기를 지울까요? 회원 보관함은 유지됩니다.' : pending === 'links' ? '내가 만든 사주와 궁합 링크를 모두 취소할까요?' :
        '이 기기의 최근 사주·궁합과 모든 일기·즐겨찾기를 지울까요? 회원 보관함은 유지됩니다.'}</Text>
      <Button label="확인" disabled={busy} onPress={() => apply(pending)} />
      <Button variant="secondary" label="취소" disabled={busy} onPress={() => setPending(undefined)} />
    </> : <>
      <Button variant="secondary" label="기기 기록 삭제" disabled={busy} onPress={() => setPending('local')} />
      {member && <Button variant="secondary" label="공유 링크 전체 취소" disabled={busy} onPress={() => setPending('links')} />}
    </>}
    {!!message && <Text accessibilityLiveRegion="polite" style={{ color: C.ink2 }}>{message}</Text>}
  </View>;
}
