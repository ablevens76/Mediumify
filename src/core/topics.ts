import type { ParsedDocument, PlatformTagSets, TopicCandidate, TopicReport } from '../types.ts';

const STOPWORDS = new Set([
  'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost', 'alone', 'along',
  'already', 'also', 'although', 'always', 'am', 'among', 'an', 'and', 'another', 'any', 'anyone',
  'anything', 'anywhere', 'are', 'aren', 'around', 'as', 'ask', 'at', 'away', 'back', 'be', 'became',
  'because', 'become', 'becomes', 'been', 'before', 'behind', 'being', 'below', 'between', 'both',
  'but', 'by', 'can', 'cannot', 'could', 'did', 'didn', 'do', 'does', 'doesn', 'doing', 'don', 'done',
  'down', 'during', 'each', 'early', 'either', 'else', 'end', 'enough', 'even', 'ever', 'every',
  'everyone', 'everything', 'example', 'far', 'few', 'find', 'first', 'for', 'four', 'from', 'full',
  'further', 'get', 'gets', 'getting', 'give', 'given', 'go', 'going', 'good', 'got', 'great', 'had',
  'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'high', 'him', 'himself', 'his',
  'how', 'however', 'if', 'important', 'in', 'into', 'is', 'isn', 'it', 'its', 'itself', 'just',
  'keep', 'kind', 'know', 'large', 'last', 'later', 'least', 'less', 'let', 'like', 'likely', 'line',
  'little', 'long', 'look', 'lot', 'made', 'make', 'makes', 'making', 'many', 'may', 'me', 'mean',
  'might', 'more', 'most', 'mostly', 'much', 'must', 'my', 'myself', 'need', 'needs', 'never', 'new',
  'next', 'no', 'non', 'none', 'nor', 'not', 'nothing', 'now', 'number', 'of', 'off', 'often', 'old',
  'on', 'once', 'one', 'only', 'open', 'or', 'other', 'others', 'our', 'ours', 'ourselves', 'out',
  'over', 'own', 'part', 'per', 'perhaps', 'place', 'point', 'possible', 'put', 'quite', 'rather',
  'really', 'right', 'run', 'said', 'same', 'say', 'says', 'see', 'seem', 'seems', 'seen', 'self',
  'several', 'shall', 'she', 'should', 'show', 'since', 'small', 'so', 'some', 'someone', 'something',
  'sometimes', 'somewhere', 'still', 'such', 'sure', 'take', 'tell', 'than', 'that', 'the', 'their',
  'theirs', 'them', 'themselves', 'then', 'there', 'therefore', 'these', 'they', 'thing', 'things',
  'think', 'this', 'those', 'though', 'three', 'through', 'thus', 'time', 'to', 'today', 'together',
  'too', 'toward', 'two', 'under', 'until', 'up', 'upon', 'us', 'use', 'used', 'using', 'very', 'via',
  'want', 'was', 'way', 'ways', 'we', 'well', 'were', 'what', 'when', 'where', 'whether', 'which',
  'while', 'who', 'whole', 'whom', 'whose', 'why', 'will', 'with', 'within', 'without', 'work',
  'working', 'works', 'would', 'year', 'years', 'yes', 'yet', 'you', 'your', 'yours', 'yourself',
  // Common editorial fluff that shouldn't crowd out real topics
  'article', 'blog', 'post', 'read', 'reader', 'readers', 'write', 'writing', 'written', 'simple',
  'easy', 'hard', 'better', 'best', 'worse', 'worst', 'actually', 'simply', 'basically', 'literally',
  'probably', 'usually', 'currently', 'recently', 'specifically', 'instead', 'rather', 'especially',
]);

const CANONICAL_TERMS: Record<string, string> = {
  ai: 'AI',
  api: 'API',
  apis: 'APIs',
  ast: 'AST',
  aws: 'AWS',
  ci: 'CI',
  cd: 'CD',
  cli: 'CLI',
  css: 'CSS',
  csv: 'CSV',
  devops: 'DevOps',
  devto: 'Dev.to',
  dom: 'DOM',
  dns: 'DNS',
  eslint: 'ESLint',
  github: 'GitHub',
  graphql: 'GraphQL',
  html: 'HTML',
  http: 'HTTP',
  https: 'HTTPS',
  ide: 'IDE',
  ios: 'iOS',
  javascript: 'JavaScript',
  json: 'JSON',
  jwt: 'JWT',
  kubernetes: 'Kubernetes',
  llm: 'LLM',
  llms: 'LLMs',
  markdown: 'Markdown',
  mongodb: 'MongoDB',
  mysql: 'MySQL',
  nextjs: 'Next.js',
  nodejs: 'Node.js',
  oauth: 'OAuth',
  openai: 'OpenAI',
  pdf: 'PDF',
  postgres: 'PostgreSQL',
  postgresql: 'PostgreSQL',
  python: 'Python',
  rake: 'RAKE',
  react: 'React',
  redis: 'Redis',
  rest: 'REST',
  rust: 'Rust',
  sdk: 'SDK',
  seo: 'SEO',
  sql: 'SQL',
  sqlite: 'SQLite',
  ssh: 'SSH',
  svg: 'SVG',
  tailwind: 'Tailwind CSS',
  'tf-idf': 'TF-IDF',
  tfidf: 'TF-IDF',
  ts: 'TypeScript',
  tsx: 'TypeScript',
  typescript: 'TypeScript',
  ui: 'UI',
  url: 'URL',
  urls: 'URLs',
  ux: 'UX',
  vite: 'Vite',
  wasm: 'WebAssembly',
  webassembly: 'WebAssembly',
  webpack: 'Webpack',
  xml: 'XML',
  xss: 'XSS',
  yaml: 'YAML',
};

