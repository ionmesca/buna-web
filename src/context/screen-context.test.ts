import { expect, test } from "vitest"
import { createScreenContext, SCREEN_CONTEXT_LIMIT } from "./screen-context"

test("an empty screen reads as no phase and an empty object", () => {
	const screen = createScreenContext()
	expect(screen.read()).toEqual({
		phase: null,
		data: {},
		text: "{}",
		truncated: false,
		untrusted: false,
	})
})

test("publishers add their values by key, the newest sets the phase, and leaving removes them", () => {
	const screen = createScreenContext()
	const leavePlan = screen.publish("plan", {
		phase: "plan",
		value: { slotId: "s1", title: "Tacos" },
	})
	const leaveRow = screen.publish("row", { phase: "shop", value: { itemId: "i1", name: "Limes" } })
	expect(screen.read().phase).toBe("shop")
	expect(screen.read().text).toBe(
		'{"plan":{"slotId":"s1","title":"Tacos"},"row":{"itemId":"i1","name":"Limes"}}',
	)
	leaveRow()
	expect(screen.read().phase).toBe("plan")
	leavePlan()
	expect(screen.read().phase).toBeNull()
})

test("imported or chat content marks the whole snapshot untrusted while it is published", () => {
	const screen = createScreenContext()
	screen.publish("plan", { phase: "plan", value: "Tacos" })
	const leave = screen.publish("recipe", {
		phase: "cook",
		value: "Imported steps",
		untrusted: true,
	})
	expect(screen.read().untrusted).toBe(true)
	leave()
	expect(screen.read().untrusted).toBe(false)
})

test("the text is capped at 1,500 characters and says it was cut", () => {
	const screen = createScreenContext()
	screen.publish("library", { phase: "orient", value: "a".repeat(2000) })
	const { text, truncated } = screen.read()
	expect(text).toHaveLength(SCREEN_CONTEXT_LIMIT)
	expect(text.endsWith("…")).toBe(true)
	expect(truncated).toBe(true)
})

test("subscribers hear every publish and leave; a stale leave after a republish changes nothing", () => {
	const screen = createScreenContext()
	const seen: unknown[] = []
	screen.subscribe(() => seen.push(screen.read().data))
	const leaveFirst = screen.publish("row", { phase: "shop", value: 1 })
	screen.publish("row", { phase: "shop", value: 2 })
	leaveFirst()
	expect(seen).toEqual([{ row: 1 }, { row: 2 }])
	expect(screen.read().data).toEqual({ row: 2 })
})
