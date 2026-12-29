<div align="center">
  <img src="./docs/assets/banner.svg" alt="Mediumify — 100% Offline Editorial Studio Banner" width="100%" />
</div>

<h1 align="center">Mediumify v2.0 — Offline Editorial Studio</h1>

<p align="center">
  <strong>Safe Markdown AST formatting, RAKE + section-TF-IDF topic extraction, evidence-grounded readability &amp; SEO preflight audits, handcrafted 1200×630 SVG cover cards, and multi-platform publisher packaging — 100% local, zero API keys.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Offline-100%25%20Local-171614?style=flat-square" alt="100% Local & Offline" />
  <img src="https://img.shields.io/badge/API%20Keys-Zero%20Required-2E7D32?style=flat-square" alt="Zero API Keys" />
  <img src="https://img.shields.io/badge/TypeScript-5.8%20Strict-3178C6?style=flat-square" alt="TypeScript 5.8 Strict" />
  <img src="https://img.shields.io/badge/Tests-11%2F11%20Passing-2E7D32?style=flat-square" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square" alt="React 19" />
  <img src="https://img.shields.io/badge/License-MIT-C84B31?style=flat-square" alt="MIT License" />
</p>

---

## Why Mediumify v2.0?

The original prototype was a Google AI Studio wrapper that bundled `GEMINI_API_KEY` into client-side JavaScript, relied on external CDN importmaps (and didn't even mount `index.tsx` locally), shipped unused heavy libraries (`jszip`, `html2canvas`, `jspdf`), and left publishing workflows stubbed behind a paid API key.

**Mediumify v2.0 rebuilds the entire studio from first principles** as a fast, deterministic, security-hardened local editorial workbench that works on an airplane, inside corporate firewalls, and with zero third-party data exfiltration (`connect-src 'none'` in CSP).

---

## Core Capabilities

| Capability | What It Does |
| :--- | :--- |
| **Safe Markdown & Plain-Text AST** | Parses YAML frontmatter, ATX/Setext headings, fenced code blocks, nested lists, task lists, blockquotes (depth-capped), GFM tables with alignment, inline formatting (`***bold italic***`, `~~strike~~`, `` `code` ``), and heuristic plain-text headings — rendered as React JSX with **zero `dangerouslySetInnerHTML`**. |
| **Typography Previewer** | Live split-screen preview across 3 presets: **Editorial Serif** (Charter/Georgia), **Crisp Technical** (system sans + dark code blocks), and **Newsletter** (600px warm column). Clean `@media print` stylesheet replaces blurry screenshot-PDF exports. |
| **Algorithmic Topic Extractor** | Hybrid **RAKE** (Rose et al., 2010) + **section-level TF-IDF** with exact token/n-gram boundary sets (preventing substring false positives like `"ai"` inside `"maintainable"`), title/heading boosts, stopword filtering, canonical tech casing (`TypeScript`, `SQLite`, `SVG`, `API`), and platform-specific tag caps. |
| **Readability & Reading Time** | English syllable heuristic + tech-acronym overrides, **Flesch Reading Ease**, **Flesch-Kincaid Grade Level**, passive-voice & `-ly` adverb heuristics, long-paragraph warnings, and **Brysbaert (2019) 238 WPM prose + 90 WPM code + Medium decaying visual time** (with Medium 265 WPM comparison). |
| **SEO & Security Preflight Audit** | Weighted 0–100 editorial readiness score & grade (`A`–`F`) auditing H1/H2/H3 hierarchy skips, title length (40–65 chars), subtitle/meta description (100–160 chars), SERP snippet preview, image alt-text gaps, code fence labels, generic link anchors, broken `#anchor` links, legacy `[[[ prompt ]]]` markers, unsafe URL schemes, raw HTML fragments, and **pull-quote extraction**. |
| **Cover Card & OG SVG Studio** | Generates crisp, self-contained **1200×630 Open Graph** and **1600×900 Hero** vector SVGs directly from your article's title, subtitle, reading time, author, handle, and top 3 tags across **5 handcrafted editorial palettes** (*Broadsheet*, *Obsidian*, *Blueprint*, *Botanical*, *Terminal*) and **3 deterministic motifs** (*Grid*, *Orbits*, *Waves*). Exports SVG XML and raster PNG. |
| **1-Click Multi-Platform Bundle** | Copies Rich HTML + plain-text fallback (`ClipboardItem`) for **Medium / Substack**, downloads standalone HTML, packages safely-quoted YAML frontmatter Markdown for **Dev.to**, **Hugo**, **Jekyll**, **Hashnode**, **Medium**, and **Substack**, exports **JSON editorial reports**, clean `.txt` drafts, and print-ready PDFs. |

---

## Architecture

```mermaid
flowchart LR
    Input["Markdown / Plain Text\n+ Metadata Overrides"] --> Parser["Safe AST Parser\nsrc/core/markdown.ts"]
    Parser --> Security["URL Allowlist & Escaping\nsrc/core/security.ts"]
    Parser --> Readability["Readability & 238 WPM Engine\nsrc/core/readability.ts"]
    Parser --> Topics["RAKE + Section TF-IDF\nsrc/core/topics.ts"]
    Parser --> Audit["Preflight SEO & Hygiene Audit\nsrc/core/audit.ts"]
    Readability --> Audit
    Topics --> Audit

    Parser --> Preview["React JSX Preview\n(Zero dangerouslySetInnerHTML)"]
    Audit --> Inspector["Audit Inspector & SERP Preview"]
    Topics --> Inspector
    Readability --> Inspector
    Audit --> Cover["1200×630 / 1600×900 SVG\nsrc/core/ogCard.ts"]
    Parser --> Packager["HTML & YAML Packager\nsrc/core/html.ts · frontmatter.ts"]
    Cover --> Export["Export Bundle Modal\n(Rich HTML · MD · SVG · PNG · JSON · Print)"]
    Packager --> Export
```

---

## Quickstart

**Prerequisites:** Node.js `>= 24` (required for native TypeScript stripping in `node --test`).

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (defaults to `http://localhost:3000`). Everything auto-saves to your browser's `localStorage` with zero network requests.

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript (strict, noUncheckedIndexedAccess, erasableSyntaxOnly)
npm run lint        # ESLint 9 flat config + React Hooks rules
npm test            # Node 24 built-in test runner against tests/core.test.ts
npm run build       # Production Vite bundle in dist/
npm run check       # Runs all four sequentially
```

---

## Scientific & Algorithmic Notes

- **Reading Speed (`src/core/readability.ts`)**: Defaults to **238 WPM**, reflecting the mean English silent non-fiction reading rate from Brysbaert, M. (2019), *How many words do we read per minute? A review and meta-analysis of reading rate*, Journal of Memory and Language. Code blocks use a separate conservative **90 WPM** comprehension pace, and inline visuals follow Medium's published decaying model (`12s, 11s, 10s, …, min 3s`). Users can slide WPM between `140` and `340` in the Metadata drawer.
- **Readability Scores**: Implements Flesch Reading Ease (`206.835 − 1.015 × ASL − 84.6 × ASW`) and Flesch-Kincaid Grade Level (`0.39 × ASL + 11.8 × ASW − 15.59`). Syllable counts use an explicit English heuristic with overrides for common technical acronyms (`API`, `HTML`, `SQL`, `SVG`, `YAML`, `XSS`) — honestly labeled as approximations rather than exact dictionary lookups.
- **Keyphrase Extraction (`src/core/topics.ts`)**: Combines **RAKE** (*Rose et al., 2010*, `score(w) = (deg(w) + freq(w)) / freq(w)`) with **section-level TF-IDF** (`N` = title + headings + paragraphs + blockquotes as pseudo-documents). Exact token/n-gram sets eliminate substring collisions. It intentionally avoids claiming cross-corpus IDF on a single draft.
- **Security Model (`src/core/security.ts`, `index.html`)**: Strict CSP (`script-src 'self'; connect-src 'none'; object-src 'none'`), zero `dangerouslySetInnerHTML`, SVG preview sandboxed via encoded `data:image/svg+xml` inside `<img>`, strict URL allowlist blocking `javascript:` (including control-char obfuscation like `java\tscript:`), `vbscript:`, `data:`, and protocol-relative `//` URLs, XML 1.0 control-char stripping on SVG output, safe YAML scalar quoting, and Windows reserved filename protection (`CON`, `PRN`, `AUX`, `NUL`, etc.).

---

## Hidden High-Leverage Uses

1. **Documentation & RFC Linter**: Paste internal architecture RFCs to catch skipped heading levels, dense walls of text, passive voice, missing alt text, and unlabeled code fences before opening a PR.
2. **Instant Social Preview Studio**: Generate consistent, zero-copyright **1200×630 Open Graph** cards (SVG + PNG) for GitHub READMEs, changelogs, talk announcements, and blog posts in seconds.
3. **XSS Sanitization Sandbox**: Load the built-in *Security & Hygiene Stress Test* sample to test how untrusted user-submitted Markdown (raw `<script>`, `<img onerror>`, obfuscated schemes, 40-deep nested blockquotes) is neutralized cleanly.
4. **CI-Ready Pure Core**: Every module under `src/core/` is DOM-free TypeScript that runs directly in Node 24 — reusable inside static-site generators, pre-commit checks, or publishing scripts.
5. **Cross-Post Prep Pipeline**: Draft once, then export clean Dev.to (4 lowercase tags, duplicate H1 stripped), Hugo (`draft: true`, `readingTime`), Jekyll (`layout: post`), Hashnode (kebab slugs), and Medium/Substack Rich HTML from a single source of truth.

---

## Repository Structure

```text
├── .github/workflows/ci.yml   # Node 24 CI: typecheck, lint, test, build
├── docs/
│   ├── UPGRADE_AUDIT.md       # Forensic audit + Round 1 → Critique 1 → Round 2 log
│   └── assets/banner.svg      # Custom SVG hero banner
├── public/favicon.svg         # Custom SVG favicon
├── src/
│   ├── components/            # StudioHeader, EditorPane, PreviewPane, InspectorPane, CoverStudio, ExportModal
│   ├── core/                  # Pure DOM-free engine (security, markdown, html, readability, topics, audit, frontmatter, ogCard, samples, analyze)
│   ├── utils/browser.ts       # Safe clipboard, downloads, SVG→PNG canvas export, validated localStorage
│   ├── App.tsx                # Responsive split/tabbed studio shell
│   ├── index.css              # Tailwind v4 tokens, typography presets, print-to-PDF CSS
│   ├── main.tsx               # React 19 entry
│   └── types.ts               # Strict erasable TypeScript interfaces
├── tests/core.test.ts         # 11 automated node --test suites covering math, parsing, XSS & SVG safety
├── eslint.config.js           # ESLint 9 flat config
├── tsconfig.json              # Strict TS 5.8 config
├── vite.config.ts             # Clean offline Vite config (no secret bundling)
└── LICENSE                    # MIT License
```

---

## Credits & License

- Created and maintained by **Aaron Blevens ([ablevens76](https://github.com/ablevens76))**
- Upgraded & hardened with **Google Antigravity**
- Licensed under the [MIT License](./LICENSE).
