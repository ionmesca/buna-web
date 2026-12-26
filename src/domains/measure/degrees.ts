// Temperatures in the chosen system (pure): "Heat the oven to 180°C" is "350°F" in US. A recipe that
// gives both keeps both. The public catalog has the same rule.
import type { UnitSystem, UnitsLens } from "./rules"

const DEGREES = "\\s?°\\s?"
/** A dash after a number, "375°F-400°F", is a range and no minus. */
const NUMBER = "(?:(?<![\\d°CF]\\s?)[-−])?\\d+(?:\\.\\d+)?"
/** "92 to 94 °C". The first number may have its own sign: "180°-200°C". */
const READING = (scale: "C" | "F") =>
	new RegExp(`(${NUMBER})(?:°?(\\s*(?:to|or|and|[-–])\\s*)(${NUMBER}))?${DEGREES}${scale}\\b`, "g")
const PATTERNS = { us: READING("C"), metric: READING("F") }
/** The other system this close by says the same thing already: "190°C (375°F)". */
const BESIDE = 24
const OVEN = /\b(?:oven|bak|roast|toast|broil|grill|fan\b|air.?fr|reheat|gas\b)/i

/** "Set it 10°C lower" is a difference, and has no freezing point to start from. */
const DIFFERENCE = /^\s+(?:lower|higher|less|more|hotter|cooler)\b/
/** So is "turn it down 20°C", and "fan 160/180°C" or "180 bis 200°C" is a pair this cannot read whole. */
const UNSURE =
	/(?:\b(?:by|down|up|within|another|further|extra|rises?|drops?)(?: (?:about|around|roughly))?|\d°?\s*(?:[/,~]|bis|à|a|et|und|oder|ou|o|e|y))\s*$/i
/** "Raise the oven temperature 10°C": how much, unless it says to what. */
const CHANGED =
	/\b(?:rais|lower|reduc|increas|decreas|drop)\w*\b(?![^.;]*\b(?:to|at|until|till|reach\w*)\b)[^.;]*$/i
/** "The Fahrenheit setting is 400°F" is about the scale itself. */
const NAMED = /fahrenheit|celsius/i

const nearest = (value: number, step: number) => Math.round(value / step) * step

/** An oven has marks to set it by. Oil, sugar and the middle of a chicken are measured. */
function rounded(value: number, celsius: number, units: UnitSystem, oven: boolean): number {
	const [mark, close] = units === "us" ? [25, 9.5] : [10, 4.5]
	const near = nearest(value, mark)
	if (oven && celsius >= 120 && Math.abs(near - value) < close) return near
	return nearest(value, celsius >= 140 ? 5 : 1)
}

export function degreesText(text: string, units: UnitsLens): string {
	if (units === "original" || !text.includes("°") || NAMED.test(text)) return text
	const other = units === "us" ? /°\s?F\b/ : /°\s?C\b/
	return text.replace(PATTERNS[units], (all, low: string, between, high, at: number) => {
		const end = at + all.length
		if (other.test(text.slice(Math.max(0, at - BESIDE), end + BESIDE))) return all
		const before = text.slice(0, at)
		if (UNSURE.test(before) || CHANGED.test(before)) return all
		const start = before.search(/[.;](?=\s)[^.;]*$/)
		const stop = text.slice(end).search(/[.;](?:\s|$)/)
		const said = text.slice(start + 1, stop < 0 ? undefined : end + stop)
		const turned = (from: string) => {
			const value = Number(from.replace("−", "-"))
			if (DIFFERENCE.test(text.slice(end)))
				return nearest(units === "us" ? value * 1.8 : value / 1.8, 5)
			const [to, celsius] =
				units === "us" ? [value * 1.8 + 32, value] : [(value - 32) / 1.8, (value - 32) / 1.8]
			return rounded(to, celsius, units, OVEN.test(said))
		}
		const range = high ? `${between}${turned(high)}` : ""
		return `${turned(low)}${range}°${units === "us" ? "F" : "C"}`
	})
}

/** The system the temperatures in these texts are in, when one of them can be said in the other. */
export function degreesSystem(texts: readonly string[]): UnitSystem | undefined {
	if (texts.some((text) => degreesText(text, "us") !== text)) return "metric"
	return texts.some((text) => degreesText(text, "metric") !== text) ? "us" : undefined
}
