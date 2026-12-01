#!/usr/bin/env node
/**
 * Generate consistent AI food photography for every recipe with OpenRouter.
 * Keys must be supplied as OPENROUTER_API_KEY, optionally with
 * OPENROUTER_API_KEY_2, _3, ... for quota rotation. Set OPENROUTER_IMAGE_MODEL
 * explicitly so a paid model can never be used accidentally.
 *
 * Usage:
 *   OPENROUTER_IMAGE_MODEL=recraft/recraft-v4.1-flash-v2 node scripts/generate-recipe-images.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import Jimp from 'jimp-compact';

const API = 'https://openrouter.ai/api/v1/images';
const MODEL = process.env.OPENROUTER_IMAGE_MODEL;
const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'assets', 'recipes');
const REPORT = path.join(OUT_DIR, 'generation-report.json');

const STYLE = [
  'professional editorial food photography',
  'the complete dish centered in a cream ceramic plate or bowl on a warm wooden Filipino kitchen table',
  'soft natural window light, gentle shadows, shallow depth of field, appetizing realistic texture',
  'warm cream and deep green color palette, clean uncluttered background',
  'no people, no hands, no text, no logos, no watermark, no utensils unless traditionally essential',
].join(', ');

// Dish-specific composition notes. The shared style supplies consistency;
// these notes keep culturally specific dishes recognizable instead of letting
// the model invent a generic rice bowl.
const SUBJECTS = {
  'tapsilog': 'Filipino tapsilog breakfast plate with slices of caramelized cured beef tapa, garlic fried rice, and one sunny-side-up egg',
  'longsilog': 'Filipino longsilog breakfast plate with browned sweet longganisa sausages, garlic fried rice, and one sunny-side-up egg',
  'bangsilog': 'Filipino bangsilog breakfast plate with crispy fried boneless milkfish bangus, garlic fried rice, egg, and tomato relish',
  'cornsilog': 'Filipino cornsilog breakfast plate with sauteed corned beef and potato cubes, garlic fried rice, and one fried egg',
  'champorado': 'Filipino champorado, thick chocolate sticky rice porridge in a bowl with a swirl of evaporated milk',
  'pandesal-eggs': 'Filipino breakfast plate with small golden pandesal bread rolls and soft scrambled eggs with tomato and onion',
  'arroz-caldo': 'Filipino arroz caldo chicken rice porridge in a bowl topped with toasted garlic, scallions, halved boiled egg, and calamansi',
  'tortang-talong-bfast': 'Filipino tortang talong, flattened eggplant omelet with golden egg edges served with rice',
  'chicken-adobo': 'Filipino chicken adobo, glossy brown chicken pieces braised in soy sauce and vinegar with garlic and bay leaves',
  'pork-adobo': 'Filipino pork adobo, glossy brown pork shoulder pieces braised in soy sauce and vinegar with garlic and bay leaves',
  'sinigang-baboy': 'Filipino pork sinigang, sour tamarind soup with pork, radish, string beans, kangkong, tomato, and okra in a bowl',
  'sinigang-hipon': 'Filipino shrimp sinigang, sour tamarind soup with whole shrimp, radish, string beans, kangkong, and tomato in a bowl',
  'tinolang-manok': 'Filipino tinolang manok, clear ginger chicken soup with green papaya and malunggay leaves in a bowl',
  'menudo': 'Filipino pork menudo, tomato sauce stew with small pork cubes, potato, carrot, and bell pepper',
  'giniling': 'Filipino giniling na baboy, ground pork tomato stew with potato carrots and bell pepper topped with fried egg',
  'nilagang-baka': 'Filipino nilagang baka, clear boiled beef soup with potato, cabbage, pechay, and green beans',
  'pinakbet': 'Filipino pinakbet vegetable stew with squash, eggplant, bitter melon, string beans, okra, and shrimp paste sauce',
  'ginisang-munggo': 'Filipino ginisang munggo, savory mung bean stew with leafy greens in a bowl',
  'adobong-kangkong': 'Filipino adobong kangkong, glossy sauteed water spinach leaves in soy vinegar sauce',
  'ginisang-sayote': 'Filipino sauteed sayote slices with ground pork in a savory light sauce',
  'chicken-afritada': 'Filipino chicken afritada, tomato-based chicken stew with potato carrot and bell pepper',
  'fried-tilapia': 'whole crispy fried tilapia on a plate with fresh tomato and onion salad',
  'fried-bangus-ensalada': 'crispy fried butterfly milkfish bangus with tomato onion relish',
  'ginataang-kalabasa': 'Filipino ginataang kalabasa at sitaw, squash and string beans in creamy coconut milk sauce',
  'pancit-bihon': 'Filipino pancit bihon, thin rice noodles with chicken, cabbage, carrots, and scallions on a platter',
  'pancit-canton': 'Filipino pancit canton, wheat noodles with vegetables, chicken, and shrimp on a platter',
  'lumpiang-shanghai': 'crispy thin Filipino lumpiang shanghai spring rolls sliced on a plate with sweet sauce',
  'bistek-tagalog': 'Filipino bistek tagalog, beef slices in soy calamansi sauce topped with onion rings',
  'fried-porkchop': 'golden crispy fried pork chop with rice and tomato onion side salad',
  'chicken-curry': 'Filipino chicken curry in creamy yellow coconut sauce with potatoes carrots and bell pepper',
  'sardinas-misua': 'Filipino sardinas with misua, canned sardines in tomato sauce with thin wheat noodles in a bowl',
  'ginisang-ampalaya': 'Filipino sauteed ampalaya bitter melon slices with scrambled egg and tomato',
  'tortang-giniling': 'Filipino tortang giniling, ground pork omelet with potato carrot and bell pepper, golden exterior',
  'adobong-sitaw': 'Filipino adobong sitaw, glossy long green beans and pork pieces in soy vinegar sauce',
  'kare-kare': 'Filipino kare-kare, orange peanut sauce stew with beef, eggplant, pechay, and string beans, small bagoong side',
  'lechon-kawali': 'Filipino lechon kawali, crispy golden pork belly squares with dipping sauce',
  'ginisang-pechay-tofu': 'Filipino sauteed pechay greens with golden fried tofu cubes',
  'sopas': 'Filipino sopas, creamy chicken macaroni soup with carrot and celery in a bowl',
  'escabeche-tilapia': 'Filipino escabecheng tilapia, whole fried fish topped with sweet and sour red bell pepper carrot sauce',
  'pork-binagoongan': 'Filipino binagoongang baboy, pork pieces in rich shrimp paste sauce with tomato and chili',
  'ginisang-togue-tokwa': 'Filipino sauteed mung bean sprouts with golden tofu cubes and carrots',
  'chopsuey': 'Filipino chopsuey stir fry, colorful mixed vegetables with cauliflower carrot cabbage bell pepper and chicken',
  'adobong-talong': 'Filipino adobong talong, glossy eggplant pieces braised in soy vinegar sauce',
  'ginisang-munggo-veg': 'meatless Filipino ginisang munggo, mung bean stew with squash malunggay and tomato in a bowl',
  'hotsilog': 'Filipino hotsilog breakfast plate with sliced red hotdogs, garlic fried rice, and one sunny-side-up egg',
  'spamsilog': 'Filipino spamsilog breakfast plate with crispy sliced spam, garlic fried rice, and one sunny-side-up egg',
  'lugaw': 'Filipino lugaw rice porridge in a bowl topped with toasted garlic scallions and egg',
  'bicol-express': 'Filipino Bicol express, pork pieces in creamy coconut sauce with green chili peppers',
  'mechado': 'Filipino beef mechado, beef stew in tomato sauce with potato carrot and bell pepper',
  'adobong-pusit': 'Filipino adobong pusit, dark glossy squid cooked in its ink with garlic and vinegar',
  'paksiw-na-bangus': 'Filipino paksiw na bangus, milkfish simmered in vinegar with ginger bitter melon and eggplant',
  'pininyahang-manok': 'Filipino pininyahang manok, chicken in creamy pineapple sauce with pineapple chunks and bell pepper',
  'caldereta': 'Filipino beef caldereta, rich red-orange tomato liver sauce stew with potato carrot bell pepper and peas',
  'ginisang-upo': 'Filipino sauteed upo bottle gourd slices with ground pork in a light savory sauce',
  'ginisang-repolyo': 'Filipino sauteed cabbage ribbons with carrot and garlic in a glossy light sauce',
  'sarciadong-isda': 'Filipino sarciadong tilapia, whole fried fish covered with fresh tomato sauce and egg ribbons',
  'chicken-sisig': 'Filipino chicken sisig on a sizzling plate with chopped onions, chili, calamansi, and a slightly crisp texture',
  'lumpiang-togue': 'crispy Filipino vegetable lumpia rolls filled with mung bean sprouts and carrots, served with dipping sauce',
  'chicken-bbq': 'Filipino chicken barbecue skewers with glossy charred edges on a platter, calamansi on the side',
};

function loadRecipes() {
  const source = fs.readFileSync(path.join(ROOT, 'src/data/recipes.ts'), 'utf8');
  const chunks = source.split(/\n  \{\n/).slice(1);
  const recipes = [];
  for (const chunk of chunks) {
    const id = /id: '([^']+)'/.exec(chunk)?.[1];
    const name = /name: '([^']+)'/.exec(chunk)?.[1];
    const blurb = /blurb: '([^']+)'/.exec(chunk)?.[1] ?? 'traditional Filipino dish';
    if (id && name) recipes.push({ id, name, blurb });
  }
  return recipes;
}

function keys() {
  const entries = Object.entries(process.env)
    .filter(([key, value]) => /^OPENROUTER_API_KEY(_\d+)?$/.test(key) && value)
    .sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) throw new Error('OPENROUTER_API_KEY is not set');
  return entries.map(([, value]) => value);
}

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1]);
const limit = args.has('--limit') ? Number(args.get('--limit')) : Infinity;
const force = args.has('--force');

function promptFor(recipe) {
  const subject = SUBJECTS[recipe.id] ?? `${recipe.name}, traditional Filipino dish, ${recipe.blurb}`;
  return `${subject}. ${STYLE}`;
}

async function postImage(key, prompt) {
  const payload = {
    model: MODEL,
    prompt,
    response_format: 'b64_json',
    aspect_ratio: '1:1',
    n: 1,
  };
  let response = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(300_000),
  });
  if (response.status === 400) {
    // Some OpenRouter deployments wrap this as image_config instead.
    delete payload.aspect_ratio;
    payload.image_config = { aspect_ratio: '1:1' };
    response = await fetch(API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(300_000),
    });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const error = new Error(`OpenRouter ${response.status}: ${body.slice(0, 250)}`);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  const image = data.data?.[0];
  if (!image) throw new Error('OpenRouter returned no image data');
  if (image.b64_json) return Buffer.from(image.b64_json, 'base64');
  if (image.url) {
    const download = await fetch(image.url, { signal: AbortSignal.timeout(120_000) });
    if (!download.ok) throw new Error(`image download failed ${download.status}`);
    return Buffer.from(await download.arrayBuffer());
  }
  throw new Error('OpenRouter image had neither b64_json nor URL');
}

async function writeCompressed(buffer, output) {
  const image = await Jimp.read(buffer);
  image.cover(640, 640).quality(82);
  await image.writeAsync(output);
}

async function main() {
  if (!MODEL) throw new Error('Set OPENROUTER_IMAGE_MODEL explicitly before generating paid/free images');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const apiKeys = keys();
  const recipes = loadRecipes();
  const report = fs.existsSync(REPORT) ? JSON.parse(fs.readFileSync(REPORT, 'utf8')) : { generated: {}, failures: {} };
  let keyIndex = 0;
  let generated = 0;
  let attempted = 0;

  for (const recipe of recipes) {
    if (attempted >= limit) break;
    const output = path.join(OUT_DIR, `${recipe.id}.jpg`);
    if (!force && fs.existsSync(output) && fs.statSync(output).size > 10_000) continue;
    attempted++;
    const prompt = promptFor(recipe);
    let error = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const key = apiKeys[keyIndex % apiKeys.length];
      try {
        const image = await postImage(key, prompt);
        await writeCompressed(image, output);
        report.generated[recipe.id] = {
          model: MODEL,
          generatedAt: new Date().toISOString(),
          prompt,
        };
        delete report.failures[recipe.id];
        fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
        generated++;
        console.log(`generated ${recipe.id} (${generated} new, key ${keyIndex % apiKeys.length + 1})`);
        break;
      } catch (e) {
        error = e;
        if (e.status === 429) {
          keyIndex++;
          if (keyIndex % apiKeys.length === 0) {
            console.log('rate limited on all configured keys; waiting 60s');
            await new Promise((resolve) => setTimeout(resolve, 60_000));
          }
          continue;
        }
        if (e.status === 402 || e.status === 403) {
          keyIndex++;
          continue;
        }
        await new Promise((resolve) => setTimeout(resolve, 5000 * (attempt + 1)));
      }
    }
    if (error && !fs.existsSync(output)) {
      report.failures[recipe.id] = String(error.message ?? error);
      fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
      console.error(`failed ${recipe.id}: ${error.message}`);
    }
  }

  const done = recipes.filter((recipe) => fs.existsSync(path.join(OUT_DIR, `${recipe.id}.jpg`))).length;
  console.log(`recipe images: ${done}/${recipes.length}`);
  if (done < recipes.length && limit === Infinity) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
