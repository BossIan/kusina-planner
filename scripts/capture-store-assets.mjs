import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rawDir = path.join(root, 'docs', 'screenshots', 'raw');
const outDir = path.join(root, 'docs', 'screenshots');
const storeDir = path.join(root, 'docs', 'play-store');

function dataUrl(file) {
  return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
}

const iconUrl = dataUrl(path.join(root, 'assets', 'icon.png'));
const shots = {
  week: dataUrl(path.join(rawDir, 'week.png')),
  grocery: dataUrl(path.join(rawDir, 'grocery.png')),
  recipe: dataUrl(path.join(rawDir, 'recipe.png')),
  edit: dataUrl(path.join(rawDir, 'edit.png')),
  prices: dataUrl(path.join(rawDir, 'prices.png')),
};

const listings = [
  ['week', 'A Filipino week,\nplanned and priced.', 'Puregold, SM, Robinsons, Landers, S&R, or the palengke — with an upper-end estimate before you shop.', '01-week.png'],
  ['grocery', 'One honest\ngrocery list.', 'Regional PSA price ranges, store multipliers, pantry staples, and leftovers costed once.', '02-grocery.png'],
  ['recipe', '59 real\nFilipino recipes.', 'From silog breakfasts and adobo to sinigang, kare-kare, pancit, and budget vegetable ulam.', '03-recipe.png'],
  ['edit', 'Make every\nrecipe yours.', 'Change quantities, add ingredients, or remove items — recipe costs and grocery totals update automatically.', '04-edit.png'],
  ['prices', 'Honest price\nranges.', 'Official PSA market data where available, CPI-adjusted estimates where it is not, and clear provenance labels.', '05-prices.png'],
];

function screenshotHtml(image, title, subtitle) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body { margin:0; width:1080px; height:1920px; overflow:hidden; font-family:Inter,'Segoe UI',Arial,sans-serif; color:#2B2620; background:radial-gradient(circle at 18% 10%, #F5F1E8 0, #FBF7F0 42%, #EFE7D8 100%); }
    body:before { content:''; position:absolute; inset:0; background-image:radial-gradient(#1E7A46 1.2px, transparent 1.3px); background-size:28px 28px; opacity:.06; }
    .glow { position:absolute; width:620px; height:620px; border-radius:50%; right:-210px; top:-170px; background:#E3F2E8; opacity:.75; }
    .glow2 { position:absolute; width:460px; height:460px; border-radius:50%; left:-180px; bottom:90px; background:#FFF2CB; opacity:.55; }
    header { position:absolute; left:72px; right:72px; top:70px; display:flex; align-items:center; }
    header img { width:96px; height:96px; border-radius:27px; box-shadow:0 14px 30px rgba(14,92,51,.18); }
    .brand { margin-left:22px; }
    .brand strong { display:block; font-size:34px; line-height:1; letter-spacing:-.8px; }
    .brand span { display:block; margin-top:7px; font-size:18px; color:#6B6257; }
    h1 { position:absolute; left:72px; right:72px; top:226px; margin:0; font-size:70px; line-height:1.03; letter-spacing:-3px; font-weight:850; white-space:pre-line; }
    h1 em { font-style:normal; color:#1E7A46; }
    p { position:absolute; left:76px; right:120px; top:448px; margin:0; font-size:29px; line-height:1.38; color:#6B6257; }
    .phone { position:absolute; left:220px; top:548px; width:640px; height:1386px; border-radius:46px; padding:14px; background:#16130F; box-shadow:0 34px 80px rgba(35,29,20,.24), 0 8px 24px rgba(35,29,20,.16); }
    .screen { width:100%; height:100%; border-radius:34px; overflow:hidden; background:#FBF7F0; }
    .screen img { width:100%; height:100%; display:block; object-fit:cover; object-position:top center; }
    .tag { position:absolute; left:220px; bottom:58px; width:640px; text-align:center; font-size:19px; font-weight:800; letter-spacing:3px; text-transform:uppercase; color:#0E5C33; }
  </style></head><body>
    <div class="glow"></div><div class="glow2"></div>
    <header><img src="${iconUrl}" alt="Kusina Planner"><div class="brand"><strong>Kusina Planner</strong><span>Filipino meal planning, priced in pesos</span></div></header>
    <h1>${title.replace('\n', '<br>')}</h1>
    <p>${subtitle}</p>
    <div class="phone"><div class="screen"><img src="${image}" alt="Kusina Planner app screenshot"></div></div>
    <div class="tag">Kusina Planner · Google Play</div>
  </body></html>`;
}

function featureGraphicHtml() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing:border-box; }
    body { margin:0; width:1024px; height:500px; overflow:hidden; font-family:Inter,'Segoe UI',Arial,sans-serif; color:#2B2620; background:radial-gradient(circle at 18% 20%, #2E9B5D 0, #1E7A46 48%, #0E5C33 100%); }
    body:before { content:''; position:absolute; inset:0; background-image:radial-gradient(#ffffff 1px, transparent 1.2px); background-size:24px 24px; opacity:.08; }
    .art { position:absolute; left:64px; top:54px; width:392px; height:392px; }
    .copy { position:absolute; left:510px; top:86px; width:410px; }
    .eyebrow { color:#DDF0C7; font-size:18px; font-weight:800; letter-spacing:4px; text-transform:uppercase; }
    h1 { margin:18px 0 0; color:#FFF9E9; font-size:58px; line-height:1.02; letter-spacing:-2px; font-weight:900; }
    p { margin:22px 0 0; color:#EAF4EA; font-size:23px; line-height:1.42; }
    .chips { position:absolute; left:510px; top:382px; display:flex; gap:10px; }
    .chip { padding:10px 16px; border-radius:999px; background:rgba(255,249,233,.12); border:1px solid rgba(255,249,233,.28); color:#FFF9E9; font-size:16px; font-weight:800; }
  </style></head><body>
    <img class="art" src="${iconUrl}" alt="Kusina Planner icon">
    <div class="copy"><div class="eyebrow">Filipino meal planning</div><h1>Your week.<br>Your store.<br>Your budget.</h1><p>Plan 59 Filipino recipes, compare real grocery prices, and leave with a costed list.</p></div>
    <div class="chips"><div class="chip">PSA prices</div><div class="chip">59 recipes</div><div class="chip">Upper-end totals</div></div>
  </body></html>`;
}

export default async function run(page) {
  await page.goto('about:blank');
  const results = [];
  for (const [key, title, subtitle, file] of listings) {
    await page.setViewportSize({ width: 1080, height: 1920 });
    await page.setContent(screenshotHtml(shots[key], title, subtitle), { waitUntil: 'load' });
    const output = path.join(outDir, file);
    await page.screenshot({ path: output });
    results.push(file);
  }
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.setContent(featureGraphicHtml(), { waitUntil: 'load' });
  await page.screenshot({ path: path.join(storeDir, 'feature-graphic.png') });
  results.push('docs/play-store/feature-graphic.png');
  return results;
}
