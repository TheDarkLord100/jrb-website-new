// BuildOff 2026 registration switch.
// Set to false (and rebuild) to close registration early, e.g. once the team limit is reached.
export const BUILDOFF_REGISTRATION_OPEN = true;

export const BUILDOFF_REGISTRATION_DEADLINE = '31 December 2026';

// 31 Dec 2026, 11:59:59 PM IST
export const BUILDOFF_REGISTRATION_DEADLINE_ISO = '2026-12-31T23:59:59+05:30';

export function isBuildoffRegistrationOpen(): boolean {
  if (!BUILDOFF_REGISTRATION_OPEN) return false;
  return Date.now() <= new Date(BUILDOFF_REGISTRATION_DEADLINE_ISO).getTime();
}