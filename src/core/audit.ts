import type {
  AuditCheck,
  AuditReport,
  AuditStatus,
  ParsedDocument,
  PullQuoteCandidate,
  ReadabilityReport,
  ResolvedMetadata,
  TopicReport,
} from '../types.ts';
import { tokenizeWords } from './readability.ts';

const GENERIC_ALT_WORDS = new Set([
  'image', 'img', 'photo', 'picture', 'pic', 'screenshot', 'screen shot', 'figure', 'graphic', 'untitled',
]);

const GENERIC_LINK_ANCHORS = new Set([
  'click here', 'here', 'read more', 'learn more', 'link', 'this link', 'this', 'more', 'source',
]);

const CLARITY_SIGNAL_WORDS = new Set([
  'guide', 'how', 'why', 'practical', 'complete', 'build', 'building', 'design', 'designing',
  'lessons', 'mistakes', 'patterns', 'architecture', 'benchmark', 'explained', 'framework',
  'blueprint', 'checklist', 'playbook', 'deep', 'audit', 'offline', 'local', 'ship', 'shipping',
  'without', 'better', 'faster', 'safer', 'tested', 'proven',
]);

function gradeFromScore(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function statusMultiplier(status: AuditStatus): number {
  if (status === 'pass') return 1;
  if (status === 'warn') return 0.55;
  if (status === 'info') return 0.85;
  return 0;
}

export function extractPullQuotes(doc: ParsedDocument): PullQuoteCandidate[] {
  const candidates: PullQuoteCandidate[] = [];
  const seen = new Set<string>();

  for (const bq of doc.blockquotes) {
    const cleaned = bq.replace(/\s+/g, ' ').trim();
    const wc = tokenizeWords(cleaned).length;
    if (wc >= 6 && wc <= 42) {
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({ text: cleaned, source: 'blockquote', wordCount: wc });
      }
    }
  }

  // Detect punchy thesis sentences suitable for pull-quotes
  for (const para of doc.paragraphs) {
    const sentences = para.split(/(?<=[.!?])\s+/);
    for (const raw of sentences) {
      const s = raw.replace(/\s+/g, ' ').trim();
      if (s.includes('http://') || s.includes('https://') || s.includes('[[[')) continue;
      const wc = tokenizeWords(s).length;
      if (wc < 11 || wc > 28) continue;
      const isStrongStatement =
        /^(?!for example|however|in addition|on the other hand)/i.test(s) &&
        (/[—:;]/.test(s) || /\b(never|always|every|most|real|actual|matter|matters|trust|clarity|simplicity|speed|craft)\b/i.test(s));
      if (!isStrongStatement) continue;
      const key = s.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({ text: s, source: 'thesis', wordCount: wc });
      }
      if (candidates.length >= 6) return candidates;
    }
  }

  return candidates.slice(0, 6);
}

/**
 * Deterministic Structural, SEO, Accessibility, Readability & Security preflight audit.
 */
