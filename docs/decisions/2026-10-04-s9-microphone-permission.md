# A blocked microphone points to browser site permissions

- Date: 2026-10-04 (S9, F47)
- Context: Native can point to Settings. A browser that has denied microphone access will not show
  its permission prompt again when voice retries.
- Decision: The error capsule reads the browser's microphone permission. Denied shows
  "Buna can't hear you. Allow the microphone for this site in your browser." with no Try again.
  Retry remains available for granted, prompt or unknown permission, including unsupported
  microphone permission queries. The permission status's change event updates the showing capsule,
  so allowing the microphone offers an explicit restart.
- Consequence: Browser site permissions provide the recovery path. Changing permission does not
  start voice automatically. The existing capsule style and other voice failures stay the same.
