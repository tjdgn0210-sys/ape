import { t } from '@/i18n';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { BottomTabs, type TabItem } from '@/components/ui';

export type MainTabKey = 'tasks' | 'schedule' | 'history';

// 계획 짜기·계획표·달력 탭. 첫 탭(key는 예전 그대로 'tasks')은 시간부터 시작하는 3단계라 이름이 "할 일"이 아니라 "계획 짜기"다. 이 탭은 항상 "오늘의 계획" 화면(/)으로 간다(시간·할 일·쉬는 시간을 한 화면에서 정한다).
export const MainTabs = ({ active }: { active: MainTabKey }) => {
  const router = useRouter();

  const tabs = useMemo<readonly TabItem[]>(() => {
    const go = (key: MainTabKey, href: '/' | '/schedule' | '/history') => () => {
      if (key !== active) router.replace(href);
    };
    return [
      { key: 'tasks', label: t('tabs.tasks'), icon: 'tabTodo', iconSize: 22, onPress: go('tasks', '/') },
      { key: 'schedule', label: t('tabs.schedule'), icon: 'tabTimer', iconSize: 22, onPress: go('schedule', '/schedule') },
      { key: 'history', label: t('tabs.history'), icon: 'tabCalendar', iconSize: 22, onPress: go('history', '/history') },
    ];
  }, [active, router]);

  return <BottomTabs tabs={tabs} activeKey={active} />;
};
