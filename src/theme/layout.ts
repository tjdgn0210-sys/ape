// 단위는 pt. 디자인 기준 프레임은 393x852.
// 누르는 칸은 어디서나 hitTarget(48) 이상. 다른 숫자를 새로 쓰지 말고 이 값을 쓴다.
export const layout = {
  screenMargin: 24,
  headerHeight: 48,
  controlHeight: 56,
  inputHeight: 62,
  chipHeight: 48,
  hitTarget: 48,
} as const;

export const radii = {
  button: 16,
  card: 20,
  sheet: 20,
} as const;

// 간격은 이 여섯 가지만 쓴다.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
