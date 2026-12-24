// Every browser test starts on a device that has kept nothing: no remembered screens
// (src/backend/memory.ts), drafts or preferences left by the test before it in this browser.
// Remembered screens are written a second late, so the last test's timers stop here too: one that
// fired after the clear would hand the next test a household it never loaded.
import { beforeEach } from "vitest"
import { realClock } from "@/backend/clock"

const cancels = new Set<() => void>()
const { after } = realClock
realClock.after = (ms, fn) => {
	const cancel = after(ms, fn)
	cancels.add(cancel)
	return cancel
}

beforeEach(() => {
	for (const cancel of cancels) cancel()
	cancels.clear()
	localStorage.clear()
	sessionStorage.clear()
})
