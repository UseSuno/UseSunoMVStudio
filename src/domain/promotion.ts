import { templates, type TemplateId } from './model';

export interface Promotion {
  enabled: boolean;
  name: string;
  imageUrl: string;
  videoUrl: string;
  lrcUrl: string;
  url?: string;
  ctaLabel?: string;
  description?: string;
  lyricStyle?: TemplateId;
}

function publicUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return;
  const input = value.trim();
  try {
    const absolute = new URL(input);
    if (absolute.protocol === 'https:' && !absolute.username && !absolute.password) return absolute.href;
  } catch {
    // A single leading slash references an asset on this deployment.
    if (/^\/(?!\/)/.test(input) && !/[\\\s]/.test(input)) return input;
  }
}

export function readPromotion(value: unknown): Promotion | null {
  if (!value || typeof value !== 'object') return null;
  const fields = value as Partial<Record<keyof Promotion, unknown>>;
  if (fields.enabled !== true) return null;
  const imageUrl = publicUrl(fields.imageUrl);
  const videoUrl = publicUrl(fields.videoUrl);
  const lrcUrl = publicUrl(fields.lrcUrl);
  if (typeof fields.name !== 'string' || !fields.name.trim() || !imageUrl || !videoUrl || !lrcUrl) return null;
  return {
    enabled: true, name: fields.name.trim(), imageUrl, videoUrl, lrcUrl,
    lyricStyle: templates.find(style => style.id === fields.lyricStyle)?.id,
    url: publicUrl(fields.url),
    ctaLabel: typeof fields.ctaLabel === 'string' ? fields.ctaLabel.trim() || undefined : undefined,
    description: typeof fields.description === 'string' ? fields.description.trim() || undefined : undefined,
  };
}
