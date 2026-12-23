import type { todayHref } from '@/features/navigation/resetTo';

// 알림에 담아 두는 갈 곳. schedule = 일정 알림(계획표), today = 아침·저녁 알림(오늘 계획 만들기).
export type NotificationScreen = 'schedule' | 'today';

// 계획을 만드는 두 화면. 여기 있을 때 아침·저녁 알림을 누르면 그대로 둔다(쓰던 할 일이 지워지지 않게).
const PLANNING_ROUTES = ['index', 'tasks'];

// 누른 알림이 데려갈 화면. null = 지금 화면 그대로.
export const openTarget = (screen: unknown, today: ReturnType<typeof todayHref>, currentRoute: string | undefined) => {
  if (screen === 'schedule') return '/schedule' as const;
  if (screen !== 'today') return null;
  return currentRoute !== undefined && PLANNING_ROUTES.includes(currentRoute) ? null : today;
};
