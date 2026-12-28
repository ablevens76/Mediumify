import type { CoverAspectId, CoverCardOptions, CoverPatternId, CoverThemeId } from '../types.ts';
import { escapeXml } from './security.ts';

export interface CoverThemePalette {
  id: CoverThemeId;
  label: string;
  bgStart: string;
  bgEnd: string;
  cardBorder: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  motif: string;
  badgeBg: string;
  badgeInk: string;
}

export const COVER_THEMES: Record<CoverThemeId, CoverThemePalette> = {
  broadsheet: {
    id: 'broadsheet',
    label: 'Broadsheet',
    bgStart: '#F8F4EC',
    bgEnd: '#EDE5D7',
    cardBorder: '#171614',
    ink: '#171614',
    muted: '#575148',
    accent: '#C84B31',
    accentSoft: '#F1D9D1',
    accentInk: '#8E2D19',
    motif: '#171614',
    badgeBg: '#171614',
    badgeInk: '#F8F4EC',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    bgStart: '#0E1116',
    bgEnd: '#1A1F29',
    cardBorder: '#E6A94B',
    ink: '#F5F4F0',
    muted: '#A8B0BC',
    accent: '#E6A94B',
    accentSoft: '#2E2618',
    accentInk: '#F5C97D',
    motif: '#F5F4F0',
    badgeBg: '#E6A94B',
    badgeInk: '#0E1116',
  },
  blueprint: {
    id: 'blueprint',
    label: 'Blueprint',
    bgStart: '#0B1F33',
    bgEnd: '#12314F',
    cardBorder: '#38BDF8',
    ink: '#F8FAFC',
    muted: '#9EC2DD',
    accent: '#38BDF8',
    accentSoft: '#164263',
    accentInk: '#93DDFC',
    motif: '#7DD3FC',
    badgeBg: '#38BDF8',
    badgeInk: '#0B1F33',
  },
  botanical: {
    id: 'botanical',
    label: 'Botanical',
    bgStart: '#EEF3ED',
    bgEnd: '#DCE6DA',
    cardBorder: '#1B3A2C',
    ink: '#163024',
    muted: '#4A6355',
    accent: '#B85D3B',
    accentSoft: '#EBD9D0',
    accentInk: '#7F381E',
    motif: '#1B3A2C',
    badgeBg: '#163024',
    badgeInk: '#EEF3ED',
  },
  terminal: {
    id: 'terminal',
    label: 'Terminal',
    bgStart: '#0F1517',
    bgEnd: '#162024',
    cardBorder: '#34D399',
    ink: '#E6F1F2',
    muted: '#90AAB0',
    accent: '#34D399',
    accentSoft: '#15322A',
    accentInk: '#6EE7B7',
    motif: '#34D399',
    badgeBg: '#34D399',
    badgeInk: '#0F1517',
  },
};

export const COVER_ASPECTS: Record<CoverAspectId, { width: number; height: number; label: string }> = {
  og: { width: 1200, height: 630, label: 'OG Card (1200×630)' },
  hero: { width: 1600, height: 900, label: 'Hero (1600×900)' },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic character-budget word wrapper with hard-break for unbroken long tokens.
 */
export function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned || maxLines <= 0) return [];

  const limit = Math.max(8, maxCharsPerLine);
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  const pushLine = (line: string): boolean => {
    if (lines.length >= maxLines) {
      truncated = true;
      return false;
    }
    lines.push(line);
    return true;
  };

  const handleLongWord = (word: string): boolean => {
    let remaining = word;
    while (remaining.length > limit) {
      if (lines.length >= maxLines - 1) {
        // Reserve ellipsis cleanly on final allowed line
        const chunk = `${remaining.slice(0, Math.max(1, limit - 1))}…`;
        pushLine(chunk);
        truncated = true;
        current = '';
        return false;
      }
      pushLine(`${remaining.slice(0, limit - 1)}-`);
      remaining = remaining.slice(limit - 1);
    }
    current = remaining;
    return true;
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i] ?? '';
    if (!word) continue;

    if (!current) {
      if (word.length > limit) {
        const cont = handleLongWord(word);
        if (!cont) {
          if (i < words.length - 1) truncated = true;
          break;
        }
      } else {
        current = word;
      }
      continue;
    }

    if (current.length + 1 + word.length <= limit) {
      current = `${current} ${word}`;
    } else {
      if (!pushLine(current)) {
        break;
      }
      current = '';
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
      if (word.length > limit) {
        const cont = handleLongWord(word);
        if (!cont) {
          if (i < words.length - 1) truncated = true;
          break;
        }
      } else {
        current = word;
      }
    }
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const last = (lines[lastIdx] ?? '').replace(/[.,;:—-]+$/, '');
    if (!last.endsWith('…')) {
      lines[lastIdx] =
        last.length >= limit ? `${last.slice(0, Math.max(1, limit - 1))}…` : `${last}…`;
    }
  }

  return lines;
}

