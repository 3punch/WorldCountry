/**
 * Builds src/data/countries.json from:
 *  - world-countries  (identity: code, area, borders, coordinates, landlocked, capital, region)
 *  - World Bank 2023   (GDP current US$, population)
 *
 * Run: node scripts/build-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(__dirname, 'raw');

const world = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'node_modules/world-countries/countries.json'), 'utf8'),
);

function readIndicator(file) {
  const raw = JSON.parse(fs.readFileSync(path.join(RAW, file), 'utf8'));
  const rows = raw[1] ?? [];
  const map = new Map();
  for (const row of rows) {
    if (!row || !row.countryiso3code) continue;
    if (row.value != null && !map.has(row.countryiso3code)) {
      map.set(row.countryiso3code, row.value);
    }
  }
  return map;
}

const gdpMap = readIndicator('gdp.json');
const popMap = readIndicator('pop.json');

/** Persian names + capitals for the 194 UN member states. [name, capital] */
const FA = {
  AFG: ['افغانستان', 'کابل'],
  AGO: ['آنگولا', 'لوآندا'],
  ALB: ['آلبانی', 'تیرانا'],
  AND: ['آندورا', 'آندورا لا ولا'],
  ARE: ['امارات متحده عربی', 'ابوظبی'],
  ARG: ['آرژانتین', 'بوئنوس آیرس'],
  ARM: ['ارمنستان', 'ایروان'],
  ATG: ['آنتیگوآ و باربودا', 'سنت جانز'],
  AUS: ['استرالیا', 'کانبرا'],
  AUT: ['اتریش', 'وین'],
  AZE: ['جمهوری آذربایجان', 'باکو'],
  BDI: ['بوروندی', 'گیتگا'],
  BEL: ['بلژیک', 'بروکسل'],
  BEN: ['بنین', 'پورتو نووو'],
  BFA: ['بورکینافاسو', 'اوآگادوگو'],
  BGD: ['بنگلادش', 'داکا'],
  BGR: ['بلغارستان', 'صوفیه'],
  BHR: ['بحرین', 'منامه'],
  BHS: ['باهاما', 'ناسائو'],
  BIH: ['بوسنی و هرزگوین', 'سارایوو'],
  BLR: ['بلاروس', 'مینسک'],
  BLZ: ['بلیز', 'بلموپان'],
  BOL: ['بولیوی', 'سوکره'],
  BRA: ['برزیل', 'برازیلیا'],
  BRB: ['باربادوس', 'بریجتاون'],
  BRN: ['برونئی', 'بندر سری بگاوان'],
  BTN: ['بوتان', 'تیمفو'],
  BWA: ['بوتسوانا', 'گابورون'],
  CAF: ['جمهوری آفریقای مرکزی', 'بانگی'],
  CAN: ['کانادا', 'اتاوا'],
  CHE: ['سوئیس', 'برن'],
  CHL: ['شیلی', 'سانتیاگو'],
  CHN: ['چین', 'پکن'],
  CIV: ['ساحل عاج', 'یاموسوکرو'],
  CMR: ['کامرون', 'یائونده'],
  COD: ['جمهوری دموکراتیک کنگو', 'کینشاسا'],
  COG: ['جمهوری کنگو', 'برازاویل'],
  COL: ['کلمبیا', 'بوگوتا'],
  COM: ['کومور', 'مورونی'],
  CPV: ['کیپ ورد', 'پرایا'],
  CRI: ['کاستاریکا', 'سان خوزه'],
  CUB: ['کوبا', 'هاوانا'],
  CYP: ['قبرس', 'نیکوزیا'],
  CZE: ['جمهوری چک', 'پراگ'],
  DEU: ['آلمان', 'برلین'],
  DJI: ['جیبوتی', 'جیبوتی'],
  DMA: ['دومینیکا', 'روزو'],
  DNK: ['دانمارک', 'کپنهاگ'],
  DOM: ['جمهوری دومینیکن', 'سانتو دومینگو'],
  DZA: ['الجزایر', 'الجزیره'],
  ECU: ['اکوادور', 'کیتو'],
  EGY: ['مصر', 'قاهره'],
  ERI: ['اریتره', 'آسمارا'],
  ESP: ['اسپانیا', 'مادرید'],
  EST: ['استونی', 'تالین'],
  ETH: ['اتیوپی', 'آدیس آبابا'],
  FIN: ['فنلاند', 'هلسینکی'],
  FJI: ['فیجی', 'سووا'],
  FRA: ['فرانسه', 'پاریس'],
  FSM: ['میکرونزی', 'پالیکیر'],
  GAB: ['گابن', 'لیبرویل'],
  GBR: ['بریتانیا', 'لندن'],
  GEO: ['گرجستان', 'تفلیس'],
  GHA: ['غنا', 'آکرا'],
  GIN: ['گینه', 'کوناکری'],
  GMB: ['گامبیا', 'بانجول'],
  GNB: ['گینه بیسائو', 'بیسائو'],
  GNQ: ['گینه استوایی', 'مالابو'],
  GRC: ['یونان', 'آتن'],
  GRD: ['گرنادا', 'سنت جورجز'],
  GTM: ['گواتمالا', 'گواتمالا سیتی'],
  GUY: ['گویان', 'جورجتاون'],
  HND: ['هندوراس', 'تگوسیگالپا'],
  HRV: ['کرواسی', 'زاگرب'],
  HTI: ['هائیتی', 'پورتو پرنس'],
  HUN: ['مجارستان', 'بوداپست'],
  IDN: ['اندونزی', 'جاکارتا'],
  IND: ['هند', 'دهلی نو'],
  IRL: ['ایرلند', 'دوبلین'],
  IRN: ['ایران', 'تهران'],
  IRQ: ['عراق', 'بغداد'],
  ISL: ['ایسلند', 'ریکیاویک'],
  ISR: ['اسرائیل', 'اورشلیم'],
  ITA: ['ایتالیا', 'رم'],
  JAM: ['جامائیکا', 'کینگستون'],
  JOR: ['اردن', 'امان'],
  JPN: ['ژاپن', 'توکیو'],
  KAZ: ['قزاقستان', 'آستانه'],
  KEN: ['کنیا', 'نایروبی'],
  KGZ: ['قرقیزستان', 'بیشکک'],
  KHM: ['کامبوج', 'پنوم پن'],
  KIR: ['کیریباتی', 'تاراوا'],
  KNA: ['سنت کیتس و نویس', 'باسه‌تر'],
  KOR: ['کره جنوبی', 'سئول'],
  KWT: ['کویت', 'کویت'],
  LAO: ['لائوس', 'وینتیان'],
  LBN: ['لبنان', 'بیروت'],
  LBR: ['لیبریا', 'مونروویا'],
  LBY: ['لیبی', 'طرابلس'],
  LCA: ['سنت لوسیا', 'کاستریس'],
  LIE: ['لیختن‌اشتاین', 'فادوتس'],
  LKA: ['سریلانکا', 'کلمبو'],
  LSO: ['لسوتو', 'ماسرو'],
  LTU: ['لیتوانی', 'ویلنیوس'],
  LUX: ['لوکزامبورگ', 'لوکزامبورگ'],
  LVA: ['لتونی', 'ریگا'],
  MAR: ['مراکش', 'رباط'],
  MCO: ['موناکو', 'موناکو'],
  MDA: ['مولداوی', 'کیشینو'],
  MDG: ['ماداگاسکار', 'آنتاناناریوو'],
  MDV: ['مالدیو', 'ماله'],
  MEX: ['مکزیک', 'مکزیکو سیتی'],
  MHL: ['جزایر مارشال', 'ماجورو'],
  MKD: ['مقدونیه شمالی', 'اسکوپیه'],
  MLI: ['مالی', 'باماکو'],
  MLT: ['مالت', 'والتا'],
  MMR: ['میانمار', 'نایپیداو'],
  MNE: ['مونته‌نگرو', 'پودگوریتسا'],
  MNG: ['مغولستان', 'اولان‌باتور'],
  MOZ: ['موزامبیک', 'ماپوتو'],
  MRT: ['موریتانی', 'نواکشوت'],
  MUS: ['موریس', 'پورت لوئیس'],
  MWI: ['مالاوی', 'لیلونگوه'],
  MYS: ['مالزی', 'کوالالامپور'],
  NAM: ['نامیبیا', 'ویندهوک'],
  NER: ['نیجر', 'نیامی'],
  NGA: ['نیجریه', 'آبوجا'],
  NIC: ['نیکاراگوئه', 'ماناگوا'],
  NLD: ['هلند', 'آمستردام'],
  NOR: ['نروژ', 'اسلو'],
  NPL: ['نپال', 'کاتماندو'],
  NRU: ['نائورو', 'یارن'],
  NZL: ['نیوزیلند', 'ولینگتون'],
  OMN: ['عمان', 'مسقط'],
  PAK: ['پاکستان', 'اسلام‌آباد'],
  PAN: ['پاناما', 'پاناما سیتی'],
  PER: ['پرو', 'لیما'],
  PHL: ['فیلیپین', 'مانیل'],
  PLW: ['پالائو', 'نگرولمود'],
  PNG: ['پاپوآ گینه نو', 'پورت مورزبی'],
  POL: ['لهستان', 'ورشو'],
  PRK: ['کره شمالی', 'پیونگ‌یانگ'],
  PRT: ['پرتغال', 'لیسبون'],
  PRY: ['پاراگوئه', 'آسونسیون'],
  QAT: ['قطر', 'دوحه'],
  ROU: ['رومانی', 'بخارست'],
  RUS: ['روسیه', 'مسکو'],
  RWA: ['رواندا', 'کیگالی'],
  SAU: ['عربستان سعودی', 'ریاض'],
  SDN: ['سودان', 'خارطوم'],
  SEN: ['سنگال', 'داکار'],
  SGP: ['سنگاپور', 'سنگاپور'],
  SLB: ['جزایر سلیمان', 'هونیارا'],
  SLE: ['سیرالئون', 'فریتاون'],
  SLV: ['السالوادور', 'سان سالوادور'],
  SMR: ['سان‌مارینو', 'سان‌مارینو'],
  SOM: ['سومالی', 'موگادیشو'],
  SRB: ['صربستان', 'بلگراد'],
  SSD: ['سودان جنوبی', 'جوبا'],
  STP: ['سائوتومه و پرنسیپ', 'سائوتومه'],
  SUR: ['سورینام', 'پاراماریبو'],
  SVK: ['اسلواکی', 'براتیسلاوا'],
  SVN: ['اسلوونی', 'لیوبلیانا'],
  SWE: ['سوئد', 'استکهلم'],
  SWZ: ['اسواتینی', 'مبابانه'],
  SYC: ['سیشل', 'ویکتوریا'],
  SYR: ['سوریه', 'دمشق'],
  TCD: ['چاد', 'انجامنا'],
  TGO: ['توگو', 'لومه'],
  THA: ['تایلند', 'بانکوک'],
  TJK: ['تاجیکستان', 'دوشنبه'],
  TKM: ['ترکمنستان', 'عشق‌آباد'],
  TLS: ['تیمور شرقی', 'دیلی'],
  TON: ['تونگا', 'نوکوآلوفا'],
  TTO: ['ترینیداد و توباگو', 'پرت آو اسپین'],
  TUN: ['تونس', 'تونس'],
  TUR: ['ترکیه', 'آنکارا'],
  TUV: ['تووالو', 'فونافوتی'],
  TZA: ['تانزانیا', 'دودوما'],
  UGA: ['اوگاندا', 'کامپالا'],
  UKR: ['اوکراین', 'کی‌یف'],
  URY: ['اروگوئه', 'مونته‌ویدئو'],
  USA: ['ایالات متحده آمریکا', 'واشینگتن دیسی'],
  UZB: ['ازبکستان', 'تاشکند'],
  VAT: ['واتیکان', 'واتیکان'],
  VCT: ['سنت وینسنت و گرنادین‌ها', 'کینگستاون'],
  VEN: ['ونزوئلا', 'کاراکاس'],
  VNM: ['ویتنام', 'هانوی'],
  VUT: ['وانواتو', 'پورت ویلا'],
  WSM: ['ساموآ', 'آپیا'],
  YEM: ['یمن', 'صنعا'],
  ZAF: ['آفریقای جنوبی', 'پرتوریا'],
  ZMB: ['زامبیا', 'لوساکا'],
  ZWE: ['زیمبابوه', 'هاراره'],
};

