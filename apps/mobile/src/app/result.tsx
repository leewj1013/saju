// SCR-RESULT-01 · 02 결과 (PRD §7.2): 요약 · 만세력 · 오행/십성 · 해석 탭 · 대운/세운
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, C, Chip, ErrorText, OH, Points } from '../components/ui';
import {
  ELEMENTS, ELEMENT_HANJA, LABELS, ReadingError, branchInfo, claimPendingSave, createPendingSave, createShare, errorMessage, fetchMe, listProfiles, loadLast, loadMatchDraft, requestReading, sameSaju, saveLast, saveMatchDraft,
  saveProfile, seoulToday, startGoogleLogin, stemInfo, track, zodiac,
} from '../lib/saju';
import type { Me, Reading, Saved } from '../lib/saju';
import { useTodayRefresh } from '../lib/useTodayRefresh';

const COLUMNS = [['hour', '시주'], ['day', '일주'], ['month', '월주'], ['year', '연주']] as const; // 전통 표기: 오른쪽이 연주
const GROUPS = ['BIGEOP', 'SIKSANG', 'JAESEONG', 'GWANSEONG', 'INSEONG'];
const GROUP_TINTS = ['#1B1F24', '#4E5752', '#7C857F', '#A9B1AB', '#D3D9D3'];
const LUCK_CARD_W = 92;

export type Claim = { result?: 'created' | 'existing' | 'full'; error?: string };

export default function ResultScreen() {
  const [saved, setSaved] = useState<Saved | null | undefined>(undefined);
  const [claim, setClaim] = useState<Claim>({});
  const { from, claim: token } = useLocalSearchParams<{ from?: string; claim?: string }>();

  useEffect(() => {
    (async () => {
      // 비회원일 때 "로그인하고 저장"을 누르고 돌아온 경우: 맡겨 둔 결과를 보관함에 저장하고 연다 (다른 브라우저로 돌아와도 됨)
      if (token) {
        // 주소창에 토큰을 남기지 않는다 (한 번 쓰면 무효라 새로고침해도 재사용되지는 않음).
        // 첫 렌더 중에는 라우터가 준비되지 않아 오류가 나므로 응답을 받은 뒤에 지운다
        const forget = () => { try { router.setParams({ claim: undefined }); } catch {} };
        try {
          const r = await claimPendingSave(token).finally(forget);
          await saveLast(r.saved);
          setClaim({ result: r.result });
          setSaved(r.saved);
          track('save', { created: r.result === 'created', afterLogin: true });
          track('result_view', { source: 'login' });
          return;
        } catch (e) {
          setClaim({ error: errorMessage(e instanceof ReadingError ? e.errors[0]?.code : 'SERVER_ERROR') });
        }
      }

      const s = await loadLast();
      setSaved(s);
      if (!s) return;
      track('result_view', { source: from === 'submit' || from === 'archive' ? from : 'recent' });
    })();
  }, []);

  const refresh = useCallback(async (signal: AbortSignal) => {
    if (!saved) return '';
    const reading = await requestReading(saved.profile, saved.options, signal);
    if (!reading.chart.today?.areas) return '';
    const date = reading.chart.today?.date;
    if (!signal.aborted && date === seoulToday()) {
      const next = { ...saved, reading };
      setSaved(next);
      void saveLast(next).catch(() => {});
    }
    return date;
  }, [saved]);
  // 업데이트 전에 저장한 같은 날짜의 결과도 새 점수로 한 번 갱신한다.
  const cached = saved?.reading.chart.today;
  const todayRefreshFailed = useTodayRefresh(cached?.areas ? cached.date : undefined, refresh, !!saved);

  if (saved === undefined) return <View style={st.screen} />;
  if (!saved) {
    return (
      <View style={[st.screen, st.empty]}>
        <Text style={st.h2}>아직 본 사주가 없습니다</Text>
        <ErrorText>{claim.error}</ErrorText>
        <Button label="사주 정보 입력하기" onPress={() => router.replace('/input')} />
      </View>
    );
  }

  return <ResultBody saved={saved} claim={claim} todayRefreshFailed={todayRefreshFailed} />;
}

