const fs = require('fs');
const { chromium } = require('playwright');
const { isExcludedName } = require('./filters');

(async () => {
  const restaurants = JSON.parse(fs.readFileSync('restaurants.json', 'utf8'));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  });

  const finalMenu = [];

  for (const rest of restaurants) {
    try {
      await page.goto(rest.url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(3000);

      const scrapedItems = await page.evaluate(() => {
        const results = [];
        // البحث عن كروت الأصناف في الصفحة
        const dishCards = document.querySelectorAll('[class*="dish"], [class*="item"], [class*="menu-item"]');

        dishCards.forEach((card, index) => {
          const text = card.innerText || '';
          const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
          if (lines.length < 2) return;

          const name = lines[0];
          // استخراج السعر (أول رقم جنبه جنيه أو EGP)
          const priceMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:جنيه|ج\.م|EGP)/i);
          if (!priceMatch) return;

          const price = Math.round(parseFloat(priceMatch[1]));
          if (price >= 20 && price <= 1500) {
            results.push({
              name,
              price,
              index,
            });
          }
        });

        return results;
      });

      // الاستبعاد هنا في Node (مش جوه الصفحة)، بمطابقة الكلمة الكاملة، ومع تقرير بالأسباب
      const keptItems = [];
      const removedByReason = {};
      for (const item of scrapedItems) {
        const verdict = isExcludedName(item.name, rest.excludeCategories || []);
        if (verdict.excluded) {
          removedByReason[verdict.reason] = (removedByReason[verdict.reason] || 0) + 1;
        } else {
          keptItems.push(item);
        }
      }
      console.log(
        `${rest.restaurantName}: سحبت ${scrapedItems.length} | استبعدت ${scrapedItems.length - keptItems.length} | فضل ${keptItems.length}`,
        removedByReason
      );

      // إزالة التكرار وترتيب الأصناف
      const uniqueMap = new Map();
      for (const item of keptItems) {
        if (!uniqueMap.has(item.name)) {
          uniqueMap.set(item.name, item);
        }
      }

      Array.from(uniqueMap.values()).forEach((item, idx) => {
        finalMenu.push({
          id: `${rest.id}-${idx + 1}`,
          name: item.name,
          place: rest.place,
          price: item.price,
          pricesList: [{ label: item.name, price: item.price }],
        });
      });
    } catch (err) {
      console.error(`فشل سحب ${rest.restaurantName}:`, err.message);
    }
  }

  await browser.close();

  // لو السحب نجح وطلع أصناف، حدّث الملف بوقت التحديث
  if (finalMenu.length > 0) {
    const payload = {
      updatedAt: new Date().toISOString(),
      items: finalMenu,
    };
    fs.writeFileSync('menu.json', JSON.stringify(payload, null, 2), 'utf8');
    console.log(`تم تحديث ${finalMenu.length} صنف بنجاح.`);
  }
})();