export function runEditorialAudit(
  doc: ParsedDocument,
  meta: ResolvedMetadata,
  readability: ReadabilityReport,
  topics: TopicReport,
): AuditReport {
  const checks: AuditCheck[] = [];

  // --- STRUCTURE ---
  const h1Count = doc.headings.filter((h) => h.depth === 1).length;
  const h2Count = doc.headings.filter((h) => h.depth === 2).length;
  const inferredCount = doc.headings.filter((h) => h.inferred).length;

  if (h1Count === 1) {
    checks.push({
      id: 'h1-single',
      category: 'Structure',
      label: 'Single H1 headline',
      status: 'pass',
      message: 'Document contains exactly one H1 heading.',
      weight: 8,
    });
  } else if (h1Count === 0 && meta.title !== 'Untitled Draft') {
    checks.push({
      id: 'h1-single',
      category: 'Structure',
      label: 'Headline from metadata',
      status: 'info',
      message: 'No inline H1 in Markdown body — title supplied via frontmatter or metadata.',
      detail: 'Recommended for Dev.to/Hugo/Jekyll where platforms render the frontmatter title as H1.',
      weight: 8,
    });
  } else if (h1Count === 0) {
    checks.push({
      id: 'h1-single',
      category: 'Structure',
      label: 'Missing H1 headline',
      status: 'fail',
      message: 'Add a top-level "# Title" heading or set the title in Metadata.',
      weight: 8,
    });
  } else {
    checks.push({
      id: 'h1-single',
      category: 'Structure',
      label: 'Multiple H1 headings',
      status: 'warn',
      message: `Found ${h1Count} H1 headings. Use a single H1 and demote section titles to H2 (##).`,
      weight: 8,
    });
  }

  // Heading hierarchy skip audit (e.g., H1 -> H3, H2 -> H4)
  const skips: string[] = [];
  for (let i = 1; i < doc.headings.length; i += 1) {
    const prev = doc.headings[i - 1];
    const cur = doc.headings[i];
    if (prev && cur && cur.depth > prev.depth + 1) {
      skips.push(`H${prev.depth} → H${cur.depth} ("${cur.text.slice(0, 40)}")`);
    }
  }
  checks.push(
    skips.length === 0
      ? {
          id: 'heading-hierarchy',
          category: 'Structure',
          label: 'Clean heading hierarchy',
          status: 'pass',
          message:
            inferredCount > 0
              ? `No skipped heading levels (${inferredCount} inferred from plain text — consider explicit # markers).`
              : 'All heading transitions step cleanly without skipped levels.',
          weight: 9,
        }
      : {
          id: 'heading-hierarchy',
          category: 'Structure',
          label: 'Skipped heading levels',
          status: 'warn',
          message: `Found ${skips.length} heading skip${skips.length === 1 ? '' : 's'} that hurt screen readers and TOC outlines.`,
          detail: skips.slice(0, 4).join('; '),
          weight: 9,
        },
  );

  // Subheading cadence (~1 H2 per 350 words for longer drafts)
  const expectedH2 = readability.words >= 450 ? Math.max(1, Math.floor(readability.words / 350)) : 0;
  if (expectedH2 === 0 || h2Count >= expectedH2) {
    checks.push({
      id: 'subheading-cadence',
      category: 'Structure',
      label: 'Subheading cadence',
      status: 'pass',
      message:
        expectedH2 === 0
          ? `Short draft (${readability.words} words) with ${h2Count} H2 section${h2Count === 1 ? '' : 's'}.`
          : `${h2Count} H2 sections across ${readability.words} words keeps long-form reading scannable.`,
      weight: 6,
    });
  } else {
    checks.push({
      id: 'subheading-cadence',
      category: 'Structure',
      label: 'Sparse H2 subheadings',
      status: 'warn',
      message: `Found ${h2Count} H2 sections for ${readability.words} words — aim for at least ${expectedH2} (~1 per 350 words).`,
      weight: 6,
    });
  }

  // --- SEO & METADATA ---
  const titleLen = meta.title.trim().length;
  if (titleLen >= 40 && titleLen <= 65) {
    checks.push({
      id: 'title-length',
      category: 'SEO',
      label: 'Title length sweet spot',
      status: 'pass',
      message: `${titleLen} characters — fits most search & social previews without truncation.`,
      weight: 9,
    });
  } else if (titleLen >= 20 && titleLen <= 80) {
    checks.push({
      id: 'title-length',
      category: 'SEO',
      label: 'Title length acceptable',
      status: 'warn',
      message: `${titleLen} characters — Google SERP snippets typically trim around 55–65 chars.`,
      weight: 9,
    });
  } else {
    checks.push({
      id: 'title-length',
      category: 'SEO',
      label: 'Title length out of range',
      status: 'fail',
      message:
        titleLen < 20
          ? `Only ${titleLen} characters — too vague for search discovery.`
          : `${titleLen} characters — likely truncated heavily in search & OG cards.`,
      weight: 9,
    });
  }

  // Heuristic headline clarity/engagement signal (explicitly honest, not clickbait scoring)
  const titleWords = tokenizeWords(meta.title).map((w) => w.toLowerCase());
  const hasNumber = /\b\d+\b/.test(meta.title);
  const hasClarityWord = titleWords.some((w) => CLARITY_SIGNAL_WORDS.has(w));
  const hasColon = meta.title.includes(':') || meta.title.includes('—');
  const signalHits = [hasNumber, hasClarityWord, hasColon].filter(Boolean).length;
  checks.push({
    id: 'title-clarity',
    category: 'SEO',
    label: 'Headline specificity signal',
    status: signalHits >= 1 ? 'pass' : 'info',
    message:
      signalHits >= 1
        ? `Includes clear framing cues (${[
            hasNumber ? 'number' : '',
            hasClarityWord ? 'action/format term' : '',
            hasColon ? 'subtitle separator' : '',
          ]
            .filter(Boolean)
            .join(', ')}).`
        : 'Optional tip: add a concrete outcome, number, or subtitle separator to clarify reader value.',
    weight: 4,
  });

  // Meta description / subtitle
  const descLen = meta.subtitle.trim().length;
  if (descLen >= 100 && descLen <= 160) {
    checks.push({
      id: 'meta-description',
      category: 'SEO',
      label: 'Meta description length',
      status: 'pass',
      message: `${descLen} characters — ideal for SERP snippets and Medium/Substack decks.`,
      weight: 8,
    });
  } else if (descLen >= 40 && descLen <= 190) {
    checks.push({
      id: 'meta-description',
      category: 'SEO',
      label: 'Meta description could be tighter',
      status: 'warn',
      message: `${descLen} characters — sweet spot is 100–160 characters.`,
      weight: 8,
    });
  } else {
    checks.push({
      id: 'meta-description',
      category: 'SEO',
      label: 'Meta description missing or extreme',
      status: 'warn',
      message:
        descLen === 0
          ? 'Add a subtitle/summary so search cards and social embeds have compelling copy.'
          : `${descLen} characters — refine to 100–160 characters.`,
      weight: 8,
    });
  }

  // Topics coverage
  checks.push(
    topics.selectedTopics.length >= 3
      ? {
          id: 'topics-coverage',
          category: 'SEO',
          label: 'Topic/tag coverage',
          status: 'pass',
          message: `${topics.selectedTopics.length} topics extracted/assigned for discovery (${topics.selectedTopics.join(', ')}).`,
          weight: 5,
        }
      : {
          id: 'topics-coverage',
          category: 'SEO',
          label: 'Low topic coverage',
          status: 'warn',
          message: `Only ${topics.selectedTopics.length} topic(s) detected — Medium supports 5 and Dev.to supports 4.`,
          weight: 5,
        },
  );

  // Canonical URL check
  if (meta.canonicalUrl.trim()) {
    const validHttps = /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(meta.canonicalUrl.trim());
    checks.push(
      validHttps
        ? {
            id: 'canonical-url',
            category: 'SEO',
            label: 'Valid canonical URL',
            status: 'pass',
            message: 'Canonical URL uses HTTPS and protects cross-posted SEO.',
            weight: 4,
          }
        : {
            id: 'canonical-url',
            category: 'SEO',
            label: 'Canonical URL invalid',
            status: 'warn',
            message: 'Canonical URL should be a full https:// address.',
            weight: 4,
          },
    );
  }

  // --- ACCESSIBILITY & MEDIA ---
  const missingAlt = doc.images.filter((img) => !img.alt.trim());
  const genericAlt = doc.images.filter((img) => GENERIC_ALT_WORDS.has(img.alt.trim().toLowerCase()));
  if (doc.images.length === 0) {
    checks.push({
      id: 'image-alt',
      category: 'Accessibility',
      label: 'Inline media alt text',
      status: 'info',
      message: 'No inline images in body — use the built-in Cover Studio to generate a 1200×630 OG card.',
      weight: 7,
    });
  } else if (missingAlt.length === 0 && genericAlt.length === 0) {
    checks.push({
      id: 'image-alt',
      category: 'Accessibility',
      label: 'Complete image alt text',
      status: 'pass',
      message: `All ${doc.images.length} image(s) have descriptive alt text.`,
      weight: 7,
    });
  } else {
    checks.push({
      id: 'image-alt',
      category: 'Accessibility',
      label: 'Image alt-text gaps',
      status: missingAlt.length > 0 ? 'fail' : 'warn',
      message: `${missingAlt.length} missing alt, ${genericAlt.length} generic alt (out of ${doc.images.length} images).`,
      detail: 'Describe the chart insight or subject matter instead of "image" or "screenshot".',
      weight: 7,
    });
  }

  const unlabeledCodeBlocks = doc.codeBlocks.filter((b) => !b.language);
  if (doc.codeBlocks.length > 0) {
    checks.push(
      unlabeledCodeBlocks.length === 0
        ? {
            id: 'code-lang',
            category: 'Accessibility',
            label: 'Code block languages declared',
            status: 'pass',
            message: `All ${doc.codeBlocks.length} fenced code block(s) specify a language hint.`,
            weight: 4,
          }
        : {
            id: 'code-lang',
            category: 'Accessibility',
            label: 'Unlabeled code fences',
            status: 'warn',
            message: `${unlabeledCodeBlocks.length} of ${doc.codeBlocks.length} code block(s) lack a language label (e.g., \`\`\`ts).`,
            weight: 4,
          },
    );
  }

  // --- READABILITY & STYLE ---
  if (readability.words === 0) {
    checks.push({
      id: 'readability-ease',
      category: 'Readability',
      label: 'Draft body empty',
      status: 'fail',
      message: 'Paste or write article content to calculate readability metrics.',
      weight: 10,
    });
  } else if (readability.fleschReadingEase >= 50) {
    checks.push({
      id: 'readability-ease',
      category: 'Readability',
      label: 'Flesch Reading Ease',
      status: 'pass',
      message: `Score ${readability.fleschReadingEase} (Grade ${readability.fleschKincaidGrade}) — ${readability.easeLabel}.`,
      weight: 10,
    });
  } else if (readability.fleschReadingEase >= 35) {
    checks.push({
      id: 'readability-ease',
      category: 'Readability',
      label: 'Dense prose detected',
      status: 'warn',
      message: `Score ${readability.fleschReadingEase} (Grade ${readability.fleschKincaidGrade}) — acceptable for deep tech, consider shorter sentences.`,
      weight: 10,
    });
  } else {
    checks.push({
      id: 'readability-ease',
      category: 'Readability',
      label: 'Very dense prose',
      status: 'warn',
      message: `Score ${readability.fleschReadingEase} (Grade ${readability.fleschKincaidGrade}) — split complex sentences and swap jargon where possible.`,
      weight: 10,
    });
  }

  checks.push(
    readability.longParagraphCount === 0
      ? {
          id: 'paragraph-length',
          category: 'Readability',
          label: 'Scannable paragraph length',
          status: 'pass',
          message: `No paragraphs exceed 100 words (avg ${readability.avgWordsPerParagraph} words).`,
          weight: 7,
        }
      : {
          id: 'paragraph-length',
          category: 'Readability',
          label: 'Long paragraphs (>100 words)',
          status: 'warn',
          message: `${readability.longParagraphCount} paragraph(s) exceed 100 words — break walls of text for mobile readers.`,
          weight: 7,
        },
  );

  checks.push(
    readability.passiveRatio <= 0.16
      ? {
          id: 'passive-voice',
          category: 'Readability',
          label: 'Active voice balance',
          status: 'pass',
          message: `${Math.round(readability.passiveRatio * 100)}% passive-voice candidates (${readability.passiveSentenceCount} of ${readability.sentences} sentences).`,
          weight: 5,
        }
      : {
          id: 'passive-voice',
          category: 'Readability',
          label: 'Elevated passive voice',
          status: 'warn',
          message: `${Math.round(readability.passiveRatio * 100)}% of sentences matched passive-voice heuristic — prefer active verbs.`,
          detail: readability.passiveExamples[0],
          weight: 5,
        },
  );

  // --- SECURITY & LINK HYGIENE ---
  const unsafeEvents = doc.securityEvents.filter((e) => e.kind === 'unsafe-url');
  const rawHtmlEvents = doc.securityEvents.filter((e) => e.kind === 'raw-html');
  const httpEvents = doc.securityEvents.filter((e) => e.kind === 'insecure-http');
  const placeholderEvents = doc.securityEvents.filter((e) => e.kind === 'placeholder-marker');

  checks.push(
    unsafeEvents.length === 0
      ? {
          id: 'url-safety',
          category: 'Security',
          label: 'Safe URL schemes',
          status: 'pass',
          message: 'Zero javascript:, vbscript:, data:, or protocol-relative URLs detected.',
          weight: 10,
        }
      : {
          id: 'url-safety',
          category: 'Security',
          label: 'Blocked unsafe URL(s)',
          status: 'fail',
          message: `Neutralized ${unsafeEvents.length} unsafe URL(s) during sanitization.`,
          detail: unsafeEvents[0]?.detail,
          weight: 10,
        },
  );

  if (rawHtmlEvents.length > 0) {
    checks.push({
      id: 'raw-html',
      category: 'Security',
      label: 'Raw HTML neutralized',
      status: 'warn',
      message: `${rawHtmlEvents.length} raw HTML fragment(s) were escaped as plain text (never executed).`,
      detail: 'Replace raw HTML with standard Markdown syntax for clean multi-platform exports.',
      weight: 5,
    });
  }

  if (httpEvents.length > 0) {
    checks.push({
      id: 'insecure-http',
      category: 'Security',
      label: 'Insecure http:// links/media',
      status: 'warn',
      message: `Found ${httpEvents.length} plain http:// reference(s) — upgrade to https://.`,
      weight: 4,
    });
  }

  if (placeholderEvents.length > 0) {
    checks.push({
      id: 'placeholder-markers',
      category: 'Structure',
      label: 'Unresolved [[[ prompt ]]] markers',
      status: 'warn',
      message: `Found ${placeholderEvents.length} legacy [[[ image prompt ]]] placeholder(s). Replace with real media before publishing.`,
      weight: 5,
    });
  }

  // Generic link anchor & broken internal #anchor check
  const headingSlugs = new Set(doc.headings.map((h) => h.slug));
  const genericLinks = doc.links.filter((l) => GENERIC_LINK_ANCHORS.has(l.text.trim().toLowerCase()));
  const brokenAnchors = doc.links.filter(
    (l) => l.href.startsWith('#') && l.href.length > 1 && !headingSlugs.has(l.href.slice(1)),
  );
  if (genericLinks.length > 0 || brokenAnchors.length > 0) {
    checks.push({
      id: 'link-hygiene',
      category: 'Accessibility',
      label: 'Link anchor hygiene',
      status: 'warn',
      message: `${genericLinks.length} generic anchor(s) (e.g. "click here"), ${brokenAnchors.length} unresolved #anchor link(s).`,
      weight: 5,
    });
  } else if (doc.links.length > 0) {
    checks.push({
      id: 'link-hygiene',
      category: 'Accessibility',
      label: 'Link anchor hygiene',
      status: 'pass',
      message: `All ${doc.links.length} link(s) use descriptive text and valid internal anchors.`,
      weight: 5,
    });
  }

  // Weighted score calculation
  let totalWeight = 0;
  let earned = 0;
  const summary = { pass: 0, warn: 0, fail: 0, info: 0 };
  for (const c of checks) {
    summary[c.status] += 1;
    totalWeight += c.weight;
    earned += c.weight * statusMultiplier(c.status);
  }
  const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;

  return {
    score,
    grade: gradeFromScore(score),
    checks,
    summary,
    seoPreview: {
      title: meta.title.length > 62 ? `${meta.title.slice(0, 59).trimEnd()}…` : meta.title,
      description:
        meta.subtitle.length > 160
          ? `${meta.subtitle.slice(0, 157).trimEnd()}…`
          : meta.subtitle || 'Add a subtitle to preview your search snippet description.',
      slug: meta.slug,
      canonicalUrl: meta.canonicalUrl,
      titleChars: titleLen,
      descriptionChars: descLen,
    },
    pullQuotes: extractPullQuotes(doc),
  };
}
