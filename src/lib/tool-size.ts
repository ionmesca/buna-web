// How big a tin is and how many of them, in the units on show: "23 cm", "9 × 13 inch", "3 × 20 cm".
// Several with two sides say "2, each 23 × 33 cm": three numbers in a row would read as one deep tin.

interface Size {
	value: number[]
	unit: "cm" | "inch" | "litre" | "quart"
}

const IN = {
	metric: { inch: ["cm", 2.54], quart: ["litre", 0.946] },
	us: { cm: ["inch", 1 / 2.54], litre: ["quart", 1 / 0.946] },
} as const
const SHORT = { cm: "cm", inch: "inch", litre: "l", quart: "qt" }

/** A tin is sold in whole centimetres and inches, a dish in halves of a litre or a quart. */
const sold = (value: number, unit: Size["unit"]) =>
	unit === "cm" || unit === "inch" ? Math.round(value) : Math.round(value * 2) / 2

export function toolSizeText(
	{ size, count }: { size?: Size; count?: number },
	lens: "original" | "metric" | "us",
): string | undefined {
	const many = count && count > 1 ? count : undefined
	if (!size) return many ? `× ${many}` : undefined
	const change =
		(lens !== "original" &&
			(IN[lens] as Partial<Record<Size["unit"], readonly [Size["unit"], number]>>)[size.unit]) ||
		undefined
	const unit = change ? change[0] : size.unit
	const sides = size.value.map((side) => (change ? sold(side * change[1], unit) : side))
	const one = `${sides.join(" × ")}\u00a0${SHORT[unit]}`
	if (!many) return one
	return sides.length > 1 ? `${many}, each ${one}` : `${many} × ${one}`
}
