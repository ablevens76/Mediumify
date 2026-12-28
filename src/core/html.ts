import type {
  BlockNode,
  InlineNode,
  ListItemNode,
  ResolvedMetadata,
  TypographyPreset,
} from '../types.ts';
import { escapeHtml, sanitizeUrl } from './security.ts';

function renderInlineHtml(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'strong':
          return `<strong>${renderInlineHtml(node.children)}</strong>`;
        case 'em':
          return `<em>${renderInlineHtml(node.children)}</em>`;
        case 'strike':
          return `<del>${renderInlineHtml(node.children)}</del>`;
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'break':
          return '<br />';
        case 'link': {
          const inner = renderInlineHtml(node.children);
          if (node.isUnsafe || !node.href) {
            return `<span data-blocked-link="true">${inner}</span>`;
          }
          const titleAttr = node.title ? ` title="${escapeHtml(node.title)}"` : '';
          const relAttr = node.isExternal ? ' rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(node.href)}"${titleAttr}${relAttr}>${inner}</a>`;
        }
        case 'image': {
          if (node.isUnsafe || !node.src) {
            return `<span>[Blocked unsafe image: ${escapeHtml(node.alt || 'untitled')}]</span>`;
          }
          const titleAttr = node.title ? ` title="${escapeHtml(node.title)}"` : '';
          return `<img src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt)}"${titleAttr} />`;
        }
      }
    })
    .join('');
}

function renderListItemsHtml(items: ListItemNode[]): string {
  return items
    .map((item) => {
      const checkPrefix =
        typeof item.checked === 'boolean' ? (item.checked ? '&#9745; ' : '&#9744; ') : '';
      const nested =
        item.subItems && item.subItems.length > 0
          ? `\n<ul>\n${renderListItemsHtml(item.subItems)}\n</ul>`
          : '';
      return `<li>${checkPrefix}${renderInlineHtml(item.children)}${nested}</li>`;
    })
    .join('\n');
}

