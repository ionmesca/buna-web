// The measure interface's expected behaviour (P0.3 stub; S6 drops .fails as it implements).
import { expect, test } from "vitest"
import { formatAmount } from "./index"

test.fails("amounts read in kitchen fractions, in the recipe's own units or converted", () => {
	expect(formatAmount({ value: 0.5, unit: "cup" }, { lens: "original" })).toBe("½ cup")
	expect(formatAmount({ value: 250, unit: "g" }, { lens: "metric" })).toBe("250 g")
	expect(formatAmount({ value: 1, unit: "tbsp" }, { lens: "original", scale: 1.5 })).toBe(
		"1 ½ tbsp",
	)
	expect(formatAmount({ value: 2 }, { lens: "us" })).toBe("2")
	expect(formatAmount({ value: 1, unit: "cup" }, { lens: "metric" })).toBe("240 ml")
})
