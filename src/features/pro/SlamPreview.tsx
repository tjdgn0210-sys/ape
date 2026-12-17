import { useMemo } from 'react';

import { useLanguage, t } from '@/i18n';

import { CurrentCard } from '@/features/schedule/components/CurrentCard';
import type { NowState } from '@/features/schedule/resolveNow';

const noop = () => undefined;

// Pro를 사기 전에 내려찍기 시작 효과를 직접 눌러 볼 수 있는 가짜 카드.
// 아무것도 기록하지 않고(눌러도 오늘 계획에는 영향이 없다), 진짜 카드와 같은 연출·지진·진동이 나온다. 몇 번이고 다시 누를 수 있다.
// 시각은 고정이라(10:00 일정이 30초 지남) 타이머는 멈춰 있고, 카드는 늘 "시작 전" 모양이다.
export const SlamPreview = () => {
  const language = useLanguage();
  const state = useMemo<NowState>(
    () => ({
      kind: 'task',
      item: { kind: 'task', taskId: 'preview', title: t('pro.previewTitle'), importance: 'medium', startMin: 600, endMin: 630 },
      status: 'pending',
      startSec: 36000,
      endSec: 37800,
      deadlineSec: 36300,
    }),
    // 언어가 바뀌면 제목도 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language],
  );
  return <CurrentCard state={state} nowSec={36030} onStart={noop} onStartNow={noop} onLateStart={noop} onSkipBreak={noop} effect="slam" />;
};