function buildPatternMarkup(
  pattern: CoverPatternId,
  width: number,
  height: number,
  palette: CoverThemePalette,
  seed: number,
): string {
  const shiftX = (seed % 140) - 70;
  const shiftY = ((seed >> 8) % 90) - 45;

  if (pattern === 'orbits') {
    const cx = Math.round(width * 0.84 + shiftX * 0.35);
    const cy = Math.round(height * 0.32 + shiftY * 0.4);
    return `
  <g fill="none" stroke="${palette.motif}" opacity="0.11">
    <circle cx="${cx}" cy="${cy}" r="${Math.round(height * 0.24)}" stroke-width="1.5"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.round(height * 0.38)}" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.round(height * 0.54)}" stroke-width="1" stroke-dasharray="6 10"/>
    <circle cx="${cx}" cy="${cy}" r="${Math.round(height * 0.72)}" stroke-width="0.8" opacity="0.7"/>
  </g>
  <circle cx="${Math.round(cx - height * 0.24)}" cy="${cy}" r="7" fill="${palette.accent}" opacity="0.75"/>
  <circle cx="${Math.round(cx + height * 0.19)}" cy="${Math.round(cy + height * 0.33)}" r="5" fill="${palette.accent}" opacity="0.45"/>`;
  }

  if (pattern === 'waves') {
    const yBase = Math.round(height * 0.74);
    const amp = Math.round(height * 0.08 + (seed % 18));
    return `
  <g fill="none" stroke="${palette.motif}" opacity="0.12" stroke-width="1.5">
    <path d="M -20 ${yBase} C ${Math.round(width * 0.28)} ${yBase - amp}, ${Math.round(width * 0.62)} ${yBase + amp}, ${width + 20} ${yBase - Math.round(amp * 0.4)}"/>
    <path d="M -20 ${yBase + 34} C ${Math.round(width * 0.3)} ${yBase + 34 - amp}, ${Math.round(width * 0.65)} ${yBase + 34 + amp}, ${width + 20} ${yBase + 34 - Math.round(amp * 0.35)}" opacity="0.8"/>
    <path d="M -20 ${yBase + 68} C ${Math.round(width * 0.32)} ${yBase + 68 - amp}, ${Math.round(width * 0.68)} ${yBase + 68 + amp}, ${width + 20} ${yBase + 68 - Math.round(amp * 0.3)}" opacity="0.55"/>
    <path d="M -20 ${yBase - 36} C ${Math.round(width * 0.26)} ${yBase - 36 - amp}, ${Math.round(width * 0.58)} ${yBase - 36 + amp}, ${width + 20} ${yBase - 36 - Math.round(amp * 0.45)}" opacity="0.5" stroke="${palette.accent}"/>
  </g>`;
  }

  // Default: architectural drafting grid
  const step = width >= 1500 ? 64 : 48;
  return `
  <defs>
    <pattern id="editorial-grid" width="${step}" height="${step}" patternUnits="userSpaceOnUse">
      <path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="${palette.motif}" stroke-width="1" opacity="0.065"/>
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#editorial-grid)"/>
  <g stroke="${palette.accent}" stroke-width="1.5" opacity="0.32">
    <path d="M ${width - 140} 58 h 28 M ${width - 126} 44 v 28"/>
    <path d="M ${width - 210} ${height - 76} h 22 M ${width - 199} ${height - 87} v 22"/>
  </g>
  <rect x="${width - 220}" y="88" width="144" height="144" rx="18" fill="${palette.accent}" opacity="0.08" transform="rotate(${(seed % 14) - 7} ${width - 148} 160)"/>`;
}

