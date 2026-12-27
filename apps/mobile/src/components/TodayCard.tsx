import { Text, View } from 'react-native';
import { Points } from './ui';
import { st } from './resultStyles';
import { LABELS, seoulToday } from '../lib/saju';
import type { Reading } from '../lib/saju';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

/** 맨 위 오늘의 운세 점수. 보관함에 저장해 둔 옛 결과에는 점수가 없어 그때는 보이지 않는다 */
export function TodayCard({ chart, advice, refreshFailed }: { chart: Reading['chart']; advice?: string; refreshFailed: boolean }) {
  const today = chart.today;
  if (typeof today?.score !== 'number') {
    return refreshFailed ? <View style={st.card}><Text style={st.meta} accessibilityLiveRegion="polite">오늘 운세를 불러오지 못했어요.</Text></View> : null;
  }
  const [y, m, d] = today.date.split('-').map(Number);
  const dateLabel = `${m}월 ${d}일 (${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
  const label = `${dateLabel} · ${today.ganjiKo}일`;
  const title = today.date === seoulToday() ? '오늘의 운세' : '지난 운세';
  const change = typeof today.change !== 'number' ? '' : today.change === 0 ? '전날과 동일'
    : `전날보다 ${Math.abs(today.change)}점 ${today.change > 0 ? '상승' : '하락'}`;
  const areas = [['wealth', '재물'], ['love', '애정'], ['work', '직장'], ['health', '건강'], ['social', '대인']] as const;
  const points: { label: string; tone: 'good' | 'care' }[] = today.points?.slice(0, 2) ?? [];
  return (
    <View style={[st.card, st.todayCard]}>
      <View style={st.todayRow} accessible accessibilityLabel={`${title} ${today.score}점, ${change}, ${LABELS[today.band]}, ${label}`}>
        <Text style={st.todayScore}>{today.score}<Text style={st.todayUnit}>점</Text></Text>
        <View style={[st.grow, { gap: 2 }]}>
          <Text style={st.eyebrow}>{title}</Text>
          <Text style={st.h3}>{LABELS[today.band]}</Text>
          <Text style={st.meta}>{label}</Text>
          {!!change && <Text style={st.meta}>{change}</Text>}
        </View>
      </View>
      {today.areas && <View style={st.areaRow}>
        {areas.map(([key, name]) => (
          <View key={key} style={st.area} accessible accessibilityLabel={`${name}운 ${today.areas[key]}점`}>
            <Text style={st.meta}>{name}</Text>
            <Text style={st.areaValue}>{today.areas[key]}</Text>
          </View>
        ))}
      </View>}
      <Points points={points} />
      {advice && <View style={st.todayAdvice}>
        <Text style={st.eyebrow}>{today.date === seoulToday() ? '오늘 해볼 일' : '이날의 조언'}</Text>
        <Text style={st.body}>{advice}</Text>
      </View>}
      {refreshFailed && <Text style={st.meta} accessibilityLiveRegion="polite">오늘 운세를 불러오지 못했어요.</Text>}
    </View>
  );
}
