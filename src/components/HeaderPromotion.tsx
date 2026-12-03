import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { PromotionVideo } from './PromotionVideo';
import { readPromotion, type Promotion } from '../domain/promotion';

export function HeaderPromotion({ pausePreview }: { pausePreview: () => void }) {
  const [promotion, setPromotion] = useState<Promotion | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/promotion.json', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
        const project = readPromotion(await response.json());
        if (!controller.signal.aborted) setPromotion(project);
      } catch {
        // The optional banner stays hidden when the configuration is unavailable.
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  return promotion && <PromotionBanner promotion={promotion} pausePreview={pausePreview}/>;
}

export function PromotionBanner({ promotion, pausePreview }: { promotion: Promotion; pausePreview?: () => void }) {
  const { t } = useTranslation();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [failedImage, setFailedImage] = useState<string>();

  if (failedImage === promotion.imageUrl) return null;
  const label = `${t('promotion.label')} · ${promotion.name}`;
  return <>
    <button ref={trigger} className="header-promotion" aria-label={label} title={label} aria-haspopup="dialog"
      onClick={() => { pausePreview?.(); setOpen(true); }}>
      <img src={promotion.imageUrl} alt="" onError={() => setFailedImage(promotion.imageUrl)} referrerPolicy="no-referrer"/>
    </button>
    {open && createPortal(<PromotionVideo key={JSON.stringify([promotion.videoUrl, promotion.lrcUrl])} promotion={promotion} close={() => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); }}/>, document.body)}
  </>;
}