/** 결과 화면 본문. shared = 공유 링크로 연 남의 결과 (수정 · 저장 · 공유 없음, 내 사주 보기로 유도) */
export function ResultBody({ saved, shared = false, claim = {}, onMatch, todayRefreshFailed = false }: {
  saved: Saved; shared?: boolean; claim?: Claim; onMatch?: () => void; todayRefreshFailed?: boolean;
}) {
  const { chart, report } = saved.reading;
  const [showDetails, setShowDetails] = useState(false);
  const [showChart, setShowChart] = useState(false);
  const [showLuck, setShowLuck] = useState(false);
  const advice = typeof chart.today?.score === 'number'
    ? report.categories.find(c => c.category === 'TODAY')?.sections.find(s => s.section === 'ADVICE')?.items[0]?.text
    : undefined;

  return (
    <ScrollView style={st.screen} contentContainerStyle={[st.column, st.narrow]}>
      <Header saved={saved} shared={shared} />
      <TodayCard chart={chart} advice={advice?.split(/(?<=[.!?])\s/)[0]} refreshFailed={todayRefreshFailed} />
      {!shared && <SaveToArchive saved={saved} claim={claim} />}
      <ResultDisclosure label="상세 풀이" open={showDetails} onToggle={() => setShowDetails(v => !v)}>
        <Interpretation report={report} hideTodayAdvice={!!advice} />
      </ResultDisclosure>
      <ResultDisclosure label="만세력 · 오행 · 십성" open={showChart} onToggle={() => setShowChart(v => !v)}>
        <Summary reading={saved.reading} />
        <ChartTable saved={saved} />
        <OhaengBars chart={chart} />
        <TenGodBar chart={chart} />
      </ResultDisclosure>
      <ResultDisclosure label="대운 · 세운" open={showLuck} onToggle={() => setShowLuck(v => !v)}>
        <Luck chart={chart} />
      </ResultDisclosure>
      <Text style={st.disclaimer}>전통 명리 이론에 기반한 참고용 해석이며, 의학·법률·투자 판단의 근거가 아닙니다.</Text>
      {shared
        ? (
          <>
            {onMatch && <Button label="이 사람과 내 궁합 보기" onPress={onMatch} />}
            <Button variant={onMatch ? 'secondary' : 'primary'} label="내 사주도 보기" onPress={() => router.replace('/')} />
          </>
        )
        : (
          <>
            <Button
              label="다른 사람과 궁합 보기"
              onPress={async () => {
                // 이 사주를 "나" 칸에 넣고 궁합 고르기로
                await saveMatchDraft({ ...(await loadMatchDraft()), a: { profile: saved.profile, options: saved.options } });
                router.push('/match');
              }}
            />
            <Button variant="secondary" label="다른 사주 입력하기" onPress={() => router.push('/input')} />
          </>
        )}
    </ScrollView>
  );
}

export function ResultDisclosure({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={st.disclosureGroup}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={label} onPress={onToggle}
        style={({ pressed }) => [st.card, st.disclosure, pressed && st.pressed]}>
        <Text style={st.sectionTitle}>{label}</Text>
        <Text accessible={false} style={st.meta}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open && children}
    </View>
  );
}

/**
 * 보관함에 저장 (웹). 비회원이면 결과를 서버에 30분 맡기고 Google 로그인 → /result?claim=토큰 으로 돌아와 저장한다.
 * 로그인 도중 브라우저가 바뀌어도(카카오톡 → Chrome) 다시 입력하지 않게 하려는 것 (ResultScreen이 가져온 결과를 claim으로 넘김)
 */
