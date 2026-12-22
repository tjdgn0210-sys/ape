import { t } from '@/i18n';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { BottomTabs, type TabItem } from '@/components/ui';

import { resetTo, todayHref } from './resetTo';

// 탭이 나타난 직후의 누름은 무시한다(Estimate). [계획 만들기]를 두 번 누르면 그 자리에 막 나타난 탭이 눌려 달력으로 가 버렸다.
const IGNORE_TAP_MS = 300;

export type MainTabKey = 'today' | 'history';

type MainTabsProps = {
  active: MainTabKey;
  // 이미 보고 있는 화면의 탭을 다시 눌렀을 때(예: 달력은 오늘로 돌아간다)
  onPressActive?: () => void;
};

// 탭은 둘뿐이다: 오늘(계획 만들기·계획표) / 달력. "오늘"이 어디로 가는지는 누르는 순간 정한다(todayHref).
export const MainTabs = ({ active, onPressActive }: MainTabsProps) => {
  const router = useRouter();
  const pathname = usePathname();

  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const press = (key: MainTabKey) => () => {
    if (Date.now() - shownAt.current < IGNORE_TAP_MS) return;
    const href = key === 'history' ? '/history' : todayHref();
    if (key === active && href === pathname) onPressActive?.();
    else resetTo(router, href);
  };

  const tabs: readonly TabItem[] = [
    { key: 'today', label: t('tabs.today'), icon: 'tabTimer', iconSize: 22, onPress: press('today') },
    { key: 'history', label: t('tabs.history'), icon: 'tabCalendar', iconSize: 22, onPress: press('history') },
  ];

  return <BottomTabs tabs={tabs} activeKey={active} />;
};
