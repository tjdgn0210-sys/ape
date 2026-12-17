// 계획표 카드(CurrentCard)의 크기·연출 상수와 글자. 값은 모두 Estimate이거나 디자인 값이다.
import { t } from '@/i18n';
import { Platform } from 'react-native';

export const APE_WIDTH = 20; // 유인원 그림 폭(높이 약 19pt). "남은 시간" 글자(바 위 약 23pt)를 가리지 않는 크기
export const APE_HEIGHT = APE_WIDTH * (700 / 740);

// 계획을 시작할 때: 유인원이 카드 위쪽에서 떨어져 진행 바에 꽂히고(살짝 튕김), 카드가 쿵 하고 눌린다.
export const DROP_FROM = -200; // 카드 안쪽 위 끝보다 위(카드가 잘라 준다)
export const DROP_DELAY_MS = 350; // 화면이 옆으로 넘어오는 동안은 기다린다
export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// 시작할 때 벽(카드)을 뚫고 나온 사람이 유인원을 걷어차고, 이후 남은 시간 바 위를 걷는다(사용자 요청).
export const HUMAN_HEIGHT = 30; // 바 위에서 걷는 사람 키(pt). 글자(남은 시간)를 덜 가리게 작게
export const EMERGE_SCALE = 2.4; // 벽을 뚫고 나올 때는 앞에 있어서 크게 보인다
export const FLY_SPEED = 300; // 슈퍼맨처럼 날아가는 속도(pt/초)
export const HOLD_LIMIT_MS = 6000; // 누른 뒤 이만큼 지나도 걷어차는 순간이 안 오면 실제 상태(시작한 카드)를 보여 준다
export const HIP_OFF = 0.427; // 사람 그림에서 엉덩이가 바닥(발)에서 올라온 높이 비율
export const BURST_RAYS = 10; // 벽이 깨지는 금

// Pro "내려찍기": 사람이 벽을 뚫고 나와 카드 위쪽으로 높이 뛰어올랐다가 유인원 위로 내려꽂는다. 값은 모두 Estimate.
export const SLAM_LAND_DX = -9; // 착지할 때 사람 엉덩이가 유인원 가운데보다 이만큼 옆에 온다(내리친 주먹이 유인원 위에 닿게)
export const SLAM_APEX_BACK = 18; // 정점은 착지 자리보다 이만큼 뒤(왼쪽)
export const SLAM_APEX_MIN_X = 40; // 정점의 가로 자리는 카드 왼쪽 끝에서 이만큼은 떨어진다(팔을 뒤로 젖힌 몸이 카드 밖으로 안 나가게)
export const SLAM_APEX_MARGIN = 108; // 정점에서 엉덩이가 카드 윗면에서 이만큼 아래(머리가 카드 제목 글자를 가리지 않게)
export const SLAM_APEX_SCALE = 1.6; // 정점에서 사람 크기(화면 쪽으로 뛰어올라 커 보인다)
export const SLAM_RAYS = 9; // 착지할 때 바닥에서 퍼지는 금


// 읽을 때마다 지금 언어로(언어를 바꾸면 바로 바뀐다).
export const ACTION_TEXT = {
  get start() {
    return t('action.start');
  },
  get now() {
    return t('action.now');
  },
  get late() {
    return t('action.late');
  },
  get skip() {
    return t('action.skip');
  },
};
export const ACTION_LABEL = {
  get start() {
    return t('action.start');
  },
  get now() {
    return t('action.now');
  },
  get late() {
    return t('action.late');
  },
  get skip() {
    return t('action.skipA11y');
  },
};

export const CARD_RADIUS = 20;
export const CARD_MIN = 185; // 평소 카드 높이(디자인)
export const CARD_TALL = 330; // 시작하기 전 카드 높이(누를 곳을 넓게)
export const CARD_PADDING_X = 20;
export const CARD_PADDING_BOTTOM = 22;
export const BAR_HEIGHT = 4;
export const BAR_FOOT = CARD_PADDING_BOTTOM + BAR_HEIGHT; // 사람 발이 서는 높이(카드 바닥에서 진행 바 위쪽까지)
export const BAR_HIP = BAR_FOOT + HUMAN_HEIGHT * HIP_OFF; // 그때의 엉덩이 높이

// 날아가는 방향(가로 dx, 화면 아래쪽이 +인 dy)에 맞춰 눕힌 몸을 기울이는 각도. 왼쪽으로 가면(그림을 뒤집어 놓았으니) 부호가 반대.
export const slopeDeg = (dx: number, dy: number) => {
  const deg = (Math.atan2(dy, Math.max(1, Math.abs(dx))) * 180) / Math.PI;
  const clamped = Math.max(-50, Math.min(50, deg));
  return dx >= 0 ? clamped : -clamped;
};

