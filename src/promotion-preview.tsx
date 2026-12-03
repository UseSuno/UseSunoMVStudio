import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PromotionBanner } from './components/HeaderPromotion';
import { templates } from './domain/model';
import { readPromotion, type Promotion } from './domain/promotion';
import './i18n';
import './styles.css';

function PromotionPreview() {
  const [promotion, setPromotion] = useState<Promotion | null>(null);
  useEffect(() => {
    const origin = new URLSearchParams(location.search).get('parentOrigin');
    if (!origin || !/^https?:\/\//.test(origin) || !URL.canParse(origin) || new URL(origin).origin !== origin || parent === window) return;
    const receive = (event: MessageEvent) => {
      if (event.source !== parent || event.origin !== origin || event.data?.type !== 'mv:preview') return;
      setPromotion(readPromotion(event.data.promotion));
    };
    window.addEventListener('message', receive);
    parent.postMessage({ type: 'mv:ready', styles: templates.map(({ id, name, english }) => ({ id, name, english })) }, origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  return promotion && <div className="topbar"><PromotionBanner promotion={promotion}/></div>;
}

createRoot(document.getElementById('root')!).render(<PromotionPreview/>);
