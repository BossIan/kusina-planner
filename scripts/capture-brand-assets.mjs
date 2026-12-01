import path from 'node:path';
import { pathToFileURL } from 'node:url';

export default async function run(page) {
  const root = process.cwd();
  const source = pathToFileURL(path.join(root, 'assets', 'brand-icon.html')).href;
  const jobs = [
    ['icon.png', 1024, 'full', false],
    ['android-icon-foreground.png', 1024, 'foreground', true],
    ['android-icon-background.png', 512, 'background', false],
    ['android-icon-monochrome.png', 432, 'mono', true],
    ['favicon.png', 48, 'full', false],
    ['splash-icon.png', 1024, 'foreground', true],
  ];
  const results = [];
  for (const [file, size, mode, transparent] of jobs) {
    await page.setViewportSize({ width: size, height: size });
    await page.goto(`${source}?mode=${mode}`, { waitUntil: 'load' });
    await page.waitForTimeout(100);
    const output = path.join(root, 'assets', file);
    await page.screenshot({ path: output, omitBackground: transparent });
    results.push({ file, size, mode });
  }
  return results;
}
