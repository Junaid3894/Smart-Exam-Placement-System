const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadFullscreen() {
  const modPath = path.resolve(__dirname, '../../client/src/utils/fullscreen.js');
  return import(pathToFileURL(modPath).href);
}

test('Full-Screen Helper: Default config constants match SRS Section 6.1', async () => {
  const fsMod = await loadFullscreen();
  assert.equal(fsMod.MAX_FULLSCREEN_EXITS, 3);
  assert.equal(fsMod.REQUIRE_FULLSCREEN, true);
});

test('Full-Screen Helper: Safe no-op without throwing on unsupported environments (FR-FS-23–25)', async () => {
  const fsMod = await loadFullscreen();
  assert.equal(fsMod.isFullscreenSupported(), false);
  assert.equal(fsMod.isFullscreen(), false);
  assert.equal(await fsMod.enterFullscreen(), false);
  assert.equal(await fsMod.exitFullscreen(), false);
  const cleanup = fsMod.onFullscreenChange(() => {});
  assert.equal(typeof cleanup, 'function');
  cleanup();
});
