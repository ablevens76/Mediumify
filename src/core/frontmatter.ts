import type { EditorialAnalysis, PlatformId } from '../types.ts';
import { sanitizeUrl, yamlQuote } from './security.ts';

function safeHttpsOrEmpty(raw: string): string {
  if (!raw.trim()) return '';
  const check = sanitizeUrl(raw, 'link');
  return check.safe && check.isExternal && check.url.startsWith('https://') ? check.url : '';
}

function stripLeadingDuplicateH1(body: string, title: string): string {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const firstNonEmpty = lines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmpty === -1) return body.trim();

  const line = (lines[firstNonEmpty] ?? '').trim();
  const atx = line.match(/^#\s+(.*?)\s*#*$/);
  if (atx && (atx[1] ?? '').trim().toLowerCase() === title.trim().toLowerCase()) {
    return lines.slice(firstNonEmpty + 1).join('\n').trim();
  }
  return body.trim();
}

export function generateFrontmatter(analysis: EditorialAnalysis, platform: PlatformId): string {
  const { metadata, topics, readability } = analysis;
  const lines: string[] = ['---'];

  const safeCanonical = safeHttpsOrEmpty(metadata.canonicalUrl);
  const safeCover = safeHttpsOrEmpty(metadata.coverImageUrl);

  switch (platform) {
    case 'devto': {
      lines.push(`title: ${yamlQuote(metadata.title)}`);
      lines.push('published: false');
      lines.push(`description: ${yamlQuote(metadata.subtitle.slice(0, 160))}`);
      lines.push(`tags: ${topics.platformTags.devto.join(', ')}`);
      if (safeCanonical) lines.push(`canonical_url: ${yamlQuote(safeCanonical)}`);
      if (safeCover) lines.push(`cover_image: ${yamlQuote(safeCover)}`);
      break;
    }
    case 'hugo': {
      lines.push(`title: ${yamlQuote(metadata.title)}`);
      lines.push(`date: ${yamlQuote(metadata.date)}`);
      lines.push('draft: true');
      lines.push(`author: ${yamlQuote(metadata.author)}`);
      lines.push(`slug: ${yamlQuote(metadata.slug)}`);
      lines.push(`summary: ${yamlQuote(metadata.subtitle)}`);
      lines.push(`readingTime: ${readability.readingTime.minutes}`);
      if (topics.selectedTopics.length > 0) {
        lines.push('tags:');
        for (const tag of topics.selectedTopics) {
          lines.push(`  - ${yamlQuote(tag)}`);
        }
      }
      break;
    }
    case 'jekyll': {
      lines.push('layout: post');
      lines.push(`title: ${yamlQuote(metadata.title)}`);
      lines.push(`date: ${yamlQuote(metadata.date)}`);
      lines.push(`author: ${yamlQuote(metadata.author)}`);
      lines.push(`description: ${yamlQuote(metadata.subtitle.slice(0, 160))}`);
      lines.push(`excerpt: ${yamlQuote(metadata.subtitle)}`);
      if (topics.selectedTopics.length > 0) {
        lines.push(`tags: [${topics.selectedTopics.map((t) => yamlQuote(t)).join(', ')}]`);
      }
      break;
    }
    case 'hashnode': {
      lines.push(`title: ${yamlQuote(metadata.title)}`);
      lines.push(`subtitle: ${yamlQuote(metadata.subtitle)}`);
      lines.push(`slug: ${yamlQuote(metadata.slug)}`);
      lines.push(`tags: [${topics.platformTags.hashnode.map((t) => yamlQuote(t)).join(', ')}]`);
      if (safeCanonical) lines.push(`canonical: ${yamlQuote(safeCanonical)}`);
      if (safeCover) lines.push(`cover: ${yamlQuote(safeCover)}`);
      break;
    }
    case 'medium':
    case 'substack': {
      lines.push(`title: ${yamlQuote(metadata.title)}`);
      lines.push(`subtitle: ${yamlQuote(metadata.subtitle)}`);
      lines.push(`author: ${yamlQuote(metadata.author)}`);
      lines.push(`date: ${yamlQuote(metadata.date)}`);
      lines.push(`reading_time_min: ${readability.readingTime.minutes}`);
      const tags = platform === 'medium' ? topics.platformTags.medium : topics.platformTags.substack;
      if (tags.length > 0) {
        lines.push('topics:');
        for (const tag of tags) {
          lines.push(`  - ${yamlQuote(tag)}`);
        }
      }
      if (safeCanonical) lines.push(`canonical_url: ${yamlQuote(safeCanonical)}`);
      break;
    }
  }

  lines.push('---');
  return lines.join('\n');
}

export function buildPackagedMarkdown(analysis: EditorialAnalysis, platform: PlatformId): string {
  const fm = generateFrontmatter(analysis, platform);
  const body =
    platform === 'devto' || platform === 'hugo' || platform === 'jekyll' || platform === 'hashnode'
      ? stripLeadingDuplicateH1(analysis.document.body, analysis.metadata.title)
      : analysis.document.body.trim();

  return `${fm}\n\n${body}\n`;
}

export function buildPlainTextExport(analysis: EditorialAnalysis): string {
  const { metadata, readability, topics, document } = analysis;
  const header = [
    metadata.title,
    '='.repeat(Math.min(72, Math.max(12, metadata.title.length))),
    metadata.subtitle ? metadata.subtitle : '',
    `By ${metadata.author} · ${metadata.date} · ${readability.readingTime.minutes} min read (${readability.words} words)`,
    topics.selectedTopics.length > 0 ? `Topics: ${topics.selectedTopics.join(', ')}` : '',
    '',
  ]
    .filter((l, idx) => l !== '' || idx === 5)
    .join('\n');

  return `${header}\n${document.plainTextProse}\n`;
}

export function buildEditorialJsonReport(analysis: EditorialAnalysis): string {
  const report = {
    schema: 'mediumify.editorial-report.v2',
    generatedOffline: true,
    metadata: analysis.metadata,
    readability: analysis.readability,
    topics: analysis.topics,
    audit: {
      score: analysis.audit.score,
      grade: analysis.audit.grade,
      summary: analysis.audit.summary,
      seoPreview: analysis.audit.seoPreview,
      pullQuotes: analysis.audit.pullQuotes,
      checks: analysis.audit.checks,
    },
    counts: {
      headings: analysis.document.headings.length,
      links: analysis.document.links.length,
      images: analysis.document.images.length,
      codeBlocks: analysis.document.codeBlocks.length,
      securityEvents: analysis.document.securityEvents.length,
    },
  };
  return JSON.stringify(report, null, 2);
}
