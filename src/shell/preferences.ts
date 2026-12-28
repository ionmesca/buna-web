// Per-device shell preferences: the theme (System, Light, Dark), whether single-letter shortcuts are
// on, and whether the sidebar is folded to its icons. Kept in localStorage on this device only; read once at boot so the first paint already
// has the right theme. Settings (S10) changes them through the actions `set_theme` and
// `set_single_letter_shortcuts`, never by writing storage itself; its route
// file reads the current values with `useShellPreferences` (a domain cannot import the shell).
import { useSyncExternalStore } from "react"
import { applyTheme, syncThemeColor, type ThemePreference } from "@/design-system/theme"

export interface ShellPreferences {
	theme: ThemePreference
	/** WCAG 2.1.4: single-character shortcuts can be turned off. */
	singleKeys: boolean
	/** The desktop's sidebar shows icons only. */
	folded: boolean
}

const KEY = "buna.shell.preferences"
const DEFAULTS: ShellPreferences = { theme: "system", singleKeys: true, folded: false }
const THEMES: readonly ThemePreference[] = ["system", "light", "dark"]

function read(): ShellPreferences {
	try {
		const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null") as unknown
		if (!raw || typeof raw !== "object") return DEFAULTS
		const value = raw as Record<string, unknown>
		return {
			theme: THEMES.includes(value.theme as ThemePreference)
				? (value.theme as ThemePreference)
				: DEFAULTS.theme,
			singleKeys: typeof value.singleKeys === "boolean" ? value.singleKeys : DEFAULTS.singleKeys,
			folded: value.folded === true,
		}
	} catch {
		return DEFAULTS
	}
}

let state: ShellPreferences | undefined
const listeners = new Set<() => void>()

export const shellPreferences = {
	get(): ShellPreferences {
		state ??= read()
		return state
	},
	subscribe(listener: () => void) {
		listeners.add(listener)
		return () => listeners.delete(listener)
	},
	set(next: Partial<ShellPreferences>) {
		const merged = { ...shellPreferences.get(), ...next }
		const themeChanged = merged.theme !== state?.theme
		state = merged
		try {
			globalThis.localStorage?.setItem(KEY, JSON.stringify(merged))
		} catch {
			// Private mode or storage full: the choice holds for this visit only.
		}
		if (themeChanged && typeof document !== "undefined") applyTheme(merged.theme)
		for (const listener of [...listeners]) listener()
	},
	/** Applies the stored theme before the first paint (main.tsx calls it once). */
	applyStored() {
		const { theme } = shellPreferences.get()
		if (theme === "system") return
		document.documentElement.dataset.theme = theme
		syncThemeColor(theme)
	},
}

export function useShellPreferences(): ShellPreferences {
	return useSyncExternalStore(
		shellPreferences.subscribe,
		shellPreferences.get,
		shellPreferences.get,
	)
}
