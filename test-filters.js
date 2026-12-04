// تشغيل: node test-filters.js
// بيجرّب الفلتر على menu.json الحالي وعلى حالات لازم تتشال وحالات لازم تفضل.
const fs = require('fs');
const { isExcludedName } = require('./filters');
const extra = JSON.parse(fs.readFileSync('restaurants.json', 'utf8'))[0].excludeCategories;

const mustRemove = [
  'عصير موز باللبن', 'في سفن كولا دايت', 'رغيف فينو', 'ثومية حارة', 'صوص شيدر', 'بيض مسلوق',
  'فلافل ابن الشام', 'كيك فادج شوكولاتة', 'ميلك شيك فراولة', 'خبز تركي', 'بطاطس اصابع',
  'طبق بطاطس شيدر مدورة', 'مياه معدنية صغيرة', 'اومليت بسطرمة', 'كريب شوكولاتة', 'عيران لتر',
  'فول بزيت الزيتون', 'منقوشه لانشون بالمحمره والموتزاريلا', 'كنافة بالقشطة', 'سلطة خضراء',
  'ربطة عيش مالكي', 'كفتة دجاج متبلة نيئ', 'طحينة', 'عسل', 'مخلل مشكل',
  'لاتيه مثلج', 'موكا مثلجة', 'جار تيراميسيو', 'فوتشيني كريب مكس فروت', 'زيتون اخضر', 'كول سلو', 'أرز',
];
const mustKeep = [
  'ساندوتش شاورما دجاج صاج بطاطس', 'ساندوتش شاورما دجاج فينو بالبطاطس', 'ساندوتش شاورما دجاج فينو',
  'وجبة كفتة دجاج', 'فطيرة حلوم', 'منقوشة حلوم و زعتر', 'كفته كباب', 'طاجن شيش طاووق مع خضار',
  'وجبه كبسة لحمة و 2 مشروب سباركس', 'عرض وجبة ريزو مع كولا', 'طاجن ورق عنب مع عصاعيص',
  '1/2 فرخة بروستد سبايسي', 'وجبة شاورما لحمة عربى', 'بيتزا محشيه لحم و سوبر سوبريم',
  'برك لحمة', 'منقوشة تركي مدخن مع موتزاريلا', 'رقبه مدخن بتلو صغير مع ارز بالزبيب',
  'وجبه ربع فرخه (صدر) تندوري عالفحم', 'بيتزا مارجريتا', 'وجبة اطفال كرسبي 3 قطع', 'منسف فرخة مشوية',
];

let fails = 0;
for (const n of mustRemove) if (!isExcludedName(n, extra).excluded) { console.log('❌ المفروض يتشال:', n); fails++; }
for (const n of mustKeep) { const r = isExcludedName(n, extra); if (r.excluded) { console.log('❌ المفروض يفضل:', n, '(بسبب:', r.reason + ')'); fails++; } }
console.log(fails === 0 ? `✅ كل الحالات صح (${mustRemove.length + mustKeep.length})` : `${fails} حالة غلط`);

if (fs.existsSync('menu.json')) {
  const items = JSON.parse(fs.readFileSync('menu.json', 'utf8')).items;
  const byReason = {}; const kept = [];
  for (const it of items) {
    const r = isExcludedName(it.name, extra);
    if (r.excluded) byReason[r.reason] = (byReason[r.reason] || 0) + 1; else kept.push(it);
  }
  console.log(`\nmenu.json: ${items.length} صنف → استبعد ${items.length - kept.length} → فضل ${kept.length}`);
  console.log('حسب السبب:', byReason);
  if (process.argv[2] === '--show-kept') console.log('\n' + kept.map((k) => k.name).join(' | '));
}
process.exitCode = fails ? 1 : 0;
