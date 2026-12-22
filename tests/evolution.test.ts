import { describe, expect, it } from 'vitest';

import { MAX_FAILURES, failuresIn, isPerfectMonth, recoverIfEarned, settlePlan } from '@/features/history/evolution';
import type { DayRecord, Records } from '@/features/history/types';

import { planOf, taskItem } from './helpers';

const rec = (dateKey: string, result: 'success' | 'fail', extra: Partial<DayRecord> = {}): DayRecord => ({
  dateKey,
  result,
  failNo: result === 'fail' ? 1 : null,
  tasks: [{ title: 'x', minutes: 30, done: result === 'success' }],
  ...extra,
});
const toRecords = (list: DayRecord[]): Records => Object.fromEntries(list.map((r) => [r.dateKey, r]));

const items = [taskItem('a', 600, 630), taskItem('b', 640, 670)];

describe('settlePlan', () => {
  it('전부 제때 시작했으면 성공', () => {
    const out = settlePlan({}, planOf(items, { completedTaskIds: ['a', 'b'] }), '2026-10-24');
    expect(out.records['2026-10-23']?.result).toBe('success');
    expect(out.notice).toBeNull();
  });

  it('하나라도 못 시작했으면 실패(그 달 1번째)', () => {
    const out = settlePlan({}, planOf(items, { completedTaskIds: ['a'] }), '2026-10-24');
    expect(out.records['2026-10-23']).toMatchObject({ result: 'fail', failNo: 1 });
    expect(out.notice).toMatchObject({ failNo: 1, fromStage: 0, toStage: 1, ended: false });
  });

  it('계획을 만들 때 넘겨받은 실패가 남는다(같은 일을 다시 넣어 시작해도 그날 실패)', () => {
    const plan = planOf(items, {
      completedTaskIds: ['a', 'b'],
      carried: [{ taskId: 'a', title: '할일-a', minutes: 30, done: false }],
    });
    expect(settlePlan({}, plan, '2026-10-24').records['2026-10-23']?.result).toBe('fail');
  });

  it('한 달에 5번째 실패면 그 달이 끝난다', () => {
    const records = toRecords(['01', '02', '03', '04'].map((d) => rec(`2026-10-${d}`, 'fail')));
    const out = settlePlan(records, planOf(items, { dateKey: '2026-10-23' }), '2026-10-24');
    expect(failuresIn(out.records, '2026-10')).toBe(MAX_FAILURES);
    expect(out.notice?.ended).toBe(true);
  });

  it('달이 바뀐 뒤 정산한 지난 달 5번째 실패는 이번 달을 끝내지 않는다', () => {
    const records = toRecords(['01', '02', '03', '04'].map((d) => rec(`2026-10-${d}`, 'fail')));
    const out = settlePlan(records, planOf(items, { dateKey: '2026-10-31' }), '2026-11-01');
    expect(out.notice?.ended).toBe(false);
  });

  it('이미 기록된 날이나 할 일이 없는 날은 바꾸지 않는다', () => {
    const records = toRecords([rec('2026-10-23', 'success')]);
    expect(settlePlan(records, planOf(items), '2026-10-24').records).toBe(records);
    expect(settlePlan({}, planOf([]), '2026-10-24').records).toEqual({});
  });
});

describe('recoverIfEarned — 3일 연속 성공하면 그 달 실패 1회가 지워진다', () => {
  const base = toRecords([rec('2026-10-10', 'fail')]);

  it('연속 3일째에 가장 최근 실패가 지워진다', () => {
    const records = { ...base, ...toRecords([rec('2026-10-11', 'success'), rec('2026-10-12', 'success'), rec('2026-10-13', 'success')]) };
    const out = recoverIfEarned(records, '2026-10-13');
    expect(out.records['2026-10-10']?.forgivenOn).toBe('2026-10-13');
    expect(out.recovery).toMatchObject({ fromStage: 1, toStage: 0 });
    expect(failuresIn(out.records, '2026-10')).toBe(0);
  });

  it('성공한 날보다 뒤에 난 실패는 지우지 않는다(쉬는 날을 뒤늦게 채울 때)', () => {
    const records = toRecords([rec('2026-10-11', 'success'), rec('2026-10-12', 'success'), rec('2026-10-13', 'success'), rec('2026-10-14', 'fail')]);
    expect(recoverIfEarned(records, '2026-10-13').recovery).toBeNull();
  });

  it('2일뿐이면 아무 일도 없다', () => {
    const records = { ...base, ...toRecords([rec('2026-10-11', 'success'), rec('2026-10-12', 'success')]) };
    expect(recoverIfEarned(records, '2026-10-12').recovery).toBeNull();
  });

  it('한 번 쓴 성공일은 다시 쓰지 않는다', () => {
    const records = {
      ...toRecords([rec('2026-10-05', 'fail'), rec('2026-10-10', 'fail')]),
      ...toRecords(['11', '12', '13', '14'].map((d) => rec(`2026-10-${d}`, 'success'))),
    };
    const first = recoverIfEarned(records, '2026-10-13');
    expect(first.recovery).not.toBeNull();
    // 14일은 회복 날(13일) 다음 1일째라 아직 못 지운다
    expect(recoverIfEarned(first.records, '2026-10-14').recovery).toBeNull();
  });

  it('지울 실패가 없으면 아무 일도 없다', () => {
    const records = toRecords(['11', '12', '13'].map((d) => rec(`2026-10-${d}`, 'success')));
    expect(recoverIfEarned(records, '2026-10-13').recovery).toBeNull();
  });

  it('연속은 같은 달 안에서만 센다', () => {
    const records = {
      ...toRecords([rec('2026-11-02', 'fail')]),
      ...toRecords([rec('2026-10-30', 'success'), rec('2026-10-31', 'success'), rec('2026-11-01', 'success')]),
    };
    expect(recoverIfEarned(records, '2026-11-01').recovery).toBeNull();
  });
});

describe('isPerfectMonth (알파메일)', () => {
  it('지난 달 모든 날이 성공이면 true, 이번 달·빠진 날이 있으면 false', () => {
    const all = toRecords(Array.from({ length: 30 }, (_, i) => rec(`2026-09-${String(i + 1).padStart(2, '0')}`, 'success')));
    expect(isPerfectMonth(all, '2026-09', '2026-10-05')).toBe(true);
    expect(isPerfectMonth(all, '2026-09', '2026-09-30')).toBe(false);
    const { ['2026-09-15']: _removed, ...missing } = all;
    expect(isPerfectMonth(missing, '2026-09', '2026-10-05')).toBe(false);
  });
});