function SaveToArchive({ saved, claim }: { saved: Saved; claim: Claim }) {
  const [showShare, setShowShare] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'created' | 'existing'>(
    claim.result === 'created' ? 'created' : claim.result === 'existing' ? 'existing' : 'idle',
  );
  const [error, setError] = useState<string | undefined>(claim.result === 'full' ? errorMessage('ARCHIVE_FULL') : claim.error);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    fetchMe().then(user => {
      setMe(user);
      if (!user) return;
      // 이미 보관함에 있는 사주면 처음부터 "보관함 보기"로 (방금 저장한 결과 표시는 덮어쓰지 않음)
      listProfiles()
        .then(({ profiles }) => {
          if (profiles.some(p => sameSaju(p, saved.profile))) setStatus(s => (s === 'idle' ? 'existing' : s));
        })
        .catch(() => {});
    });
  }, []);
  const guest = me === null; // 확인 중(undefined)에는 로그인 문구를 먼저 보여 주지 않도록 비회원 판정은 null일 때만

  const codeOf = (e: unknown) => (e instanceof ReadingError ? e.errors[0]?.code : 'SERVER_ERROR');

  // 비회원(또는 세션 만료): 결과를 맡기고 로그인으로
  const loginAndSave = async () => {
    setStatus('saving');
    setError(undefined);
    try {
      const { token } = await createPendingSave(saved.profile, saved.options);
      startGoogleLogin(`/result?claim=${encodeURIComponent(token)}`);
    } catch (e) {
      setError(errorMessage(codeOf(e)));
    }
    setStatus('idle');
  };

  const run = async () => {
    setStatus('saving');
    setError(undefined);
    try {
      const { created } = await saveProfile(saved.profile, saved.options);
      setStatus(created ? 'created' : 'existing');
      track('save', { created, afterLogin: false });
    } catch (e) {
      if (codeOf(e) === 'UNAUTHORIZED') return loginAndSave();
      setStatus('idle');
      setError(errorMessage(codeOf(e)));
    }
  };

  if (Platform.OS !== 'web') return null;
  const done = status === 'created' || status === 'existing';
  return (
    <View style={st.disclosureGroup}>
      <View style={st.toolbar}>
        {me === undefined ? (
          <Button size="sm" variant="secondary" label="보관함" loading loadingLabel="확인 중…" onPress={run} />
        ) : done ? (
          <Button size="sm" variant="secondary" label="보관함 보기" onPress={() => router.push('/archive')} />
        ) : guest ? (
          <Button size="sm" variant="secondary" label="Google 로그인하고 저장" onPress={loginAndSave} loading={status === 'saving'} loadingLabel="로그인으로 이동 중…" />
        ) : (
          <Button size="sm" variant="secondary" label="보관함에 저장" onPress={run} loading={status === 'saving'} loadingLabel="저장 중…" />
        )}
        {me && <Button size="sm" variant="secondary" label={showShare ? '공유 닫기' : '공유'} expanded={showShare} onPress={() => setShowShare(v => !v)} />}
      </View>
      {done && (
        <Text style={st.meta} accessibilityLiveRegion="polite">
          {status === 'created' ? '보관함에 저장했습니다.' : '이미 보관함에 있는 사주입니다.'}
        </Text>
      )}
      <ErrorText>{error}</ErrorText>
      {me && <View style={[st.card, !showShare && st.collapsed]}>
        <ShareLink
          shareText={`${saved.profile.name ? `${saved.profile.name}님의 ` : ''}사주 풀이`}
          caption="링크가 있는 사람은 로그인 없이 볼 수 있어요. 보관함에서 이 사주를 지우면 링크도 사라집니다."
          // 사주 공유 링크는 보관함 사주로 만들므로 아직 저장 전이면 함께 저장된다
          create={async hideBirth => {
            const { profile } = await saveProfile(saved.profile, saved.options);
            const share = await createShare(profile.profileId, hideBirth);
            return { path: `/s/${share.token}`, expiresAt: share.expiresAt };
          }}
        />
        <Text style={st.caption}>다른 사람의 생년월일시는 본인 동의를 받은 뒤 공유해 주세요.</Text>
      </View>}
    </View>
  );
}

