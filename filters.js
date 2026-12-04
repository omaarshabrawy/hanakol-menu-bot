// فلتر أسماء الأصناف: بيشيل المشروبات والصوصات والعيش والحلويات والفطار والأطباق الجانبية.
// المطابقة بالكلمة الكاملة (مش بالحروف جوه الكلمة)، عشان "شوكولاتة" ما تتشالش بسبب "كولا"،
// و"حلوم" ما تتشالش بسبب "حلو"، و"سبايسي" ما تتشالش بسبب "ايس".

// توحيد الحروف العربية عشان الاختلافات الإملائية ما تفلتش (ة/ه، أ/ا، ى/ي ...)
const normalize = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و');

// تقسيم لكلمات، وشيل "ال" التعريف من أولها ("المياه" = "مياه")
const tokenize = (text) =>
  normalize(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((t) => (t.startsWith('ال') && t.length > 4 ? t.slice(2) : t));

// كلمات/عبارات بتستبعد الصنف لو ظهرت كاملة في اسمه
const EXCLUDED_PHRASES = {
  'مشروبات': [
    'عصير', 'ميلك شيك', 'سموزي', 'مياه', 'مياة', 'عيران', 'موهيتو', 'كوكتيل',
    'شاي', 'قهوه', 'نسكافيه', 'ينسون', 'بيبسي', 'سفن كولا', 'مشروبات',
    'لاتيه', 'موكا', 'مثلج', 'مثلجه', 'كابتشينو', 'اسبريسو', 'امبراطور',
  ],
  'صوصات': [
    'صوص', 'صوصات', 'ثوميه', 'تومي', 'توميه', 'مايونيز', 'كاتشب', 'مخلل', 'هريسه', 'شطه',
  ],
  'عيش': ['خبز', 'عيش', 'رغيف فينو', 'كيس عيش', 'ربطه عيش'],
  'حلويات': [
    'كيك', 'تشيز', 'كنافه', 'وافل', 'دونات', 'براونيز', 'ايس كريم', 'جيلاتي', 'بسبوسه',
    'مهلبيه', 'بقلاوه', 'قطايف', 'تيراميسو', 'جيلي', 'ام علي', 'رز بلبن', 'ارز باللبن',
    'شوكولاته', 'شوكو', 'نوتيلا', 'لوتس', 'فواكه', 'رول موز', 'حلويات', 'dessert',
    'تيراميسيو', 'فروت', 'فوتشيني',
  ],
  'فطار': [
    'فول', 'فلافل', 'طعميه', 'بيض', 'اومليت', 'عجه', 'لانشون', 'بسطرمه', 'مسقعه',
    'رنجه', 'حلاوه', 'مربي',
  ],
  'مقبلات وسلطات': [
    'سلطه', 'سلطات', 'شوربه', 'فتوش', 'تبوله', 'بابا غنوج', 'حمص', 'زبادي', 'مقبلات',
    'اصناف جانبيه',
  ],
  'نيئ': ['نيي', 'نيه'], // أصناف نيئة (للطبخ في البيت)
  'غير صنف': ['شوف المنيو المصور'],
};

// أسماء قصيرة لو الاسم كله بالظبط كده يبقى صنف جانبي
const EXCLUDED_EXACT = [
  'طحينه', 'طحينه حار', 'عسل', 'قشطه', 'متبل', 'لبنه', 'بصل', 'ليمون',
  'زيتون اخضر', 'زيتون اسود', 'كول سلو', 'دبس رمان', 'محمره بالجوز', 'باذنجان مكدوس',
  'ارز', 'ارز بالمكسرات', 'طبق خضار شرائح',
];

// أسماء بتبدأ بكده يبقى طبق جانبي (مش وجبة): "طبق بطاطس شيدر"، لكن مش "ساندوتش ... بطاطس"
const EXCLUDED_STARTS_WITH = ['بطاطس', 'طبق بطاطس'];

const containsPhrase = (tokens, phraseTokens) => {
  if (phraseTokens.length === 0 || phraseTokens.length > tokens.length) return false;
  for (let i = 0; i <= tokens.length - phraseTokens.length; i += 1) {
    if (phraseTokens.every((p, j) => tokens[i + j] === p)) return true;
  }
  return false;
};

// جاهز مسبقاً عشان السرعة
const PHRASE_INDEX = Object.entries(EXCLUDED_PHRASES).flatMap(([reason, phrases]) =>
  phrases.map((phrase) => ({ reason, tokens: tokenize(phrase) }))
);
const EXACT_SET = new Set(EXCLUDED_EXACT.map((n) => tokenize(n).join(' ')));
const STARTS_INDEX = EXCLUDED_STARTS_WITH.map((n) => tokenize(n));

// extraWords: كلمات إضافية من restaurants.json (excludeCategories) بتتعامل زي أي كلمة ممنوعة
const isExcludedName = (name, extraWords = []) => {
  const tokens = tokenize(name);
  if (tokens.length === 0) return { excluded: true, reason: 'اسم فاضي' };

  if (EXACT_SET.has(tokens.join(' '))) return { excluded: true, reason: 'صنف جانبي' };

  for (const start of STARTS_INDEX) {
    if (start.every((p, i) => tokens[i] === p)) return { excluded: true, reason: 'طبق جانبي' };
  }

  for (const { reason, tokens: phrase } of PHRASE_INDEX) {
    if (containsPhrase(tokens, phrase)) return { excluded: true, reason };
  }

  for (const word of extraWords) {
    if (containsPhrase(tokens, tokenize(word))) return { excluded: true, reason: 'من restaurants.json' };
  }

  return { excluded: false, reason: null };
};

module.exports = { isExcludedName, normalize, tokenize };
