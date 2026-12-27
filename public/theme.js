// The theme chosen on this device (src/shell/preferences.ts), before anything is drawn: with it in the
// app's own code, the empty page before the app shows the phone's theme first and then flips. A file
// of its own, since the site's policy allows no inline script.
;(() => {
	try {
		const { theme } = JSON.parse(localStorage.getItem("buna.shell.preferences")) ?? {}
		if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme
	} catch {
		// No storage, or something else in it: the phone's theme.
	}
})()
