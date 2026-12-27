export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

const seoulFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul', hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
});

/** instant의 Asia/Seoul UTC 오프셋(ms). tzdata 이력(LMT, +8:30 시기, 서머타임) 포함 */
export function seoulOffset(utc: number): number {
  const p: Record<string, string> = {};
  for (const { type, value } of seoulFmt.formatToParts(new Date(utc))) p[type] = value;
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return wall - Math.floor(utc / 1000) * 1000;
}

/** 서울 벽시계 → UTC. 서머타임 시작으로 없는 시각은 null, 두 번 있는 시각은 표준시로 해석 */
export function seoulWallToUtc(wall: number): number | null {
  // 후보 오프셋(+8:27 ~ +10:00)이 모두 이 4시간 창 안에 있으므로 창 양끝의 오프셋만 보면 된다
  const candidates = new Set([seoulOffset(wall - 11 * HOUR), seoulOffset(wall - 7 * HOUR)]);
  const valid = [...candidates].filter(o => seoulOffset(wall - o) === o);
  return valid.length ? wall - Math.min(...valid) : null;
}

/** 서머타임 여부: 같은 해 1월보다 정확히 1시간 빠르면 서머타임 (1954·1961 표준시 변경은 30분이라 제외됨) */
export function isSeoulDst(utc: number): boolean {
  const year = new Date(utc + seoulOffset(utc)).getUTCFullYear();
  return seoulOffset(utc) - seoulOffset(Date.UTC(year, 0, 15)) === HOUR;
}

export function correctedWall(utc: number, longitude: number, enabled: boolean) {
  return utc + (enabled ? longitude * 4 * MIN : seoulOffset(utc) - (isSeoulDst(utc) ? HOUR : 0));
}

export function correctionAt(wall: number, longitude: number, enabled: boolean) {
  const utc = seoulWallToUtc(wall);
  return utc === null ? null : (correctedWall(utc, longitude, enabled) - wall) / MIN;
}

export const hourIndex = (minutes: number) => Math.floor((minutes + 60 + 1440) / 120) % 12;

const clock = (m: number) => new Date(m * MIN).toISOString().slice(11, 16);

// 전환일에는 존재하지 않는 분을 건너뛰고, 중복 시각은 서버와 같은 표준시를 쓴다.
export function birthSlots(day: number, longitude: number, enabled: boolean) {
  const stable = seoulOffset(day - 12 * HOUR) === seoulOffset(day + 18 * HOUR);
  const offset = correctionAt(day + 12 * HOUR, longitude, enabled)!;
  const groups = Array.from({ length: 12 }, () => [] as number[]);
  for (let m = 0; m < 1440; m++) {
    const shift = stable ? offset : correctionAt(day + m * MIN, longitude, enabled);
    if (shift === null) continue;
    groups[hourIndex(m + shift)].push(m);
  }
  return groups.map(minutes => {
    const ranges: string[] = [];
    const pivot = minutes.findIndex(m => m >= 720);
    if (minutes[0] === 0 && minutes.at(-1) === 1439) minutes.push(...minutes.splice(0, pivot));
    for (let i = 0; i < minutes.length; i++) {
      const start = minutes[i];
      while (minutes[i + 1] === (minutes[i] + 1) % 1440) i++;
      ranges.push(clock(start) + '–' + clock(minutes[i]));
    }
    return { range: ranges.join(' / '), center: clock(minutes[Math.floor(minutes.length / 2)]) };
  });
}
