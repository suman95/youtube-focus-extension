/**
 * Runtime message contracts (LLD §9.1).
 */
import type { DayCounters, DiagEventName } from './diagnostics';
import type { PauseMinutes, SurfaceId } from './types';

export type ToWorker =
  | { type: 'reveal'; videoId: string; surface: SurfaceId; ruleId: string }
  | { type: 'allowChannel'; id?: string; handle?: string; name: string; surface: SurfaceId }
  | { type: 'pause'; minutes: PauseMinutes }
  | { type: 'sessionAction'; action: 'keepGoing' | 'switchMode' | 'turnOff' }
  | { type: 'event'; name: DiagEventName; props: Record<string, string | number> }
  | { type: 'counters'; delta: Partial<DayCounters> }
  | { type: 'health'; surface: SurfaceId };

export interface PageStats {
  route: string;
  hiddenBySurface: Partial<Record<SurfaceId, number>>;
  totalHidden: number;
  shortsHidden: boolean;
  degraded: SurfaceId[];
}

export type ToContent = { type: 'getPageStats' };

export function isValidVideoId(v: unknown): v is string {
  return typeof v === 'string' && /^[\w-]{6,20}$/.test(v);
}
