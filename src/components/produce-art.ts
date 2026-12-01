// Original vectors for Filipino produce without a corresponding emoji.
// The shared wrapper keeps the art scalable on all screen densities.
const shapes: Record<string, string> = {
  calamansi: `
    <path d="M30 34 Q28 19 47 14" fill="none" stroke="#365b36" stroke-width="4"/>
    <path d="M47 15 Q62 9 67 17 Q59 27 47 15" fill="#6c9c42" stroke="#365b36" stroke-width="2"/>
    <circle cx="36" cy="51" r="22" fill="#7da938" stroke="#365b36" stroke-width="3"/>
    <circle cx="64" cy="60" r="19" fill="#9fbf40" stroke="#365b36" stroke-width="3"/>
    <path d="M24 43 Q34 32 44 37 M55 53 Q62 45 71 51" fill="none" stroke="#d0dc75" stroke-width="3" stroke-linecap="round"/>`,
  ampalaya: `
    <path d="M35 21 Q44 12 53 23 Q77 39 69 69 Q63 87 50 78 Q25 62 29 39 Q27 27 35 21Z" fill="#589246" stroke="#2c603e" stroke-width="3"/>
    <path d="M43 19 L46 11 M46 11 Q65 5 69 17 Q57 21 46 11" stroke="#2c603e" stroke-width="3" fill="#77a954"/>
    <path d="M38 28 Q43 51 53 75 M47 26 Q57 51 61 73 M32 38 Q40 58 45 69 M58 31 Q67 49 67 59" fill="none" stroke="#8ebe5b" stroke-width="4" stroke-linecap="round"/>
    <g fill="#35734a"><circle cx="36" cy="38" r="2"/><circle cx="54" cy="43" r="2"/><circle cx="44" cy="54" r="2"/><circle cx="62" cy="58" r="2"/></g>`,
  sitaw: `
    <path d="M19 21 C32 17 22 43 31 57 Q38 77 48 83 M43 14 Q61 20 60 43 Q57 65 73 79" fill="none" stroke="#2e6240" stroke-width="9" stroke-linecap="round"/>
    <path d="M19 21 C32 17 22 43 31 57 Q38 77 48 83 M43 14 Q61 20 60 43 Q57 65 73 79" fill="none" stroke="#87ae52" stroke-width="5" stroke-linecap="round"/>
    <path d="M19 21 Q22 9 37 12 Q31 23 19 21 M43 14 Q47 4 58 8 Q56 17 43 14" fill="#639b49" stroke="#2e6240" stroke-width="2"/>`,
  'baguio-beans': `
    <path d="M22 32 C35 16 52 34 70 63 M24 48 C39 30 58 48 74 72 M29 22 C43 8 62 27 69 48" fill="none" stroke="#326e43" stroke-width="11" stroke-linecap="round"/>
    <path d="M22 32 C35 16 52 34 70 63 M24 48 C39 30 58 48 74 72 M29 22 C43 8 62 27 69 48" fill="none" stroke="#9bc266" stroke-width="6" stroke-linecap="round"/>`,
  sayote: `
    <path d="M48 26 C33 15 23 31 24 51 C23 70 34 82 48 81 C67 86 76 68 71 51 C70 31 59 22 48 26Z" fill="#a9c775" stroke="#487843" stroke-width="3"/>
    <path d="M48 26 Q43 43 46 68 M48 26 Q58 40 58 69 M48 29 Q29 49 38 73" fill="none" stroke="#79a453" stroke-width="3"/>
    <path d="M48 25 Q48 13 55 11 M55 11 Q70 8 74 18 Q62 24 55 11" fill="#5e964e" stroke="#487843" stroke-width="2"/>`,
  upo: `
    <path d="M42 22 Q41 36 33 46 C17 69 32 83 51 83 C75 84 82 65 63 44 Q55 36 55 22Z" fill="#b7cc8e" stroke="#597b55" stroke-width="3"/>
    <path d="M48 23 L50 10 M50 11 Q64 5 68 17 Q60 22 50 11" fill="#6d9b57" stroke="#4a714c" stroke-width="3"/>
    <path d="M42 37 Q29 69 40 76 M54 37 Q70 64 63 75" fill="none" stroke="#d8dea7" stroke-width="4" stroke-linecap="round"/>`,
  'green-papaya': `
    <path d="M43 14 C22 22 19 58 34 75 C51 91 78 78 76 54 C73 29 58 10 43 14Z" fill="#73a44c" stroke="#3b7146" stroke-width="3"/>
    <path d="M38 29 C29 46 34 65 42 72 M49 20 C65 31 72 53 64 67" fill="none" stroke="#9ec36b" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 14 L48 9" stroke="#4a7142" stroke-width="4"/>`,
  labanos: `
    <path d="M43 38 Q27 45 33 59 Q38 71 46 69 L48 85 Q53 69 58 66 Q72 51 62 42 Q54 34 43 38Z" fill="#f3e9db" stroke="#8b9b76" stroke-width="3"/>
    <path d="M47 39 Q27 33 30 15 Q43 18 47 39 M51 37 Q46 18 60 12 Q66 25 51 37 M55 39 Q66 23 75 26 Q71 37 55 39" fill="#70a455" stroke="#407a4d" stroke-width="2"/>
    <path d="M38 51 Q47 47 57 47" stroke="#d7c8b9" stroke-width="3" fill="none"/>`,
  gabi: `
    <path d="M29 52 Q30 28 46 26 Q66 25 69 53 Q72 80 51 82 Q29 80 29 52Z" fill="#a87c59" stroke="#664d42" stroke-width="3"/>
    <path d="M31 51 Q46 60 68 50 M32 63 Q49 72 69 62 M38 74 Q51 79 62 75" fill="none" stroke="#cfaa78" stroke-width="3"/>
    <path d="M46 27 Q43 14 51 10 M51 11 Q69 10 69 23 Q59 24 51 11" fill="#679555" stroke="#4d6b48" stroke-width="3"/>`,
  okra: `
    <path d="M36 29 Q40 20 49 24 Q65 41 70 78 Q67 83 62 81 Q33 56 36 29Z" fill="#71a153" stroke="#3b7047" stroke-width="3"/>
    <path d="M41 28 Q48 50 66 77 M48 27 Q55 48 68 72 M37 38 Q45 60 58 71" stroke="#aed17a" stroke-width="3" fill="none"/>
    <path d="M33 26 L43 17 L53 26 L47 33 L37 33Z" fill="#4a8650" stroke="#3b7047" stroke-width="2"/>`,
  tofu: `
    <path d="M18 37 L48 23 L78 37 L48 52Z" fill="#fff6e8" stroke="#a4a599" stroke-width="3"/>
    <path d="M18 37 L48 52 L48 78 L18 62Z" fill="#ded8c7" stroke="#a4a599" stroke-width="3"/>
    <path d="M48 52 L78 37 L78 62 L48 78Z" fill="#f0e7d6" stroke="#a4a599" stroke-width="3"/>`,
  'sili-green': `
    <path d="M30 23 Q40 20 46 30 Q58 54 78 72 Q54 70 36 55 Q24 45 30 23Z" fill="#5eac4c" stroke="#397b42" stroke-width="3"/>
    <path d="M34 25 Q36 13 48 11 M35 26 Q23 25 19 32 Q29 34 35 26" fill="#75ad50" stroke="#397b42" stroke-width="3"/>
    <path d="M35 35 Q43 54 65 66" fill="none" stroke="#a3cb70" stroke-width="3"/>`,
};

export const PRODUCE_ART = Object.fromEntries(
  Object.entries(shapes).map(([id, drawing]) => [
    id,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${drawing}</svg>`,
  ]),
) as Record<string, string>;
