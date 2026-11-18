import { t, type MessageKey } from '@/i18n';
import type { ImageSourcePropType } from 'react-native';

// 아이콘 PNG는 여백이 커서, 실제로 그려진 부분(ink)의 위치와 크기를 픽셀 단위로 적어 둔다(알파 128 기준).
export const STAGE_IMAGE_PX = 1254;

export type Stage = {
  label: string;
  source: ImageSourcePropType;
  ink: { left: number; top: number; width: number; height: number };
};

const HUMAN: Stage = {
  get label() {
    return t('stage.0');
  },
  source: require('../../../assets/icons/stage-1-human.png'),
  ink: { left: 339, top: 65, width: 657, height: 1109 },
};

// 이스터에그: 한 달을 한 번도 빠짐없이 지키면 현대인보다 윗단계로 성장한다(사용자 요청, 이름 "알파메일").
// 실패 횟수로 정해지는 단계가 아니라서 번호는 -1(STAGES 밖)이다. 그림은 scripts/make-alpha-icon.mjs가 현대인 실루엣에서 만든다.
export const ALPHA_STAGE = -1;
const ALPHA: Stage = {
  get label() {
    return t('stage.alpha');
  },
  source: require('../../../assets/icons/stage-0-alpha.png'),
  ink: { left: 292, top: 46, width: 668, height: 1182 },
};

// 0 = 현대인 ... 3 = 원인(서 있는 유인원 그림) ... 4 = 유인원(마지막) (이번 달 실패 횟수와 같다)
export const STAGES: readonly Stage[] = [
  HUMAN,
  {
    get label() {
      return t('stage.1');
    },
    source: require('../../../assets/icons/stage-2-hunter.png'),
    ink: { left: 328, top: 71, width: 645, height: 1103 },
  },
  {
    get label() {
      return t('stage.2');
    },
    source: require('../../../assets/icons/stage-3-hominid.png'),
    ink: { left: 332, top: 170, width: 636, height: 929 },
  },
  {
    get label() {
      return t('stage.3');
    },
    source: require('../../../assets/icons/stage-4-ape.png'),
    ink: { left: 281, top: 197, width: 702, height: 862 },
  },
  {
    get label() {
      return t('stage.4');
    },
    source: require('../../../assets/icons/stage-5-crouching-ape.png'),
    ink: { left: 282, top: 328, width: 691, height: 650 },
  },
];

// 단계 그림의 보이는 높이(pt). 현대인이 가장 크고 갈수록 작아져서 퇴화 과정으로 읽힌다(사용자 요청, Estimate).
// 달력 위 단계 줄과 달력의 못 지킨 날 그림이 같은 크기를 쓴다. 알파메일(이스터에그)은 현대인보다 크다.
export const STAGE_ICON_HEIGHT: Record<number, number> = { [ALPHA_STAGE]: 46, 0: 40, 1: 34, 2: 28, 3: 22, 4: 16 };

export const stageAt = (index: number): Stage => (index === ALPHA_STAGE ? ALPHA : (STAGES[index] ?? HUMAN));

// 그려진 부분의 세로가 inkHeight(pt)가 되게 하는 이미지 한 변의 길이
export const imageSizeForInkHeight = (index: number, inkHeight: number) =>
  (inkHeight * STAGE_IMAGE_PX) / stageAt(index).ink.height;

// 그려진 부분의 가로가 inkWidth(pt)가 되게 하는 이미지 한 변의 길이
export const imageSizeForInkWidth = (index: number, inkWidth: number) =>
  (inkWidth * STAGE_IMAGE_PX) / stageAt(index).ink.width;

// 달력의 단계 그림을 누르면 보여 주는 설명(사용자 요청, 문구는 임의로 지은 것).
// 문구는 i18n의 stage.desc.0~4, stage.desc.alpha

// 단계 설명(알파메일 포함)
export const stageDescription = (index: number) =>
  index === ALPHA_STAGE ? t('stage.desc.alpha') : index >= 0 && index < STAGES.length ? t(`stage.desc.${index}` as MessageKey) : '';

// 그 단계가 되는 조건 안내
export const stageCondition = (index: number) =>
  index === ALPHA_STAGE ? t('stage.cond.alpha') : t('stage.cond.n', { n: index });

// 단계 이름 앞 번호 안내: 알파메일은 숨겨진 단계라 번호 대신 "이스터에그"
export const stageOrdinal = (index: number) => (index === ALPHA_STAGE ? t('stage.ordinal.alpha') : t('stage.ordinal', { n: index + 1 }));
