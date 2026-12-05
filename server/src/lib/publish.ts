import { config } from '../config.js';

/**
 * Rebuilds the static site on Vercel after CMS edits, through a deploy hook.
 * Live content already updates within a minute; a rebuild is what refreshes
 * the pre-rendered pages, link previews and sitemap.xml, and gives a new case
 * study its own page.
 *
 * Edits are debounced: each save restarts the timer, so a burst of saves
 * costs one build. State is in memory; if the server restarts before the
 * timer fires, the pending rebuild is lost and the dashboard button can
 * start one by hand.
 */

export type PublishState = {
  enabled: boolean;
  pendingSince: Date | null;
  scheduledFor: Date | null;
  lastTriggeredAt: Date | null;
  lastError: string | null;
};

const state: PublishState = {
  enabled: false,
  pendingSince: null,
  scheduledFor: null,
  lastTriggeredAt: null,
  lastError: null,
};
let timer: ReturnType<typeof setTimeout> | null = null;

export function publishState(): PublishState {
  return { ...state, enabled: Boolean(config.deployHookUrl) };
}

/** Call the deploy hook now. Never throws; the outcome lands in publishState(). */
export async function publishNow(): Promise<boolean> {
  if (timer) clearTimeout(timer);
  timer = null;
  state.scheduledFor = null;
  if (!config.deployHookUrl) return false;
  try {
    const res = await fetch(config.deployHookUrl, { method: 'POST', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`deploy hook responded ${res.status}`);
    state.lastTriggeredAt = new Date();
    state.pendingSince = null;
    state.lastError = null;
    console.log('Site rebuild requested from Vercel');
    return true;
  } catch (err) {
    state.lastError = err instanceof Error ? err.message : String(err);
    console.error('Site rebuild request failed:', state.lastError);
    return false;
  }
}

/** Note a content edit and (re)start the rebuild countdown. */
export function schedulePublish(): void {
  if (!config.deployHookUrl) return;
  state.pendingSince ??= new Date();
  if (timer) clearTimeout(timer);
  const delayMs = Math.max(0, config.publishDelaySeconds) * 1000;
  state.scheduledFor = new Date(Date.now() + delayMs);
  timer = setTimeout(() => void publishNow(), delayMs);
  timer.unref?.();
}

/** Test helper. */
export function resetPublishState(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  Object.assign(state, { pendingSince: null, scheduledFor: null, lastTriggeredAt: null, lastError: null });
}
