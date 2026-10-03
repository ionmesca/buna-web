// Tests outside src (the contract tests in tests/contract) compile with the app's `@/` aliases and
// JSX plus Node types (tsconfig.tests.json) and run with the app's Vite aliases (vitest.config.ts).
import { isValidElement } from "react"
import { expect, test } from "vitest"
import { cn } from "@/design-system/cn"

test("a test outside src resolves @/ imports, compiles JSX and sees Node", () => {
	expect(cn("px-2", "px-4")).toBe("px-4")
	expect(isValidElement(<main />)).toBe(true)
	expect(typeof process.env).toBe("object")
})
