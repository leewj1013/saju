import { STEMS, STEM_KO, BRANCHES, BRANCH_KO, ELEMENTS, ELEMENT_KO } from '../engine/tables.ts';

// 엔진 코드 → 한글 (템플릿 |ko 필터). 12운성의 병·사·묘는 천간·지지 표기와 같은 글자라 겹쳐도 된다
export const LABELS: Record<string, string> = {
  ...Object.fromEntries(STEMS.map((s, i) => [s, STEM_KO[i]])),
  ...Object.fromEntries(BRANCHES.map((b, i) => [b, BRANCH_KO[i]])),
  ...Object.fromEntries(ELEMENTS.map((e, i) => [e, ELEMENT_KO[i]])),
  BIGYEON: '비견', GEOBJAE: '겁재', SIKSIN: '식신', SANGGWAN: '상관', PYEONJAE: '편재',
  JEONGJAE: '정재', PYEONGWAN: '편관', JEONGGWAN: '정관', PYEONIN: '편인', JEONGIN: '정인',
  BIGEOP: '비겁', SIKSANG: '식상', JAESEONG: '재성', GWANSEONG: '관성', INSEONG: '인성',
  JANGSAENG: '장생', MOKYOK: '목욕', GWANDAE: '관대', GEONROK: '건록', JEWANG: '제왕', SOE: '쇠',
  JEOL: '절', TAE: '태', YANG: '양', YANGIN: '양인',
  VERY_WEAK: '극신약', WEAK: '신약', BALANCED: '중화', STRONG: '신강', VERY_STRONG: '극신강',
  FORWARD: '순행', BACKWARD: '역행', M: '남성', F: '여성',
  PARTNER: '연인', FAMILY: '가족', FRIEND: '친구 · 동료',
  TODAY_GREAT: '기운이 잘 따르는 날', TODAY_GOOD: '흐름이 좋은 날', TODAY_FAIR: '무난한 하루', TODAY_CARE: '한 박자 쉬어 갈 날',
  EXCELLENT: '아주 잘 맞는 사이', GOOD: '서로 채워 주는 사이', FAIR: '맞춰 갈수록 편안해지는 사이', EFFORT: '차이를 알면 단단해지는 사이',
};
