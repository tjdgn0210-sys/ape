// 나라별 쉬는 날(공휴일·대체공휴일) 표. 앱에 서버가 없어서 미리 넣어 둔다.
// - 날짜는 date-holidays 라이브러리 계산값과 대조했다(2026-12-22). 음력 날짜는 나라마다 하루 다를 수 있다(설날 2027: 한국 2/7, 중국 2/6).
// - 한국: 2026년 개정으로 노동절·제헌절이 공휴일이고 대체공휴일도 붙는다. 선거일은 2028년 국회의원 선거까지만 넣었다.
// - 중국: 2027년은 국무원 발표(2026-11-05) 그대로, 2028년부터는 법정 공휴일만(발표가 매년 11월에 나온다).
// - 일본: 춘분·추분은 계산값(정부 확정은 전년 2월).
// - 임시공휴일은 알 수 없다. 표는 2030년까지이고, 그 뒤에는 FIXED(양력 고정 공휴일)만 쓴다. 해마다 새로 고쳐 준다.

export type HolidayId =
  | 'newYear' | 'seollal' | 'samil' | 'labor' | 'children' | 'buddha' | 'memorialKr' | 'constitutionKr' | 'liberation'
  | 'chuseok' | 'foundationKr' | 'hangul' | 'christmas' | 'substitute' | 'election'
  | 'mlk' | 'presidents' | 'memorialUs' | 'juneteenth' | 'independenceUs' | 'laborUs' | 'columbus' | 'veterans' | 'thanksgiving'
  | 'comingOfAge' | 'foundationJp' | 'emperor' | 'springEquinox' | 'showa' | 'constitutionJp' | 'greenery' | 'marine' | 'mountain'
  | 'aged' | 'citizens' | 'autumnEquinox' | 'sports' | 'culture' | 'laborThanks'
  | 'springFestival' | 'qingming' | 'dragonBoat' | 'midAutumn' | 'nationalCn';

export type Country = 'KR' | 'US' | 'JP' | 'CN' | 'OTHER';

// "MMDD:이름" 또는 "MMDD-MMDD:이름"(같은 달 안에서 이어지는 날)
type YearTable = Record<number, string>;

const KR: YearTable = {
  2026: '0101:newYear 0216-0218:seollal 0301:samil 0302:substitute 0501:labor 0505:children 0524:buddha 0525:substitute 0603:election 0606:memorialKr 0717:constitutionKr 0815:liberation 0817:substitute 0924-0926:chuseok 1003:foundationKr 1005:substitute 1009:hangul 1225:christmas',
  2027: '0101:newYear 0206-0208:seollal 0209:substitute 0301:samil 0501:labor 0503:substitute 0505:children 0513:buddha 0606:memorialKr 0717:constitutionKr 0719:substitute 0815:liberation 0816:substitute 0914-0916:chuseok 1003:foundationKr 1004:substitute 1009:hangul 1011:substitute 1225:christmas 1227:substitute',
  2028: '0101:newYear 0126-0128:seollal 0301:samil 0412:election 0501:labor 0502:buddha 0505:children 0606:memorialKr 0717:constitutionKr 0815:liberation 1002-1004:chuseok 1005:substitute 1009:hangul 1225:christmas',
  2029: '0101:newYear 0212-0214:seollal 0301:samil 0501:labor 0505:children 0507:substitute 0520:buddha 0521:substitute 0606:memorialKr 0717:constitutionKr 0815:liberation 0921-0923:chuseok 0924:substitute 1003:foundationKr 1009:hangul 1225:christmas',
  2030: '0101:newYear 0202-0204:seollal 0205:substitute 0301:samil 0501:labor 0505:children 0506:substitute 0509:buddha 0606:memorialKr 0717:constitutionKr 0815:liberation 0911-0913:chuseok 1003:foundationKr 1009:hangul 1225:christmas',
};

const US: YearTable = {
  2026: '0101:newYear 0119:mlk 0216:presidents 0525:memorialUs 0619:juneteenth 0703:substitute 0704:independenceUs 0907:laborUs 1012:columbus 1111:veterans 1126:thanksgiving 1225:christmas',
  2027: '0101:newYear 0118:mlk 0215:presidents 0531:memorialUs 0618:substitute 0619:juneteenth 0704:independenceUs 0705:substitute 0906:laborUs 1011:columbus 1111:veterans 1125:thanksgiving 1224:substitute 1225:christmas 1231:substitute',
  2028: '0101:newYear 0117:mlk 0221:presidents 0529:memorialUs 0619:juneteenth 0704:independenceUs 0904:laborUs 1009:columbus 1110:substitute 1111:veterans 1123:thanksgiving 1225:christmas',
  2029: '0101:newYear 0115:mlk 0219:presidents 0528:memorialUs 0619:juneteenth 0704:independenceUs 0903:laborUs 1008:columbus 1111:veterans 1112:substitute 1122:thanksgiving 1225:christmas',
  2030: '0101:newYear 0121:mlk 0218:presidents 0527:memorialUs 0619:juneteenth 0704:independenceUs 0902:laborUs 1014:columbus 1111:veterans 1128:thanksgiving 1225:christmas',
};