const REGION_FA = {
  Africa: 'آفریقا',
  Americas: 'آمریکا',
  Asia: 'آسیا',
  Europe: 'اروپا',
  Oceania: 'اقیانوسیه',
  Antarctic: 'جنوبگان',
};

const members = world.filter((c) => c.unMember);
const missingFa = members.filter((c) => !FA[c.cca3]).map((c) => c.cca3);
if (missingFa.length) {
  throw new Error(`Missing Persian names for: ${missingFa.join(', ')}`);
}

const rows = members.map((c) => {
  const [nameFa, capitalFa] = FA[c.cca3];
  const area = Math.max(1, c.area || 1);
  const popReal = popMap.get(c.cca3);
  const gdpReal = gdpMap.get(c.cca3);

  const population = Math.round(popReal ?? Math.max(1000, area * 25));
  const gdp = Math.round(gdpReal ?? population * 3200);
  const estimated = gdpReal == null || popReal == null;

  return {
    id: c.cca3,
    cca2: c.cca2.toLowerCase(),
    ccn3: c.ccn3,
    name: nameFa,
    nameEn: c.name.common,
    capital: capitalFa,
    capitalEn: (c.capital && c.capital[0]) || '—',
    region: c.region,
    regionFa: REGION_FA[c.region] ?? c.region,
    subregion: c.subregion ?? '',
    area,
    population,
    gdp,
    estimated,
    lat: c.latlng[0],
    lng: c.latlng[1],
    landlocked: !!c.landlocked,
    borders: (c.borders ?? []).filter((b) => FA[b]),
  };
});

