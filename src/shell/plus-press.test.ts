import { describe, expect, it } from "vitest"
import { createPlusPress, LONG_PRESS_MS, type PlusRun, plusLabel, type Timers } from "./plus-press"

function fakeTimers() {
	let now = 0
	let next = 1
	const pending = new Map<number, { at: number; run: () => void }>()
	const timers: Timers = {
		set(run, ms) {
			const id = next++
			pending.set(id, { at: now + ms, run })
			return id
		},
		clear(handle) {
			pending.delete(handle as number)
		},
	}
	const advance = (ms: number) => {
		now += ms
		for (const [id, entry] of [...pending]) {
			if (entry.at > now) continue
			pending.delete(id)
			entry.run()
		}
	}
	return { timers, advance }
}

function setup(live = false, talk = true) {
	const runs: PlusRun[] = []
	const clock = fakeTimers()
	let isLive = live
	const press = createPlusPress({
		run: (next) => runs.push(next),
		live: () => isLive,
		canTalk: () => talk,
		timers: clock.timers,
	})
	return { runs, press, advance: clock.advance, setLive: (value: boolean) => (isLive = value) }
}

describe("the + circle", () => {
	it("a tap opens the + sheet", () => {
		const { runs, press, advance } = setup()
		press.down()
		advance(100)
		press.release()
		press.click({ keyboard: false })
		expect(runs).toEqual([{ name: "open_plus", input: {}, source: "pointer" }])
	})

	it("a 450 ms press talks to Buna, and its release opens nothing", () => {
		const { runs, press, advance } = setup()
		press.down()
		advance(LONG_PRESS_MS - 1)
		expect(runs).toEqual([])
		advance(1)
		expect(runs).toEqual([{ name: "talk_to_buna", input: {}, source: "pointer" }])
		press.release()
		press.click({ keyboard: false })
		expect(runs).toHaveLength(1)
	})

	it("where Talk does not apply, a hold is a tap: no call, and the + sheet opens", () => {
		const { runs, press, advance } = setup(false, false)
		press.down()
		advance(LONG_PRESS_MS * 2)
		expect(runs).toEqual([])
		press.release()
		press.click({ keyboard: false })
		expect(runs).toEqual([{ name: "open_plus", input: {}, source: "pointer" }])
	})

	it("the swallowed release does not stick: the next tap opens the sheet again", () => {
		const { runs, press, advance } = setup()
		press.down()
		advance(LONG_PRESS_MS)
		press.release() // released off the button: no click follows
		press.down()
		press.release()
		press.click({ keyboard: false })
		expect(runs.map((run) => run.name)).toEqual(["talk_to_buna", "open_plus"])
	})

	it("a press that leaves the button before 450 ms never talks", () => {
		const { runs, press, advance } = setup()
		press.down()
		advance(200)
		press.release()
		advance(1000)
		expect(runs).toEqual([])
	})

	it("Enter or Space is never swallowed, and opens the sheet as a keyboard source", () => {
		const { runs, press, advance } = setup()
		press.down()
		advance(LONG_PRESS_MS)
		press.click({ keyboard: true })
		expect(runs.at(-1)).toEqual({ name: "open_plus", input: {}, source: "keyboard" })
	})

	it("while a call is live or connecting, a tap opens Chat instead", () => {
		const { runs, press, setLive } = setup(true)
		press.click({ keyboard: false })
		expect(runs).toEqual([{ name: "open_ask", input: { open: true }, source: "pointer" }])
		setLive(false)
		press.click({ keyboard: false })
		expect(runs.at(-1)?.name).toBe("open_plus")
	})

	it("is named for what a tap does", () => {
		expect(plusLabel(false)).toBe("Add or ask")
		expect(plusLabel(false, false)).toBe("Add")
		expect(plusLabel(true)).toBe("Voice is live, open Chat")
	})

	it("an unmounted circle fires nothing later", () => {
		const { runs, press, advance } = setup()
		press.down()
		press.dispose()
		advance(LONG_PRESS_MS * 2)
		expect(runs).toEqual([])
	})
})
