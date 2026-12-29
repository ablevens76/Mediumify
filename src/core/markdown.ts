import type {
  BlockNode,
  HeadingInfo,
  ImageInfo,
  InlineNode,
  LinkInfo,
  ListItemNode,
  ParsedDocument,
  ParsedFrontmatter,
  SecurityEvent,
  TableAlign,
} from '../types.ts';
import { sanitizeUrl, slugify } from './security.ts';

export const MAX_MARKDOWN_CHARS = 500_000;
const MAX_INLINE_DEPTH = 8;
const MAX_BLOCK_DEPTH = 6;

const HTML_TAG_PATTERN = /<\/?(?:script|style|iframe|object|embed|svg|math|form|input|button|textarea|select|link|meta|base|img|a|div|span|p|br|hr|table|tr|td|th|section|article|header|footer|video|audio|source|details|summary)(?:\s[^>]*)?>/i;
const RAW_ON_HANDLER_PATTERN = /\bon[a-z]{3,20}\s*=/i;
const PLACEHOLDER_MARKER_PATTERN = /\[\[\[[\s\S]*?\]\]\]/g;

function normalizeNewlines(raw: string): string {
  return raw.replace(/\r\n?/g, '\n');
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    const inner = trimmed.slice(1, -1);
    if (trimmed.startsWith('"')) {
      return inner.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    return inner.replace(/''/g, "'");
  }
  return trimmed;
}

/**
 * Parses a safe subset of YAML frontmatter without eval or external YAML libraries.
 */
export function parseFrontmatter(input: string): { frontmatter: ParsedFrontmatter; body: string } {
  const normalized = normalizeNewlines(input);
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: { raw: {} }, body: normalized };
  }

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) {
    return { frontmatter: { raw: {} }, body: normalized };
  }

  const afterFence = normalized.slice(endIdx + 4);
  if (afterFence.length > 0 && afterFence[0] !== '\n') {
    return { frontmatter: { raw: {} }, body: normalized };
  }

  const headerLines = normalized.slice(4, endIdx).split('\n');
  const body = afterFence.startsWith('\n') ? afterFence.slice(1) : afterFence;

  const raw: Record<string, string | string[]> = {};
  let currentListKey: string | null = null;

  for (const line of headerLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (currentListKey && /^-\s+/.test(trimmed)) {
      const item = stripOuterQuotes(trimmed.replace(/^-\s+/, ''));
      const existing = raw[currentListKey];
      if (Array.isArray(existing)) {
        existing.push(item);
      } else {
        raw[currentListKey] = [item];
      }
      continue;
    }

    currentListKey = null;
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;

    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const rest = line.slice(colonIdx + 1).trim();

    if (!rest) {
      raw[key] = [];
      currentListKey = key;
      continue;
    }

    if (rest.startsWith('[') && rest.endsWith(']')) {
      const items = rest
        .slice(1, -1)
        .split(',')
        .map((s) => stripOuterQuotes(s))
        .filter(Boolean);
      raw[key] = items;
      continue;
    }

    raw[key] = stripOuterQuotes(rest);
  }

  const getString = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const v = raw[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return undefined;
  };

  const getTags = (): string[] | undefined => {
    const v = raw.tags ?? raw.topics ?? raw.categories ?? raw.keywords;
    if (Array.isArray(v)) {
      const clean = v.map((s) => s.trim()).filter(Boolean);
      return clean.length > 0 ? clean : undefined;
    }
    if (typeof v === 'string' && v.trim()) {
      const clean = v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return clean.length > 0 ? clean : undefined;
    }
    return undefined;
  };

  return {
    frontmatter: {
      title: getString('title'),
      subtitle: getString('subtitle', 'dek', 'summary'),
      description: getString('description', 'excerpt', 'summary'),
      author: getString('author', 'byline'),
      date: getString('date', 'published', 'published_at', 'publishedat'),
      canonicalUrl: getString('canonical_url', 'canonical', 'canonicalurl'),
      coverImageUrl: getString('cover_image', 'cover', 'image'),
      tags: getTags(),
      raw,
    },
    body,
  };
}

