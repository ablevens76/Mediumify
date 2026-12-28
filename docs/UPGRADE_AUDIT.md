# Mediumify Upgrade Audit (v1 AI Studio Prototype → v2.0 Offline Editorial Studio)

**Author / Maintainer:** Aaron Blevens (`ablevens76`)  
**Audit Date:** 2026-12-27  
**Repository Path:** `Mediumify/`

---

## 1. Forensic Pre-Upgrade Reality Audit

Every file in the original repository (14 files) was inspected before making changes.

| Pre-Upgrade File | Defect / Gap Identified |
| :--- | :--- |
| `vite.config.ts` (L13–L16) | Bundled `process.env.API_KEY` and `process.env.GEMINI_API_KEY` directly into client-side JS via Vite `define` (secret exposure risk). Defaulted dev server to `host: '0.0.0.0'`. |
| `index.html` (L7–L31) | Relied on external CDNs (`cdn.tailwindcss.com`, `fonts.googleapis.com`, and `aistudiocdn.com` importmap). **Missing `<script type="module" src="/index.tsx"></script>`**, so local `vite build` / `vite preview` could not mount React without AI Studio's sandbox wrapper. No favicon, no CSP. |
| `services/geminiService.ts` (L1–L117) | Instantiated `new GoogleGenAI({ apiKey: process.env.API_KEY })` at module top level; hard-failed without a paid Gemini key. Delegated deterministic tasks (reading time, formatting, tags) to LLM calls with unvalidated `JSON.parse`. |
| `package.json` (L15–L18) | Included `@google/genai`, unused `jszip`, and heavy raster-screenshot PDF hacks (`html2canvas`, `jspdf`). No `typecheck`, `lint`, or `test` scripts; no local Tailwind CSS. |
| `components/ArticleRenderer.tsx` (L14–L266) | No Markdown parser (flat `HEADING`/`PARAGRAPH`/`IMAGE_PROMPT` blocks only). Unused `totalImageBlocks` (L19). Never displayed `estimatedReadTime` or `publishedAt`. Hardcoded footer `"Formatted by Mediumifier with Gemini 2.5"`. Exported single giant-page JPEG PDF using `@ts-ignore` and `alert()`. Unsafe filename sanitization could produce `_.txt` / `_.pdf`. |
| `components/GeneratedImage.tsx` (L18–L22) | Image generation stub gated on Gemini API. Unchecked `navigator.clipboard.writeText()`. Unused `id` prop. Referenced non-existent Tailwind classes (`animate-in fade-in`). |
| `components/ArticleInput.tsx` | Claimed "AI illustrations" and "Data Viz" without working offline. No sample drafts, no file import, no metadata overrides. |
| `App.tsx` (L36) | Clickable `<div>` instead of accessible `<button>`. Reset destroyed user draft with no persistence or editing flow. |
| `tsconfig.json` | Missing `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, and `verbatimModuleSyntax`. |
| `README.md`, `metadata.json` | Verbatim Google AI Studio template referencing an external GitHub attachment banner and `GEMINI_API_KEY`. |
| Repo Hygiene | Missing `LICENSE`, `.github/workflows/ci.yml`, unit tests, custom favicon, and hero banner SVG. |

---

## 2. Round 1 Transformation Summary

1. **Removed all secret bundling, CDN dependencies, and API-key walls**: Deleted `services/geminiService.ts`, `metadata.json`, old `components/`, old `App.tsx`/`index.tsx`/`types.ts`, and uninstalled `@google/genai`, `jszip`, `html2canvas`, `jspdf`. Added strict CSP (`connect-src 'none'; script-src 'self'; object-src 'none'`) and local Tailwind v4 via `@tailwindcss/vite`.
2. **Built pure, DOM-free deterministic core (`src/core/`)**:
   - `security.ts`: HTML & XML 1.0 escaping, control-char stripping, strict URL protocol allowlist, NFKD slugifier, Windows reserved filename guard, safe YAML scalar quoting.
   - `markdown.ts`: Bounded (`500,000` char cap) AST parser supporting YAML frontmatter, ATX/Setext headings, fenced code, nested lists, task items, blockquotes, GFM tables, inline formatting, and plain-text heading inference.
   - `html.ts`: Sanitized semantic HTML fragment (for Medium/Substack rich paste) & standalone HTML document renderer with 3 typography presets.
   - `readability.ts`: English syllable heuristic + tech-acronym overrides, Flesch Reading Ease & Grade Level, Brysbaert (2019) `238 WPM` prose + `90 WPM` code + Medium decaying visual time, passive voice & adverb heuristics.
   - `topics.ts`: Hybrid RAKE (Rose et al. 2010) + section-level TF-IDF extractor with stopword list, canonical acronym casing, code-block noise exclusion, and Medium/Substack/Dev.to/Hashnode tag rules.
   - `audit.ts`: Weighted 0–100 preflight audit covering Structure, SEO, Accessibility, Readability & Security, plus SERP preview & pull-quote detector.
   - `ogCard.ts`: Handcrafted pure-SVG **1200×630 OG** & **1600×900 Hero** cover generator (5 palettes, 3 seeded geometric motifs, strict XML escaping, adaptive headline sizing).
   - `frontmatter.ts`: Multi-platform YAML frontmatter packager (Dev.to, Hugo, Jekyll, Hashnode, Medium, Substack), clean `.txt`, and JSON editorial report.
   - `samples.ts`: 3 built-in offline sample drafts including a dedicated XSS & Hygiene Stress Test.
3. **Built accessible, responsive offline studio UI (`src/components/`, `src/App.tsx`)**:
   - Split / Write / Preview / Audit / Cover SVG views, drag-and-drop `.md`/`.txt` import, collapsible Metadata drawer, live AST React JSX preview (**zero `dangerouslySetInnerHTML`**), sandboxed `<img src="data:image/svg+xml,...">` cover preview, SVG & PNG downloads, `ClipboardItem` rich HTML copy, `@media print` clean PDF stylesheet, and auto-save to `localStorage`.
4. **Added portfolio hygiene**: `LICENSE` (MIT), `public/favicon.svg`, `docs/assets/banner.svg`, `.github/workflows/ci.yml` (`node-version: "24"`), `eslint.config.js`, strict `tsconfig.json`, and `tests/core.test.ts` (10 initial tests).

---

## 3. Critique 1 Findings (Adversarial Review + Initial Test Failures)

Running Round 1 checks and adversarial review across AppSec, Domain PhD, Senior Dev, and UX lenses uncovered the following concrete issues:

1. **[ESLint Error — `src/core/readability.ts:104`]** Used `\u0000` control char sentinel in regex inside `splitSentences`, triggering `no-control-regex`.
2. **[Real Bug — `src/core/ogCard.ts`]** `wrapTextLines` returned `3` lines when called with `maxLines = 2` on a 34-char unbroken word (`supercalifragilisticexpialidocious and more words`, limit `14`) because `current` still held trailing characters after `pushHardWrapped` stopped at `maxLines` — which would overflow headline text into the subtitle region. Also relied on brittle length comparison for ellipsis truncation.
3. **[UX / SVG Bounds — `src/core/ogCard.ts`]** Tag chips did not check against the right inner frame edge (`width - padX`), risking overflow when 3 long tags are selected.
4. **[Algorithmic Bug — `src/core/topics.ts`]** Used substring matching (`sec.includes(key)`) for section document frequency and title/heading boosts, causing short acronyms like `"ai"` to falsely match inside `"maintainable"`, `"container"`, `"detail"`, and `"again"`.
5. **[Security Hardening — `src/core/html.ts` & `src/core/frontmatter.ts`]** `canonicalUrl` and `coverImageUrl` were HTML/YAML-escaped but not protocol-validated with `sanitizeUrl`, allowing `javascript:` in frontmatter metadata to emit `<link rel="canonical" href="javascript:...">` or YAML `cover_image:`.
6. **[DoS & Parsing Bugs — `src/core/markdown.ts`]**
   - Recursive blockquote parsing lacked a nesting depth cap (`50+` nested `> ` lines risk deep recursion).
   - `***bold italic***` was mis-parsed by the `**` branch as `<strong>*...</strong>*`.
   - `hasExplicitHeadings` treated lone `===` lines without preceding text as Setext headings.
7. **[Defensive Persistence — `src/utils/browser.ts`]** `loadPersistedState()` trusted parsed `localStorage` JSON shape without checking field types or clamping `wpm`.
8. **[Toolbar Gap — `src/components/EditorPane.tsx`]** Missing 1-click Image insertion snippet button.
9. **[Test Assertion Precision — `tests/core.test.ts`]** Raw text assertion `frag.includes('onerror=')` falsely flagged the safely HTML-escaped tutorial text `&lt;img src=x onerror=alert(3)&gt;` instead of verifying zero unescaped `<img ... onerror=...>` tags exist.

---

## 4. Round 2 Fixes Applied & Verified

Every Critique 1 item was fixed directly and covered by regression tests:

- **`readability.ts`**: Replaced `\u0000` sentinel with Unicode Private Use Area `\uE000` (sanitized first).
- **`ogCard.ts`**: Rewrote `wrapTextLines` with explicit `truncated` flag and clean final-line ellipsis reservation so `lines.length <= maxLines` and `line.length <= limit` always hold. Bounded tag chip rendering within `width - padX`.
- **`topics.ts`**: Replaced substring `.includes()` with exact token/n-gram `Set` lookup (`buildPhraseSet`) for `inTitle`, `inHeadings`, and section `df`.
- **`html.ts` & `frontmatter.ts`**: Enforced HTTPS-only `sanitizeUrl` validation before emitting `<link rel="canonical">` or YAML `canonical_url` / `cover_image`.
- **`markdown.ts`**: Added `MAX_BLOCK_DEPTH = 6` cap on blockquote recursion, added explicit `***bold italic***` / `___bold italic___` parsing, and tightened Setext heading detection.
- **`browser.ts`**: Validated every restored `localStorage` field type and clamped `wpm` to `[120, 400]`.
- **`EditorPane.tsx`**: Added `ImagePlus` toolbar button inserting `![Descriptive diagram alt text](https://example.com/diagram.png)`.
- **`tests/core.test.ts`**: Corrected XSS tag-level regex assertion, added dedicated Round 2 regression test (`***bold italic***`, 40-deep blockquote cap, unsafe canonical/cover stripping), added `"maintainable container"` anti-false-positive topic test, and swept all `5 themes × 3 patterns = 15` SVG combinations.

---

## 5. Final Round 2 Verification Results

All checks executed on Windows PowerShell 5.1 (Node `v24.22.1`, npm `11.19.1`):

- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit 0, 0 errors)
- `npm run lint` (`eslint .`): **PASS** (exit 0, 0 errors, 0 warnings)
- `npm test` (`node --test tests/*.test.ts`): **PASS** (`11/11` passed, `0` failed, `222 ms`)
- `npm run build` (`vite build`): **PASS** (`2.24 s`)
  - `dist/index.html`: `1.12 kB` (`gzip: 0.65 kB`)
  - `dist/favicon.svg`: `0.46 kB`
  - `dist/assets/index-DSia79xU.css`: `31.37 kB` (`gzip: 6.74 kB`)
  - `dist/assets/index-nDdlZppr.js`: `361.60 kB` (`gzip: 110.38 kB`)
- **Static security grep sweep**: **0** executable hits for `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function`, `GEMINI_API_KEY`, `aistudiocdn`, `cdn.tailwindcss`, `@google/genai`, `html2canvas`, `jspdf`, or `jszip` (only 3 comments/sample-prose mentions).
