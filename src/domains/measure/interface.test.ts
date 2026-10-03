// The measure interface's expected behaviour (P0.3 stub; S6 drops .fails as it implements).
import { expect, test } from "vitest"
import { formatAmount } from "./index"

test.fails("amounts read in kitchen fractions and the person's units", () => {
	expect(formatAmount({ value: 0.5, unit: "cup" }, { system: "us" })).toBe("½ cup")
	expect(formatAmount({ value: 250, unit: "g" }, { system: "metric" })).toBe("250 g")
	expect(formatAmount({ value: 1, unit: "tbsp" }, { system: "metric", scale: 1.5 })).toBe(
		"1 ½ tbsp",
	)
	expect(formatAmount({ value: 2 }, { system: "metric" })).toBe("2")
})
