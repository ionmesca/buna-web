// Amounts in the person's units (S6 owns). Placeholders; see index.ts.

export type UnitSystem = "metric" | "us"

export interface Amount {
	value: number
	/** The recipe's unit as written ("g", "cup", "tbsp"); absent for counted things. */
	unit?: string
}

/**
 * One amount as the person reads it: converted to their units, scaled, with kitchen fractions
 * ("½ cup", "250 g", "1 ½ tbsp").
 */
export function formatAmount(
	_amount: Amount,
	_options: { system: UnitSystem; scale?: number },
): string {
	return ""
}

/** The units lens on this device, defaulting to the household's system, and its setter. */
export function useUnits(): [UnitSystem, (system: UnitSystem) => void] {
	return ["metric", () => {}]
}
