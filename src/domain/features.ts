/**
 * Feature switches (Settings → Features, docs/dev/history/technical-design-daily-slim.md
 * §3.6, docs/dev/history/technical-design-about-debug-experimental.md §3.1-3.2).
 * Project close-out (on by default) and the day page (off, experimental) are modules
 * (`settings.modules`); Google
 * Calendar and Gmail depend on external services and are shown only when
 * switched on under Experimental. Switching one off hides its entry points;
 * its configuration and data stay stored.
 *
 * Pure domain logic, structurally typed (no import of settings.ts, which
 * imports reviewSteps.ts, which imports this file).
 */

export interface Features {
  googleCalendar: boolean;
  gmail: boolean;
  /** Project close-out (checklist, outcomes, archive PDF); off archives Done projects directly. */
  closeOut: boolean;
  /** The day page (docs/dev/history/technical-design-day-page.md): experimental, off by default. */
  dayPage: boolean;
}

/** The module switches stored in `settings.modules`; a missing key reads as its default. */
export interface Modules {
  closeOut: boolean;
  dayPage: boolean;
}

export const DEFAULT_MODULES: Modules = {closeOut: true, dayPage: false};

/** What screens see before settings have loaded: integrations hidden, modules at their defaults. */
export const NO_FEATURES: Features = {googleCalendar: false, gmail: false, ...DEFAULT_MODULES};

interface FeatureFlagFields {
  experimentalGoogleCalendar: boolean;
  experimentalGmail: boolean;
  modules?: Partial<Modules> | null;
}

/** The modules map with every missing or malformed key filled from DEFAULT_MODULES (a partial map, e.g. from a later version, also works). */
export function modulesOf(settings: Pick<FeatureFlagFields, 'modules'> | null | undefined): Modules {
  const stored = settings?.modules && typeof settings.modules === 'object' ? settings.modules : {};
  return {
    closeOut: typeof stored.closeOut === 'boolean' ? stored.closeOut : DEFAULT_MODULES.closeOut,
    dayPage: typeof stored.dayPage === 'boolean' ? stored.dayPage : DEFAULT_MODULES.dayPage,
  };
}

export function featuresOf(settings: FeatureFlagFields | null | undefined): Features {
  if (!settings) {return NO_FEATURES;}
  return {
    googleCalendar: settings.experimentalGoogleCalendar === true,
    gmail: settings.experimentalGmail === true,
    ...modulesOf(settings),
  };
}

interface FreshInstallFields {
  lastSeenVersion: string;
  setupAssistant: 'pending' | 'done';
  freshStart: boolean;
}

/**
 * First-start defaults, run on every settings load (storage/settingsStorage.ts): returns the
 * SAME object when nothing changes. On a fresh install (nothing stored), `lastSeenVersion`
 * becomes `currentVersion`, so no "Updated to …" notice, and the setup assistant is 'pending',
 * so it opens once (docs/dev/history/technical-design-easy-start.md §5.1), and `freshStart` is set,
 * so a saved profile can be loaded and is not overwritten by these settings
 * (docs/dev/history/technical-design-fresh-start-profile.md §3.1). Stored settings keep the
 * default 'done' and false: they never see the assistant by themselves. The experimental
 * switches stay at their defaults (off).
 */
export function prepareFreshInstall<T extends FreshInstallFields>(merged: T, rawStored: unknown, currentVersion: string): T {
  const raw = rawStored && typeof rawStored === 'object' ? (rawStored as Record<string, unknown>) : {};
  if (Object.keys(raw).length > 0) return merged;
  let next = merged;
  if (!merged.lastSeenVersion) {next = {...next, lastSeenVersion: currentVersion};}
  if (merged.setupAssistant !== 'pending') {next = {...next, setupAssistant: 'pending'};}
  if (!merged.freshStart) {next = {...next, freshStart: true};}
  return next;
}

/**
 * Whether the one-time "Updated to x.y.z" notice should show: only for
 * release builds, only when the user hasn't acknowledged this version yet
 * (lastSeenVersion is written only when they tap "What's new" or ✕, so a
 * start that was interrupted by the host's stale-build restart shows it
 * again next time).
 */
export function shouldShowWhatsNew(lastSeenVersion: string, build: {version: string; release: boolean}): boolean {
  return build.release && lastSeenVersion !== build.version;
}
