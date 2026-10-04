// A line's amount through the device's units lens (Measure, S6): Original joins the stored values
// verbatim, Metric and US convert what honestly converts, spoons never (native
// UnitConversion.display). One function for Groceries and the shared list.
import { formatGroceryAmount, type UnitsLens } from "@/domains/measure"
import type { Amount } from "../rules"

export function amountText(amount: Amount | undefined, lens: UnitsLens): string | undefined {
	return amount ? formatGroceryAmount(amount.value, amount.unit, lens) : undefined
}
