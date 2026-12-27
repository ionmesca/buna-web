import { expect, test } from "vitest"
import { shortTimerName, shownTimerNames } from "./timer-name"
import cases from "./timer-names.json"

test.each(cases)("%s shows as %s", (name, shown) => {
	expect(shortTimerName(name ?? "")).toBe(shown)
})

test("two timers that would show the same keep their whole names", () => {
	const lid = ["Bake loaf with the lid on", "Bake loaf without the lid", "Soften onion and pepper"]
	expect([...shownTimerNames(lid).values()]).toEqual([lid[0], lid[1], "Soften onion"])
	// The same timer named twice is one name.
	expect(shownTimerNames(["Bake the salmon fillets", "Bake the salmon fillets"]).size).toBe(1)
	expect(
		shownTimerNames(["Soften onion", "Soften onion and pepper"]).get("Soften onion and pepper"),
	).toBe("Soften onion and pepper")
})
