import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeArticle } from '../src/core/analyze.ts';
import {
  buildEditorialJsonReport,
  buildPackagedMarkdown,
  buildPlainTextExport,
  generateFrontmatter,
} from '../src/core/frontmatter.ts';
import { renderSanitizedHtmlFragment, renderStandaloneHtmlDocument } from '../src/core/html.ts';
import { MAX_MARKDOWN_CHARS, parseFrontmatter, parseMarkdownDocument } from '../src/core/markdown.ts';
import { generateCoverCardSvg, wrapTextLines } from '../src/core/ogCard.ts';
import {
  analyzeReadability,
  computeImageSeconds,
  countSyllables,
  estimateReadingTime,
} from '../src/core/readability.ts';
import { SAMPLE_ARTICLES } from '../src/core/samples.ts';
import { escapeHtml, escapeXml, sanitizeUrl, slugify, slugifyFilename, yamlQuote } from '../src/core/security.ts';
import { buildPlatformTags, extractTopics } from '../src/core/topics.ts';

test('security: sanitizeUrl blocks XSS and obfuscated schemes', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)', 'link').safe, false);
  assert.equal(sanitizeUrl('JaVa\tScRiPt:alert(1)', 'link').safe, false);
  assert.equal(sanitizeUrl('java\nscript:alert(1)', 'link').safe, false);
  assert.equal(sanitizeUrl('vbscript:msgbox(1)', 'link').safe, false);
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>', 'link').safe, false);
  assert.equal(sanitizeUrl('data:image/svg+xml,<svg onload=alert(1)>', 'image').safe, false);
  assert.equal(sanitizeUrl('//evil.example/payload.js', 'link').safe, false);
  assert.equal(sanitizeUrl('#section', 'image').safe, false);

  const https = sanitizeUrl('https://example.com/post', 'link');
  assert.equal(https.safe, true);
  assert.equal(https.isExternal, true);
  assert.equal(https.isInsecureHttp, false);

  const http = sanitizeUrl('http://example.com/old', 'link');
  assert.equal(http.safe, true);
  assert.equal(http.isInsecureHttp, true);

  assert.equal(sanitizeUrl('mailto:author@example.com', 'link').safe, true);
  assert.equal(sanitizeUrl('mailto:author@example.com', 'image').safe, false);
  assert.equal(sanitizeUrl('#heading-id', 'link').safe, true);
  assert.equal(sanitizeUrl('./images/diagram.png', 'image').safe, true);
});

