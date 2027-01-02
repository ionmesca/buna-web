// Says when the app breaks in somebody's browser, so that somebody notices. Only the build that asks for
// it loads this file (VITE_BUNA_TROUBLE, docs/decisions/2027-01-02-noticing-when-it-breaks.md), and it
// tells only the backend that build talks to. It sends what kind of error it was, where in the app's own
// files, and which screen: never the error's words, which can quote a recipe or a name, and never who.
//
// A file of its own, run before the app: a first load that fails is the worst fault of all, and nothing
// inside the app could tell of it. Written for old browsers too (no `?.`), since there the app may not start.
;(() => {
	// A copy pointed at another backend after it was built (config.js) is somebody's own, and says nothing.
	if (Object(window.BUNA_CONFIG).convexUrl) return
	const { to } = document.currentScript.dataset
	/** The words in the app's own addresses. Any other part is an id, a token or a name, and goes as `$`. */
	const WORDS =
		"activity authorize chat claim collections cook device done edit imports join library new onboarding plan recipes save settings setup shopping sign-in".split(
			" ",
		)
	/** What browsers say, and what it is called here. */
	const KINDS = [
		[
			/dynamically imported module|importing a module script|unable to preload css/i,
			"file-not-loaded",
		],
		[/undefined \(|undefined is not an object|is undefined/, "read-of-undefined"],
		[/null \(|null is not an object|is null/, "read-of-null"],
		[/is not a function/, "not-a-function"],
		[/is not defined|can't find variable/i, "not-defined"],
		[/is not iterable/, "not-iterable"],
		[/call stack|too much recursion/, "too-deep"],
		[/JSON/, "bad-json"],
		// A page translated or changed by something else than the app.
		[/removeChild|insertBefore|object can not be found here/, "page-changed"],
	]
	const MOST_A_VISIT = 10
	const EMPTY_AFTER_MS = 10000
	const sent = new Set()
	/** Errors heard while nothing was drawn: the app may still be on its way. */
	const early = []
	let sentBlank = false

	const isEmpty = () => {
		const root = document.getElementById("root")
		return !root || root.childElementCount === 0
	}
	/** Whether the app has ever drawn something. From then on an empty page is a crash, told of at once. */
	let drawn = !isEmpty()
	new MutationObserver((_, observer) => {
		if (isEmpty()) return
		drawn = true
		observer.disconnect()
	}).observe(document.getElementById("root"), { childList: true })

	const screen = () =>
		`/${location.pathname
			.split("/")
			.filter(Boolean)
			.map((part) => (WORDS.includes(part) ? part : "$"))
			.join("/")}`

	function kindOf(words) {
		const fromBackend = words.match(/\[CONVEX \w\(([\w/:.-]+)\)\]/)
		if (fromBackend) return fromBackend[1]
		const fromReact = words.match(/React error #(\d+)/)
		if (fromReact) return `react-${fromReact[1]}`
		return (KINDS.find(([said]) => said.test(words)) || [])[1]
	}

	/** The places in the app's own files that an error passed through, innermost first. */
	function placesIn(stack) {
		return String(stack)
			.split(`${location.origin}/assets/`)
			.slice(1)
			.map((rest) => rest.match(/^[\w$.-]+\.js:\d+:\d+/))
			.filter(Boolean)
			.map((match) => match[0])
			.slice(0, 4)
	}

	function tell(how, error, what, at) {
		const words = String(Object(error).message)
		const kind = what || kindOf(words)
		const given = String(Object(error).name).replace(/^\$/, "")
		const name = /^([A-Za-z]+(Error|Exception)|NothingDrawn)$/.test(given) ? given : "Error"
		// A lost connection is nobody's fault here, and neither is something called off.
		const lost =
			/failed to fetch|load failed|networkerror|connection (was )?lost|timed? ?out|offline/i
		if (name === "AbortError" || (kind === undefined && lost.test(words))) return
		const body = JSON.stringify({ how, name, what: kind, at, screen: screen() })
		// The worst two always get through, whatever came before them.
		if (sent.has(body) || (sent.size >= MOST_A_VISIT && how !== "blank" && how !== "page")) return
		sent.add(body)
		if (how === "blank") sentBlank = true
		fetch(to, {
			method: "POST",
			mode: "no-cors",
			credentials: "omit",
			keepalive: true,
			body,
		}).catch(() => {})
	}

	/** An error nothing caught. Only the app's own: extensions put theirs on the page as well. */
	function uncaught(error, place) {
		const at = placesIn(Object(error).stack)
		const places = at.length > 0 ? at : placesIn(place)
		if (places.length === 0) return
		// Asked once React has taken a broken app off the page.
		setTimeout(() => {
			early.push([error, places])
			if (drawn) settle()
			else setTimeout(settle, EMPTY_AFTER_MS)
		})
	}
	/** Whether the page came after all decides what those errors were. */
	function settle() {
		for (const [error, places] of early.splice(0))
			tell(isEmpty() ? "blank" : "quiet", error, undefined, places)
	}
	// Somebody who leaves an empty page doesn't wait for that, and a phone may say only that it's hidden.
	addEventListener("pagehide", settle)
	addEventListener("visibilitychange", () => {
		if (document.visibilityState === "hidden") settle()
	})
	addEventListener("error", (event) =>
		uncaught(event.error || event, `${event.filename}:${event.lineno}:${event.colno}`),
	)
	addEventListener("unhandledrejection", (event) => uncaught(event.reason))
	// Everything has arrived, and still nothing is drawn: a browser too old, or a file that never came.
	addEventListener("load", () =>
		setTimeout(() => {
			settle()
			if (isEmpty() && !sentBlank) tell("blank", { name: "NothingDrawn" }, undefined, [])
		}, EMPTY_AFTER_MS),
	)

	/** For the faults the app catches: "page" drew the error page, "said" told the person. */
	window.bunaTrouble = (how, error, what) => tell(how, error, what, placesIn(Object(error).stack))
})()
