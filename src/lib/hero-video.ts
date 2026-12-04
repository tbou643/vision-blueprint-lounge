/**
 * The hero film is decoration on top of the still image. It is skipped entirely for visitors
 * who asked for less data (Save-Data) or less motion (prefers-reduced-motion).
 */
export function shouldLoadHeroVideo(prefs: { saveData: boolean; reducedMotion: boolean }): boolean {
  return !prefs.saveData && !prefs.reducedMotion;
}
