import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Promotion } from '../domain/promotion';
import { parseLyrics } from '../import/lyrics';
import { defaultProject, type Project } from '../domain/model';
import { emptyAudioAnalysis } from '../audio/analysis';
import { FoliaStage } from './FoliaStage';
import { Modal } from './Modal';

const silentAnalysis = emptyAudioAnalysis();

export function PromotionVideo({ promotion, close }: { promotion: Promotion; close: () => void }) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const captions = useRef<TextTrack | null>(null);
  const [lyric, setLyric] = useState('');
  const [duration, setDuration] = useState(0);
  const [source, setSource] = useState('');
  const [lyricsFailed, setLyricsFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const [readyStyle, setReadyStyle] = useState<Promotion['lyricStyle']>();
  const animationReady = !!readyStyle && readyStyle === promotion.lyricStyle;
  const markAnimationReady = useCallback((ready: boolean) => {
    setReadyStyle(ready ? promotion.lyricStyle : undefined);
  }, [promotion.lyricStyle]);
  const lines = useMemo(() => source && Number.isFinite(duration) && duration > 0
    ? parseLyrics(source, duration).lines : [], [source, duration]);
  const animation = useMemo<Project | null>(() => {
    if (!promotion.lyricStyle || !lines.length) return null;
    return { ...defaultProject(lines), template: promotion.lyricStyle, duration, title: promotion.name,
      artist: '', autoIntro: false, background: 'custom', audioReactivity: 'off', font: 'sans' };
  }, [lines, duration, promotion.name, promotion.lyricStyle]);
  const clock = useMemo(() => ({
    tick: () => video.current?.currentTime ?? 0,
    get playing() { return !!video.current && !video.current.paused && !video.current.ended; },
    exporting: false,
    seek(time: number) { if (video.current) video.current.currentTime = time; },
  }), []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadLyrics() {
      try {
        const response = await fetch(promotion.lrcUrl, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error();
        const text = await response.text();
        if (!controller.signal.aborted) {
          setSource(text);
          setLyricsFailed(!text.trim());
        }
      } catch {
        if (!controller.signal.aborted) setLyricsFailed(true);
      }
    }
    void loadLyrics();
    return () => controller.abort();
  }, [promotion.lrcUrl]);

  useEffect(() => {
    const player = video.current;
    if (!source || !player || !Number.isFinite(duration) || duration <= 0) return;
    const track = captions.current ??= player.addTextTrack('captions', t('timeline.lyrics'));
    const groups = new Map<number, string[]>();
    for (const line of lines) {
      if (line.start === null || line.start >= duration) continue;
      const text = line.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      if (groups.has(line.start)) groups.get(line.start)!.push(text);
      else groups.set(line.start, [text]);
    }
    const verses = [...groups];
    const cues = verses.map(([start, lines], index) => new VTTCue(start, verses[index + 1]?.[0] ?? duration, lines.join('\n')));
    // Hidden tracks keep cue timing active without painting a native caption box.
    track.mode = 'hidden';
    for (const cue of cues) track.addCue(cue);
    setLyricsFailed(cues.length === 0);
    const syncLyric = () => {
      const current = track.activeCues?.[0] as VTTCue | undefined;
      setLyric(track.mode === 'hidden' && current ? current.getCueAsHTML().textContent ?? '' : '');
    };
    let restoreInline = false;
    const enterNative = () => {
      if (track.mode === 'hidden') {
        restoreInline = true;
        track.mode = 'showing';
      }
      syncLyric();
    };
    const leaveNative = () => {
      if (restoreInline && track.mode === 'showing') track.mode = 'hidden';
      restoreInline = false;
      syncLyric();
    };
    const fullscreenChanged = () => document.fullscreenElement === player ? enterNative() : leaveNative();
    track.addEventListener('cuechange', syncLyric);
    player.textTracks.addEventListener('change', syncLyric);
    player.addEventListener('webkitbeginfullscreen', enterNative);
    player.addEventListener('webkitendfullscreen', leaveNative);
    document.addEventListener('fullscreenchange', fullscreenChanged);
    if ('webkitDisplayingFullscreen' in player && player.webkitDisplayingFullscreen) enterNative();
    else fullscreenChanged();
    return () => {
      track.removeEventListener('cuechange', syncLyric);
      player.textTracks.removeEventListener('change', syncLyric);
      player.removeEventListener('webkitbeginfullscreen', enterNative);
      player.removeEventListener('webkitendfullscreen', leaveNative);
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      for (const cue of cues) track.removeCue(cue);
    };
  }, [lines, source, duration, t]);

  return <Modal title={promotion.name} close={close} className="promotion-dialog">
    <div className="promotion-player">
      <video ref={video} src={promotion.videoUrl} controls playsInline autoPlay aria-label={promotion.name}
        onLoadedMetadata={event => setDuration(event.currentTarget.duration)} onError={() => setVideoFailed(true)}/>
      {animation && <div className="promotion-animation" aria-hidden="true" style={{ visibility: lyric && animationReady ? 'visible' : 'hidden' }}>
        <FoliaStage key={animation.template} project={animation} clock={clock} audioAnalysis={silentAnalysis} fontBlob={null} coverBlob={null}
          monetPortraitBlob={null} customBackgroundBlob={null} onLyricsReady={markAnimationReady}/>
      </div>}
      {lyric && <div className={animation && animationReady ? 'sr-only' : 'promotion-lyrics'}><span>{lyric}</span></div>}
    </div>
    {videoFailed && <p className="warning" role="status">{t('promotion.videoError')}</p>}
    {lyricsFailed && !videoFailed && <p className="warning" role="status">{t('promotion.lyricsError')}</p>}
    {promotion.description && <p className="promotion-details">{promotion.description}</p>}
    {promotion.url && <div className="promotion-actions">
      <a className="primary promotion-cta" href={promotion.url} target="_blank" rel="sponsored noopener noreferrer">
        {promotion.ctaLabel || t('promotion.visit')} <ArrowUpRight size={16} aria-hidden="true"/>
      </a>
    </div>}
  </Modal>;
}
