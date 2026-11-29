const fs = require('fs');
const { chromium } = require('playwright');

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

      const scrapedItems = await page.evaluate(
        ({ excludeList, pageOrigin }) => {
          const results = [];
          // البحث عن كروت الأصناف في الصفحة
          const dishCards = document.querySelectorAll(
            '[class*="dish"], [class*="item"], [class*="menu-item"]'
          );

          const extractItemImageUrl = (cardEl, baseOrigin = '') => {
            if (!cardEl) return null;
            const imgEl = cardEl.querySelector('img');
            if (!imgEl) return null;

            const rawSrc =
              imgEl.getAttribute('data-src') ||
              imgEl.getAttribute('data-lazy-src') ||
              imgEl.getAttribute('src') ||
              '';

            const trimmed = String(rawSrc || '').trim();
            if (!trimmed || trimmed.startsWith('data:image')) return null;

            if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
              return trimmed;
            }
            if (trimmed.startsWith('//')) {
              return `https:${trimmed}`;
            }
            if (baseOrigin && trimmed.startsWith('/')) {
              return `${baseOrigin}${trimmed}`;
            }
            return null;
          };

          dishCards.forEach((card, index) => {
            const text = card.innerText || '';
            const lines = text
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean);
            if (lines.length < 2) return;

            const name = lines[0];
            // استبعاد المقبلات والمشروبات والحلويات
            const isExcluded = excludeList.some((badWord) => name.includes(badWord));
            if (isExcluded) return;

            // استخراج السعر (أول رقم جنبه جنيه أو EGP)
            const priceMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:جنيه|ج\.م|EGP)/i);
            if (!priceMatch) return;

            const price = Math.round(parseFloat(priceMatch[1]));
            if (price >= 20 && price <= 1500) {
              results.push({
                name,
                price,
                image: extractItemImageUrl(card, 'https://www.elmenus.com'),
                index,
              });
            }
          });

          return results;
        },
        {
          excludeList: rest.excludeCategories || [],
          pageOrigin: new URL(rest.url).origin,
        }
      );

      // إزالة التكرار وترتيب الأصناف
      const uniqueMap = new Map();
      for (const item of scrapedItems) {
        if (!uniqueMap.has(item.name)) {
          uniqueMap.set(item.name, item);
        }
      }

      Array.from(uniqueMap.values()).forEach((item, idx) => {
        finalMenu.push({
          id: `${rest.id}-${idx + 1}`,
          name: item.name,
          place: rest.place,
          image: item.image || null,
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
