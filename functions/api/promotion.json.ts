import { readPromotion } from '../../src/domain/promotion';

export function onRequestGet({ env }: { env: { MV_PROMOTION?: unknown } }) {
  let value = env.MV_PROMOTION;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { value = null; }
  }
  return Response.json(readPromotion(value), { headers: { 'Cache-Control': 'no-store' } });
}
