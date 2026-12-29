import type { ArticleMetadataInput } from '../types.ts';

const STORAGE_KEY_DRAFT = 'mediumify.v2.draft';
const STORAGE_KEY_META = 'mediumify.v2.meta';

/**
 * Copies plain text with safe fallback for non-secure or restricted clipboard contexts.
 */
export async function copyPlainText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Copies both text/html and text/plain so pasting into Medium, Substack, Notion, or Docs keeps formatting.
 */
export async function copyRichHtml(html: string, plainTextFallback: string): Promise<'rich' | 'plain' | 'failed'> {
  try {
    if (
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function'
    ) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainTextFallback], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return 'rich';
    }
  } catch {
    // Fallback to plain HTML text copy
  }

  const ok = await copyPlainText(html);
  return ok ? 'plain' : 'failed';
}

export function downloadTextFile(content: string, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Rasterizes our pure self-contained SVG string into a PNG blob via offscreen HTMLCanvasElement.
 */
export async function downloadSvgAsPng(
  svgString: string,
  width: number,
  height: number,
  filename: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(false);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(false);
            return;
          }
          const pngUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
          resolve(true);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        resolve(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}

export function loadPersistedState(): { markdown?: string; meta?: Partial<ArticleMetadataInput> } {
  try {
    const markdown = localStorage.getItem(STORAGE_KEY_DRAFT) ?? undefined;
    const rawMeta = localStorage.getItem(STORAGE_KEY_META);
    if (!rawMeta) return { markdown };

    const parsed: unknown = JSON.parse(rawMeta);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { markdown };
    }
    const obj = parsed as Record<string, unknown>;
    const meta: Partial<ArticleMetadataInput> = {};
    if (typeof obj.title === 'string') meta.title = obj.title;
    if (typeof obj.subtitle === 'string') meta.subtitle = obj.subtitle;
    if (typeof obj.author === 'string') meta.author = obj.author;
    if (typeof obj.handle === 'string') meta.handle = obj.handle;
    if (typeof obj.date === 'string') meta.date = obj.date;
    if (typeof obj.canonicalUrl === 'string') meta.canonicalUrl = obj.canonicalUrl;
    if (typeof obj.coverImageUrl === 'string') meta.coverImageUrl = obj.coverImageUrl;
    if (typeof obj.customTags === 'string') meta.customTags = obj.customTags;
    if (typeof obj.wpm === 'number' && Number.isFinite(obj.wpm)) {
      meta.wpm = Math.min(400, Math.max(120, Math.round(obj.wpm)));
    }
    return { markdown, meta };
  } catch {
    return {};
  }
}

export function persistState(markdown: string, meta: ArticleMetadataInput): void {
  try {
    localStorage.setItem(STORAGE_KEY_DRAFT, markdown);
    localStorage.setItem(STORAGE_KEY_META, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
