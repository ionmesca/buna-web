import { expect, test } from "vitest"
import { pickerMeta } from "./picker-meta"

test("a picker row says its time, then the cuisine, else how hard it is", () => {
	expect(pickerMeta({ times: { total: 40 }, skillLevel: { level: "easy" } })).toBe("40 min · Easy")
	expect(
		pickerMeta({ times: { total: 45 }, cuisine: "Italian", skillLevel: { level: "hard" } }),
	).toBe("45 min · Italian")
	expect(pickerMeta({ skillLevel: { level: "expert" } })).toBeUndefined()
	expect(pickerMeta({ cuisine: " ", times: { total: 20 } })).toBe("20 min")
	expect(pickerMeta({ cuisine: "none", times: { total: 20 } })).toBe("20 min")
	expect(pickerMeta({ cuisine: "italian", times: { total: 20 } })).toBe("20 min · Italian")
})
