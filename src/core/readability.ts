import type { ParsedDocument, ReadabilityReport, ReadingTimeBreakdown } from '../types.ts';

export const DEFAULT_WPM = 238; // Brysbaert (2019) meta-analysis mean English non-fiction silent reading speed
export const MEDIUM_WPM = 265; // Medium's documented legacy baseline
const CODE_WPM = 90; // Conservative comprehension pace for technical code blocks

const SYLLABLE_OVERRIDES: Record<string, number> = {
  api: 3, apis: 3, cli: 3, css: 3, csv: 3, dom: 1, dns: 3, html: 4, http: 4, https: 5,
  ide: 3, json: 2, jwt: 3, llm: 3, llms: 3, orm: 3, pdf: 3, rest: 1, sdk: 3, seo: 3,
  sql: 3, ssh: 3, ssl: 3, svg: 3, tls: 3, ui: 2, uri: 3, url: 3, urls: 3, ux: 2,
  xml: 3, xss: 3, yaml: 2,
  area: 3, badge: 1, business: 2, cache: 1, change: 1, choice: 1, code: 1, come: 1,
  create: 2, edge: 1, every: 2, guide: 1, idea: 3, image: 2, issue: 2, language: 2,
  large: 1, line: 1, live: 1, make: 1, more: 1, move: 1, name: 1, node: 1, note: 1,
  page: 1, people: 2, phase: 1, piece: 1, queue: 1, queued: 1, quiet: 2, rate: 1,
  read: 1, real: 1, recipe: 3, rule: 1, safe: 1, scale: 1, science: 2, sense: 1,
  simple: 2, single: 2, site: 1, size: 1, some: 1, source: 1, space: 1, state: 1,
  style: 1, table: 2, take: 1, there: 1, these: 1, those: 1, time: 1, title: 2,
  type: 1, use: 1, value: 2, while: 1, white: 1, whole: 1, write: 1,
};

const NON_ADVERB_LY = new Set([
  'ally', 'apply', 'assembly', 'belly', 'bully', 'butterfly', 'chilly', 'costly',
  'curly', 'daily', 'deadly', 'early', 'elderly', 'family', 'fly', 'friendly',
  'ghastly', 'ghostly', 'heavenly', 'holy', 'hourly', 'imply', 'jelly', 'july',
  'likely', 'lily', 'lively', 'lonely', 'lovely', 'monthly', 'multiply', 'nearly',
  'only', 'orderly', 'quarterly', 'rally', 'rely', 'reply', 'scholarly', 'silly',
  'supply', 'timely', 'ugly', 'unlikely', 'weekly', 'yearly',
]);

const NON_PASSIVE_PARTICIPLES = new Set([
  'able', 'afraid', 'alike', 'alive', 'alone', 'angry', 'aware', 'based', 'bored',
  'capable', 'committed', 'concerned', 'confused', 'connected', 'crowded', 'dead',
  'dedicated', 'delighted', 'depressed', 'different', 'done', 'dressed', 'eager',
  'excited', 'exhausted', 'experienced', 'familiar', 'finished', 'focused', 'fond',
  'free', 'full', 'glad', 'gone', 'good', 'happy', 'interested', 'involved',
  'late', 'likely', 'located', 'lost', 'married', 'needed', 'open', 'pleased',
  'prepared', 'proud', 'ready', 'related', 'relaxed', 'required', 'responsible',
  'right', 'satisfied', 'scared', 'shocked', 'sure', 'surprised', 'tired', 'true',
  'used', 'worried', 'worth', 'wrong',
]);

const PASSIVE_AUX_PATTERN = /\b(am|is|are|was|were|be|been|being|get|gets|got|gotten)\s+(?:not\s+|never\s+|often\s+|always\s+|usually\s+|widely\s+|already\s+|still\s+)?([a-z]{3,})\b/gi;

const IRREGULAR_PAST_PARTICIPLES = new Set([
  'begun', 'broken', 'built', 'chosen', 'done', 'drawn', 'driven', 'eaten', 'fallen',
  'forgotten', 'found', 'given', 'grown', 'held', 'hidden', 'kept', 'known', 'laid',
  'led', 'left', 'made', 'meant', 'met', 'paid', 'proven', 'put', 'read', 'run',
  'said', 'seen', 'sent', 'set', 'shown', 'sold', 'spent', 'spoken', 'struck',
  'taken', 'taught', 'thought', 'thrown', 'told', 'understood', 'won', 'written',
]);