const CODE_LANG_TAGS: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript',
  typescript: 'TypeScript',
  js: 'JavaScript',
  jsx: 'JavaScript',
  javascript: 'JavaScript',
  py: 'Python',
  python: 'Python',
  rust: 'Rust',
  rs: 'Rust',
  go: 'Go',
  golang: 'Go',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  yaml: 'YAML',
  yml: 'YAML',
  json: 'JSON',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  cs: 'C#',
  java: 'Java',
  kotlin: 'Kotlin',
  swift: 'Swift',
  ruby: 'Ruby',
  php: 'PHP',
  graphql: 'GraphQL',
  markdown: 'Markdown',
  md: 'Markdown',
  svg: 'SVG',
};

function formatPhrase(phrase: string): string {
  return phrase
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      const canonical = CANONICAL_TERMS[lower];
      if (canonical) return canonical;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function isTokenValid(token: string): boolean {
  if (token.length < 2) return false;
  if (/^\d+$/.test(token)) return false;
  if (STOPWORDS.has(token)) return false;
  return true;
}

/**
 * Splits text on sentence punctuation & stopwords to produce candidate RAKE keyphrases (1–3 words).
 */
function extractCandidatePhrases(text: string): string[][] {
  const phrases: string[][] = [];
  const segments = text.toLowerCase().split(/[^a-z0-9+#-]+/);

  let current: string[] = [];
  const flush = () => {
    if (current.length > 0) {
      if (current.length <= 3) {
        phrases.push([...current]);
      } else {
        // Sliding window of 1-3 words so overly long noun chains still yield crisp tags
        for (let i = 0; i < current.length; i += 1) {
          phrases.push(current.slice(i, i + 1));
          if (i + 1 < current.length) phrases.push(current.slice(i, i + 2));
        }
      }
      current = [];
    }
  };

  for (const raw of segments) {
    const token = raw.replace(/^-+|-+$/g, '');
    if (!token || !isTokenValid(token)) {
      flush();
      continue;
    }
    current.push(token);
  }
  flush();
  return phrases;
}

export function buildPlatformTags(topics: string[]): PlatformTagSets {
  const dedupe = (items: string[], max: number): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of items) {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= max) break;
    }
    return out;
  };

  const medium = dedupe(
    topics.map((t) => t.slice(0, 25).trim()),
    5,
  );
  const substack = dedupe(
    topics.map((t) => t.slice(0, 30).trim()),
    5,
  );
  const devto = dedupe(
    topics.map((t) =>
      t
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 30),
    ),
    4,
  );
  const hashnode = dedupe(
    topics.map((t) =>
      t
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 30),
    ),
    5,
  );

  return { medium, substack, devto, hashnode };
}

function buildPhraseSet(text: string): Set<string> {
  const set = new Set<string>();
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9+#-]+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter(Boolean);
  for (let i = 0; i < tokens.length; i += 1) {
    const t1 = tokens[i];
    if (!t1) continue;
    set.add(t1);
    if (i + 1 < tokens.length && tokens[i + 1]) {
      set.add(`${t1} ${tokens[i + 1]}`);
      if (i + 2 < tokens.length && tokens[i + 2]) {
        set.add(`${t1} ${tokens[i + 1]} ${tokens[i + 2]}`);
      }
    }
  }
  return set;
}

/**
 * Deterministic Hybrid RAKE (Rose et al. 2010) + Section-Level TF-IDF topic extractor.
 * Honestly scoped to a single document by treating paragraphs/sections as pseudo-documents.
 */
