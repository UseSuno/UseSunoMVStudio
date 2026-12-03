import { expect, it } from 'vitest';
import { templates } from '../src/domain/model';
import { visualizerEntries } from '../src/folia/registry';
import { onRequestGet } from '../functions/api/promotion.json';

const media = { enabled: true, name: 'Sample', imageUrl: '/media/banner.webp', videoUrl: 'https://example.org/song.mp4', lrcUrl: '/media/song.lrc' };
const responseFor = (value: unknown) => onRequestGet({ env: { MV_PROMOTION: value } });

it('serves the configured banner, media and optional project details', async () => {
  const project = { ...media, name: ' Sample ', url: 'https://example.org/', description: ' Details ', ctaLabel: ' Try it ', extra: 'private' };
  for (const binding of [JSON.stringify(project), project]) {
    const response = responseFor(binding);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ ...media, url: project.url, description: 'Details', ctaLabel: 'Try it' });
  }
  expect(await responseFor(media).json()).toEqual(media);
  expect(await responseFor({ ...media, lyricStyle: 'folia-classic' }).json()).toEqual({ ...media, lyricStyle: 'folia-classic' });
  expect(await responseFor({ ...media, lyricStyle: 'unknown' }).json()).toEqual(media);
  expect(await responseFor({ ...media, url: 'javascript:void(0)' }).json()).toEqual(media);
});

it.each([undefined, '', 'broken', 'null', '[]', { ...media, name: ' ' }, { name: 'Sample', url: 'https://example.org/' },
  { ...media, imageUrl: '//example.org/image' }, { ...media, imageUrl: '/\\example.org/image' },
  { ...media, videoUrl: 'javascript:void(0)' }, { ...media, lrcUrl: 'https://user:pass@example.org/lyrics' },
])('hides the banner for missing or invalid media (%j)', async value => {
  expect(await responseFor(value).json()).toBeNull();
});

it('accepts each studio menu style and has a renderer for every exported ID', async () => {
  const rendererIds = new Set(visualizerEntries.map(entry => entry.id));
  for (const { id } of templates) {
    expect(rendererIds.has(id)).toBe(true);
    expect((await responseFor({ ...media, lyricStyle: id }).json()).lyricStyle).toBe(id);
  }
});

it.each([undefined, false, null, 0, 1, 'true', 'false'])('requires the boolean true to publish (%j)', async enabled => {
  const draft = { ...media, enabled };
  expect(await responseFor(JSON.stringify(draft)).json()).toBeNull();
  expect(await responseFor(draft).json()).toBeNull();
});
