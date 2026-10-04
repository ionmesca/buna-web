// Theme switching: one mechanism. Tokens flip through CSS variables on <html data-theme>, or follow
// the system when no preference is set. The switch snaps: transitions are suppressed for one frame
// so colours never smear across the page (better-ui).

export type ThemePreference = "system" | "light" | "dark"

export function applyTheme(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement,
) {
	root.setAttribute("data-theme-switching", "")
	if (preference === "system") root.removeAttribute("data-theme")
	else root.dataset.theme = preference
	// Force a style flush with transitions off, then let them run again on the next frame.
	void getComputedStyle(root).color
	syncThemeColor(preference, root)
	requestAnimationFrame(() => root.removeAttribute("data-theme-switching"))
}

/**
 * The browser chrome (address bar, installed app's title and status bar) takes the page ground.
 * index.html ships one theme-color meta per scheme; a forced theme points both at its ground, and
 * System puts back what index.html shipped. Call after the theme attribute is set.
 */
export function syncThemeColor(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement,
) {
	const ground =
		preference === "system"
			? undefined
			: getComputedStyle(root).getPropertyValue("--color-background").trim()
	for (const meta of root.ownerDocument.querySelectorAll<HTMLMetaElement>(
		'meta[name="theme-color"]',
	)) {
		meta.dataset.shipped ??= meta.content
		meta.content = ground || meta.dataset.shipped
	}
}

export type Density = "comfortable" | "compact"

/** Comfortable = native sizes (mobile frame); compact = desktop frame. Set by the shell's layout. */
export function applyDensity(density: Density, root: HTMLElement = document.documentElement) {
	root.dataset.density = density
}