export function extractTopics(
  doc: ParsedDocument,
  title: string,
  customTagsRaw = '',
  maxTopics = 12,
): TopicReport {
  const titlePhraseSet = buildPhraseSet(title);
  const headingsPhraseSet = buildPhraseSet(doc.headings.map((h) => h.text).join(' '));

  const proseSections = [
    title,
    ...doc.headings.map((h) => h.text),
    ...doc.paragraphs,
    ...doc.blockquotes,
  ].filter((s) => s.trim().length > 0);

  const sectionCount = Math.max(1, proseSections.length);

  // Extract RAKE phrases across prose (excluding fenced code internals to avoid "const"/"return" spam)
  const allPhrases: string[][] = [];
  for (const section of proseSections) {
    allPhrases.push(...extractCandidatePhrases(section));
  }

  // Word degree & frequency (RAKE)
  const wordFreq = new Map<string, number>();
  const wordDegree = new Map<string, number>();
  const phraseCounts = new Map<string, { tokens: string[]; count: number }>();

  for (const tokens of allPhrases) {
    const key = tokens.join(' ');
    const entry = phraseCounts.get(key);
    if (entry) entry.count += 1;
    else phraseCounts.set(key, { tokens, count: 1 });

    const degreeIncrement = tokens.length - 1;
    for (const tok of tokens) {
      wordFreq.set(tok, (wordFreq.get(tok) ?? 0) + 1);
      wordDegree.set(tok, (wordDegree.get(tok) ?? 0) + degreeIncrement);
    }
  }

  // RAKE word score = (deg(w) + freq(w)) / freq(w) = deg(w)/freq(w) + 1
  const wordScore = new Map<string, number>();
  for (const [tok, freq] of wordFreq.entries()) {
    const deg = wordDegree.get(tok) ?? 0;
    wordScore.set(tok, (deg + freq) / freq);
  }

  // Section-level document frequency using exact token/n-gram Sets (avoids "ai" matching "maintainable")
  const sectionSets = proseSections.map((s) => buildPhraseSet(s));
  const candidates: TopicCandidate[] = [];

  for (const [key, { tokens, count }] of phraseCounts.entries()) {
    const inTitle = titlePhraseSet.has(key);
    const inHeadings = headingsPhraseSet.has(key);
    const isKnownTech = tokens.length === 1 && Boolean(CANONICAL_TERMS[tokens[0] ?? '']);
    if (count < 2 && !inTitle && !inHeadings && !isKnownTech && tokens.length === 1) {
      continue;
    }

    const rakeScore = tokens.reduce((sum, tok) => sum + (wordScore.get(tok) ?? 1), 0);

    let df = 0;
    for (const secSet of sectionSets) {
      if (secSet.has(key)) df += 1;
    }
    const idf = Math.log((sectionCount + 1) / (df + 1)) + 1;
    const tf = 1 + Math.log(count);
    const sectionTfIdf = tf * idf;

    let boost = 1;
    if (inTitle) boost *= 2.1;
    if (inHeadings) boost *= 1.5;
    if (isKnownTech) boost *= 1.25;
    if (tokens.length === 2) boost *= 1.15;

    // Slight penalty for 3-word phrases that only appear once outside title
    if (tokens.length === 3 && count === 1 && !inTitle) boost *= 0.65;

    const combined = (rakeScore * 0.45 + sectionTfIdf * 0.55) * boost;

    candidates.push({
      phrase: formatPhrase(key),
      score: Number(combined.toFixed(2)),
      rakeScore: Number(rakeScore.toFixed(2)),
      sectionTfIdf: Number(sectionTfIdf.toFixed(2)),
      count,
      inTitle,
      inHeadings,
    });
  }

  // Add allowlisted programming language tags from fenced code blocks
  const langCounts = new Map<string, number>();
  for (const block of doc.codeBlocks) {
    const label = CODE_LANG_TAGS[block.language];
    if (label) langCounts.set(label, (langCounts.get(label) ?? 0) + 1);
  }
  for (const [label, count] of langCounts.entries()) {
    const labelLower = label.toLowerCase();
    const existing = candidates.find((c) => c.phrase.toLowerCase() === labelLower);
    if (existing) {
      existing.score = Number((existing.score + 1.2 * count).toFixed(2));
    } else {
      candidates.push({
        phrase: label,
        score: Number((3.4 + count * 0.8).toFixed(2)),
        rakeScore: 1,
        sectionTfIdf: 2.2,
        count,
        inTitle: titlePhraseSet.has(labelLower),
        inHeadings: headingsPhraseSet.has(labelLower),
      });
    }
  }

  // Sort by combined score descending, then frequency, then alpha
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.count !== a.count) return b.count - a.count;
    return a.phrase.localeCompare(b.phrase);
  });

  // Deduplicate near-identical overlapping unigrams if a higher-scoring bigram contains them
  const deduplicated: TopicCandidate[] = [];
  const chosenLower: string[] = [];
  for (const cand of candidates) {
    const lower = cand.phrase.toLowerCase();
    if (chosenLower.includes(lower)) continue;
    // Skip a 3-word phrase whose single core word already ranked higher, or vice versa gently
    const alreadyCoveredByBetter =
      !cand.inTitle &&
      lower.split(' ').length === 1 &&
      deduplicated.some(
        (picked) =>
          picked.phrase.toLowerCase().split(' ').includes(lower) &&
          picked.count >= cand.count,
      );
    if (alreadyCoveredByBetter && deduplicated.length >= 3) continue;

    deduplicated.push(cand);
    chosenLower.push(lower);
    if (deduplicated.length >= maxTopics) break;
  }

  // Respect user-provided/frontmatter custom tags first
  const customTags = customTagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const selectedTopics: string[] = [];
  const seen = new Set<string>();
  for (const t of [...customTags, ...(doc.frontmatter.tags ?? []), ...deduplicated.map((c) => c.phrase)]) {
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    selectedTopics.push(t);
    if (selectedTopics.length >= 5) break;
  }

  return {
    candidates: deduplicated,
    selectedTopics,
    platformTags: buildPlatformTags(selectedTopics),
  };
}
