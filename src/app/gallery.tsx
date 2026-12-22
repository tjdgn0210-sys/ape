import { Redirect } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppHeader, AppText, Button, Chip, ChipGroup, Icon, ListRow, Screen, SegmentedControl, Stepper, TextField } from '@/components/ui';
import { formatDuration } from '@/lib/time';
import { spacing, type TypographyVariant } from '@/theme';

const TYPE_SAMPLES: readonly { variant: TypographyVariant; text: string }[] = [
  { variant: 'numberLarge', text: '42:18' },
  { variant: 'headline', text: '오늘의 계획표' },
  { variant: 'cardTitle', text: '영어 공부' },
  { variant: 'heading', text: '2026년 10월' },
  { variant: 'label', text: '영어 공부' },
  { variant: 'body', text: '오후 6:30 시작' },
  { variant: 'subtitle', text: '시간이 되면 시작만 누르면 돼요.' },
  { variant: 'caption', text: '15분' },
];

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={styles.section}>
    <AppText variant="caption" color="textMuted">
      {title}
    </AppText>
    {children}
  </View>
);

// 공통 부품을 한눈에 보는 개발용 화면.
const ComponentGallery = () => {
  const [importance, setImportance] = useState<'high' | 'medium' | 'low'>('medium');
  const [minutes, setMinutes] = useState(30);
  const [days, setDays] = useState<readonly string[]>(['월', '수']);
  const [dark, setDark] = useState(false);
  const [text, setText] = useState('');

  return (
    <Screen scroll>
      <AppHeader title="부품" />

      <Section title="글자">
        {TYPE_SAMPLES.map(({ variant, text: sample }) => (
          <AppText key={variant} variant={variant}>
            {sample}
          </AppText>
        ))}
      </Section>

      <Section title="입력 칸">
        <TextField placeholder="할 일 입력" value={text} onChangeText={setText} />
      </Section>

      <Section title="하나 고르기">
        <SegmentedControl
          accessibilityLabel="중요도"
          options={[
            { value: 'high', label: '높음' },
            { value: 'medium', label: '보통' },
            { value: 'low', label: '낮음' },
          ]}
          value={importance}
          onChange={setImportance}
        />
      </Section>

      <Section title="여러 개 고르기">
        <ChipGroup gap={4}>
          {['월', '화', '수', '목', '금', '토', '일'].map((day) => (
            <Chip
              key={day}
              label={day}
              width="fill"
              selected={days.includes(day)}
              onPress={() => setDays((prev) => (prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day]))}
            />
          ))}
        </ChipGroup>
      </Section>

      <Section title="숫자 고르기">
        <Stepper value={minutes} onChange={setMinutes} min={5} max={480} format={formatDuration} accessibilityLabel="걸리는 시간" />
      </Section>

      <Section title="줄">
        <ListRow label="아침 계획 알림" value="오전 9:00" chevron onPress={() => undefined} />
        <ListRow label="다크 모드" value={dark ? '켜짐' : '꺼짐'} checked={dark} onPress={() => setDark((prev) => !prev)} />
        <ListRow label="초기화" tone="danger" chevron onPress={() => undefined} />
      </Section>

      <Section title="아이콘">
        <View style={styles.row}>
          {(['gear', 'plus', 'close', 'chevronRight', 'checkmark', 'trash'] as const).map((name) => (
            <Icon key={name} name={name} size={24} />
          ))}
        </View>
      </Section>

      <Section title="버튼">
        <View style={styles.row}>
          <Button kind="text" label="취소" style={styles.flex} />
          <Button label="계획 만들기" style={styles.flex} />
        </View>
        <Button kind="dangerText" label="삭제" />
        <Button label="비활성" disabled />
      </Section>
    </Screen>
  );
};

const styles = StyleSheet.create({
  section: { marginTop: spacing.xxl, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1 },
});

// 개발할 때만 열린다. 출시 앱에서 /gallery 주소로 들어오면 첫 화면으로 보낸다.
const GalleryRoute = () => (__DEV__ ? <ComponentGallery /> : <Redirect href="/" />);

export default GalleryRoute;
