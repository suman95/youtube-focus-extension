import type { CategoryId, ModeId } from './types';

export const SCHEMA_VERSION = 2 as const;

/** Storage keys (LLD §4.2). */
export const K = {
  settings: 'settings',
  settingsBackup: 'settingsBackup',
  counters: 'counters',
  diagQueue: 'diagQueue',
  reveals: 'reveals',
  health: 'health',
} as const;

export const ALARM = {
  pauseEnd: 'pause-end',
  sessionEnd: 'session-end',
  diagFlush: 'diag-flush',
} as const;

/** Beta diagnostics ingestion endpoint. Empty = never transmit (LLD §11.2). */
export const DIAG_ENDPOINT = '';
export const DIAG_QUEUE_MAX = 500;
export const COUNTER_RETENTION_DAYS = 30;
export const REVEALS_MAX = 500;
export const REVIEW_LIST_MAX = 500;

/** Placeholder; replaced before beta (LLD §17.6). */
export const REPORT_PROBLEM_URL = 'https://example.com/studywise/report';

export const DEGRADED_TIMEOUT_MS = 5000;
export const FRAME_BUDGET_MS = 8;
export const EMPTY_BATCH_CAP = 3;
export const SESSION_CHOICES = [25, 50, 90] as const;

export const MODE_LABEL: Record<ModeId, string> = {
  study: 'Study',
  research: 'Research',
};

export const MODE_BADGE: Record<ModeId, string> = {
  study: 'ST',
  research: 'RS',
};

export const CATEGORY_LABEL: Record<CategoryId, string> = {
  education: 'Education & Courses',
  science_tech: 'Science & Technology',
  programming: 'Programming & Software',
  business: 'Business & Career',
  documentary: 'Documentary & History',
  news: 'News & Current Affairs',
  health: 'Health & Fitness',
  lifestyle: 'Lifestyle & Vlogs',
  music: 'Music',
  gaming: 'Gaming',
  comedy_reactions: 'Comedy, Pranks & Reactions',
  movies_tv: 'Movies & TV',
  celebrity: 'Celebrity & Gossip',
  sports: 'Sports',
  kids: 'Kids & Family',
};

/** Short labels used in reason text: Matched "Gaming". */
export const CATEGORY_SHORT: Record<CategoryId, string> = {
  education: 'Education',
  science_tech: 'Science & Tech',
  programming: 'Programming',
  business: 'Business',
  documentary: 'Documentary',
  news: 'News',
  health: 'Health & Fitness',
  lifestyle: 'Lifestyle & Vlogs',
  music: 'Music',
  gaming: 'Gaming',
  comedy_reactions: 'Comedy & Reactions',
  movies_tv: 'Movies & TV',
  celebrity: 'Celebrity & Gossip',
  sports: 'Sports',
  kids: 'Kids & Family',
};
