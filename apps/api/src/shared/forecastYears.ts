/** 서울 날짜(YYYY-MM-DD) 기준의 조회 정책. 세운·월운의 절기 경계와는 별개다. */
export function forecastYears(date: string) {
  const current = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const years = [current];
  if (month <= 2) years.push(current - 1);
  if (month >= 10) years.push(current + 1);
  return { current, month, years, defaultYear: month === 12 ? current + 1 : current };
}