const JP: YearTable = {
  2026: '0101:newYear 0112:comingOfAge 0211:foundationJp 0223:emperor 0320:springEquinox 0429:showa 0503:constitutionJp 0504:greenery 0505:children 0506:substitute 0720:marine 0811:mountain 0921:aged 0922:citizens 0923:autumnEquinox 1012:sports 1103:culture 1123:laborThanks',
  2027: '0101:newYear 0111:comingOfAge 0211:foundationJp 0223:emperor 0321:springEquinox 0322:substitute 0429:showa 0503:constitutionJp 0504:greenery 0505:children 0719:marine 0811:mountain 0920:aged 0923:autumnEquinox 1011:sports 1103:culture 1123:laborThanks',
  2028: '0101:newYear 0110:comingOfAge 0211:foundationJp 0223:emperor 0320:springEquinox 0429:showa 0503:constitutionJp 0504:greenery 0505:children 0717:marine 0811:mountain 0918:aged 0922:autumnEquinox 1009:sports 1103:culture 1123:laborThanks',
  2029: '0101:newYear 0108:comingOfAge 0211:foundationJp 0212:substitute 0223:emperor 0320:springEquinox 0429:showa 0430:substitute 0503:constitutionJp 0504:greenery 0505:children 0716:marine 0811:mountain 0917:aged 0923:autumnEquinox 0924:substitute 1008:sports 1103:culture 1123:laborThanks',
  2030: '0101:newYear 0114:comingOfAge 0211:foundationJp 0223:emperor 0320:springEquinox 0429:showa 0503:constitutionJp 0504:greenery 0505:children 0506:substitute 0715:marine 0811:mountain 0812:substitute 0916:aged 0923:autumnEquinox 1014:sports 1103:culture 1104:substitute 1123:laborThanks',
};

const CN: YearTable = {
  2026: '0101-0103:newYear 0215-0223:springFestival 0404-0406:qingming 0501-0505:labor 0619-0621:dragonBoat 0925-0927:midAutumn 1001-1007:nationalCn',
  2027: '0101-0103:newYear 0205-0213:springFestival 0403-0405:qingming 0501-0505:labor 0609:dragonBoat 0915:midAutumn 1001-1007:nationalCn',
  2028: '0101:newYear 0125-0128:springFestival 0404:qingming 0501-0502:labor 0528:dragonBoat 1001-1002:nationalCn 1003:midAutumn',
  2029: '0101:newYear 0212-0215:springFestival 0404:qingming 0501-0502:labor 0616:dragonBoat 0922:midAutumn 1001-1003:nationalCn',
  2030: '0101:newYear 0202-0205:springFestival 0405:qingming 0501-0502:labor 0605:dragonBoat 0912:midAutumn 1001-1003:nationalCn',
};

// 표에 없는 해에 쓰는 양력 고정 공휴일
const FIXED: Record<Country, string> = {
  KR: '0101:newYear 0301:samil 0501:labor 0505:children 0606:memorialKr 0717:constitutionKr 0815:liberation 1003:foundationKr 1009:hangul 1225:christmas',
  US: '0101:newYear 0619:juneteenth 0704:independenceUs 1111:veterans 1225:christmas',
  JP: '0101:newYear 0211:foundationJp 0223:emperor 0429:showa 0503:constitutionJp 0504:greenery 0505:children 0811:mountain 1103:culture 1123:laborThanks',
  CN: '0101:newYear 0501-0502:labor 1001-1003:nationalCn',
  // 표가 없는 나라는 어디서나 통하는 두 날만 쉰다.
  OTHER: '0101:newYear 1225:christmas',
};

const TABLES: Record<Country, YearTable> = { KR, US, JP, CN, OTHER: {} };

const parse = (text: string): Map<string, HolidayId> => {
  const days = new Map<string, HolidayId>();
  for (const entry of text.split(' ')) {
    const [span = '', id = ''] = entry.split(':');
    const [from = '', to = from] = span.split('-');
    for (let day = Number(from.slice(2)); day <= Number(to.slice(2)); day += 1) {
      days.set(from.slice(0, 2) + '-' + String(day).padStart(2, '0'), id as HolidayId);
    }
  }
  return days;
};

const cache = new Map<string, Map<string, HolidayId>>();

// "2026-12-25" → 'christmas'(쉬는 날이 아니면 null)
export const holidayIdOf = (country: Country, dateKey: string): HolidayId | null => {
  const year = Number(dateKey.slice(0, 4));
  const cacheKey = `${country}${year}`;
  let days = cache.get(cacheKey);
  if (days === undefined) {
    days = parse(TABLES[country][year] ?? FIXED[country]);
    cache.set(cacheKey, days);
  }
  return days.get(dateKey.slice(5)) ?? null;
};
