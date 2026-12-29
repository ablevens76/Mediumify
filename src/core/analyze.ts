import type { ArticleMetadataInput, EditorialAnalysis, ResolvedMetadata } from '../types.ts';
import { runEditorialAudit } from './audit.ts';
import { parseMarkdownDocument } from './markdown.ts';
import { analyzeReadability, DEFAULT_WPM } from './readability.ts';
import { slugify } from './security.ts';
import { extractTopics } from './topics.ts';

function formatTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultMetadata(): ArticleMetadataInput {
  return {
    title: '',
    subtitle: '',
    author: '',
    handle: '',
    date: formatTodayIso(),
    canonicalUrl: '',
    coverImageUrl: '',
    customTags: '',
    wpm: DEFAULT_WPM,
  };
}

/**
 * Full deterministic offline editorial analysis pipeline:
 * Markdown AST -> Readability & Reading Time -> RAKE + Section TF-IDF Topics -> Preflight Audit.
 */
export function analyzeArticle(
  markdown: string,
  metaInput: Partial<ArticleMetadataInput> = {},
): EditorialAnalysis {
  const document = parseMarkdownDocument(markdown);

  const title = (metaInput.title?.trim() || document.derivedTitle || 'Untitled Draft').trim();
  const subtitle = (metaInput.subtitle?.trim() || document.derivedSubtitle || '').trim();
  const author = (metaInput.author?.trim() || document.frontmatter.author || 'Anonymous').trim();
  const handle = (metaInput.handle?.trim() || '').trim();
  const date = (metaInput.date?.trim() || document.frontmatter.date || formatTodayIso()).trim();
  const canonicalUrl = (metaInput.canonicalUrl?.trim() || document.frontmatter.canonicalUrl || '').trim();
  const coverImageUrl = (metaInput.coverImageUrl?.trim() || document.frontmatter.coverImageUrl || '').trim();
  const wpm =
    typeof metaInput.wpm === 'number' && Number.isFinite(metaInput.wpm)
      ? Math.min(400, Math.max(120, Math.round(metaInput.wpm)))
      : DEFAULT_WPM;

  const metadata: ResolvedMetadata = {
    title,
    subtitle,
    author,
    handle,
    date,
    slug: slugify(title, 60),
    canonicalUrl,
    coverImageUrl,
    wpm,
  };

  const readability = analyzeReadability(document, wpm);
  const topics = extractTopics(document, title, metaInput.customTags ?? '');
  const audit = runEditorialAudit(document, metadata, readability, topics);

  return {
    metadata,
    document,
    readability,
    topics,
    audit,
  };
}
