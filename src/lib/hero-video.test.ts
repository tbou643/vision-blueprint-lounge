import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldLoadHeroVideo } from "./hero-video";

test("hero video loads for visitors without data or motion preferences", () => {
  assert.equal(shouldLoadHeroVideo({ saveData: false, reducedMotion: false }), true);
});

test("hero video is skipped when Save-Data is on", () => {
  assert.equal(shouldLoadHeroVideo({ saveData: true, reducedMotion: false }), false);
});

test("hero video is skipped when reduced motion is preferred", () => {
  assert.equal(shouldLoadHeroVideo({ saveData: false, reducedMotion: true }), false);
});
