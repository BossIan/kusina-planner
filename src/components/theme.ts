/** Design tokens — warm market-fresh palette, peso-green accent. */
export const colors = {
  bg: '#FBF7F0',
  card: '#FFFFFF',
  ink: '#2B2620',
  inkSoft: '#6B6257',
  line: '#E8E0D4',
  brand: '#1E7A46',
  brandSoft: '#E3F2E8',
  peso: '#0E5C33',
  warn: '#B45309',
  warnSoft: '#FEF3E2',
  danger: '#B3261E',
  rice: '#F5EDD8',
};

export const spacing = (n: number) => n * 4;

export const typeScale = {
  h1: { fontSize: 26, fontWeight: '800' as const, color: colors.ink },
  h2: { fontSize: 20, fontWeight: '700' as const, color: colors.ink },
  h3: { fontSize: 16, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 14, fontWeight: '400' as const, color: colors.ink },
  small: { fontSize: 12, fontWeight: '400' as const, color: colors.inkSoft },
  price: { fontSize: 15, fontWeight: '800' as const, color: colors.peso },
};