/**
 * Generates a pure, self-contained, XML-escaped SVG cover card (1200x630 OG or 1600x900 Hero).
 * Zero external fonts, scripts, or images. Safe against XML/XSS injection.
 */
export function generateCoverCardSvg(options: CoverCardOptions): string {
  const palette = COVER_THEMES[options.theme] ?? COVER_THEMES.broadsheet;
  const dims = COVER_ASPECTS[options.aspect] ?? COVER_ASPECTS.og;
  const { width, height } = dims;
  const scale = width / 1200;

  const rawTitle = options.title.trim() || 'Untitled Draft';
  const rawSubtitle = options.subtitle.trim();
  const rawAuthor = options.author.trim() || 'Anonymous';
  const rawHandle = (options.handle ?? '').trim();
  const kicker = (options.kicker ?? '').trim() || 'ESSAY';
  const readTime = Math.max(0, Math.round(options.readingTimeMinutes));
  const seed = hashSeed(rawTitle);

  // Adaptive headline typography so both short and long titles look balanced
  let titleFontSize = Math.round(68 * scale);
  let maxCharsPerLine = 26;
  let maxTitleLines = 3;
  if (rawTitle.length > 68) {
    titleFontSize = Math.round(50 * scale);
    maxCharsPerLine = 36;
    maxTitleLines = 3;
  } else if (rawTitle.length > 42) {
    titleFontSize = Math.round(58 * scale);
    maxCharsPerLine = 31;
    maxTitleLines = 3;
  }

  const titleLines = wrapTextLines(rawTitle, maxCharsPerLine, maxTitleLines);
  const titleLineHeight = Math.round(titleFontSize * 1.13);

  const padX = Math.round(76 * scale);
  const padY = Math.round(64 * scale);
  const titleStartY = Math.round((titleLines.length === 1 ? 238 : titleLines.length === 2 ? 210 : 192) * scale);

  const subtitleLines = rawSubtitle ? wrapTextLines(rawSubtitle, 60, 2) : [];
  const subtitleFontSize = Math.round(25 * scale);
  const subtitleLineHeight = Math.round(subtitleFontSize * 1.38);
  const subtitleStartY = titleStartY + titleLines.length * titleLineHeight + Math.round(18 * scale);

  // Clean tags (up to 3)
  const displayTags = options.tags
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((t) => (t.length > 22 ? `${t.slice(0, 21)}…` : t));

  const metaY = height - padY - Math.round(16 * scale);
  const badgeText = `${kicker.toUpperCase()}  ·  ${readTime > 0 ? `${readTime} MIN READ` : 'DRAFT'}`;
  const badgeWidth = Math.min(Math.round(360 * scale), Math.round((badgeText.length * 9.5 + 36) * scale));

  // Tag chip SVG positioning (bounded inside card frame width)
  const tagChipsY = metaY - Math.round(82 * scale);
  const maxChipRight = width - padX;
  let chipX = padX;
  const tagChipsMarkup = displayTags
    .map((tag) => {
      const w = Math.max(Math.round(82 * scale), Math.round((tag.length * 9.2 + 30) * scale));
      if (chipX + w > maxChipRight) return '';
      const h = Math.round(34 * scale);
      const markup = `<rect x="${chipX}" y="${tagChipsY}" width="${w}" height="${h}" rx="${Math.round(17 * scale)}" fill="${palette.accentSoft}"/>
    <text x="${chipX + Math.round(w / 2)}" y="${tagChipsY + Math.round(22 * scale)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${Math.round(15 * scale)}" font-weight="600" fill="${palette.accentInk}" text-anchor="middle">${escapeXml(tag)}</text>`;
      chipX += w + Math.round(12 * scale);
      return markup;
    })
    .filter(Boolean)
    .join('\n    ');

  const initial = escapeXml((rawAuthor.charAt(0) || 'A').toUpperCase());
  const bylineLine = rawHandle ? `${rawAuthor}  ·  ${rawHandle}` : rawAuthor;

  const titleMarkup = titleLines
    .map(
      (line, idx) =>
        `<text x="${padX}" y="${titleStartY + idx * titleLineHeight}" font-family="Charter, Georgia, 'Times New Roman', serif" font-size="${titleFontSize}" font-weight="700" fill="${palette.ink}" letter-spacing="-1">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const subtitleMarkup = subtitleLines
    .map(
      (line, idx) =>
        `<text x="${padX}" y="${subtitleStartY + idx * subtitleLineHeight}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${subtitleFontSize}" fill="${palette.muted}">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const safeAriaTitle = escapeXml(`${rawTitle} — Cover card by ${rawAuthor}`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${safeAriaTitle}">
  <defs>
    <linearGradient id="cover-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgStart}"/>
      <stop offset="100%" stop-color="${palette.bgEnd}"/>
    </linearGradient>
  </defs>

  <rect width="${width}" height="${height}" fill="url(#cover-bg)"/>
  ${buildPatternMarkup(options.pattern, width, height, palette, seed)}

  <!-- Top editorial accent bar & inset frame -->
  <rect x="0" y="0" width="${width}" height="${Math.round(10 * scale)}" fill="${palette.accent}"/>
  <rect x="${Math.round(28 * scale)}" y="${Math.round(28 * scale)}" width="${width - Math.round(56 * scale)}" height="${height - Math.round(56 * scale)}" rx="${Math.round(14 * scale)}" fill="none" stroke="${palette.cardBorder}" stroke-opacity="0.16" stroke-width="1.5"/>

  <!-- Top kicker pill -->
  <rect x="${padX}" y="${padY}" width="${badgeWidth}" height="${Math.round(36 * scale)}" rx="${Math.round(18 * scale)}" fill="${palette.badgeBg}"/>
  <text x="${padX + Math.round(badgeWidth / 2)}" y="${padY + Math.round(23 * scale)}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${Math.round(13.5 * scale)}" font-weight="700" fill="${palette.badgeInk}" text-anchor="middle" letter-spacing="1.4">${escapeXml(badgeText)}</text>

  <!-- Corner monogram -->
  <text x="${width - padX}" y="${padY + Math.round(26 * scale)}" font-family="Georgia, serif" font-size="${Math.round(24 * scale)}" font-weight="700" font-style="italic" fill="${palette.accent}" text-anchor="end">M.</text>

  <!-- Headline -->
  ${titleMarkup}

  <!-- Subtitle -->
  ${subtitleMarkup}

  <!-- Topic pills -->
  <g>
    ${tagChipsMarkup}
  </g>

  <!-- Footer rule & author metadata -->
  <line x1="${padX}" y1="${metaY - Math.round(30 * scale)}" x2="${width - padX}" y2="${metaY - Math.round(30 * scale)}" stroke="${palette.cardBorder}" stroke-opacity="0.16" stroke-width="1.2"/>
  <circle cx="${padX + Math.round(20 * scale)}" cy="${metaY + Math.round(2 * scale)}" r="${Math.round(20 * scale)}" fill="${palette.accent}"/>
  <text x="${padX + Math.round(20 * scale)}" y="${metaY + Math.round(9 * scale)}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(18 * scale)}" font-weight="700" fill="#FFFFFF" text-anchor="middle">${initial}</text>
  <text x="${padX + Math.round(54 * scale)}" y="${metaY + Math.round(8 * scale)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="${Math.round(20 * scale)}" font-weight="600" fill="${palette.ink}">${escapeXml(bylineLine)}</text>
  <text x="${width - padX}" y="${metaY + Math.round(8 * scale)}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${Math.round(14 * scale)}" fill="${palette.muted}" text-anchor="end">MEDIUMIFY STUDIO</text>
</svg>`;
}
