import { describe, expect, test } from "vitest"
import { degreesSystem, degreesText } from "./degrees"

describe("temperatures", () => {
	test.each([
		// An oven has marks.
		["Heat the oven to 180°C.", "Heat the oven to 350°F."],
		[
			"Heat the oven to 180°C or 160°C fan (gas 4).",
			"Heat the oven to 350°F or 325°F fan (gas 4).",
		],
		["Heat the oven to 240°C/220°C fan/gas 8.", "Heat the oven to 465°F/425°F fan/gas 8."],
		["Heat the oven to 200 °C.", "Heat the oven to 400°F."],
		// The middle of a chicken is measured, also where the oven is in the same step.
		["Roast until it reaches 75°C inside.", "Roast until it reaches 167°F inside."],
		["The centre should read 92 to 94 °C.", "The centre should read 198 to 201°F."],
		["Cook the syrup to 118°C.", "Cook the syrup to 244°F."],
		["Heat the oil to 180°C. Heat the oven.", "Heat the oil to 355°F. Heat the oven."],
		["Freeze at -18°C.", "Freeze at 0°F."],
		["Bake at 180-200°C.", "Bake at 350-400°F."],
		["Bake at 180°C-200°C.", "Bake at 350°F-400°F."],
		["Reduce the oven to 160°C.", "Reduce the oven to 325°F."],
		["Set the oven 10 °C lower.", "Set the oven 20°F lower."],
		// A change, or a pair said in a way this cannot read whole: left as written.
		["Turn the oven down by 20°C.", "Turn the oven down by 20°C."],
		["Raise the oven temperature 10°C.", "Raise the oven temperature 10°C."],
		["Bake at fan 160/180°C.", "Bake at fan 160/180°C."],
		["Bei 180 bis 200°C backen.", "Bei 180 bis 200°C backen."],
		// Both are there.
		["Bake at 190°C (375°F).", "Bake at 190°C (375°F)."],
		["Rest at 24 to 27 °C (75 to 80 °F).", "Rest at 24 to 27 °C (75 to 80 °F)."],
		[
			"With a fan 180°C; the Fahrenheit setting is 400°F.",
			"With a fan 180°C; the Fahrenheit setting is 400°F.",
		],
		["Chill for 30 minutes.", "Chill for 30 minutes."],
	])("US: %s", (text, us) => {
		expect(degreesText(text, "us")).toBe(us)
	})

	test.each([
		["Set the oven to 350°F.", "Set the oven to 180°C."],
		["Set the oven to 400 °F.", "Set the oven to 200°C."],
		["Heat the oil until it reaches 350°F.", "Heat the oil until it reaches 175°C."],
		["Warm it until 165°F.", "Warm it until 74°C."],
	])("Metric: %s", (text, metric) => {
		expect(degreesText(text, "metric")).toBe(metric)
	})

	test("as the recipe has it, nothing changes", () => {
		expect(degreesText("Heat the oven to 180°C.", "original")).toBe("Heat the oven to 180°C.")
	})
})

test("a recipe of counts and spoons is still written in a system when it heats an oven", () => {
	expect(degreesSystem(["Season.", "Bake at 200°C."])).toBe("metric")
	expect(degreesSystem(["Bake at 400°F."])).toBe("us")
	expect(degreesSystem(["Bake at 200°C (400°F).", "Rest."])).toBeUndefined()
})