interface ParseContext {
  links: LinkInfo[];
  images: ImageInfo[];
  securityEvents: SecurityEvent[];
  headingSlugCounts: Map<string, number>;
}

function recordRawHtmlWarning(text: string, ctx: ParseContext): void {
  if (HTML_TAG_PATTERN.test(text) || RAW_ON_HANDLER_PATTERN.test(text)) {
    ctx.securityEvents.push({
      kind: 'raw-html',
      excerpt: text.slice(0, 80),
      detail: 'Raw HTML tags are escaped and rendered as inert text to prevent XSS.',
    });
  }
}

function inlineToPlainText(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.value;
        case 'break':
          return ' ';
        case 'image':
          return node.alt;
        case 'strong':
        case 'em':
        case 'strike':
        case 'link':
          return inlineToPlainText(node.children);
      }
    })
    .join('');
}

function makeUniqueSlug(headingText: string, ctx: ParseContext): string {
  const base = slugify(headingText, 64);
  const count = ctx.headingSlugCounts.get(base) ?? 0;
  ctx.headingSlugCounts.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

function parseLinkTarget(rawInside: string): { url: string; title?: string } {
  const trimmed = rawInside.trim();
  if (!trimmed) return { url: '' };

  if (trimmed.startsWith('<')) {
    const closeAngle = trimmed.indexOf('>');
    if (closeAngle !== -1) {
      const url = trimmed.slice(1, closeAngle).trim();
      const rest = trimmed.slice(closeAngle + 1).trim();
      const titleMatch = rest.match(/^["']([^"']*)["']$/);
      return { url, title: titleMatch?.[1] };
    }
  }

  const spaceIdx = trimmed.search(/\s/);
  if (spaceIdx === -1) return { url: trimmed };

  const url = trimmed.slice(0, spaceIdx);
  const rest = trimmed.slice(spaceIdx + 1).trim();
  const titleMatch = rest.match(/^["']([^"']*)["']$/);
  return { url, title: titleMatch?.[1] };
}

function findClosingBracket(src: string, start: number, openCh: string, closeCh: string): number {
  let depth = 0;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length) {
      i += 1;
      continue;
    }
    if (ch === openCh) depth += 1;
    else if (ch === closeCh) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Linear-bounded inline parser supporting bold, italic, strikethrough, inline code,
 * links, images, backslash escapes, and hard breaks. Never executes raw HTML.
 */
export function parseInline(input: string, ctx: ParseContext, depth = 0): InlineNode[] {
  if (depth >= MAX_INLINE_DEPTH || input.length === 0) {
    return input ? [{ type: 'text', value: input }] : [];
  }

  const nodes: InlineNode[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) {
      nodes.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  let i = 0;
  while (i < input.length) {
    const ch = input[i] ?? '';

    // Backslash escape for punctuation
    if (ch === '\\' && i + 1 < input.length) {
      const next = input[i + 1] ?? '';
      if (/[\\`*_{}[\]()#+\-.!~|>]/.test(next)) {
        buffer += next;
        i += 2;
        continue;
      }
    }

    // Inline code span (supports multi-backtick delimiters)
    if (ch === '`') {
      let ticks = 0;
      while (input[i + ticks] === '`') ticks += 1;
      const fence = '`'.repeat(ticks);
      const closeIdx = input.indexOf(fence, i + ticks);
      if (closeIdx !== -1) {
        flush();
        const codeVal = input.slice(i + ticks, closeIdx).replace(/\n/g, ' ');
        nodes.push({ type: 'code', value: codeVal });
        i = closeIdx + ticks;
        continue;
      }
      buffer += fence;
      i += ticks;
      continue;
    }

    // Image ![alt](url "title")
    if (ch === '!' && input[i + 1] === '[') {
      const closeBracket = findClosingBracket(input, i + 1, '[', ']');
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingBracket(input, closeBracket + 1, '(', ')');
        if (closeParen !== -1) {
          flush();
          const alt = input.slice(i + 2, closeBracket).trim();
          const target = parseLinkTarget(input.slice(closeBracket + 2, closeParen));
          const safe = sanitizeUrl(target.url, 'image');
          ctx.images.push({ alt, src: safe.safe ? safe.url : target.url, isUnsafe: !safe.safe });
          if (!safe.safe) {
            ctx.securityEvents.push({
              kind: 'unsafe-url',
              excerpt: target.url.slice(0, 80),
              detail: safe.reason ?? 'Unsafe image URL blocked.',
            });
          } else if (safe.isInsecureHttp) {
            ctx.securityEvents.push({
              kind: 'insecure-http',
              excerpt: safe.url.slice(0, 80),
              detail: 'Image uses insecure http:// URL instead of https://.',
            });
          }
          nodes.push({
            type: 'image',
            src: safe.safe ? safe.url : '',
            alt,
            title: target.title,
            isUnsafe: !safe.safe,
          });
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Link [label](url "title")
    if (ch === '[') {
      const closeBracket = findClosingBracket(input, i, '[', ']');
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingBracket(input, closeBracket + 1, '(', ')');
        if (closeParen !== -1) {
          flush();
          const labelRaw = input.slice(i + 1, closeBracket);
          const target = parseLinkTarget(input.slice(closeBracket + 2, closeParen));
          const safe = sanitizeUrl(target.url, 'link');
          const children = parseInline(labelRaw, ctx, depth + 1);
          const labelText = inlineToPlainText(children);

          ctx.links.push({
            text: labelText,
            href: safe.safe ? safe.url : target.url,
            isExternal: safe.isExternal,
            isUnsafe: !safe.safe,
            isInsecureHttp: safe.isInsecureHttp,
          });

          if (!safe.safe) {
            ctx.securityEvents.push({
              kind: 'unsafe-url',
              excerpt: `[${labelText}](${target.url})`.slice(0, 80),
              detail: safe.reason ?? 'Unsafe link URL blocked.',
            });
          } else if (safe.isInsecureHttp) {
            ctx.securityEvents.push({
              kind: 'insecure-http',
              excerpt: safe.url.slice(0, 80),
              detail: 'Link uses insecure http:// instead of https://.',
            });
          }

          nodes.push({
            type: 'link',
            href: safe.safe ? safe.url : '',
            title: target.title,
            children,
            isExternal: safe.isExternal,
            isUnsafe: !safe.safe,
          });
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Strikethrough ~~text~~
    if (ch === '~' && input[i + 1] === '~') {
      const closeIdx = input.indexOf('~~', i + 2);
      if (closeIdx > i + 2) {
        flush();
        nodes.push({
          type: 'strike',
          children: parseInline(input.slice(i + 2, closeIdx), ctx, depth + 1),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // Bold+Italic ***text*** or ___text___
    if (
      (ch === '*' && input[i + 1] === '*' && input[i + 2] === '*') ||
      (ch === '_' && input[i + 1] === '_' && input[i + 2] === '_')
    ) {
      const marker = ch.repeat(3);
      const closeIdx = input.indexOf(marker, i + 3);
      const validBoundary = ch === '*' || i === 0 || !/[a-zA-Z0-9]/.test(input[i - 1] ?? '');
      if (validBoundary && closeIdx > i + 3) {
        flush();
        nodes.push({
          type: 'strong',
          children: [
            {
              type: 'em',
              children: parseInline(input.slice(i + 3, closeIdx), ctx, depth + 1),
            },
          ],
        });
        i = closeIdx + 3;
        continue;
      }
    }

    // Bold **text** or __text__
    if ((ch === '*' && input[i + 1] === '*') || (ch === '_' && input[i + 1] === '_')) {
      const marker = ch + ch;
      const closeIdx = input.indexOf(marker, i + 2);
      const validBoundary =
        ch === '*' || i === 0 || !/[a-zA-Z0-9]/.test(input[i - 1] ?? '');
      if (validBoundary && closeIdx > i + 2) {
        flush();
        nodes.push({
          type: 'strong',
          children: parseInline(input.slice(i + 2, closeIdx), ctx, depth + 1),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // Italic *text* or _text_
    if (ch === '*' || ch === '_') {
      const prev = input[i - 1] ?? '';
      const next = input[i + 1] ?? '';
      const validOpen =
        next !== '' &&
        !/\s/.test(next) &&
        (ch === '*' || i === 0 || !/[a-zA-Z0-9]/.test(prev));
      if (validOpen) {
        let closeIdx = -1;
        for (let j = i + 1; j < input.length; j += 1) {
          if (input[j] === '\\') {
            j += 1;
            continue;
          }
          if (input[j] === ch && input[j + 1] !== ch && !/\s/.test(input[j - 1] ?? '')) {
            if (ch === '_' && j + 1 < input.length && /[a-zA-Z0-9]/.test(input[j + 1] ?? '')) {
              continue;
            }
            closeIdx = j;
            break;
          }
        }
        if (closeIdx > i + 1) {
          flush();
          nodes.push({
            type: 'em',
            children: parseInline(input.slice(i + 1, closeIdx), ctx, depth + 1),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    // Explicit bare newline inside paragraph
    if (ch === '\n') {
      flush();
      nodes.push({ type: 'break' });
      i += 1;
      continue;
    }

    buffer += ch;
    i += 1;
  }

  flush();
  return nodes;
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignRow(line: string): TableAlign[] | null {
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const aligns: TableAlign[] = [];
  for (const cell of cells) {
    if (!/^:?-{3,}:?$/.test(cell)) return null;
    if (cell.startsWith(':') && cell.endsWith(':')) aligns.push('center');
    else if (cell.endsWith(':')) aligns.push('right');
    else if (cell.startsWith(':')) aligns.push('left');
    else aligns.push(null);
  }
  return aligns;
}

function isHorizontalRule(line: string): boolean {
  const trimmed = line.trim();
  return /^(\*{3,}|-{3,}|_{3,})$/.test(trimmed.replace(/\s+/g, ''));
}

function isAtxHeading(line: string): { depth: 1 | 2 | 3 | 4 | 5 | 6; text: string } | null {
  const match = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
  if (!match) return null;
  const hashes = match[1] ?? '#';
  const content = (match[2] ?? '').trim();
  if (!content) return null;
  return { depth: hashes.length as 1 | 2 | 3 | 4 | 5 | 6, text: content };
}

function isFenceStart(line: string): { char: '`' | '~'; count: number; lang: string } | null {
  const match = line.match(/^(`{3,}|~{3,})\s*([a-zA-Z0-9_+#.-]*)/);
  if (!match) return null;
  const fence = match[1] ?? '```';
  return {
    char: fence[0] as '`' | '~',
    count: fence.length,
    lang: (match[2] ?? '').trim().toLowerCase(),
  };
}

function isStandaloneImageLine(line: string): { alt: string; rawTarget: string } | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('![')) return null;
  const closeBracket = findClosingBracket(trimmed, 1, '[', ']');
  if (closeBracket === -1 || trimmed[closeBracket + 1] !== '(') return null;
  const closeParen = findClosingBracket(trimmed, closeBracket + 1, '(', ')');
  if (closeParen !== trimmed.length - 1) return null;
  return {
    alt: trimmed.slice(2, closeBracket).trim(),
    rawTarget: trimmed.slice(closeBracket + 2, closeParen),
  };
}

function isListLine(line: string): { indent: number; ordered: boolean; start: number; text: string } | null {
  const unordered = line.match(/^(\s*)[-*+]\s+(.*)$/);
  if (unordered) {
    return {
      indent: (unordered[1] ?? '').length,
      ordered: false,
      start: 1,
      text: unordered[2] ?? '',
    };
  }
  const ordered = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
  if (ordered) {
    return {
      indent: (ordered[1] ?? '').length,
      ordered: true,
      start: Number.parseInt(ordered[2] ?? '1', 10) || 1,
      text: ordered[3] ?? '',
    };
  }
  return null;
}

function parseListItem(text: string, ctx: ParseContext): ListItemNode {
  const taskMatch = text.match(/^\[([ xX])\]\s+(.*)$/);
  if (taskMatch) {
    const checked = (taskMatch[1] ?? '').toLowerCase() === 'x';
    return { checked, children: parseInline(taskMatch[2] ?? '', ctx) };
  }
  return { children: parseInline(text, ctx) };
}

function looksLikePlainTextHeading(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 4 || trimmed.length > 72) return false;
  if (/[.?!,:;]$/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  if (/^[-*+>|#`]/.test(trimmed)) return false;
  if (trimmed.includes('[[[')) return false;

  const words = trimmed.split(/\s+/);
  if (words.length > 10) return false;

  // ALL CAPS heading heuristic
  if (/^[A-Z0-9\s&'—-]+$/.test(trimmed) && /[A-Z]{2,}/.test(trimmed)) return true;

  // Title Case heuristic (most content words start uppercase)
  const significant = words.filter((w) => w.length > 3);
  if (significant.length >= 2) {
    const capCount = significant.filter((w) => /^[A-Z]/.test(w)).length;
    if (capCount / significant.length >= 0.75) return true;
  }

  return false;
}

function parseBlocks(
  lines: string[],
  ctx: ParseContext,
  allowHeadingInference: boolean,
  blockDepth = 0,
): BlockNode[] {
  if (blockDepth >= MAX_BLOCK_DEPTH) {
    const raw = lines.join(' ').trim();
    return raw ? [{ type: 'paragraph', children: parseInline(raw, ctx), text: raw }] : [];
  }

  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = isFenceStart(trimmed);
    if (fence) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const candidate = (lines[i] ?? '').trim();
        if (
          candidate.startsWith(fence.char.repeat(fence.count)) &&
          candidate.replace(new RegExp(`^${fence.char}+`), '').trim() === ''
        ) {
          i += 1;
          break;
        }
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      const value = codeLines.join('\n');
      blocks.push({
        type: 'code',
        language: fence.lang,
        value,
        lineCount: codeLines.length,
      });
      continue;
    }

    // ATX heading
    const atx = isAtxHeading(trimmed);
    if (atx) {
      recordRawHtmlWarning(atx.text, ctx);
      const children = parseInline(atx.text, ctx);
      const plain = inlineToPlainText(children);
      blocks.push({
        type: 'heading',
        depth: atx.depth,
        slug: makeUniqueSlug(plain, ctx),
        children,
        text: plain,
      });
      i += 1;
      continue;
    }

    // Setext heading (next line === or ---)
    if (i + 1 < lines.length) {
      const nextTrimmed = (lines[i + 1] ?? '').trim();
      if (/^={3,}$/.test(nextTrimmed) && !isListLine(line) && !trimmed.startsWith('>')) {
        recordRawHtmlWarning(trimmed, ctx);
        const children = parseInline(trimmed, ctx);
        const plain = inlineToPlainText(children);
        blocks.push({
          type: 'heading',
          depth: 1,
          slug: makeUniqueSlug(plain, ctx),
          children,
          text: plain,
        });
        i += 2;
        continue;
      }
      if (/^-{3,}$/.test(nextTrimmed) && !isListLine(line) && !trimmed.startsWith('>') && !isHorizontalRule(line)) {
        recordRawHtmlWarning(trimmed, ctx);
        const children = parseInline(trimmed, ctx);
        const plain = inlineToPlainText(children);
        blocks.push({
          type: 'heading',
          depth: 2,
          slug: makeUniqueSlug(plain, ctx),
          children,
          text: plain,
        });
        i += 2;
        continue;
      }
    }

    // Horizontal rule
    if (isHorizontalRule(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // GFM pipe table
    if (i + 1 < lines.length && trimmed.includes('|')) {
      const aligns = parseTableAlignRow((lines[i + 1] ?? '').trim());
      if (aligns) {
        const headerCells = splitTableRow(trimmed).map((cell) => {
          recordRawHtmlWarning(cell, ctx);
          return parseInline(cell, ctx);
        });
        const rows: InlineNode[][][] = [];
        i += 2;
        while (i < lines.length) {
          const rowLine = (lines[i] ?? '').trim();
          if (!rowLine || !rowLine.includes('|')) break;
          rows.push(
            splitTableRow(rowLine).map((cell) => {
              recordRawHtmlWarning(cell, ctx);
              return parseInline(cell, ctx);
            }),
          );
          i += 1;
        }
        blocks.push({
          type: 'table',
          align: aligns,
          header: headerCells,
          rows,
        });
        continue;
      }
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
        quoteLines.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const innerBlocks = parseBlocks(quoteLines, ctx, false, blockDepth + 1);
      const text = innerBlocks
        .map((b) => ('text' in b ? b.text : ''))
        .filter(Boolean)
        .join(' ')
        .trim();
      blocks.push({ type: 'blockquote', blocks: innerBlocks, text });
      continue;
    }

    // List (supports 1 level of nested sub-items)
    const firstList = isListLine(line);
    if (firstList) {
      const items: ListItemNode[] = [];
      const baseIndent = firstList.indent;
      while (i < lines.length) {
        const itemMatch = isListLine(lines[i] ?? '');
        if (!itemMatch || itemMatch.ordered !== firstList.ordered && itemMatch.indent <= baseIndent) break;
        recordRawHtmlWarning(itemMatch.text, ctx);
        if (itemMatch.indent > baseIndent && items.length > 0) {
          const parent = items[items.length - 1];
          if (parent) {
            if (!parent.subItems) parent.subItems = [];
            parent.subItems.push(parseListItem(itemMatch.text, ctx));
          }
        } else {
          items.push(parseListItem(itemMatch.text, ctx));
        }
        i += 1;
      }
      blocks.push({
        type: 'list',
        ordered: firstList.ordered,
        start: firstList.start,
        items,
      });
      continue;
    }

    // Standalone image block
    const imgOnly = isStandaloneImageLine(trimmed);
    if (imgOnly) {
      const target = parseLinkTarget(imgOnly.rawTarget);
      const safe = sanitizeUrl(target.url, 'image');
      ctx.images.push({ alt: imgOnly.alt, src: safe.safe ? safe.url : target.url, isUnsafe: !safe.safe });
      if (!safe.safe) {
        ctx.securityEvents.push({
          kind: 'unsafe-url',
          excerpt: target.url.slice(0, 80),
          detail: safe.reason ?? 'Unsafe image URL blocked.',
        });
      } else if (safe.isInsecureHttp) {
        ctx.securityEvents.push({
          kind: 'insecure-http',
          excerpt: safe.url.slice(0, 80),
          detail: 'Image uses insecure http:// URL instead of https://.',
        });
      }
      blocks.push({
        type: 'image',
        src: safe.safe ? safe.url : '',
        alt: imgOnly.alt,
        title: target.title,
        isUnsafe: !safe.safe,
      });
      i += 1;
      continue;
    }

    // Collect contiguous paragraph lines
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? '';
      const curTrim = cur.trim();
      if (!curTrim) break;
      if (
        paraLines.length > 0 &&
        (isAtxHeading(curTrim) ||
          isFenceStart(curTrim) ||
          isHorizontalRule(curTrim) ||
          curTrim.startsWith('>') ||
          isListLine(cur) ||
          isStandaloneImageLine(curTrim))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }

    const joined = paraLines.join('\n');
    recordRawHtmlWarning(joined, ctx);

    const placeholderMatches = joined.match(PLACEHOLDER_MARKER_PATTERN);
    if (placeholderMatches) {
      for (const m of placeholderMatches) {
        ctx.securityEvents.push({
          kind: 'placeholder-marker',
          excerpt: m.slice(0, 80),
          detail: 'Legacy [[[ image prompt ]]] placeholder detected — replace with real media or remove before publishing.',
        });
      }
    }

    // Heuristic plain-text heading inference when draft contains zero explicit Markdown headings
    if (allowHeadingInference && paraLines.length === 1 && looksLikePlainTextHeading(joined)) {
      const children = parseInline(joined, ctx);
      const plain = inlineToPlainText(children);
      blocks.push({
        type: 'heading',
        depth: blocks.some((b) => b.type === 'heading') ? 2 : 1,
        slug: makeUniqueSlug(plain, ctx),
        children,
        text: plain,
        inferred: true,
      });
      continue;
    }

    const children = parseInline(joined, ctx);
    const plain = inlineToPlainText(children);
    blocks.push({ type: 'paragraph', children, text: plain });
  }

  return blocks;
}

function collectSummary(blocks: BlockNode[]) {
  const headings: HeadingInfo[] = [];
  const codeBlocks: Array<{ language: string; value: string; lineCount: number }> = [];
  const paragraphs: string[] = [];
  const blockquotes: string[] = [];
  const proseParts: string[] = [];

  const walk = (items: BlockNode[]) => {
    for (const block of items) {
      switch (block.type) {
        case 'heading':
          headings.push({
            depth: block.depth,
            text: block.text,
            slug: block.slug,
            inferred: Boolean(block.inferred),
          });
          proseParts.push(block.text);
          break;
        case 'paragraph':
          paragraphs.push(block.text);
          proseParts.push(block.text);
          break;
        case 'blockquote':
          if (block.text) {
            blockquotes.push(block.text);
            proseParts.push(block.text);
          }
          break;
        case 'code':
          codeBlocks.push({
            language: block.language,
            value: block.value,
            lineCount: block.lineCount,
          });
          break;
        case 'list':
          for (const item of block.items) {
            const t = inlineToPlainText(item.children);
            if (t) proseParts.push(t);
            if (item.subItems) {
              for (const sub of item.subItems) {
                const st = inlineToPlainText(sub.children);
                if (st) proseParts.push(st);
              }
            }
          }
          break;
        case 'table':
          proseParts.push(block.header.map(inlineToPlainText).join(' '));
          for (const row of block.rows) {
            proseParts.push(row.map(inlineToPlainText).join(' '));
          }
          break;
        case 'image':
        case 'hr':
          break;
      }
    }
  };

  walk(blocks);
  return {
    headings,
    codeBlocks,
    paragraphs,
    blockquotes,
    plainTextProse: proseParts.join('\n\n').trim(),
  };
}

/**
 * Main entry point: parses Markdown or plain text into a safe, sanitized AST.
 */
export function parseMarkdownDocument(rawInput: string): ParsedDocument {
  const truncated = rawInput.length > MAX_MARKDOWN_CHARS;
  const bounded = truncated ? rawInput.slice(0, MAX_MARKDOWN_CHARS) : rawInput;
  const { frontmatter, body } = parseFrontmatter(bounded);

  const lines = body.split('\n');
  const hasExplicitHeadings = lines.some((l, idx) => {
    const t = l.trim();
    if (isAtxHeading(t)) return true;
    if (/^={3,}$/.test(t) && idx > 0 && (lines[idx - 1] ?? '').trim().length > 0) return true;
    return false;
  });

  const ctx: ParseContext = {
    links: [],
    images: [],
    securityEvents: [],
    headingSlugCounts: new Map(),
  };

  const blocks = parseBlocks(lines, ctx, !hasExplicitHeadings);
  const summary = collectSummary(blocks);

  const firstH1 = summary.headings.find((h) => h.depth === 1)?.text;
  const firstHeading = summary.headings[0]?.text;
  const derivedTitle =
    frontmatter.title || firstH1 || firstHeading || summary.paragraphs[0]?.slice(0, 72) || 'Untitled Draft';

  const firstPara = summary.paragraphs[0] ?? '';
  const derivedSubtitle =
    frontmatter.subtitle ||
    frontmatter.description ||
    (firstPara.length > 0 && firstPara.length <= 220 ? firstPara : firstPara.slice(0, 157).trimEnd() + (firstPara.length > 157 ? '…' : ''));

  return {
    frontmatter,
    body,
    blocks,
    headings: summary.headings,
    links: ctx.links,
    images: ctx.images,
    codeBlocks: summary.codeBlocks,
    paragraphs: summary.paragraphs,
    blockquotes: summary.blockquotes,
    securityEvents: ctx.securityEvents,
    plainTextProse: summary.plainTextProse,
    derivedTitle,
    derivedSubtitle,
    truncated,
  };
}
