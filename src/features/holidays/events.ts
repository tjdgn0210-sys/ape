import type { Country, HolidayId } from './holidayData';

// 쉬지 않아도 분위기만 내는 날(이벤트)
export type EventId =
  | 'valentine' | 'whiteDay' | 'hinamatsuri' | 'daeboreum' | 'parents' | 'tanabata' | 'halloween' | 'pepero' | 'christmasEve' | 'christmasDay' | 'yearEnd';

// 화면에 얕게 깔리는 분위기. 그림(떠다니는 조각)과 배경 색조가 하나씩 정해진다.
export type Motif =
  | 'snow' | 'sunrise' | 'lantern' | 'lotus' | 'moon' | 'balloon' | 'flag' | 'heart' | 'blossom' | 'carnation' | 'star' | 'pumpkin'
  | 'stick' | 'leaf' | 'hangul' | 'firework' | 'chrysanthemum' | 'sprout' | 'wave';

type EventDay = { md: string; id: EventId; in?: readonly Country[] };

const EVENTS: readonly EventDay[] = [
  { md: '02-14', id: 'valentine' },
  { md: '03-14', id: 'whiteDay', in: ['KR', 'JP'] },
  { md: '03-03', id: 'hinamatsuri', in: ['JP'] },
  { md: '05-08', id: 'parents', in: ['KR'] },
  { md: '07-07', id: 'tanabata', in: ['JP'] },
  { md: '10-31', id: 'halloween' },
  { md: '11-11', id: 'pepero', in: ['KR'] },
  { md: '12-24', id: 'christmasEve' },
  // 크리스마스가 공휴일이 아닌 나라(일본·중국)에서도 분위기는 낸다.
  { md: '12-25', id: 'christmasDay' },
  { md: '12-31', id: 'yearEnd' },
];

// 음력 이벤트(정월대보름·중국 원소절, 중국 칠석). 음력이라 해마다 적어 둔다.
const LUNAR: Record<string, { id: EventId; in: readonly Country[] }> = {
  '2027-02-21': { id: 'daeboreum', in: ['KR'] },
  '2028-02-10': { id: 'daeboreum', in: ['KR'] },
  '2029-02-27': { id: 'daeboreum', in: ['KR', 'CN'] },
  '2030-02-17': { id: 'daeboreum', in: ['KR', 'CN'] },
  '2027-02-20': { id: 'daeboreum', in: ['CN'] },
  '2028-02-09': { id: 'daeboreum', in: ['CN'] },
  '2027-08-08': { id: 'tanabata', in: ['CN'] },
  '2028-08-26': { id: 'tanabata', in: ['CN'] },
  '2029-08-16': { id: 'tanabata', in: ['CN'] },
  '2030-08-05': { id: 'tanabata', in: ['CN'] },
};

export const eventIdOf = (country: Country, dateKey: string): EventId | null => {
  const lunar = LUNAR[dateKey];
  if (lunar !== undefined && lunar.in.includes(country)) return lunar.id;
  const md = dateKey.slice(5);
  return EVENTS.find((event) => event.md === md && (event.in === undefined || event.in.includes(country)))?.id ?? null;
};

export const EVENT_MOTIF: Record<EventId, Motif> = {
  valentine: 'heart', whiteDay: 'heart', hinamatsuri: 'blossom', daeboreum: 'moon', parents: 'carnation', tanabata: 'star',
  halloween: 'pumpkin', pepero: 'stick', christmasEve: 'snow', christmasDay: 'snow', yearEnd: 'firework',
};

// 현충일처럼 조용히 보내는 날은 축제 그림 대신 국화만 둔다. 선거일·대체공휴일은 그림이 없다(대체공휴일은 바로 앞 공휴일을 따라간다).
export const HOLIDAY_MOTIF: Record<HolidayId, Motif | null> = {
  newYear: 'sunrise', seollal: 'lantern', samil: 'flag', labor: 'sprout', children: 'balloon', buddha: 'lotus', memorialKr: 'chrysanthemum',
  constitutionKr: 'flag', liberation: 'flag', chuseok: 'moon', foundationKr: 'flag', hangul: 'hangul', christmas: 'snow', substitute: null, election: null,
  mlk: null, presidents: 'star', memorialUs: 'chrysanthemum', juneteenth: 'star', independenceUs: 'firework', laborUs: 'sprout', columbus: null,
  veterans: 'star', thanksgiving: 'leaf',
  comingOfAge: 'blossom', foundationJp: 'sunrise', emperor: null, springEquinox: 'blossom', showa: 'sprout', constitutionJp: null, greenery: 'sprout',
  marine: 'wave', mountain: 'sprout', aged: 'chrysanthemum', citizens: null, autumnEquinox: 'leaf', sports: 'balloon', culture: 'chrysanthemum', laborThanks: 'leaf',
  springFestival: 'lantern', qingming: 'sprout', dragonBoat: 'wave', midAutumn: 'moon', nationalCn: 'firework',
};
