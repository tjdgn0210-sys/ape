import { t } from '@/i18n';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { keepWordsOnWeb } from '@/theme';

import { LAST_STAGE, MAX_FAILURES, stageIndexFor } from '../evolution';
import { ALPHA_STAGE, STAGE_ICON_HEIGHT, imageSizeForInkHeight, stageAt } from '../stages';

import { StageIcon } from './StageIcon';
import { StageInfoModal } from './StageInfoModal';

// 그림 높이는 stages.ts의 STAGE_ICON_HEIGHT(현대인 최대 → 갈수록 작게). 달력의 못 지킨 날 그림도 같은 크기다.
const ROW_HEIGHT_NORMAL = 40;
const ROW_HEIGHT_PERFECT = 46;

type EvolutionStripProps = {
  // 보고 있는 달의 확정된 실패 횟수
  failures: number;
  // 오늘 못 지켜서 자정에 한 단계 더 내려갈 예정이면 true
  pending: boolean;
  // 보고 있는 달을 한 번도 빠짐없이 지켰으면 true(이스터에그: 맨 앞에 알파메일이 나타난다)
  perfect: boolean;
  // 지난 달을 보고 있으면 true
  past: boolean;
  // "실패 2/5" 뒤에 이어 붙이는 말(예: 3일 연속 · 회복까지 1일)
  note: string | null;
};

// 보고 있는 달의 퇴화 단계 그림 + "실패 2/5 · 3일 연속" 한 줄. 줄 전체가 누르는 곳 하나이고, 누르면 지금 단계를 설명한다.
export const EvolutionStrip = ({ failures, pending, perfect, past, note }: EvolutionStripProps) => {
  const current = perfect ? ALPHA_STAGE : stageIndexFor(failures);
  const next = !perfect && pending && current < LAST_STAGE ? current + 1 : null;
  const [open, setOpen] = useState(false);
  const stages = perfect ? [ALPHA_STAGE, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4];
  const label = stageAt(current).label;
  const summary = perfect ? t('strip.alphaA11y') : t('strip.a11y', { failures, stage: label, max: MAX_FAILURES });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note === null ? summary : `${summary}, ${note}`}
        accessibilityHint={t('strip.stageInfoA11y', { stage: label })}
        onPress={() => setOpen(true)}
        style={({ pressed }) => (pressed ? styles.pressed : null)}
      >
        {/* 그림은 아래(발)를 맞춰 세워서, 위로 갈수록 큰 그림이 높이 솟아 보이게 한다. */}
        <View style={[styles.row, { height: perfect ? ROW_HEIGHT_PERFECT : ROW_HEIGHT_NORMAL }]}>
          {stages.map((stage, position) => {
            const isCurrent = stage === current;
            // 알파메일 달에는 나머지가 모두 "내려가지 않은" 단계라 흐리게 둔다.
            const passed = perfect ? !isCurrent : stage < current;
            const isNext = stage === next;
            return (
              <View key={stage} style={styles.cell}>
                {position > 0 ? (
                  <AppText variant="caption" color="textMuted" style={styles.arrow}>
                    ›
                  </AppText>
                ) : null}
                <StageIcon
                  stage={stage}
                  imageSize={imageSizeForInkHeight(stage, STAGE_ICON_HEIGHT[stage] ?? ROW_HEIGHT_NORMAL)}
                  tint={isCurrent || passed || isNext ? 'ink' : 'line'}
                  opacity={passed ? 0.3 : isNext ? 0.45 : 1}
                />
              </View>
            );
          })}
        </View>
        <AppText variant="subtitle" color="textSecondary" style={[styles.count, keepWordsOnWeb()]}>
          {perfect ? (
            t('strip.alpha')
          ) : (
            <>
              <AppText variant="subtitle">{t('strip.count', { failures, max: MAX_FAILURES })}</AppText>
              {note === null ? '' : ` · ${note}`}
            </>
          )}
        </AppText>
      </Pressable>
      <StageInfoModal stage={open ? current : null} failures={failures} past={past} onClose={() => setOpen(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  // 단계 사이의 › 는 칸의 왼쪽 끝(앞 칸과의 경계)에 둔다.
  arrow: { position: 'absolute', left: -4, top: 12, width: 8, textAlign: 'center' },
  count: { marginTop: 10 },
});
