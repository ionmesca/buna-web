// The browser's side of a timer ending, each part optional and quiet when refused: a two-note chime
// (Web Audio, warmed on the tap that started the first timer), a system notification while the
// page is hidden (permission asked on that same first tap), and a screen Wake Lock while Cook is
// open. None of them is needed for the timer itself, which lives on the wall clock.

let audio: AudioContext | undefined

/** Call from the tap that starts a timer: browsers only allow sound after a gesture. */
export function warmChime() {
	try {
		audio ??= new AudioContext()
		if (audio.state === "suspended") void audio.resume()
	} catch {
		audio = undefined
	}
}

/** Two soft sine notes, a sixth apart. */
export function chime() {
	try {
		warmChime()
		if (!audio) return
		const start = audio.currentTime
		for (const [frequency, delay] of [
			[880, 0],
			[1318.5, 0.16],
		] as const) {
			const note = audio.createOscillator()
			const gain = audio.createGain()
			note.type = "sine"
			note.frequency.value = frequency
			note.connect(gain)
			gain.connect(audio.destination)
			gain.gain.setValueAtTime(0.0001, start + delay)
			gain.gain.exponentialRampToValueAtTime(0.18, start + delay + 0.02)
			gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.5)
			note.start(start + delay)
			note.stop(start + delay + 0.55)
		}
	} catch {
		// no sound on this device
	}
}

/** Asks once, on the first timer's tap; a refusal is remembered by the browser, not by us. */
export function askToNotify() {
	try {
		if (typeof Notification !== "undefined" && Notification.permission === "default")
			void Notification.requestPermission().catch(() => {})
	} catch {
		// notifications unavailable
	}
}

/** "Rest the batter" · "Time's up." (native CookTimers), only when allowed. */
export function notifyTimer(label: string, tag: string) {
	try {
		if (typeof Notification === "undefined" || Notification.permission !== "granted") return
		new Notification(label, { body: "Time's up.", tag })
	} catch {
		// some browsers only notify from a service worker; the chime still rang
	}
}

/** Keeps the screen on while Cook is open; returns the release. Refusal changes nothing. */
export function holdScreenOn(): () => void {
	let sentinel: WakeLockSentinel | undefined
	let released = false
	const request = async () => {
		try {
			if (released || document.visibilityState !== "visible" || !navigator.wakeLock) return
			sentinel = await navigator.wakeLock.request("screen")
		} catch {
			sentinel = undefined
		}
	}
	// The browser drops the lock when the page hides; take it again on return.
	const onVisible = () => {
		if (document.visibilityState === "visible") void request()
	}
	void request()
	document.addEventListener("visibilitychange", onVisible)
	return () => {
		released = true
		document.removeEventListener("visibilitychange", onVisible)
		void sentinel?.release().catch(() => {})
	}
}
