import type { Language } from '@/i18n';

import type { EventId } from './events';
import type { HolidayId } from './holidayData';

type Names = Record<Language, string>;
const n = (ko: string, en: string, ja: string, zh: string): Names => ({ ko, en, ja, 'zh-Hans': zh });

// 날 이름은 종류가 많아 i18n 기준 파일과 따로 둔다(빠진 언어가 있으면 타입 오류).
export const HOLIDAY_NAMES: Record<HolidayId, Names> = {
  newYear: n('새해 첫날', "New Year's Day", '元日', '元旦'),
  seollal: n('설날 연휴', 'Lunar New Year', '旧正月', '春节'),
  samil: n('삼일절', 'March 1st Movement Day', '三一節', '三一节'),
  labor: n('노동절', 'Labor Day', 'メーデー', '劳动节'),
  children: n('어린이날', "Children's Day", 'こどもの日', '儿童节'),
  buddha: n('부처님 오신 날', "Buddha's Birthday", '釈迦誕生日', '佛诞节'),
  memorialKr: n('현충일', 'Memorial Day', '顕忠日', '显忠日'),
  constitutionKr: n('제헌절', 'Constitution Day', '制憲節', '制宪节'),
  liberation: n('광복절', 'Liberation Day', '光復節', '光复节'),
  chuseok: n('추석 연휴', 'Chuseok', '秋夕', '中秋节'),
  foundationKr: n('개천절', 'Foundation Day', '開天節', '开天节'),
  hangul: n('한글날', 'Hangul Day', 'ハングルの日', '韩文日'),
  christmas: n('크리스마스', 'Christmas', 'クリスマス', '圣诞节'),
  substitute: n('대체공휴일', 'Holiday (observed)', '振替休日', '补休日'),
  election: n('선거일', 'Election Day', '選挙の日', '选举日'),
  mlk: n('마틴 루서 킹의 날', 'Martin Luther King Jr. Day', 'キング牧師記念日', '马丁·路德·金纪念日'),
  presidents: n('대통령의 날', "Presidents' Day", '大統領の日', '总统日'),
  memorialUs: n('메모리얼 데이', 'Memorial Day', 'メモリアルデー', '阵亡将士纪念日'),
  juneteenth: n('준틴스', 'Juneteenth', 'ジューンティーンス', '六月节'),
  independenceUs: n('독립기념일', 'Independence Day', '独立記念日', '独立日'),
  laborUs: n('노동절', 'Labor Day', 'レイバーデー', '劳动节'),
  columbus: n('콜럼버스의 날', 'Columbus Day', 'コロンブスデー', '哥伦布日'),
  veterans: n('재향군인의 날', 'Veterans Day', '退役軍人の日', '退伍军人节'),
  thanksgiving: n('추수감사절', 'Thanksgiving', '感謝祭', '感恩节'),
  comingOfAge: n('성인의 날', 'Coming of Age Day', '成人の日', '成人节'),
  foundationJp: n('건국기념일', 'National Foundation Day', '建国記念の日', '建国纪念日'),
  emperor: n('일왕 생일', "Emperor's Birthday", '天皇誕生日', '天皇诞生日'),
  springEquinox: n('춘분', 'Vernal Equinox Day', '春分の日', '春分'),
  showa: n('쇼와의 날', 'Showa Day', '昭和の日', '昭和日'),
  constitutionJp: n('헌법기념일', 'Constitution Day', '憲法記念日', '宪法纪念日'),
  greenery: n('녹색의 날', 'Greenery Day', 'みどりの日', '绿之日'),
  marine: n('바다의 날', 'Marine Day', '海の日', '海之日'),
  mountain: n('산의 날', 'Mountain Day', '山の日', '山之日'),
  aged: n('경로의 날', 'Respect for the Aged Day', '敬老の日', '敬老日'),
  citizens: n('국민의 휴일', "Citizens' Holiday", '国民の休日', '国民休息日'),
  autumnEquinox: n('추분', 'Autumnal Equinox Day', '秋分の日', '秋分'),
  sports: n('스포츠의 날', 'Sports Day', 'スポーツの日', '体育日'),
  culture: n('문화의 날', 'Culture Day', '文化の日', '文化日'),
  laborThanks: n('근로감사의 날', 'Labor Thanksgiving Day', '勤労感謝の日', '勤劳感谢日'),
  springFestival: n('춘절', 'Spring Festival', '春節', '春节'),
  qingming: n('청명절', 'Qingming Festival', '清明節', '清明节'),
  dragonBoat: n('단오절', 'Dragon Boat Festival', '端午節', '端午节'),
  midAutumn: n('중추절', 'Mid-Autumn Festival', '中秋節', '中秋节'),
  nationalCn: n('국경절', 'National Day', '国慶節', '国庆节'),
};

// 쉬는 날은 아니지만 분위기를 내는 날
export const EVENT_NAMES: Record<EventId, Names> = {
  valentine: n('밸런타인데이', "Valentine's Day", 'バレンタインデー', '情人节'),
  whiteDay: n('화이트데이', 'White Day', 'ホワイトデー', '白色情人节'),
  hinamatsuri: n('히나마쓰리', 'Hinamatsuri', 'ひな祭り', '女儿节'),
  daeboreum: n('정월대보름', 'First Full Moon', '小正月', '元宵节'),
  parents: n('어버이날', "Parents' Day", '父母の日', '父母节'),
  tanabata: n('칠석', 'Star Festival', '七夕', '七夕'),
  halloween: n('핼러윈', 'Halloween', 'ハロウィン', '万圣夜'),
  pepero: n('빼빼로데이', 'Pepero Day', 'ペペロデー', '巧克力棒日'),
  christmasEve: n('크리스마스 이브', 'Christmas Eve', 'クリスマスイブ', '平安夜'),
  christmasDay: n('크리스마스', 'Christmas', 'クリスマス', '圣诞节'),
  yearEnd: n('한 해의 마지막 날', "New Year's Eve", '大晦日', '跨年夜'),
};