export function tokenizeWords(text: string): string[] {
  return text
    .replace(/['’]s\b/g, '')
    .match(/[a-zA-Z0-9]+(?:[-'’][a-zA-Z0-9]+)*/g) ?? [];
}

/**
 * Heuristic English syllable counter with tech-acronym overrides.
 * Transparently approximates pronunciation; never claims exact dictionary accuracy.
 */
export function countSyllables(rawWord: string): number {
  const cleaned = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  const override = SYLLABLE_OVERRIDES[cleaned];
  if (override !== undefined) return override;
  if (cleaned.length <= 3) return 1;

  let word = cleaned;
  // Strip common silent endings carefully
  if (word.endsWith('es') && !/(?:ses|zes|xes|ches|shes|ies)$/.test(word)) {
    word = word.slice(0, -2);
  } else if (word.endsWith('ed') && !/(?:ted|ded)$/.test(word)) {
    word = word.slice(0, -2);
  } else if (word.endsWith('e') && !/(?:le|ee|ie|oe|ue|ye)$/.test(word)) {
    word = word.slice(0, -1);
  }

  const vowelGroups = word.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 1;

  // Adjust common diphthongs that split syllables ("tion" stays 1, "ia"/"io" often split)
  if (/ia|io/.test(cleaned) && !/(?:tion|sion|cian|tial|cial)/.test(cleaned)) {
    count += 1;
  }
  if (/le$/.test(cleaned) && cleaned.length > 2 && !/[aeiouy]/.test(cleaned[cleaned.length - 3] ?? '')) {
    count += 1;
  }

  return Math.max(1, count);
}

export function splitSentences(text: string): string[] {
  if (!text.trim()) return [];
  // Protect common abbreviations and decimal numbers before splitting
  const SENTINEL = '\uE000';
  const protectedText = text
    .replaceAll(SENTINEL, '')
    .replace(/\b(e\.g|i\.e|vs|etc|dr|mr|mrs|ms|prof|st|jr|sr|fig|no)\./gi, `$1${SENTINEL}`)
    .replace(/(\d)\.(\d)/g, `$1${SENTINEL}$2`);

  const rawParts = protectedText.split(/(?:[.!?]+|\n{2,})+/);
  const sentences: string[] = [];
  for (const part of rawParts) {
    const restored = part.replaceAll(SENTINEL, '.').trim();
    if (tokenizeWords(restored).length >= 2) {
      sentences.push(restored);
    }
  }
  return sentences;
}

/**
 * Computes Medium-style decaying image view time: 12s, 11s, 10s, ..., floor 3s.
 */
export function computeImageSeconds(imageCount: number): number {
  let total = 0;
  for (let i = 0; i < imageCount; i += 1) {
    total += Math.max(3, 12 - i);
  }
  return total;
}

export function estimateReadingTime(
  proseWords: number,
  codeBlocks: Array<{ value: string; lineCount: number }>,
  imageCount: number,
  rawWpm = DEFAULT_WPM,
): ReadingTimeBreakdown {
  const wpm = Number.isFinite(rawWpm) ? Math.min(400, Math.max(120, Math.round(rawWpm))) : DEFAULT_WPM;
  const codeWords = codeBlocks.reduce((sum, b) => sum + tokenizeWords(b.value).length, 0);
  const codeLines = codeBlocks.reduce(
    (sum, b) => sum + b.value.split('\n').filter((l) => l.trim().length > 0).length,
    0,
  );

  const proseSeconds = Math.round((proseWords / wpm) * 60);
  const codeSeconds = Math.round((codeWords / CODE_WPM) * 60);
  const imageSeconds = computeImageSeconds(imageCount);
  const totalSeconds = proseSeconds + codeSeconds + imageSeconds;
  const minutes = totalSeconds === 0 ? 0 : Math.max(1, Math.round(totalSeconds / 60));

  const mediumTotalSeconds = (proseWords / MEDIUM_WPM) * 60 + imageSeconds;
  const mediumStyleMinutes = mediumTotalSeconds === 0 ? 0 : Math.max(1, Math.round(mediumTotalSeconds / 60));

  return {
    proseWords,
    codeWords,
    codeLines,
    imageCount,
    wpm,
    proseSeconds,
    codeSeconds,
    imageSeconds,
    totalSeconds,
    minutes,
    mediumStyleMinutes,
  };
}

function classifyFleschEase(score: number): string {
  if (score >= 90) return 'Very Easy (5th grade)';
  if (score >= 80) return 'Easy (6th grade)';
  if (score >= 70) return 'Fairly Easy (7th grade)';
  if (score >= 60) return 'Standard / Accessible (8th–9th)';
  if (score >= 50) return 'Fairly Difficult (High school)';
  if (score >= 30) return 'Difficult (College / Technical)';
  return 'Very Difficult (Academic / Dense)';
}

function isPassiveCandidate(sentence: string): boolean {
  PASSIVE_AUX_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PASSIVE_AUX_PATTERN.exec(sentence)) !== null) {
    const participle = (match[2] ?? '').toLowerCase();
    if (NON_PASSIVE_PARTICIPLES.has(participle)) continue;
    if (
      IRREGULAR_PAST_PARTICIPLES.has(participle) ||
      (participle.length >= 4 && (participle.endsWith('ed') || participle.endsWith('en')))
    ) {
      return true;
    }
  }
  return false;
}

export function analyzeReadability(doc: ParsedDocument, wpm = DEFAULT_WPM): ReadabilityReport {
  const words = tokenizeWords(doc.plainTextProse);
  const wordCount = words.length;
  const sentences = splitSentences(doc.plainTextProse);
  const sentenceCount = sentences.length;
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const paragraphCount = doc.paragraphs.length;

  const avgWordsPerSentence = sentenceCount > 0 ? wordCount / sentenceCount : 0;
  const avgSyllablesPerWord = wordCount > 0 ? syllables / wordCount : 0;
  const avgWordsPerParagraph =
    paragraphCount > 0
      ? doc.paragraphs.reduce((sum, p) => sum + tokenizeWords(p).length, 0) / paragraphCount
      : 0;

  let longestSentenceWords = 0;
  let passiveSentenceCount = 0;
  const passiveExamples: string[] = [];

  for (const sentence of sentences) {
    const len = tokenizeWords(sentence).length;
    if (len > longestSentenceWords) longestSentenceWords = len;
    if (isPassiveCandidate(sentence)) {
      passiveSentenceCount += 1;
      if (passiveExamples.length < 3) {
        passiveExamples.push(sentence.length > 110 ? `${sentence.slice(0, 107).trimEnd()}…` : sentence);
      }
    }
  }

  let adverbCount = 0;
  for (const w of words) {
    const lower = w.toLowerCase();
    if (lower.length >= 5 && lower.endsWith('ly') && !NON_ADVERB_LY.has(lower)) {
      adverbCount += 1;
    }
  }

  const longParagraphCount = doc.paragraphs.filter((p) => tokenizeWords(p).length > 100).length;

  const rawEase =
    wordCount > 0 && sentenceCount > 0
      ? 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord
      : 0;
  const fleschReadingEase = Number(Math.max(0, Math.min(100, rawEase)).toFixed(1));

  const rawGrade =
    wordCount > 0 && sentenceCount > 0
      ? 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59
      : 0;
  const fleschKincaidGrade = Number(Math.max(0, rawGrade).toFixed(1));

  const passiveRatio = sentenceCount > 0 ? passiveSentenceCount / sentenceCount : 0;
  const adverbRatio = wordCount > 0 ? adverbCount / wordCount : 0;

  const readingTime = estimateReadingTime(wordCount, doc.codeBlocks, doc.images.length, wpm);

  return {
    words: wordCount,
    sentences: sentenceCount,
    syllables,
    paragraphs: paragraphCount,
    avgWordsPerSentence: Number(avgWordsPerSentence.toFixed(1)),
    avgSyllablesPerWord: Number(avgSyllablesPerWord.toFixed(2)),
    avgWordsPerParagraph: Number(avgWordsPerParagraph.toFixed(1)),
    longestSentenceWords,
    longParagraphCount,
    fleschReadingEase,
    fleschKincaidGrade,
    easeLabel: wordCount > 0 && sentenceCount > 0 ? classifyFleschEase(fleschReadingEase) : 'Insufficient text',
    passiveSentenceCount,
    passiveRatio: Number(passiveRatio.toFixed(3)),
    passiveExamples,
    adverbCount,
    adverbRatio: Number(adverbRatio.toFixed(3)),
    readingTime,
  };
}
