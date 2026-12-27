// 현재 제품 기준. 외부 감수 후 변경 시 버전과 경계 테스트를 함께 갱신한다.
export const strengthBand = (score: number) =>
  score <= 24 ? 'VERY_WEAK' : score <= 44 ? 'WEAK' : score <= 55 ? 'BALANCED' : score <= 74 ? 'STRONG' : 'VERY_STRONG';

export const daewoonNumber = (startAgeExact: number) => Math.max(1, Math.round(startAgeExact));
