/**
 * ExamFlow Full-Screen Exam Mode helper (NFR-FS-06, Section 6.1).
 * Centralizes configuration constants and all cross-browser Fullscreen API calls
 * (standard + webkit prefixed API for Safari on macOS).
 * Never throws JS errors on unsupported browsers (FR-FS-23, FR-FS-24, FR-FS-25).
 */

export const MAX_FULLSCREEN_EXITS = 3; // Default limit before auto-submit (FR-FS-17)
export const REQUIRE_FULLSCREEN = true; // Set false to disable enforcement during testing

export function isFullscreenSupported() {
  if (typeof document === 'undefined' || !document.documentElement) return false;
  const el = document.documentElement;
  return Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled
  );
}

export function isFullscreen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

/**
 * Requests full-screen mode synchronously inside a user gesture handler (FR-FS-02).
 * Swallows rejections cleanly so students are never blocked by browser refusals (FR-FS-05).
 */
export function enterFullscreen(element) {
  try {
    if (!REQUIRE_FULLSCREEN || !isFullscreenSupported()) {
      return Promise.resolve(false);
    }
    if (isFullscreen()) return Promise.resolve(true);

    const target = element || document.documentElement;
    const reqFn = target.requestFullscreen || target.webkitRequestFullscreen;
    if (typeof reqFn !== 'function') return Promise.resolve(false);

    const result = reqFn.call(target);
    if (result && typeof result.then === 'function') {
      return result.then(() => true).catch(() => false);
    }
    return Promise.resolve(true);
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Leaves full-screen mode safely (FR-FS-21).
 */
export function exitFullscreen() {
  try {
    if (typeof document === 'undefined' || !isFullscreen()) {
      return Promise.resolve(false);
    }
    const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exitFn !== 'function') return Promise.resolve(false);

    const result = exitFn.call(document);
    if (result && typeof result.then === 'function') {
      return result.then(() => true).catch(() => false);
    }
    return Promise.resolve(true);
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Subscribes to standard and webkit fullscreenchange events (FR-FS-08, FR-FS-13).
 * Returns an unsubscribe cleanup function.
 */
export function onFullscreenChange(handler) {
  if (typeof document === 'undefined') return () => {};
  const events = ['fullscreenchange', 'webkitfullscreenchange'];
  events.forEach((evt) => document.addEventListener(evt, handler));
  return () => {
    events.forEach((evt) => document.removeEventListener(evt, handler));
  };
}