// ---- game balance: derived stats -------------------------------------------------
// Income grows slower than GDP (sub-linear) so a huge economy is an advantage, not a win button.
const income = (gdp) => Math.max(1, Math.round(2 * Math.sqrt(gdp / 1e10)));
// Garrison: a blend of manpower and money, tuned so USA ≈ 43, India ≈ 36, Russia ≈ 18, Iran ≈ 12.
const garrison = (pop, gdp) =>
  Math.max(2, Math.round(2 + 0.9 * Math.pow(pop / 1e6, 0.45) + 0.55 * Math.sqrt(gdp / 1e10)));

for (const r of rows) {
  r.income = income(r.gdp);
  r.garrison = garrison(r.population, r.gdp);
  r.power = Math.round(r.garrison * 1.6 + r.income * 0.8);
}

const totalGdp = rows.reduce((s, r) => s + r.gdp, 0);
const totalPop = rows.reduce((s, r) => s + r.population, 0);

const out = {
  meta: {
    generatedAt: new Date().toISOString().slice(0, 10),
    dataYear: 2023,
    source: 'world-countries + World Bank (NY.GDP.MKTP.CD, SP.POP.TOTL)',
    count: rows.length,
    totalGdp,
    totalPopulation: totalPop,
    estimatedCount: rows.filter((r) => r.estimated).length,
  },
  countries: rows.sort((a, b) => b.power - a.power),
};

fs.writeFileSync(path.join(ROOT, 'src/data/countries.json'), JSON.stringify(out, null, 0) + '\n');

console.log(`countries: ${rows.length}`);
console.log(`estimated GDP/pop: ${out.meta.estimatedCount}`);
console.log(`total GDP: ${(totalGdp / 1e12).toFixed(1)}T  total pop: ${(totalPop / 1e9).toFixed(2)}B`);
console.log('\ntop 12 by power:');
for (const r of out.countries.slice(0, 12)) {
  console.log(
    `  ${r.id} ${r.name.padEnd(24)} gdp=${(r.gdp / 1e9).toFixed(0)}B pop=${(r.population / 1e6).toFixed(0)}M income=${r.income} gar=${r.garrison} power=${r.power}`,
  );
}
console.log('\nweakest 6:');
for (const r of out.countries.slice(-6)) {
  console.log(`  ${r.id} ${r.name.padEnd(24)} income=${r.income} gar=${r.garrison} power=${r.power}`);
}
