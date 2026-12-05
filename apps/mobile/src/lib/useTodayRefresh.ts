import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { seoulToday } from './saju';

const DAY_MS = 24 * 60 * 60 * 1000;
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 화면에 돌아올 때와 서울 자정에 날짜가 지난 결과를 갱신한다. */
export function useTodayRefresh(date: string | undefined, refresh: (signal: AbortSignal) => Promise<string>, ready: boolean) {
  const [failedDate, setFailedDate] = useState<string>();

  useFocusEffect(useCallback(() => {
    if (!ready) return;
    let active = true;
    let pending: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;

    async function check() {
      clearTimeout(timer);
      const untilMidnight = DAY_MS - (Date.now() + SEOUL_OFFSET_MS) % DAY_MS;
      timer = setTimeout(check, untilMidnight + 100);
      if (pending || date === seoulToday()) return;
      const request = new AbortController();
      pending = request;
      const timeout = setTimeout(() => request.abort(), 10_000);
      try {
        const receivedDate = await refresh(request.signal);
        if (active) setFailedDate(receivedDate === seoulToday() ? undefined : seoulToday());
      } catch {
        if (active) setFailedDate(seoulToday());
      } finally {
        clearTimeout(timeout);
        pending = undefined;
      }
    }

    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void check();
    });
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisible);
    void check();
    return () => {
      active = false;
      pending?.abort();
      clearTimeout(timer);
      subscription.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisible);
    };
  }, [date, refresh, ready]));

  return failedDate === seoulToday() && date !== failedDate;
}