function renderBlockHtml(block: BlockNode): string {
  switch (block.type) {
    case 'heading': {
      const tag = `h${block.depth}`;
      return `<${tag} id="${escapeHtml(block.slug)}">${renderInlineHtml(block.children)}</${tag}>`;
    }
    case 'paragraph':
      return `<p>${renderInlineHtml(block.children)}</p>`;
    case 'blockquote':
      return `<blockquote>\n${block.blocks.map(renderBlockHtml).join('\n')}\n</blockquote>`;
    case 'code': {
      const langClass = block.language ? ` class="language-${escapeHtml(block.language)}"` : '';
      return `<pre><code${langClass}>${escapeHtml(block.value)}</code></pre>`;
    }
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const startAttr = block.ordered && block.start !== 1 ? ` start="${block.start}"` : '';
      return `<${tag}${startAttr}>\n${renderListItemsHtml(block.items)}\n</${tag}>`;
    }
    case 'table': {
      const head = block.header
        .map((cell, idx) => {
          const align = block.align[idx];
          const style = align ? ` style="text-align:${align}"` : '';
          return `<th${style}>${renderInlineHtml(cell)}</th>`;
        })
        .join('');
      const body = block.rows
        .map((row) => {
          const cells = row
            .map((cell, idx) => {
              const align = block.align[idx];
              const style = align ? ` style="text-align:${align}"` : '';
              return `<td${style}>${renderInlineHtml(cell)}</td>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('\n');
      return `<table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
    }
    case 'image': {
      if (block.isUnsafe || !block.src) {
        return `<figure><figcaption>[Blocked unsafe image: ${escapeHtml(block.alt || 'untitled')}]</figcaption></figure>`;
      }
      const titleAttr = block.title ? ` title="${escapeHtml(block.title)}"` : '';
      const caption = block.alt ? `<figcaption>${escapeHtml(block.alt)}</figcaption>` : '';
      return `<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}"${titleAttr} />${caption}</figure>`;
    }
    case 'hr':
      return '<hr />';
  }
}

/**
 * Generates clean, sanitized semantic HTML fragment suitable for Medium / Substack rich-text paste.
 */
export function renderSanitizedHtmlFragment(
  blocks: BlockNode[],
  metadata: ResolvedMetadata,
  includeHeader = true,
): string {
  const parts: string[] = [];

  if (includeHeader) {
    parts.push(`<header>`);
    // Avoid duplicating H1 if first block is already the same H1
    const firstIsSameH1 =
      blocks[0]?.type === 'heading' &&
      blocks[0].depth === 1 &&
      blocks[0].text.trim().toLowerCase() === metadata.title.trim().toLowerCase();

    if (!firstIsSameH1) {
      parts.push(`<h1>${escapeHtml(metadata.title)}</h1>`);
    }
    if (metadata.subtitle) {
      parts.push(`<p><em>${escapeHtml(metadata.subtitle)}</em></p>`);
    }
    parts.push(`<p><small>By ${escapeHtml(metadata.author)} · ${escapeHtml(metadata.date)}</small></p>`);
    parts.push(`</header>`);
  }

  for (const block of blocks) {
    parts.push(renderBlockHtml(block));
  }

  return parts.join('\n\n');
}

function presetStyles(preset: TypographyPreset): string {
  if (preset === 'technical') {
    return `
      body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111827; background: #ffffff; max-width: 780px; margin: 48px auto; padding: 0 24px; line-height: 1.65; }
      h1, h2, h3 { font-weight: 700; letter-spacing: -0.02em; line-height: 1.25; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #f3f4f6; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
      pre { background: #0f172a; color: #e2e8f0; padding: 18px; border-radius: 8px; overflow-x: auto; }
      pre code { background: none; padding: 0; color: inherit; }
      blockquote { border-left: 3px solid #2563eb; margin: 24px 0; padding: 4px 18px; color: #374151; }
    `;
  }
  if (preset === 'newsletter') {
    return `
      body { font-family: Georgia, 'Times New Roman', serif; color: #1c1917; background: #faf7f2; max-width: 620px; margin: 40px auto; padding: 32px; border: 1px solid #e7e5e4; line-height: 1.7; font-size: 17px; }
      h1 { font-size: 32px; line-height: 1.2; border-bottom: 2px solid #c84b31; padding-bottom: 12px; }
      h2 { font-size: 22px; margin-top: 32px; color: #9e351f; }
      blockquote { border-left: 3px solid #c84b31; margin: 24px 0; padding: 6px 18px; font-style: italic; color: #44403c; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #efeae0; padding: 2px 5px; border-radius: 3px; font-size: 0.88em; }
      pre { background: #1c1917; color: #f5f5f4; padding: 16px; border-radius: 6px; overflow-x: auto; }
    `;
  }
  return `
    body { font-family: Charter, Georgia, 'Times New Roman', serif; color: #171614; background: #ffffff; max-width: 700px; margin: 56px auto; padding: 0 24px; line-height: 1.75; font-size: 19px; }
    h1 { font-size: 42px; line-height: 1.15; letter-spacing: -0.02em; margin-bottom: 12px; }
    h2, h3 { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 700; margin-top: 40px; }
    blockquote { border-left: 3px solid #171614; margin: 28px 0; padding: 2px 20px; font-style: italic; color: #44403c; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f4f1eb; padding: 2px 6px; border-radius: 4px; font-size: 0.84em; }
    pre { background: #171614; color: #f6f2ea; padding: 20px; border-radius: 8px; overflow-x: auto; font-size: 14px; line-height: 1.55; }
  `;
}

/**
 * Generates a self-contained, zero-external-dependency HTML document for download or archival.
 */
export function renderStandaloneHtmlDocument(
  blocks: BlockNode[],
  metadata: ResolvedMetadata,
  preset: TypographyPreset = 'editorial',
  tags: string[] = [],
): string {
  const fragment = renderSanitizedHtmlFragment(blocks, metadata, true);
  const metaKeywords = tags.length > 0 ? `<meta name="keywords" content="${escapeHtml(tags.join(', '))}" />` : '';
  const metaDesc = metadata.subtitle ? `<meta name="description" content="${escapeHtml(metadata.subtitle)}" />` : '';
  const safeCanonical = metadata.canonicalUrl ? sanitizeUrl(metadata.canonicalUrl, 'link') : null;
  const canonical =
    safeCanonical && safeCanonical.safe && safeCanonical.isExternal && safeCanonical.url.startsWith('https://')
      ? `<link rel="canonical" href="${escapeHtml(safeCanonical.url)}" />`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(metadata.title)}</title>
  ${metaDesc}
  ${metaKeywords}
  ${canonical}
  <meta name="author" content="${escapeHtml(metadata.author)}" />
  <style>
    ${presetStyles(preset)}
    img { max-width: 100%; height: auto; border-radius: 6px; }
    figure { margin: 28px 0; }
    figcaption { font-size: 0.85em; color: #6b7280; text-align: center; margin-top: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 24px 0; font-size: 0.92em; }
    th, td { border: 1px solid #d6d3d1; padding: 8px 12px; text-align: left; }
    th { background: #f5f5f4; }
    a { color: #9e351f; }
    hr { border: 0; border-top: 1px solid #e7e5e4; margin: 36px 0; }
  </style>
</head>
<body>
  <article>
${fragment}
  </article>
</body>
</html>`;
}
