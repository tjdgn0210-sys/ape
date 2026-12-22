import { t } from '@/i18n';

import { AppText } from '@/components/ui';

// 쓸 수 있는 시간이 모자라 계획에서 뺀 할 일. 글자 한 줄로만 알린다(이름이 길면 두 줄까지).
export const ExcludedNotice = ({ titles }: { titles: readonly string[] }) =>
  titles.length === 0 ? null : (
    <AppText variant="subtitle" color="textTertiary" numberOfLines={2}>
      {t('excluded.line', { titles: titles.join(', ') })}
    </AppText>
  );
