export type TypographyPreset = 'editorial' | 'technical' | 'newsletter';

export type PlatformId = 'medium' | 'substack' | 'devto' | 'hugo' | 'jekyll' | 'hashnode';

export type CoverThemeId = 'broadsheet' | 'obsidian' | 'blueprint' | 'botanical' | 'terminal';

export type CoverPatternId = 'grid' | 'orbits' | 'waves';

export type CoverAspectId = 'og' | 'hero';

export type AuditStatus = 'pass' | 'warn' | 'fail' | 'info';

export type AuditCategory = 'Structure' | 'SEO' | 'Accessibility' | 'Readability' | 'Security';

export interface ArticleMetadataInput {
  title: string;
  subtitle: string;
  author: string;
  handle: string;
  date: string;
  canonicalUrl: string;
  coverImageUrl: string;
  customTags: string;
  wpm: number;
}

export interface ParsedFrontmatter {
  title?: string;
  subtitle?: string;
  description?: string;
  author?: string;
  date?: string;
  canonicalUrl?: string;
  coverImageUrl?: string;
  tags?: string[];
  raw: Record<string, string | string[]>;
}

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'break' }
  | { type: 'link'; href: string; title?: string; children: InlineNode[]; isExternal: boolean; isUnsafe?: boolean }
  | { type: 'image'; src: string; alt: string; title?: string; isUnsafe?: boolean };

export interface ListItemNode {
  children: InlineNode[];
  checked?: boolean;
  subItems?: ListItemNode[];
}

export type TableAlign = 'left' | 'center' | 'right' | null;

export type BlockNode =
  | { type: 'heading'; depth: 1 | 2 | 3 | 4 | 5 | 6; slug: string; children: InlineNode[]; text: string; inferred?: boolean }
  | { type: 'paragraph'; children: InlineNode[]; text: string }
  | { type: 'blockquote'; blocks: BlockNode[]; text: string }
  | { type: 'code'; language: string; value: string; lineCount: number }
  | { type: 'list'; ordered: boolean; start: number; items: ListItemNode[] }
  | { type: 'table'; align: TableAlign[]; header: InlineNode[][]; rows: InlineNode[][][] }
  | { type: 'image'; src: string; alt: string; title?: string; isUnsafe?: boolean }
  | { type: 'hr' };

export interface SecurityEvent {
  kind: 'unsafe-url' | 'raw-html' | 'insecure-http' | 'placeholder-marker';
  excerpt: string;
  detail: string;
}

export interface LinkInfo {
  text: string;
  href: string;
  isExternal: boolean;
  isUnsafe: boolean;
  isInsecureHttp: boolean;
}

export interface ImageInfo {
  alt: string;
  src: string;
  isUnsafe: boolean;
}

export interface HeadingInfo {
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  slug: string;
  inferred: boolean;
}

export interface ParsedDocument {
  frontmatter: ParsedFrontmatter;
  body: string;
  blocks: BlockNode[];
  headings: HeadingInfo[];
  links: LinkInfo[];
  images: ImageInfo[];
  codeBlocks: Array<{ language: string; value: string; lineCount: number }>;
  paragraphs: string[];
  blockquotes: string[];
  securityEvents: SecurityEvent[];
  plainTextProse: string;
  derivedTitle: string;
  derivedSubtitle: string;
  truncated: boolean;
}

export interface ReadingTimeBreakdown {
  proseWords: number;
  codeWords: number;
  codeLines: number;
  imageCount: number;
  wpm: number;
  proseSeconds: number;
  codeSeconds: number;
  imageSeconds: number;
  totalSeconds: number;
  minutes: number;
  mediumStyleMinutes: number;
}

export interface ReadabilityReport {
  words: number;
  sentences: number;
  syllables: number;
  paragraphs: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  avgWordsPerParagraph: number;
  longestSentenceWords: number;
  longParagraphCount: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  easeLabel: string;
  passiveSentenceCount: number;
  passiveRatio: number;
  passiveExamples: string[];
  adverbCount: number;
  adverbRatio: number;
  readingTime: ReadingTimeBreakdown;
}

export interface TopicCandidate {
  phrase: string;
  score: number;
  rakeScore: number;
  sectionTfIdf: number;
  count: number;
  inTitle: boolean;
  inHeadings: boolean;
}

export interface PlatformTagSets {
  medium: string[];
  substack: string[];
  devto: string[];
  hashnode: string[];
}

export interface TopicReport {
  candidates: TopicCandidate[];
  selectedTopics: string[];
  platformTags: PlatformTagSets;
}

export interface AuditCheck {
  id: string;
  category: AuditCategory;
  label: string;
  status: AuditStatus;
  message: string;
  detail?: string;
  weight: number;
}

export interface PullQuoteCandidate {
  text: string;
  source: 'blockquote' | 'thesis';
  wordCount: number;
}

export interface AuditReport {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  checks: AuditCheck[];
  summary: {
    pass: number;
    warn: number;
    fail: number;
    info: number;
  };
  seoPreview: {
    title: string;
    description: string;
    slug: string;
    canonicalUrl: string;
    titleChars: number;
    descriptionChars: number;
  };
  pullQuotes: PullQuoteCandidate[];
}

export interface ResolvedMetadata {
  title: string;
  subtitle: string;
  author: string;
  handle: string;
  date: string;
  slug: string;
  canonicalUrl: string;
  coverImageUrl: string;
  wpm: number;
}

export interface EditorialAnalysis {
  metadata: ResolvedMetadata;
  document: ParsedDocument;
  readability: ReadabilityReport;
  topics: TopicReport;
  audit: AuditReport;
}

export interface CoverCardOptions {
  title: string;
  subtitle: string;
  author: string;
  handle?: string;
  kicker?: string;
  readingTimeMinutes: number;
  tags: string[];
  theme: CoverThemeId;
  pattern: CoverPatternId;
  aspect: CoverAspectId;
}

export interface SampleArticle {
  id: string;
  label: string;
  description: string;
  author: string;
  handle: string;
  markdown: string;
}
