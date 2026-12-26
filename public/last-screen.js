// The last screen, drawn before the app has loaded: a picture of Plan, Library or Shopping as this
// device last showed it (plain HTML, kept by src/shell/last-screen.ts), laid over the empty page
// until the app has drawn the same screen under it. A file of its own, since the site's policy allows
// no inline script. Not shown when the app would draw something else: another build, day or window
// size, a page left scrolled, or anything in the address beyond the room.
;(() => {
	try {
		const room = { "/": "plan", "/plan": "plan", "/library": "library", "/shopping": "shopping" }[
			location.pathname
		]
		if (!room || location.search || sessionStorage.getItem("buna.scrolled")) return
		const kept = JSON.parse(localStorage.getItem(`buna.screens/picture/${room}`))
		const build = document.querySelector("script[type=module][src]")?.getAttribute("src")
		if (
			!kept ||
			!build ||
			kept.build !== build ||
			kept.day !== new Date().toDateString() ||
			kept.width !== innerWidth ||
			kept.height < innerHeight
		)
			return
		const page = document.documentElement
		const { theme } = JSON.parse(localStorage.getItem("buna.shell.preferences")) ?? {}
		if (theme === "light" || theme === "dark") page.dataset.theme = theme
		Object.assign(page.dataset, kept.page)
		const picture = document.createElement("div")
		picture.id = "last-screen"
		picture.inert = true
		picture.setAttribute("aria-hidden", "true")
		picture.style.cssText =
			"position:fixed;inset:0;z-index:99;overflow:hidden;background:var(--color-background)"
		picture.innerHTML = kept.html
		document.body.append(picture)
		// It shows what was there, so nothing in it arrives.
		for (const animation of picture.getAnimations({ subtree: true }))
			if (animation.effect.getComputedTiming().iterations !== Infinity) animation.finish()

		// A tap made before the app is there is kept for it: the app repeats it as it takes over.
		let down
		const note = (event) => {
			if (!picture.isConnected) {
				removeEventListener("pointerdown", note)
				removeEventListener("pointerup", note)
			} else if (event.type === "pointerdown") {
				delete picture.dataset.tap // the last tap is the one that counts
				down = event.target.closest?.("a, button, input, textarea, select, [role]")
					? undefined // the app is already there, under the picture, and has it
					: event
			} else if (
				down &&
				Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 10
			)
				picture.dataset.tap = `${down.clientX} ${down.clientY}`
		}
		addEventListener("pointerdown", note)
		addEventListener("pointerup", note)
		// An app that never comes is not hidden behind a picture of itself.
		setTimeout(() => picture.remove(), 8000)
	} catch {
		// No storage, or something else in it: the app opens without a picture.
	}
})()
