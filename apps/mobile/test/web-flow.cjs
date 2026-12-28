// 저장소 루트에서 node apps/mobile/test/web-flow.cjs 실행. Playwright와 Expo 웹 출력 필요.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

async function run() {
  const { buildServer } = await import('../../api/src/server.ts');
  const { loadRuleSet } = await import('../../api/src/rules/authoring.ts');
  let now;
  const app = buildServer({
    now: () => now,
    ruleSet: loadRuleSet(path.resolve(__dirname, '../../api/content'), 'test').ruleSet,
    webRoot: path.resolve(__dirname, '..', process.env.WEB_DIST || 'dist'),
    rateLimitPerMin: Infinity,
  });
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
  try {
    for (const width of [320, 375, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 820 }, timezoneId: width === 768 ? 'America/New_York' : 'Asia/Seoul' });
      now = Date.parse('2026-12-28T12:00:00+09:00');
      await page.clock.setFixedTime(now);
      page.setDefaultTimeout(6000);
      const errors = [];
      let failForecastOnce = true;
      page.on('pageerror', e => errors.push(e.message));
      // 실제 앱의 라우팅·계산·해석을 사용하고 외부 계정과 운영 DB는 연결하지 않는다.
      await page.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.hostname !== 'localhost') return route.abort();
        if (['/v1/forecast','/v1/calendar'].includes(url.pathname)) {
          if (url.search || request.method() !== 'POST' || 'name' in request.postDataJSON().profile) errors.push('unnecessary profile data');
          if (url.pathname === '/v1/forecast' && failForecastOnce) {
            failForecastOnce = false;
            return route.abort();
          }
        }
        const res = await app.inject({
          url: url.pathname + url.search, method: request.method(),
          headers: request.headers(), payload: request.postData() ?? undefined,
        });
        await route.fulfill({
          status: res.statusCode, body: res.rawPayload,
          headers: Object.fromEntries(Object.entries(res.headers).map(([k,v]) => [k, String(v)])),
        });
      });
      const item = (name, role = 'button') => page.getByRole(role, { name, exact: true });
      const click = (name, role) => item(name, role).click();
      const check = async name => {
        await page.waitForTimeout(400);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
        if (process.env.QA_SHOTS) await page.screenshot({ path: path.join(process.env.QA_SHOTS, name + width + '.jpg') });
      };
      await page.goto('http://localhost/');
      await item('만세력').waitFor();
      await check('home');
      await click('만세력');
      await page.getByLabel('생년월일 8자리').fill('19880701');
      await click('시간대 선택');
      await page.getByText('12:33–14:32').click();
      await click('남', 'radio');
      await check('input');
      await click('만세력 보기');
      await click('확인하고 보기');
      await page.getByText('시주', { exact: true }).waitFor();
      await check('chart');
      await click('대운', 'radio');
      await page.getByText('세운', { exact: true }).first().waitFor();
      await click('오늘', 'radio');
      await page.getByText('오늘 해볼 일', { exact: true }).first().waitFor();
      await check('today');
      await click('홈으로');
      await page.getByText('최근 본 사주', { exact: true }).waitFor();
      await click('정통사주');
      await click('재물운', 'tab');
      await check('detail');
      await click('홈으로');
      await click('운세 캘린더');
      await item('즐겨찾기 추가').waitFor();
      await check('calendar');
      await click('다음 달');
      await click('재물', 'tab');
      const cell = page.getByRole('button', { name: /-15 재물 [0-9]+점/ });
      await cell.click();
      const selectedDate = (await cell.getAttribute('aria-label')).slice(0,10);
      await click('즐겨찾기 추가');
      await item('즐겨찾기 해제').waitFor();
      await page.getByLabel('운세 일기').fill('달력 테스트 기록');
      await click('일기 저장');
      await page.getByText('일기를 저장했습니다.').waitFor();
      await check('journal');
      await page.getByText('재물 추이').scrollIntoViewIfNeeded();
      await check('trend');
      await page.getByText(/최고점 날짜 보기/).click();
      await page.getByText('종합 점수의 근거', { exact: true }).waitFor();
      await click('홈으로');
      await click('다가오는 관심일');
      await item('즐겨찾기 해제').waitFor();
      assert.equal(await page.getByLabel('운세 일기').inputValue(), '달력 테스트 기록');
      await click('오늘');
      await click('내 기록 1');
      await click(selectedDate + ' 기록 열기');
      await click('일기 삭제');
      await click('삭제 확인');
      await page.getByText('일기를 삭제했습니다.').waitFor();
      await click('즐겨찾기 해제');
      await item('내 기록 0').waitFor();
      await click('홈으로');
      await click('운세 캘린더');
      await click('2026년 12월 운세 보기');
      await page.getByText('운세를 불러오지 못했어요. 연결을 확인해 주세요.').waitFor();
      await click('다시 시도');
      await page.getByText(/2026년 12월.*대설부터/).waitFor();
      await click('홈으로');
      await click('신년운세');
      const nextYear = 2027;
      await page.getByText(new RegExp(nextYear + '년.*입춘 기준')).waitFor();
      await click('내 사주와 풀이 근거 보기');
      await page.getByText(/월지 가중치 적용/).waitFor();
      await click('풀이 근거 접기');
      await page.getByText('지난해와 달라진 점', { exact:true }).waitFor();
      assert.equal(await page.getByRole('button', {name:/월 상세 보기$/}).count(),12);
      await check('annual');
      await click('연도별 점수 비교');
      await click('재물 연도 비교');
      await check('comparison');
      await click('2026년 2월 재물 최고점 날짜 보기');
      await page.getByText('2026년 2월',{exact:true}).waitFor();
      await page.getByRole('tab',{name:'재물',selected:true}).waitFor();
      await page.getByText(/^재물 [0-9]+점$/).first().waitFor();
      await click('보던 운세로 돌아가기');
      await item('2026년 2월 재물 최고점 날짜 보기').waitFor();
      await click('비교 접기');
      await click('2월 상세 보기');
      await page.getByText(/2월.*입춘부터/).waitFor();
      await page.getByText('대운과 세운으로 본 이달', { exact: true }).waitFor();
      await click('내 사주와 풀이 근거 보기');
      await page.getByText(/지지 정기/).waitFor();
      await check('monthly');
      const peak = page.getByRole('button', { name:/^2월 \d+일 · 최고점 날짜 보기$/ });
      const dateLabel = (await peak.innerText()).split(' · ')[0];
      await peak.click();
      await page.getByText('2027년 2월', {exact:true}).waitFor();
      await page.getByText(new RegExp('^' + dateLabel + ' · ..일$')).waitFor();
      await click('보던 운세로 돌아가기');
      await page.getByText(/2월.*입춘부터/).waitFor();
      await click('직업운 최고점 날짜 보기');
      await page.getByText(/^직업 [0-9]+점$/).first().waitFor();
      await click('보던 운세로 돌아가기');
      await click('분야별 운세');
      for (const topic of ['재물운','애정운','결혼운','직업운','사업운','친구·대인관계','건강운','학업·시험운','가족운','이동·변동운']) {
        await click(topic);
        await page.getByText(nextYear + '년 ' + topic, { exact: true }).waitFor();
        if (topic === '직업운') {
          await click('프리랜서');
          await page.getByText(/착수 전 납품 범위/).waitFor();
          await page.getByRole('button',{name:/^\d+월 직업운 최고점 날짜 보기$/}).click();
          await page.getByText(/^직업 [0-9]+점$/).first().waitFor();
          await click('보던 운세로 돌아가기');
          await page.getByText(/착수 전 납품 범위/).waitFor();
        }
      }
      await check('areas');
      await click('토정비결');
      await page.getByText('음력 1월 · 첫 방향', {exact:true}).waitFor();
      await page.getByText(/양력 2027-02-07 ~ 2027-03-07/).waitFor();
      await click('음력 1월 캘린더 보기');
      await page.getByText(/^2월 7일 · ..일$/).waitFor();
      await click('보던 운세로 돌아가기');
      await click('음력 12월 풀이');
      await page.getByText('음력 12월 · 이어 갈 것', {exact:true}).waitFor();
      await page.getByText(/내년에는 어디에 써 볼까요/).waitFor();
      await click('2026년');
      await page.getByText(/2026년 토정비결/).waitFor();
      await page.getByText('음력 11월 · 갈무리', {exact:true}).waitFor();
      await click('2027년');
      await page.getByText('음력 1월 · 첫 방향', {exact:true}).waitFor();
      await click('괘 계산 근거 보기');
      await page.getByText(/상괘.*세는나이/).waitFor();
      await check('tojeong');
      await click('신년운세');
      await click('2026년');
      await page.getByText(/2026년.*입춘 기준/).waitFor();
      const resume = async date => {
        now = Date.parse(date + 'T00:00:00+09:00');
        await page.clock.setFixedTime(now);
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      };
      await resume('2027-01-01');
      await page.getByText(/2027년.*입춘 기준/).waitFor();
      await click('2026년 돌아보기');
      await page.getByText(/2026년.*입춘 기준/).waitFor();
      await resume('2027-03-01');
      await page.getByText('2027년 올해의 운세', {exact:true}).waitFor();
      await page.getByText(/2027년.*입춘 기준/).waitFor();
      assert.equal(await item('2026년 돌아보기').count(), 0);
      await click('홈으로');
      await click('궁합');
      await click('상대 선택');
      await page.getByText('+ 새로 입력하기').click();
      await page.getByLabel('생년월일 8자리').fill('19921010');
      await click('태어난 시간 모름', 'checkbox');
      await click('여', 'radio');
      await click('궁합에 넣기');
      await click('이 사람으로 고르기');
      await click('궁합 보기');
      await page.getByText('연인 궁합', { exact: true }).waitFor();
      await check('match');
      await click('홈으로');
      await click('보관함');
      await page.getByText(/궁합 +· +나/).click();
      await page.getByText('연인 궁합', { exact: true }).waitFor();
      await click('홈으로');
      await click('계정 설정');
      await click('기기 기록 삭제');
      await click('확인');
      await page.getByText('기기 기록을 삭제했습니다.').waitFor();
      await click('홈으로');
      await click('오늘 운세 보기');
      await page.getByLabel('생년월일 8자리').waitFor();
      assert.deepEqual(errors, []);
      console.log('PASS', width);
      await page.close();
    }
  } finally {
    await browser.close();
    await app.close();
  }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
