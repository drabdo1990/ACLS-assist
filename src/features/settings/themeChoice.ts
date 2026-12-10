import { browserKV } from '../../shared/platform/kv';
import { applyTheme, readThemePref, saveThemePref, type ThemePref } from '../../shared/platform/theme';
import { THEME_COLOR } from '../../shared/ui/tokens';

let stopTheme: () => void = () => {};

/** Applies the saved choice before the first render; keeps following the OS while it is 'system'. */
export function startTheme(): void {
  stopTheme = applyTheme(readThemePref(browserKV()), undefined, THEME_COLOR);
}

/** Saves and applies a new choice immediately, dropping the previous OS listener. */
export function setThemeChoice(pref: ThemePref): void {
  saveThemePref(browserKV(), pref);
  stopTheme();
  stopTheme = applyTheme(pref, undefined, THEME_COLOR);
}
