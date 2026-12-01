import path from 'node:path';

export default async function run(page) {
  const root = process.cwd();
  const out = (name) => path.join(root, 'docs', 'screenshots', 'raw', name);
  const hideDevTools = () => page.addStyleTag({ content: '.__expo_fast_refresh, .__expo_react_navigation_overlay { display: none !important; }' });
  await page.setViewportSize({ width: 430, height: 932 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Kusina Planner', { timeout: 90000 });

  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForSelector('text=Weekly food budget?');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForSelector('text=Any dietary needs?');
  await page.getByRole('button', { name: 'Plan my week', exact: true }).click();
  await page.waitForSelector('text=Upper-end week estimate', { timeout: 30000 });
  await page.waitForTimeout(600);
  await hideDevTools();
  await page.screenshot({ path: out('week.png') });

  await page.goto('http://localhost:8081/grocery', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Grocery list', { timeout: 30000 }).catch(() => page.waitForSelector('text=ingredient', { timeout: 10000 }));
  await page.waitForTimeout(600);
  await hideDevTools();
  await page.screenshot({ path: out('grocery.png') });

  await page.goto('http://localhost:8081/recipe/chicken-adobo', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Chicken Adobo', { timeout: 30000 });
  await page.waitForTimeout(600);
  await hideDevTools();
  await page.screenshot({ path: out('recipe.png') });

  const edit = page.locator('[data-testid="edit-ingredients"]');
  await edit.scrollIntoViewIfNeeded();
  await edit.click();
  await page.waitForSelector('[data-testid="add-ingredient-search"]', { timeout: 10000 });
  await page.waitForTimeout(400);
  const overlayCandidates = await page.evaluate(() => {
    return [...document.querySelectorAll('body *')]
      .map((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return { element, rect, style, text: element.textContent?.slice(0, 40) };
      })
      .filter(({ rect, style }) =>
        (style.position === 'fixed' || style.position === 'absolute') &&
        rect.width > 0 && rect.width < 140 && rect.height > 0 && rect.height < 140 &&
        rect.left < 90 && rect.top > window.innerHeight - 110)
      .map(({ element, rect, style, text }) => ({
        tag: element.tagName,
        id: element.id,
        className: typeof element.className === 'string' ? element.className : '',
        text,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        position: style.position,
        zIndex: style.zIndex,
        html: element.outerHTML.slice(0, 300),
      }));
  });
  await hideDevTools();
  await page.screenshot({ path: out('edit.png') });

  await page.goto('http://localhost:8081/prices', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Price', { timeout: 30000 });
  await page.waitForTimeout(600);
  await hideDevTools();
  await page.screenshot({ path: out('prices.png') });

  return {
    captured: ['week.png', 'grocery.png', 'recipe.png', 'edit.png', 'prices.png'],
    overlayCandidates,
    url: page.url(),
  };
}
