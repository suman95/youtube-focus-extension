/**
 * Degraded-mode detection (FR-21, E-06, LLD §8.8).
 * A surface is degraded when its anchor is still missing 5 s after the
 * route loads, or when ≥8 cards were seen and none yielded any metadata.
 * Degraded surfaces stop being filtered (cards are released) for the rest of
 * the page view; Shorts CSS and the route guard keep running.
 */
import { ANCHORS } from '../selectors/selector-map';
import { DEGRADED_TIMEOUT_MS } from '../shared/constants';
import type { SurfaceId } from '../shared/types';
import type { SurfaceStats } from './processor';

/** Markup YouTube shows instead of a feed that is *not* a breakage (signed-out Home). */
const BENIGN_EMPTY: Partial<Record<SurfaceId, string>> = {
  home: [
    'ytd-browse[page-subtype="home"] ytd-feed-nudge-renderer',
    'ytd-browse[page-subtype="home"] ytd-background-promo-renderer',
    'ytd-browse[page-subtype="home"] ytd-feed-filter-chip-bar-renderer + * ytd-message-renderer',
    'ytd-browse[page-subtype="home"] ytd-message-renderer',
  ].join(','),
};

export const EXTRACTION_MIN_SAMPLE = 8;

export class Health {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private degraded = new Set<SurfaceId>();

  constructor(
    private readonly doc: Document,
    private readonly onDegraded: (s: SurfaceId) => void,
    private readonly timeoutMs = DEGRADED_TIMEOUT_MS,
  ) {}

  get suspended(): ReadonlySet<SurfaceId> {
    return this.degraded;
  }

  /** Start watching the primary surface of a newly loaded route. */
  start(surface: SurfaceId | null): void {
    this.stop();
    this.degraded = new Set();
    if (!surface) return;
    const anchor = ANCHORS[surface];
    if (!anchor) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.doc.querySelector(anchor)) return;
      const benign = BENIGN_EMPTY[surface];
      if (benign && this.doc.querySelector(benign)) return;
      this.mark(surface);
    }, this.timeoutMs);
  }

  /** Called after each flush with per-surface extraction stats. */
  checkExtraction(surface: SurfaceId, st: SurfaceStats): void {
    if (this.degraded.has(surface)) return;
    if (st.seen >= EXTRACTION_MIN_SAMPLE && st.withData === 0) this.mark(surface);
  }

  isDegraded(surface: SurfaceId): boolean {
    return this.degraded.has(surface);
  }

  list(): SurfaceId[] {
    return [...this.degraded];
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private mark(surface: SurfaceId): void {
    if (this.degraded.has(surface)) return;
    this.degraded.add(surface);
    this.onDegraded(surface);
  }
}
