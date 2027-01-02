// A line's amount through the device's units lens (Measure, S6): Original joins the stored values
// verbatim, Metric and US convert what honestly converts, spoons never (native
// UnitConversion.display). Amounts with no common total stand side by side. One function for
// Groceries, the item itself and the shared list.
import { formatGroceryAmount, type UnitsLens } from "@/domains/measure"
import type { Amount } from "../rules"

export function amountText(amounts: Amount[], lens: UnitsLens): string | undefined {
	return (
		amounts
			.map(({ value, unit }) => formatGroceryAmount(value, unit, lens))
			.filter(Boolean)
			.join(" + ") || undefined
	)
}
