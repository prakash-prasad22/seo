import { evaluateQuality, jaccard, normalise, shingles } from './quality';

const longText = (seed: string, n = 700) =>
  Array.from({ length: n }, (_, i) => `${seed}${i % 37} word${(i * 7) % 101} topic${(i * 13) % 53}`).join(' ');

const base = {
  seoTitle: 'Digital Marketing Agency in Patna for Local Businesses',
  metaDescription: 'How The SEO Rush helps Patna businesses grow with local SEO, Google Ads and conversion-focused websites.',
  h1: 'Digital Marketing Agency in Patna',
  introduction: longText('patna-intro'),
  localChallenges: 'Local competition and seasonal demand.',
  industryInfo: 'Education and healthcare.',
  faqs: [1, 2, 3].map((i) => ({ question: `Question ${i}?`, answer: `Answer number ${i} with detail.` })),
  serviceCount: 3,
  placeNames: ['Patna', 'Bihar', 'India'],
  robotsIndex: true,
};

describe('location quality gate', () => {
  it('passes a substantive unique page', () => {
    const r = evaluateQuality(base, [], { minWords: 600, maxSimilarity: 0.6 });
    expect(r.passed).toBe(true);
    expect(r.wordCount).toBeGreaterThan(600);
  });

  it('fails thin content', () => {
    const r = evaluateQuality({ ...base, introduction: 'Short intro.' }, [], { minWords: 600, maxSimilarity: 0.6 });
    expect(r.passed).toBe(false);
    expect(r.issues.map((i) => i.code)).toContain('THIN_CONTENT');
  });

  it('fails placeholder text', () => {
    const r = evaluateQuality({ ...base, introduction: `[PLACEHOLDER — replace] ${base.introduction}` }, [], { minWords: 600, maxSimilarity: 0.6 });
    expect(r.issues.map((i) => i.code)).toContain('PLACEHOLDER_TEXT');
  });

  it('detects city-name swapping as a near duplicate', () => {
    const patnaText = `Patna businesses in Bihar ${longText('shared')}`;
    const delhiText = `Delhi businesses in Delhi ${longText('shared')}`;
    const r = evaluateQuality(
      { ...base, introduction: patnaText },
      [{ id: 99, slug: 'digital-marketing-agency-in-delhi', seoTitle: 'Other', metaDescription: 'Other description entirely different', h1: 'Other', text: delhiText, placeNames: ['Delhi', 'India'] }],
      { minWords: 600, maxSimilarity: 0.6 },
    );
    expect(r.issues.map((i) => i.code)).toContain('NEAR_DUPLICATE');
    expect(r.mostSimilarSlug).toBe('digital-marketing-agency-in-delhi');
  });

  it('flags duplicate metadata', () => {
    const r = evaluateQuality(base, [{ id: 2, slug: 'x', seoTitle: base.seoTitle, metaDescription: 'm', h1: 'h', text: 'unrelated', placeNames: [] }], { minWords: 600, maxSimilarity: 0.6 });
    expect(r.issues.map((i) => i.code)).toContain('DUPLICATE_TITLE');
  });

  it('shingle similarity helpers', () => {
    const a = shingles(normalise('the quick brown fox jumps over the lazy dog in Patna', ['Patna']));
    const b = shingles(normalise('the quick brown fox jumps over the lazy dog in Delhi', ['Delhi']));
    expect(jaccard(a, b)).toBe(1);
  });
});
