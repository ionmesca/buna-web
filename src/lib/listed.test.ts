import { expect, test } from "vitest"
import { listed } from "./listed"

test("a list in words", () => {
	expect(listed(["Milk"])).toBe("Milk")
	expect(listed(["Milk", "Eggs"])).toBe("Milk and Eggs")
	expect(listed(["Milk", "Eggs", "Gluten"])).toBe("Milk, Eggs and Gluten")
})