/** 공유 링크 카드 (웹, 로그인 후 · 사주와 궁합 공용) */
export function ShareLink({ create: makeLink, shareText, caption, sourceHidesBirth = false }: {
  create: (hideBirth: boolean) => Promise<{ path: string; expiresAt: string }>;
  shareText: string;
  caption: string;
  sourceHidesBirth?: boolean;
}) {
  const [hideBirth, setHideBirth] = useState(true);
  const [link, setLink] = useState<{ url: string; hideBirth: boolean; expiresAt: string }>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'; // 휴대폰 공유 창 (카카오톡 등)
  const expiryLabel = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' })
    .format(link ? new Date(link.expiresAt) : Date.now() + 30 * 86_400_000);

  const create = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const { path, expiresAt } = await makeLink(hideBirth);
      setLink({ url: `${window.location.origin}${path}`, hideBirth, expiresAt });
      setCopied(false);
    } catch (e) {
      setError(errorMessage(e instanceof ReadingError ? e.errors[0]?.code : 'SERVER_ERROR'));
    } finally {
      setBusy(false);
    }
  };

  // 공유 창 · 복사는 링크를 만든 뒤 따로 누르게 한다 (서버 응답을 기다린 뒤에는 브라우저가 공유 창을 막을 수 있음)
  const send = async (channel: 'native' | 'copy') => {
    if (!link) return;
    try {
      if (channel === 'native') {
        await navigator.share({ title: '사주 四柱', text: shareText, url: link.url });
      } else {
        await navigator.clipboard.writeText(link.url);
        setCopied(true);
      }
      track('share', { channel, hideBirth: link.hideBirth });
    } catch (e) {
      // 공유 창을 닫은 경우(AbortError)는 조용히 넘기고, 복사 실패는 직접 복사하도록 안내
      if (channel === 'copy') setError('복사하지 못했어요. 위 주소를 길게 누르거나 드래그해서 복사해 주세요.');
      else if (!(e instanceof DOMException && e.name === 'AbortError')) setError('공유 창을 열지 못했어요. 링크 복사를 이용해 주세요.');
    }
  };

  return (
    <View style={st.shareBox}>
      <View style={st.saveRow}>
        <Text style={[st.itemTitle, st.grow]}>링크 공유</Text>
        <Pressable
          onPress={() => { setHideBirth(h => !h); setLink(undefined); setError(undefined); }}
          disabled={busy} accessibilityState={{ checked: hideBirth, disabled: busy }}
          accessibilityRole="checkbox" accessibilityLabel="생년월일시 가리기" hitSlop={8} style={st.check}
        >
          <View style={[st.box, hideBirth && st.boxOn]}>{hideBirth ? <Text style={st.boxMark}>✓</Text> : null}</View>
          <Text style={st.checkText}>생년월일시 가리기</Text>
        </Pressable>
      </View>
      <Text style={st.caption}>
        {hideBirth ? '받는 사람에게 풀이만 공개되고 생년월일시는 가려져요.'
          : sourceHidesBirth ? '풀이와 내 생년월일시는 공개되고, 상대의 생년월일시는 가려져요.'
          : '받는 사람에게 풀이와 생년월일시가 공개돼요.'}
      </Text>
      <Text style={st.caption}>{link ? '만료일' : '만료 예정일'} {expiryLabel}</Text>
      {link ? (
        <>
          <Text selectable style={st.shareUrl}>{link.url}</Text>
          <View style={st.saveRow}>
            {canShare && <View style={st.grow}><Button size="sm" label="공유하기" onPress={() => send('native')} /></View>}
            <View style={st.grow}>
              <Button size="sm" variant={canShare ? 'secondary' : 'primary'} label={copied ? '복사했어요' : '링크 복사'} onPress={() => send('copy')} />
            </View>
          </View>
        </>
      ) : (
        <Button size="sm" label="공유 링크 만들기" onPress={create} loading={busy} loadingLabel="만드는 중…" />
      )}
      <ErrorText>{error}</ErrorText>
      <Text style={st.caption}>{caption}</Text>
    </View>
  );
}