test('security: escaping, XML control-char stripping, YAML quoting, and Windows-safe filenames', () => {
  assert.equal(escapeHtml(`<script>"a"&'b'</script>`), '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
  assert.equal(escapeXml('A\u0000B\u0008C <tag attr="x&y">\'z\''), 'ABC &lt;tag attr=&quot;x&amp;y&quot;&gt;&apos;z&apos;');
  assert.equal(yamlQuote('Title: "Quoted" \\ path\nline2'), '"Title: \\"Quoted\\" \\\\ path line2"');
  assert.equal(slugify('Café & TypeScript: Deep Dive!'), 'cafe-typescript-deep-dive');
  assert.equal(slugifyFilename(''), 'mediumify-article');
  assert.equal(slugifyFilename('CON'), 'con-post');
  assert.equal(slugifyFilename('nul'), 'nul-post');
  assert.equal(slugifyFilename('???'), 'untitled-article');
});

test('markdown: parses frontmatter, headings, code blocks, lists, tasks, blockquotes, and tables', () => {
  const md = `---
title: "Hello Frontmatter"
subtitle: "A short deck for testing."
tags: ["TypeScript", "Testing"]
---

# Ignored Duplicate

## Section One

A paragraph with **bold**, *italic*, ~~strike~~, and \`inline()\`.

> First quote line
> second quote line

- Item one
  - Nested sub-item
- [x] Done task
- [ ] Open task

\`\`\`ts
const x = 1;
\`\`\`

| Left | Center | Right |
| :--- | :---: | ---: |
| a | b | c |
`;

  const parsed = parseMarkdownDocument(md);
  assert.equal(parsed.frontmatter.title, 'Hello Frontmatter');
  assert.deepEqual(parsed.frontmatter.tags, ['TypeScript', 'Testing']);
  assert.equal(parsed.derivedTitle, 'Hello Frontmatter');
  assert.equal(parsed.headings.length, 2);
  assert.equal(parsed.codeBlocks.length, 1);
  assert.equal(parsed.codeBlocks[0]?.language, 'ts');
  assert.equal(parsed.blockquotes.length, 1);

  const listBlock = parsed.blocks.find((b) => b.type === 'list');
  assert.ok(listBlock && listBlock.type === 'list');
  assert.equal(listBlock.items.length, 3);
  assert.equal(listBlock.items[0]?.subItems?.length, 1);
  assert.equal(listBlock.items[1]?.checked, true);
  assert.equal(listBlock.items[2]?.checked, false);

  const tableBlock = parsed.blocks.find((b) => b.type === 'table');
  assert.ok(tableBlock && tableBlock.type === 'table');
  assert.deepEqual(tableBlock.align, ['left', 'center', 'right']);
  assert.equal(tableBlock.rows.length, 1);
});

test('markdown: handles plain-text heading inference, frontmatter edge cases, and length cap', () => {
  const plain = `Why Clear Writing Works

This is a normal paragraph explaining a clear editorial thesis in plain prose.

Core Editing Rules

Another concise paragraph with clear observations for readers.`;

  const parsed = parseMarkdownDocument(plain);
  assert.equal(parsed.headings.length, 2);
  assert.equal(parsed.headings[0]?.inferred, true);
  assert.equal(parsed.headings[0]?.depth, 1);
  assert.equal(parsed.headings[1]?.depth, 2);

  // Horizontal rule without closing frontmatter should NOT be treated as frontmatter
  const notFm = parseFrontmatter('---\njust a rule\n');
  assert.deepEqual(notFm.frontmatter.raw, {});

  // Bounded input guard
  const huge = `${'word '.repeat(MAX_MARKDOWN_CHARS / 4)}`;
  const capped = parseMarkdownDocument(huge);
  assert.equal(capped.truncated, true);
  assert.ok(capped.body.length <= MAX_MARKDOWN_CHARS);
});

test('html: neutralizes raw HTML and unsafe links with zero XSS vectors', () => {
  const evil = `# Test <script>alert(1)</script>

Click [bad](javascript:alert(1)) or [tabbed](java\tscript:alert(2)).

<img src=x onerror=alert(3)>

![unsafe](data:text/html,<svg onload=alert(4)>)

[good](https://example.com/safe "Safe Link")`;

  const analysis = analyzeArticle(evil);
  const frag = renderSanitizedHtmlFragment(analysis.document.blocks, analysis.metadata);
  const standalone = renderStandaloneHtmlDocument(
    analysis.document.blocks,
    analysis.metadata,
    'editorial',
    analysis.topics.selectedTopics,
  );

  assert.equal(frag.includes('<script>'), false);
  assert.equal(frag.includes('javascript:'), false);
  assert.equal(/<img\b[^>]*\bonerror\s*=/i.test(frag), false);
  assert.equal(frag.includes('data:text/html'), false);
  assert.ok(frag.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(frag.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(frag.includes('data-blocked-link="true"'));
  assert.ok(frag.includes('rel="noopener noreferrer"'));
  assert.ok(standalone.includes('<!DOCTYPE html>'));
  assert.equal(standalone.includes('<script>'), false);
});

test('markdown & html: Round 2 regressions (nested ***bold italic***, deep blockquote cap, unsafe canonical URL)', () => {
  const doc = parseMarkdownDocument('Here is ***bold and italic*** text.');
  const html = renderSanitizedHtmlFragment(doc.blocks, {
    title: 'Test',
    subtitle: '',
    author: 'Tester',
    handle: '',
    date: '2026-12-27',
    slug: 'test',
    canonicalUrl: 'javascript:alert(9)',
    coverImageUrl: 'javascript:alert(10)',
    wpm: 238,
  }, false);
  assert.ok(html.includes('<strong><em>bold and italic</em></strong>'));

  const standalone = renderStandaloneHtmlDocument(doc.blocks, {
    title: 'Test',
    subtitle: '',
    author: 'Tester',
    handle: '',
    date: '2026-12-27',
    slug: 'test',
    canonicalUrl: 'javascript:alert(9)',
    coverImageUrl: '',
    wpm: 238,
  });
  assert.equal(standalone.includes('rel="canonical"'), false);
  assert.equal(standalone.includes('javascript:'), false);

  // 40-deep nested blockquote must NOT overflow stack
  const deepQuote = `${'> '.repeat(40)}deeply nested quote`;
  const deepDoc = parseMarkdownDocument(deepQuote);
  assert.ok(deepDoc.blocks.length >= 1);

  // Unsafe canonical/cover in frontmatter stripped from Dev.to YAML export
  const unsafeFm = analyzeArticle(`---\ntitle: "Safe Export"\ncanonical_url: "javascript:evil"\ncover_image: "javascript:evil"\n---\n\nBody text.`);
  const devtoOut = buildPackagedMarkdown(unsafeFm, 'devto');
  assert.equal(devtoOut.includes('javascript:'), false);
  assert.equal(devtoOut.includes('canonical_url:'), false);
  assert.equal(devtoOut.includes('cover_image:'), false);
});

test('readability: syllable heuristic, Flesch formulas, empty safety, and reading time breakdown', () => {
  assert.equal(countSyllables('code'), 1);
  assert.equal(countSyllables('api'), 3);
  assert.equal(countSyllables('queue'), 1);
  assert.equal(countSyllables('recipe'), 3);
  assert.equal(countSyllables('typography'), 4);

  assert.equal(computeImageSeconds(0), 0);
  assert.equal(computeImageSeconds(1), 12);
  assert.equal(computeImageSeconds(3), 12 + 11 + 10);
  assert.equal(computeImageSeconds(12), 12 + 11 + 10 + 9 + 8 + 7 + 6 + 5 + 4 + 3 + 3 + 3);

  const rt = estimateReadingTime(476, [{ value: 'const a = 1;\nconst b = 2;\n', lineCount: 2 }], 2, 238);
  assert.equal(rt.proseSeconds, 120);
  assert.equal(rt.imageSeconds, 23);
  assert.ok(rt.codeSeconds > 0);
  assert.equal(rt.totalSeconds, rt.proseSeconds + rt.codeSeconds + rt.imageSeconds);
  assert.ok(rt.minutes >= 2);

  // Empty doc produces zero cleanly (never NaN / Infinity)
  const emptyDoc = parseMarkdownDocument('');
  const emptyRead = analyzeReadability(emptyDoc);
  assert.equal(Number.isFinite(emptyRead.fleschReadingEase), true);
  assert.equal(emptyRead.fleschReadingEase, 0);
  assert.equal(emptyRead.readingTime.minutes, 0);

  // Clamping extreme WPM
  const clamped = estimateReadingTime(200, [], 0, 9999);
  assert.equal(clamped.wpm, 400);
});

test('topics: RAKE + section TF-IDF extracts relevant technical phrases and ignores code noise', () => {
  const md = `# Building Fast SQLite Pipelines in TypeScript

## Designing SQLite Schemas

SQLite enables local-first applications without heavy database clusters. When building SQLite pipelines, schema migrations and indexed queries matter.

\`\`\`ts
const returnValue = true;
function helperFunction() {
  return returnValue;
}
\`\`\`

TypeScript pairs naturally with SQLite pipelines because strict types guard every query boundary.`;

  const doc = parseMarkdownDocument(md);
  const report = extractTopics(doc, 'Building Fast SQLite Pipelines in TypeScript');
  const phrasesLower = report.candidates.map((c) => c.phrase.toLowerCase());

  assert.ok(phrasesLower.some((p) => p.includes('sqlite')));
  assert.ok(phrasesLower.some((p) => p.includes('typescript')));
  assert.equal(phrasesLower.includes('return'), false);
  assert.equal(phrasesLower.includes('returnvalue'), false);

  // Round 2 regression: word-boundary matching must NOT match "ai" inside "maintainable" or "container"
  const falsePositiveDoc = parseMarkdownDocument(`# Designing Maintainable Container Systems

Maintainable container workflows remain detailed and explainable across teams. Maintainable designs reduce domain strain.`);
  const fpTopics = extractTopics(falsePositiveDoc, 'Designing Maintainable Container Systems');
  assert.equal(fpTopics.candidates.some((c) => c.phrase.toLowerCase() === 'ai'), false);

  const platform = buildPlatformTags(['TypeScript', 'Local-First', 'SQL', 'Web Performance', 'Testing', 'Extra']);
  assert.equal(platform.medium.length, 5);
  assert.equal(platform.devto.length, 4);
  assert.ok(platform.devto.every((t) => /^[a-z0-9]+$/.test(t)));
  assert.ok(platform.hashnode.includes('local-first'));
  assert.ok(platform.hashnode.includes('web-performance'));
});

test('audit: detects heading skips, missing/generic alt text, legacy markers, and pull quotes', () => {
  const sample = SAMPLE_ARTICLES.find((s) => s.id === 'security-audit-stress-test')!;
  const analysis = analyzeArticle(sample.markdown, { author: sample.author });

  const byId = new Map(analysis.audit.checks.map((c) => [c.id, c]));
  assert.equal(byId.get('heading-hierarchy')?.status, 'warn');
  assert.equal(byId.get('url-safety')?.status, 'fail');
  assert.equal(byId.get('raw-html')?.status, 'warn');
  assert.equal(byId.get('image-alt')?.status, 'fail');
  assert.equal(byId.get('placeholder-markers')?.status, 'warn');
  assert.equal(byId.get('link-hygiene')?.status, 'warn');
  assert.ok(analysis.audit.score >= 0 && analysis.audit.score <= 100);

  // Pull-quote extraction on main sample
  const mainSample = SAMPLE_ARTICLES[0]!;
  const mainAnalysis = analyzeArticle(mainSample.markdown, { author: mainSample.author });
  assert.ok(mainAnalysis.audit.pullQuotes.length >= 1);
  assert.equal(mainAnalysis.audit.pullQuotes[0]?.source, 'blockquote');
  assert.ok(mainAnalysis.audit.score >= 80, `Expected high score on flagship sample, got ${mainAnalysis.audit.score}`);
});

test('frontmatter: generates valid quoted YAML for every platform and strips duplicate H1 for Dev.to', () => {
  const md = `# My "Tricky": Title #1

Subtitle prose explaining the article clearly and concisely.

## Body Section

Some text here.`;

  const analysis = analyzeArticle(md, {
    author: 'Aaron Blevens',
    canonicalUrl: 'https://ablevens76.github.io/post',
    date: '2026-12-27',
  });

  const devto = buildPackagedMarkdown(analysis, 'devto');
  assert.ok(devto.startsWith('---\n'));
  assert.ok(devto.includes('title: "My \\"Tricky\\": Title #1"'));
  assert.ok(devto.includes('published: false'));
  assert.ok(devto.includes('canonical_url: "https://ablevens76.github.io/post"'));
  assert.equal(devto.includes('\n# My "Tricky": Title #1'), false);

  const hugo = generateFrontmatter(analysis, 'hugo');
  assert.ok(hugo.includes('draft: true'));
  assert.ok(hugo.includes('readingTime: '));

  const jekyll = generateFrontmatter(analysis, 'jekyll');
  assert.ok(jekyll.includes('layout: post'));

  const hashnode = generateFrontmatter(analysis, 'hashnode');
  assert.ok(hashnode.includes('slug: '));

  const txt = buildPlainTextExport(analysis);
  assert.ok(txt.includes('Aaron Blevens'));

  const json = JSON.parse(buildEditorialJsonReport(analysis)) as { schema: string; generatedOffline: boolean };
  assert.equal(json.schema, 'mediumify.editorial-report.v2');
  assert.equal(json.generatedOffline, true);
});

test('ogCard: generates escaped 1200x630 and 1600x900 SVGs across themes and wraps long tokens', () => {
  const wrapped = wrapTextLines('supercalifragilisticexpialidocious and more words', 14, 2);
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped.every((l) => l.length <= 14), `Wrapped lines exceeded limit: ${JSON.stringify(wrapped)}`);
  assert.ok(wrapped[1]?.endsWith('…'));

  // Round 2 sweep: every theme x pattern generates clean standalone SVG
  const themes = ['broadsheet', 'obsidian', 'blueprint', 'botanical', 'terminal'] as const;
  const patterns = ['grid', 'orbits', 'waves'] as const;
  for (const theme of themes) {
    for (const pattern of patterns) {
      const card = generateCoverCardSvg({
        title: `Theme ${theme} ${pattern} with <special> & "chars"`,
        subtitle: 'Checking all combinations remain strictly escaped.',
        author: 'Aaron Blevens',
        readingTimeMinutes: 3,
        tags: ['VeryLongTagNameOne', 'VeryLongTagNameTwo', 'VeryLongTagNameThree'],
        theme,
        pattern,
        aspect: 'og',
      });
      assert.ok(card.startsWith('<svg '));
      assert.ok(card.endsWith('</svg>'));
      assert.equal(card.includes('<special>'), false);
    }
  }

  const svg = generateCoverCardSvg({
    title: 'XSS & <Angles> "Quoted" \'Apostrophe\'\u0000',
    subtitle: 'Checking <script>alert(1)</script> escaping & control chars\u0008.',
    author: 'A&B <Author>',
    handle: '@a&b',
    kicker: 'R&D',
    readingTimeMinutes: 5,
    tags: ['<Tag1>', 'Tag & 2', 'Tag "3"'],
    theme: 'blueprint',
    pattern: 'orbits',
    aspect: 'og',
  });

  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"'));
  assert.ok(svg.endsWith('</svg>'));
  assert.equal(svg.includes('<script>'), false);
  assert.equal(svg.includes('\u0000'), false);
  assert.equal(svg.includes('\u0008'), false);
  assert.ok(svg.includes('&lt;Angles&gt;'));
  assert.ok(svg.includes('A&amp;B &lt;Author&gt;'));

  const hero = generateCoverCardSvg({
    title: 'Hero Test',
    subtitle: 'Sub',
    author: 'Aaron',
    readingTimeMinutes: 4,
    tags: ['Engineering'],
    theme: 'obsidian',
    pattern: 'waves',
    aspect: 'hero',
  });
  assert.ok(hero.includes('viewBox="0 0 1600 900" width="1600" height="900"'));
});
