/**
 * Location page quality gate. Prevents thin / near-duplicate / doorway pages
 * from being indexed. Pure functions so they are unit-testable.
 */
export interface QualityIssue {
  level: 'error' | 'warning';
  code: string;
  message: string;
}

export interface QualityInput {
  id?: number;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  heroDescription?: string | null;
  introduction?: string | null;
  localChallenges?: string | null;
  industryInfo?: string | null;
  faqs: { question: string; answer: string }[];
  serviceCount: number;
  placeNames: string[];
  robotsIndex: boolean;
  canonicalUrl?: string | null;
}

export interface Peer {
  id: number;
  slug: string;
  seoTitle: string;
  metaDescription: string;
  h1: string;
  text: string;
  placeNames: string[];
}

export interface QualityReport {
  score: number;
  wordCount: number;
  maxSimilarity: number;
  mostSimilarSlug: string | null;
  issues: QualityIssue[];
  passed: boolean;
  checkedAt: string;
}

const PLACEHOLDER_RE = /\[placeholder|lorem ipsum|replace with/i;

export function bodyText(i: Pick<QualityInput, 'heroDescription' | 'introduction' | 'localChallenges' | 'industryInfo' | 'faqs'>) {
  return [i.heroDescription, i.introduction, i.localChallenges, i.industryInfo, ...i.faqs.map((f) => `${f.question} ${f.answer}`)]
    .filter(Boolean)
    .join(' ');
}

export function words(text: string) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Normalise text by removing place names so "city swapping" is detected as duplication. */
export function normalise(text: string, placeNames: string[]) {
  let t = text.toLowerCase();
  for (const p of placeNames.filter(Boolean).sort((a, b) => b.length - a.length)) {
    t = t.split(p.toLowerCase()).join(' ');
  }
  return words(t);
}

export function shingles(tokens: string[], size = 5) {
  const set = new Set<string>();
  for (let i = 0; i + size <= tokens.length; i++) set.add(tokens.slice(i, i + size).join(' '));
  return set;
}

export function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const s of a) if (b.has(s)) inter++;
  return inter / (a.size + b.size - inter);
}

export function evaluateQuality(page: QualityInput, peers: Peer[], opts: { minWords: number; maxSimilarity: number }): QualityReport {
  const issues: QualityIssue[] = [];
  const add = (level: QualityIssue['level'], code: string, message: string) => issues.push({ level, code, message });

  const text = bodyText(page);
  const wc = words(text).length;
  if (wc < opts.minWords / 2) add('error', 'THIN_CONTENT', `Only ${wc} words of content. Indexable pages need at least ${opts.minWords}.`);
  else if (wc < opts.minWords) add('warning', 'SHORT_CONTENT', `${wc} words. Aim for at least ${opts.minWords} unique, useful words.`);

  const tl = page.seoTitle.trim().length;
  if (tl < 30 || tl > 65) add('warning', 'TITLE_LENGTH', `SEO title is ${tl} characters (recommended 30–65).`);
  const dl = page.metaDescription.trim().length;
  if (dl < 70 || dl > 165) add('warning', 'META_LENGTH', `Meta description is ${dl} characters (recommended 70–165).`);
  if (!page.h1.trim()) add('error', 'MISSING_H1', 'H1 is required.');
  if (!page.introduction?.trim()) add('error', 'MISSING_INTRO', 'Introduction is required.');
  if (!page.localChallenges?.trim()) add('warning', 'MISSING_LOCAL_CONTEXT', 'Add genuine local business challenges for this location.');
  if (page.faqs.length < 3) add('warning', 'FEW_FAQS', 'Add at least 3 location-relevant FAQs.');
  if (page.serviceCount < 2) add('warning', 'FEW_SERVICES', 'Link at least 2 relevant services.');
  if (PLACEHOLDER_RE.test([page.seoTitle, page.metaDescription, page.h1, text].join(' '))) {
    add('error', 'PLACEHOLDER_TEXT', 'Placeholder text detected. Replace it with real, accurate content.');
  }
  if (page.canonicalUrl && !/^https?:\/\//.test(page.canonicalUrl) && !page.canonicalUrl.startsWith('/')) {
    add('error', 'BAD_CANONICAL', 'Canonical URL must be absolute or a site path.');
  }

  // Duplicate metadata
  for (const p of peers) {
    if (p.id === page.id) continue;
    if (p.seoTitle.trim().toLowerCase() === page.seoTitle.trim().toLowerCase()) add('error', 'DUPLICATE_TITLE', `SEO title duplicates /${p.slug}.`);
    if (p.metaDescription.trim().toLowerCase() === page.metaDescription.trim().toLowerCase()) add('error', 'DUPLICATE_META', `Meta description duplicates /${p.slug}.`);
    if (p.h1.trim().toLowerCase() === page.h1.trim().toLowerCase()) add('error', 'DUPLICATE_H1', `H1 duplicates /${p.slug}.`);
  }

  // Near-duplicate body detection (place names stripped from both sides)
  const own = shingles(normalise(text, page.placeNames));
  let maxSimilarity = 0;
  let mostSimilarSlug: string | null = null;
  for (const p of peers) {
    if (p.id === page.id) continue;
    const sim = jaccard(own, shingles(normalise(p.text, [...p.placeNames, ...page.placeNames])));
    if (sim > maxSimilarity) {
      maxSimilarity = sim;
      mostSimilarSlug = p.slug;
    }
  }
  if (maxSimilarity > opts.maxSimilarity) {
    add('error', 'NEAR_DUPLICATE', `Content is ${Math.round(maxSimilarity * 100)}% similar to /${mostSimilarSlug} after removing place names. Write genuinely local content.`);
  } else if (maxSimilarity > opts.maxSimilarity * 0.66) {
    add('warning', 'SIMILAR_CONTENT', `Content is ${Math.round(maxSimilarity * 100)}% similar to /${mostSimilarSlug}.`);
  }

  const errors = issues.filter((i) => i.level === 'error').length;
  const warnings = issues.length - errors;
  const score = Math.max(0, Math.min(100, 100 - errors * 25 - warnings * 7));
  return {
    score,
    wordCount: wc,
    maxSimilarity: Math.round(maxSimilarity * 1000) / 1000,
    mostSimilarSlug,
    issues,
    passed: errors === 0,
    checkedAt: new Date().toISOString(),
  };
}