function Header({ saved, shared }: { saved: Saved; shared: boolean }) {
  const { profile, reading } = saved;
  const { converted, chart } = reading;
  return (
    <View style={st.header}>
      <View style={st.grow}>
        <Text style={st.name}>{profile.name || '이름 없음'} · {profile.gender === 'F' ? '여' : '남'}</Text>
        {converted ? (
          <>
            <Text style={st.meta}>양력 {converted.solarDate.replaceAll('-', '.')} {profile.birthTime ?? '시간 모름'}</Text>
            <Text style={st.meta}>
              음력 {converted.lunar.date.replaceAll('-', '.')}{converted.lunar.isLeapMonth ? ' (윤달)' : ''} · {zodiac(chart.pillars.year.branch)}띠
            </Text>
          </>
        ) : (
          <Text style={st.meta}>생년월일시 비공개 · {zodiac(chart.pillars.year.branch)}띠</Text>
        )}
      </View>
      {!shared && (
        <Pressable onPress={() => router.push('/input?edit=last')} accessibilityRole="button" hitSlop={10}>
          <Text style={st.link}>수정</Text>
        </Pressable>
      )}
    </View>
  );
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

/** 맨 위 오늘의 운세 점수. 보관함에 저장해 둔 옛 결과에는 점수가 없어 그때는 보이지 않는다 */
function TodayCard({ chart, advice, refreshFailed }: { chart: any; advice?: string; refreshFailed: boolean }) {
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

function Summary({ reading }: { reading: Reading }) {
  const { chart, report } = reading;
  const dm = stemInfo(chart.dm.stem);
  const oh = OH[dm.element];
  const headline = report.categories.find(c => c.category === 'PERSONALITY')?.sections.find(s => s.section === 'SUMMARY')?.items[0];
  return (
    <View style={st.card}>
      <View style={st.summaryRow}>
        <View style={[st.bigCell, { backgroundColor: oh.bg, borderColor: oh.border }]}>
          <Text maxFontSizeMultiplier={1.3} style={[st.bigHanja, { color: oh.fg }]}>{dm.hanja}</Text>
        </View>
        <View style={[st.grow, { gap: 4 }]}>
          {headline?.title && <Text style={st.eyebrow}>{chart.dm.nameKo} 일간</Text>}
          <Text style={st.h2}>{headline?.title ?? `${chart.dm.nameKo} 일간`}</Text>
        </View>
      </View>
      <View style={st.chips}>
        <Chip label={LABELS[chart.strength.band]} />
        <Chip label={`${LABELS[chart.gyeok]}격`} />
        {chart.oh.missing.map((e: string) => <Chip key={e} label={`${LABELS[e]} 없음`} />)}
      </View>
    </View>
  );
}

function GanjiCell({ info, label, dayMaster }: { info: ReturnType<typeof stemInfo>; label: string; dayMaster?: boolean }) {
  const oh = OH[info.element];
  const cell = (
    <View
      accessible
      accessibilityLabel={`${label} ${info.ko}, ${LABELS[info.element]}, ${info.yang ? '양' : '음'}${dayMaster ? ', 일간' : ''}`}
      style={[st.cell, { backgroundColor: oh.bg, borderColor: oh.border }]}
    >
      {/* 고정 크기 칸이라 글꼴 확대를 1.3배로 제한 (넘치면 칸 밖으로 겹침) */}
      <Text maxFontSizeMultiplier={1.3} style={[st.cellYinYang, { color: oh.fg }]}>{info.yang ? '+' : '−'}</Text>
      <Text maxFontSizeMultiplier={1.3} style={[st.cellHanja, { color: oh.fg }]}>{info.hanja}</Text>
      <Text maxFontSizeMultiplier={1.3} style={[st.cellKo, { color: oh.fg }]}>{info.ko}</Text>
    </View>
  );
  return dayMaster ? <View style={st.dayMaster}>{cell}</View> : cell;
}

function ChartTable({ saved }: { saved: Saved }) {
  const { chart, notices } = saved.reading;
  const row = (label: string, render: (key: string, column: string) => ReactNode, tall = false) => (
    <View style={[st.tRow, tall && st.tRowTall]}>
      <Text style={st.tLabel}>{label}</Text>
      {COLUMNS.map(([key, column]) => (
        <View key={key} style={st.tCell}>{render(key, column)}</View>
      ))}
    </View>
  );
  const text = (value: string, strong = false) => <Text style={[st.tText, strong && st.bold]}>{value}</Text>;
  const caption = [
    ...notices.map(n => n.text),
    saved.options.jasiMode === 'UNIFIED' ? '자시: 23시에 날짜 변경' : '자시: 야자시·조자시 구분',
  ];

  return (
    <View style={st.card}>
      <Text style={st.sectionTitle}>만세력</Text>
      <View style={st.tRow}>
        <Text style={st.tLabel} />
        {COLUMNS.map(([key, column]) => <Text key={key} style={[st.tCell, st.tHead]}>{column}</Text>)}
      </View>
      {row('십성', key => (key === 'day' ? text('일간', true) : text(LABELS[chart.tenGods[key]?.stem] ?? '')))}
      {row('천간', (key, column) => (chart.pillars[key]
        ? <GanjiCell info={stemInfo(chart.pillars[key].stem)} label={`${column} 천간`} dayMaster={key === 'day'} />
        : <View style={[st.cell, st.cellEmpty]}><Text style={st.cellEmptyText}>시간{'\n'}미상</Text></View>), true)}
      {row('지지', (key, column) => (chart.pillars[key]
        ? <GanjiCell info={branchInfo(chart.pillars[key].branch)} label={`${column} 지지`} />
        : <View style={[st.cell, st.cellEmpty]} />), true)}
      {row('십성', key => text(LABELS[chart.tenGods[key]?.branch] ?? ''))}
      {row('지장간', key => text((chart.hiddenStems[key] ?? []).map((h: string) => LABELS[h]).join('')))}
      {row('12운성', key => text(LABELS[chart.twelveStages[key]] ?? ''))}
      <Text style={st.caption}>{caption.join('\n')}</Text>
    </View>
  );
}

function OhaengBars({ chart }: { chart: any }) {
  return (
    <View style={st.card}>
      <Text style={st.sectionTitle}>오행 분포</Text>
      <View style={{ gap: 10 }}>
        {ELEMENTS.map((e, i) => {
          const ratio: number = chart.oh.ratio[e];
          const count: number = chart.oh.count[e];
          const pct = Math.round(ratio * 100);
          return (
            <View key={e} style={st.barRow} accessible accessibilityLabel={`${LABELS[e]} ${pct}퍼센트, ${count}개`}>
              <Text style={st.barLabel}>{LABELS[e]} <Text style={st.muted}>{ELEMENT_HANJA[i]}</Text></Text>
              <View style={st.track}>
                {ratio > 0 && <View style={[st.fill, { width: `${ratio * 100}%`, backgroundColor: OH[e].bg, borderColor: OH[e].border }]} />}
              </View>
              <Text style={st.barValue}>{pct}% · {count}</Text>
              <View style={st.barChip}>{count === 0 ? <Chip label="없음" /> : ratio >= 0.35 ? <Chip label="많음" /> : null}</View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function TenGodBar({ chart }: { chart: any }) {
  const group = chart.ss.group as Record<string, number>;
  return (
    <View style={st.card}>
      <Text style={st.sectionTitle}>십성 분포</Text>
      <View style={st.stack} accessible accessibilityLabel={GROUPS.map(g => `${LABELS[g]} ${group[g]}`).join(', ')}>
        {GROUPS.map((g, i) => (group[g] > 0 ? <View key={g} style={{ flex: group[g], backgroundColor: GROUP_TINTS[i] }} /> : null))}
      </View>
      <View style={st.legend}>
        {GROUPS.map((g, i) => (
          <View key={g} style={st.legendItem}>
            <View style={[st.swatch, { backgroundColor: GROUP_TINTS[i] }]} />
            <Text style={st.meta}>{LABELS[g]} {group[g]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Interpretation({ report, hideTodayAdvice = false, hideMatchSummary = false }: {
  report: Reading['report']; hideTodayAdvice?: boolean; hideMatchSummary?: boolean;
}) {
  const [tab, setTab] = useState(report.categories[0].category);
  const category = report.categories.find(c => c.category === tab)!;
  return (
    <View style={st.card}>
      <ScrollRow label="운세 탭" step={200} title={<Text style={st.sectionTitle}>풀이</Text>}>
        {report.categories.map(c => {
          const on = c.category === tab;
          return (
            <Pressable key={c.category} onPress={() => { setTab(c.category); track('tab_view', { category: c.category }); }} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.tab, on && st.tabOn]}>
              <Text style={[st.tabText, on && st.tabTextOn]}>{c.title}</Text>
            </Pressable>
          );
        })}
      </ScrollRow>
      {category.sections.filter(section =>
        !(hideTodayAdvice && tab === 'TODAY' && section.section === 'ADVICE')
        && !(hideMatchSummary && tab === 'MATCH_TOTAL' && section.section === 'SUMMARY'),
      ).map(section => (
        <View key={section.section} style={[st.section, section.section === 'ADVICE' && st.advice]}>
          {section.section !== 'SUMMARY' && <Text style={st.eyebrow}>{section.title}</Text>}
          {section.items.map((item, i) => (
            <View key={i} style={{ gap: 4 }}>
              {(section.section === 'SUMMARY' || item.title !== section.title) && (
                <Text style={section.section === 'SUMMARY' ? st.h3 : st.itemTitle}>{item.title}</Text>
              )}
              <Text style={st.body}>{item.text}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const MiniCell = ({ info }: { info: ReturnType<typeof stemInfo> }) => (
  <View style={[st.mini, { backgroundColor: OH[info.element].bg, borderColor: OH[info.element].border }]}>
    <Text maxFontSizeMultiplier={1.3} style={[st.miniText, { color: OH[info.element].fg }]}>{info.hanja}</Text>
  </View>
);

/**
 * 가로로 넘기는 줄. 웹에서는 마우스 휠로 가로 스크롤이 되지 않아 끝이 잘린 것처럼 보이므로
 * 스크롤바를 보이고, 제목 옆에 이전 · 다음 버튼을 둔다
 */
function ScrollRow({ title, label, step, initialX = 0, children }: {
  title: ReactNode;
  label: string;
  step: number;
  initialX?: number;
  children: ReactNode;
}) {
  const ref = useRef<ScrollView>(null);
  const offset = useRef(0);
  const size = useRef({ content: 0, view: 0 });
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = () => {
    const { content, view } = size.current;
    setEdge({ start: offset.current <= 1, end: content <= offset.current + view + 1 });
  };
  const move = (direction: 1 | -1) => ref.current?.scrollTo({ x: Math.max(0, offset.current + direction * step), animated: true });
  const arrow = (direction: 1 | -1) => {
    const disabled = direction < 0 ? edge.start : edge.end;
    return (
      <Pressable
        onPress={() => move(direction)} disabled={disabled} hitSlop={6}
        accessibilityRole="button" accessibilityLabel={`${label} ${direction < 0 ? '이전' : '다음'}`} accessibilityState={{ disabled }}
        style={({ pressed }) => [st.arrow, disabled && st.arrowDisabled, pressed && st.pressed]}
      >
        <Text style={st.arrowText}>{direction < 0 ? '‹' : '›'}</Text>
      </Pressable>
    );
  };

  return (
    <View style={st.scrollRow}>
      <View style={st.rowHead}>
        <View style={st.grow}>{title}</View>
        {arrow(-1)}
        {arrow(1)}
      </View>
      <ScrollView
        ref={ref} horizontal showsHorizontalScrollIndicator={Platform.OS === 'web'} scrollEventThrottle={32}
        contentContainerStyle={[st.luckRow, Platform.OS === 'web' && st.scrollbarRoom]}
        onScroll={e => { offset.current = e.nativeEvent.contentOffset.x; measure(); }}
        onLayout={e => { size.current.view = e.nativeEvent.layout.width; measure(); }}
        onContentSizeChange={width => {
          const first = size.current.content === 0;
          size.current.content = width;
          if (first && initialX > 0) ref.current?.scrollTo({ x: initialX, animated: false });
          measure();
        }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

function Luck({ chart }: { chart: any }) {
  const daewoon = chart.daewoon;
  const current: number = daewoon.current?.order ?? 0;
  return (
    <View style={st.card}>
      <ScrollRow
        label="대운" step={2 * (LUCK_CARD_W + 8)} initialX={current > 1 ? (current - 2) * (LUCK_CARD_W + 8) : 0}
        title={<Text style={st.sectionTitle}>대운 <Text style={st.meta}>대운수 {daewoon.number} · {LABELS[daewoon.direction]}</Text></Text>}
      >
        {daewoon.list.map((d: any, i: number) => {
          const on = d.order === current;
          const age = daewoon.number + 10 * i;
          return (
            <View key={d.order} style={[st.luckCard, on && st.luckCardOn]} accessible accessibilityLabel={`${age}세부터 ${d.ganjiKo} 대운${on ? ', 지금' : ''}`}>
              <Text style={[st.nowTag, !on && st.hidden]}>지금</Text>
              <View style={st.miniPair}>
                <MiniCell info={stemInfo(d.stem)} />
                <MiniCell info={branchInfo(d.branch)} />
              </View>
              <Text style={st.luckAge}>{age}세</Text>
              <Text style={st.meta}>{new Date(d.startAt).getFullYear()}년~</Text>
              <Text style={st.meta}>{LABELS[d.stemGroup]}·{LABELS[d.branchGroup]}</Text>
            </View>
          );
        })}
      </ScrollRow>
      <ScrollRow label="세운" step={3 * 72} title={<Text style={st.sectionTitle}>세운</Text>}>
        {chart.seun.list.map((y: any) => (
          <View key={y.year} style={[st.seun, y.year === chart.seun.year && st.luckCardOn]} accessible accessibilityLabel={`${y.year}년 ${y.ganjiKo}`}>
            <Text style={st.meta}>{y.year}</Text>
            <Text style={st.seunGanji}>{y.ganjiKo}</Text>
          </View>
        ))}
      </ScrollRow>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  grow: { flex: 1 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  // 궁합 점수(40)보다 작게: 여기서는 화면의 주인공이 아니라 글의 머리말
  todayScore: { fontSize: 32, lineHeight: 38, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  todayUnit: { fontSize: 15, fontWeight: '600', color: C.ink2 },
  bold: { fontWeight: '700' },
  hidden: { opacity: 0 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  column: { padding: 20, gap: 16, paddingBottom: 48 },
  narrow: { width: '100%', maxWidth: 800, alignSelf: 'center' },
  card: { backgroundColor: C.surface, borderRadius: 12, padding: 16, gap: 12, borderWidth: 1, borderColor: C.rule },
  todayCard: { backgroundColor: '#FAF8F2', borderColor: '#DCD2BD' },
  areaRow: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: '#DCD2BD', paddingTop: 10, rowGap: 8 },
  area: { flexGrow: 1, flexBasis: 40, alignItems: 'center', gap: 2 },
  areaValue: { color: C.ink, fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  todayAdvice: { borderTopWidth: 1, borderTopColor: '#DCD2BD', paddingTop: 10, gap: 4 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  disclosureGroup: { gap: 8 },
  disclosure: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  collapsed: { display: 'none' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 4 },
  name: { fontSize: 20, fontWeight: '700', color: C.ink },
  meta: { fontSize: 13, color: C.ink2, lineHeight: 19, fontVariant: ['tabular-nums'] },
  muted: { color: C.ink3, fontWeight: '400' },
  link: { fontSize: 15, color: C.ink, textDecorationLine: 'underline', paddingTop: 4 },
  eyebrow: { fontSize: 12, color: C.ink2, letterSpacing: 0.6, fontWeight: '600' },
  h2: { fontSize: 20, fontWeight: '700', color: C.ink, lineHeight: 28 },
  h3: { fontSize: 17, fontWeight: '700', color: C.ink, lineHeight: 25 },
  itemTitle: { fontSize: 15, fontWeight: '600', color: C.ink },
  body: { fontSize: 15, color: C.ink, lineHeight: 25 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  caption: { fontSize: 12, color: C.ink2, lineHeight: 18 },
  disclaimer: { fontSize: 12, color: C.ink3, lineHeight: 18, textAlign: 'center', paddingHorizontal: 12 },

  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shareBox: { gap: 10, borderTopWidth: 1, borderTopColor: C.ruleSoft, paddingTop: 12 },
  shareUrl: { fontSize: 13, color: C.ink, backgroundColor: C.tint, borderRadius: 8, padding: 10, fontVariant: ['tabular-nums'] },
  check: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  box: { width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: C.ink2, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.ink, borderColor: C.ink },
  boxMark: { color: C.surface, fontSize: 13, lineHeight: 15, fontWeight: '700' },
  checkText: { fontSize: 14, color: C.ink },
  bigCell: { width: 64, height: 64, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bigHanja: { fontSize: 34, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

  tRow: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  tRowTall: { minHeight: 70 },
  tLabel: { width: 48, fontSize: 12, color: C.ink2 },
  tCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  tHead: { textAlign: 'center', fontSize: 13, fontWeight: '600', color: C.ink },
  tText: { fontSize: 13, color: C.ink, textAlign: 'center' },
  cell: { width: '100%', maxWidth: 56, height: 56, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dayMaster: { width: '100%', maxWidth: 64, borderWidth: 2, borderColor: C.ink, borderRadius: 10, padding: 2 },
  cellYinYang: { position: 'absolute', top: 2, right: 5, fontSize: 10, fontWeight: '700' },
  cellHanja: { fontSize: 24, lineHeight: 28, fontWeight: '600' },
  cellKo: { fontSize: 11, lineHeight: 13 },
  cellEmpty: { borderStyle: 'dashed', borderColor: C.ink3, backgroundColor: C.surface },
  cellEmptyText: { fontSize: 11, color: C.ink2, textAlign: 'center' },

  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 36, fontSize: 14, fontWeight: '600', color: C.ink },
  track: { flex: 1, height: 14, borderRadius: 4, backgroundColor: C.ruleSoft, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, borderWidth: 1 },
  barValue: { width: 64, fontSize: 13, color: C.ink, textAlign: 'right', fontVariant: ['tabular-nums'] },
  barChip: { width: 48, alignItems: 'flex-start' },

  stack: { flexDirection: 'row', height: 16, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: C.rule },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2, borderWidth: 1, borderColor: C.rule },

  tab: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 999, backgroundColor: C.tint },
  tabOn: { backgroundColor: C.ink },
  tabText: { fontSize: 14, color: C.ink2, fontWeight: '500' },
  tabTextOn: { color: C.surface, fontWeight: '600' },
  section: { gap: 12 },
  advice: { backgroundColor: C.tint, borderRadius: 10, padding: 14 },

  luckRow: { gap: 8 },
  scrollRow: { gap: 8 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: C.rule, backgroundColor: C.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.35 },
  arrowText: { fontSize: 20, lineHeight: 22, fontWeight: '600', color: C.ink },
  pressed: { opacity: 0.7 },
  scrollbarRoom: { paddingBottom: 10 }, // 웹 가로 스크롤바가 카드 테두리를 가리지 않게
  luckCard: { width: LUCK_CARD_W, alignItems: 'center', gap: 3, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: C.ruleSoft },
  luckCardOn: { borderWidth: 2, borderColor: C.ink },
  nowTag: { fontSize: 11, fontWeight: '700', color: C.ink },
  miniPair: { flexDirection: 'row', gap: 3 },
  mini: { width: 28, height: 28, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  miniText: { fontSize: 15, fontWeight: '600' },
  luckAge: { fontSize: 14, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  seun: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.ruleSoft },
  seunGanji: { fontSize: 15, fontWeight: '600', color: C.ink },
});
