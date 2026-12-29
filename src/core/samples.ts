import type { SampleArticle } from '../types.ts';

export const SAMPLE_ARTICLES: SampleArticle[] = [
  {
    id: 'local-first-editorial',
    label: 'Local-First Editorial Architecture',
    description: 'Technical deep-dive with TypeScript code blocks, tables, pull-quotes, and clean SEO structure.',
    author: 'Aaron Blevens',
    handle: '@ablevens76',
    markdown: `---
title: "Designing Local-First Editorial Tools Without API Keys"
subtitle: "How deterministic Markdown AST parsing, RAKE keyphrase scoring, and pure SVG typography replace fragile cloud wrappers."
date: "2026-12-27"
tags: ["TypeScript", "Local-First", "Markdown"]
---

# Designing Local-First Editorial Tools Without API Keys

Most writing tools ship a thin prompt wrapper over a remote model and call it an editorial workflow. The moment a rate limit fires, a key expires, or a user works on a flight, the entire studio stalls.

A stronger architecture keeps the core editorial loop deterministic, instant, and local-first. Cloud models can remain optional assistants, never load-bearing walls.

> Reliability is a feature you feel in the first 50 milliseconds after pasting a draft.

## Why Deterministic AST Parsing Beats Raw HTML

When formatting untrusted drafts for Medium, Substack, or Dev.to, rendering raw HTML invites cross-site scripting bugs. Instead, parse Markdown into a typed Abstract Syntax Tree (AST) and enforce a strict URL protocol allowlist.

\`\`\`ts
export function sanitizeLink(raw: string): string | null {
  const cleaned = raw.replace(/[\\u0000-\\u0020\\u007F]/g, '').toLowerCase();
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return raw.trim();
  }
  return cleaned.startsWith('#') || cleaned.startsWith('/') ? raw.trim() : null;
}
\`\`\`

This keeps preview rendering free of \`dangerouslySetInnerHTML\` while producing clean semantic HTML fragments when you copy to the clipboard.

## Grounding Reading Time in Real Evidence

Popular blogging platforms often quote arbitrary reading speeds. Brysbaert's 2019 meta-analysis of 190 silent reading studies found English non-fiction averages **238 words per minute** — slower than legacy 265 WPM heuristics, and noticeably different once code blocks enter the frame.

| Content Type | Baseline Model | Why It Matters |
| :--- | :---: | ---: |
| Narrative prose | 238 WPM | Brysbaert (2019) non-fiction mean |
| Code blocks | 90 WPM | Developers pause to trace types & logic |
| Inline visuals | 12s → 3s decay | Captures initial scan vs skim |

## Extracting Topics With RAKE and Section TF-IDF

You do not need a paid inference call to generate sharp discovery tags. Combining **RAKE** (Rapid Automatic Keyword Extraction) with **section-level TF-IDF** rewards multi-word technical phrases that anchor titles and subheadings while filtering out editorial fluff.

- Boost phrases appearing in the headline and H2 outline.
- Preserve canonical capitalization for terms like TypeScript, API, SQL, and SVG.
- Exclude fenced code keywords so \`return\` and \`const\` never crowd out real topics.
- Map each platform's tag rules cleanly: Dev.to caps at 4 lowercase tags, Medium caps at 5 topics.

## Practical Preflight Checklist Before Publishing

A trustworthy editorial inspector catches subtle regressions before readers ever see them:

1. Verify a single H1 and zero skipped heading levels (\`H1 → H3\` breaks TOC navigation).
2. Keep titles between 40 and 65 characters so search snippets remain intact.
3. Audit every image for descriptive alt text rather than generic placeholders.
4. Confirm zero \`javascript:\` links, raw HTML fragments, or forgotten draft markers remain.

Every check runs locally in milliseconds with predictable output. That clarity frees writers to focus on arguments, evidence, and voice rather than wrestling broken SaaS exports.
`,
  },
  {
    id: 'essays-that-hold-attention',
    label: 'Essay: Short Paragraphs & Clarity',
    description: 'Clean narrative essay showcasing readability scoring, passive-voice checks, and pull-quote extraction.',
    author: 'Aaron Blevens',
    handle: '@ablevens76',
    markdown: `# Why Clear Writing Survives Longer Than Clever Frameworks

Good essays rarely collapse because the author lacked vocabulary. They collapse because the reader ran out of patience three screens before the thesis finally arrived.

Clarity is not dumbing ideas down — it is refusing to bill the reader for your own unfinished thinking.

## Lead With the Real Friction

Open on a concrete observation instead of a throat-clearing introduction about how the world is changing rapidly. Readers instantly recognize whether you tested an idea in reality or stitched together summaries.

> Every sentence should either advance the argument or sharpen a concrete example.

## Respect Mobile Scannability

Most long-form essays are read on phones between meetings. Four crisp sentences often carry more weight than a dense 140-word wall of prose.

- Use subheadings as honest signposts rather than coy puns.
- Swap vague nouns for verbs people can picture immediately.
- Cut hedging qualifiers unless uncertainty is the actual point.

## Edit in Two Separate Passes

First edit for structure: move your strongest insight closer to the top and delete warm-up paragraphs. Only then edit for rhythm, reading aloud to catch clunky cadence or passive constructions that blur who did what.
`,
  },
  {
    id: 'security-audit-stress-test',
    label: 'Security & Hygiene Stress Test',
    description: 'Deliberately triggers XSS neutralization, heading-skip warnings, generic links, and legacy [[[ prompt ]]] markers!',
    author: 'Security Reviewer',
    handle: '@appsec',
    markdown: `# Stress-Testing Untrusted Markdown Imports Safely

### Skipped Heading Straight From H1 to H3

This draft intentionally includes nasty inputs so you can watch Mediumify neutralize them offline.

Try inspecting raw HTML: <script>alert("xss")</script> and <img src=x onerror=alert(1)> stay completely inert as escaped text.

Unsafe links are stripped cleanly: [steal session](javascript:alert(1)) and [legacy](vbscript:msgbox(1)) and [data payload](data:text/html,<script>alert(1)</script>).

Also check [click here](http://example.com/insecure) and an image missing alt text:

![](https://example.com/placeholder-chart.png)

[[[ A minimalist flat vector illustration of a security shield ]]]

This sentence is deliberately built as a passive-voice example where errors were caught, reports were generated, decisions were delayed, and warnings were ignored across the pipeline.
`,
  },
];
