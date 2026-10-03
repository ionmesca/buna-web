// Amounts in the person's units (S6 owns). Placeholders; see index.ts.

/** The household's measurement preference (`households.measurementSystem`). */
export type UnitSystem = "metric" | "us"

/** What this device shows: the recipe's own units, or converted to a system. */
export type UnitsLens = "original" | UnitSystem

export interface Amount {
	value: number
	/** The recipe's unit as written ("g", "cup", "tbsp"); absent for counted things. */
	unit?: string
}

/**
 * One amount as the person reads it: in the lens's units ("original" keeps the recipe's), scaled,
 * with kitchen fractions ("½ cup", "250 g", "1 ½ tbsp").
 */
export function formatAmount(
	_amount: Amount,
	_options: { lens: UnitsLens; scale?: number },
): string {
	return ""
}

/** The units lens on this device (default: the household's system) and its setter. */
export function useUnits(): [UnitsLens, (lens: UnitsLens) => void] {
	return ["original", () => {}]
}
