import { expect, test } from "vitest"
import { toolSizeText as sizeText } from "./tool-size"

/** The unit never stands alone on a line: a hard space holds it. */
const toolSizeText = (...of: Parameters<typeof sizeText>) =>
	sizeText(...of)?.replace(/\u00a0(?=\p{L}+$)/u, " ")

const inch = (...value: number[]) => ({ size: { value, unit: "inch" as const } })
const cm = (...value: number[]) => ({ size: { value, unit: "cm" as const } })

test("a tin's size follows the units on show, as tins are sold", () => {
	expect(toolSizeText(inch(9), "original")).toBe("9 inch")
	expect(toolSizeText(inch(9), "metric")).toBe("23 cm")
	expect(toolSizeText(cm(20), "us")).toBe("8 inch")
	expect(toolSizeText(inch(9, 13), "metric")).toBe("23 × 33 cm")
	expect(toolSizeText({ size: { value: [2], unit: "litre" } }, "us")).toBe("2 qt")
})

test("several tins say how many, and a tool with neither says nothing", () => {
	expect(toolSizeText({ ...inch(8), count: 3 }, "metric")).toBe("3 × 20 cm")
	expect(toolSizeText({ ...inch(9, 13), count: 2 }, "metric")).toBe("2, each 23 × 33 cm")
	expect(toolSizeText({ count: 2 }, "metric")).toBe("× 2")
	expect(toolSizeText({}, "metric")).toBeUndefined()
})
