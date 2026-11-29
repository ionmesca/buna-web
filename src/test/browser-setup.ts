// Every browser test starts on a device that has kept nothing: no remembered screens
// (src/backend/memory.ts), drafts or preferences left by the test before it in this browser.
import { beforeEach } from "vitest"

beforeEach(() => {
	localStorage.clear()
	sessionStorage.clear()
})
