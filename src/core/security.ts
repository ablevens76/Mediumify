const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const WINDOWS_RESERVED_NAMES = new Set([
  'con', 'prn', 'aux', 'nul',
  'com1', 'com2', 'com3', 'com4', 'com5', 'com6', 'com7', 'com8', 'com9',
  'lpt1', 'lpt2', 'lpt3', 'lpt4', 'lpt5', 'lpt6', 'lpt7', 'lpt8', 'lpt9',
]);

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Removes XML 1.0 illegal control characters and escapes all 5 XML entities.
 */
export function escapeXml(input: string): string {
  // Strip C0 control chars except TAB (\x09), LF (\x0A), CR (\x0D), plus DEL (\x7F)
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code !== 0x7f)
    ) {
      cleaned += input[i];
    }
  }
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface SanitizedUrlResult {
  url: string;
  safe: boolean;
  isExternal: boolean;
  isInsecureHttp: boolean;
  reason?: string;
}

/**
 * Strictly validates URLs from untrusted Markdown before emitting href/src attributes.
 * Blocks javascript:, vbscript:, data:, file:, blob:, and protocol-relative // bypasses.
 */
export function sanitizeUrl(raw: string, kind: 'link' | 'image'): SanitizedUrlResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { url: '', safe: false, isExternal: false, isInsecureHttp: false, reason: 'Empty URL' };
  }

  // Strip ASCII control chars & whitespace when inspecting scheme (defeats "java\tscript:")
  let schemeProbe = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      schemeProbe += trimmed[i];
    }
  }
  const lowerProbe = schemeProbe.toLowerCase();

  // Reject protocol-relative URLs (//evil.example)
  if (lowerProbe.startsWith('//')) {
    return {
      url: '',
      safe: false,
      isExternal: true,
      isInsecureHttp: false,
      reason: 'Protocol-relative URL blocked',
    };
  }

  // Relative paths & fragment links are safe
  if (
    lowerProbe.startsWith('#') ||
    lowerProbe.startsWith('/') ||
    lowerProbe.startsWith('./') ||
    lowerProbe.startsWith('../')
  ) {
    if (kind === 'image' && lowerProbe.startsWith('#')) {
      return {
        url: '',
        safe: false,
        isExternal: false,
        isInsecureHttp: false,
        reason: 'Fragment-only image URL is invalid',
      };
    }
    return { url: trimmed, safe: true, isExternal: false, isInsecureHttp: false };
  }

  const colonIdx = lowerProbe.indexOf(':');
  if (colonIdx === -1) {
    // Plain relative path like "assets/photo.png" or "post.html"
    return { url: trimmed, safe: true, isExternal: false, isInsecureHttp: false };
  }

  const scheme = lowerProbe.slice(0, colonIdx);

  if (scheme === 'https') {
    return { url: schemeProbe.startsWith('https://') ? trimmed : '', safe: schemeProbe.startsWith('https://'), isExternal: true, isInsecureHttp: false, reason: schemeProbe.startsWith('https://') ? undefined : 'Malformed https URL' };
  }

  if (scheme === 'http') {
    return { url: schemeProbe.startsWith('http://') ? trimmed : '', safe: schemeProbe.startsWith('http://'), isExternal: true, isInsecureHttp: true, reason: schemeProbe.startsWith('http://') ? undefined : 'Malformed http URL' };
  }

  if (kind === 'link' && scheme === 'mailto') {
    return { url: trimmed, safe: true, isExternal: true, isInsecureHttp: false };
  }

  // Any other scheme (javascript:, vbscript:, data:, file:, blob:, etc.) is blocked
  return {
    url: '',
    safe: false,
    isExternal: false,
    isInsecureHttp: false,
    reason: `Blocked unsafe URL scheme "${scheme}:"`,
  };
}

/**
 * Produces a clean lowercase ASCII kebab-case slug safe for URLs and heading anchors.
 */
export function slugify(input: string, maxLength = 60): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized) return 'untitled-article';
  if (normalized.length <= maxLength) return normalized;

  const cut = normalized.slice(0, maxLength);
  const lastDash = cut.lastIndexOf('-');
  const trimmed = lastDash > 12 ? cut.slice(0, lastDash) : cut;
  return trimmed.replace(/-+$/g, '') || 'untitled-article';
}

/**
 * Safe cross-platform filename base (handles Windows reserved names & empty strings).
 */
export function slugifyFilename(input: string, fallback = 'mediumify-article'): string {
  const base = slugify(input, 64);
  if (base === 'untitled-article' && !input.trim()) return fallback;
  if (WINDOWS_RESERVED_NAMES.has(base)) return `${base}-post`;
  return base || fallback;
}

/**
 * Safely quotes a YAML scalar string so arbitrary user titles/subtitles cannot inject YAML structure.
 */
export function yamlQuote(value: string): string {
  const cleaned = value.replace(/\r\n?/g, ' ').replace(/\n/g, ' ').trim();
  const escaped = cleaned
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\t/g, '\\t');
  return `"${escaped}"`;
}
