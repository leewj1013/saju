export type SajuInput = {
  gender: 'M' | 'F';
  calendar: 'SOLAR' | 'LUNAR';
  isLeapMonth?: boolean;
  birthDate: string;          // YYYY-MM-DD (calendar 기준)
  birthTime: string | null;   // HH:mm, null = 시간 모름
  regionCode?: string;        // 기본 '11' 서울
};
export type SajuOptions = { jasiMode: 'UNIFIED' | 'SPLIT'; longitudeCorrection: boolean };
export type Profile = Required<SajuInput> & { name: string };
export type Chart = ReturnType<typeof import('../engine/index.ts').calculate>['chart'];
export const DEFAULT_OPTIONS: SajuOptions = { jasiMode: 'UNIFIED', longitudeCorrection: true };
