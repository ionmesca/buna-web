import { describe, expect, it } from "vitest"
import { findMotionViolations } from "./check-motion.ts"

const file = (path: string, text: string) => ({ path, text })
const rules = (path: string, text: string) =>
	findMotionViolations([file(path, text)]).map((v) => v.rule)

describe("check-motion", () => {
	it("bans transition: all in CSS and Tailwind", () => {
		expect(rules("src/a.css", ".x { transition: all 0.2s }")).toEqual(["transition-all"])
		expect(rules("src/a.tsx", '<div className="transition-all" />')).toEqual(["transition-all"])
	})

	it("catches the React style-object spellings too", () => {
		expect(rules("src/a.tsx", '<i style={{ transition: "all 200ms" }} />')).toEqual([
			"transition-all",
		])
		expect(rules("src/a.tsx", "<i style={{ willChange: 'all' }} />")).toEqual(["will-change-all"])
		expect(rules("src/a.tsx", '<i style={{ transform: "scale(0)" }} />')).toEqual(["scale-zero"])
	})

	it("bans ease-in on UI (ease-in-out is fine)", () => {
		expect(rules("src/a.tsx", '<div className="ease-in duration-200" />')).toEqual(["ease-in"])
		expect(rules("src/a.css", ".x { transition: opacity 1s ease-in; }")).toEqual(["ease-in"])
		expect(rules("src/a.tsx", '<div className="ease-in-out" />')).toEqual([])
	})

	it("bans entering from nothing", () => {
		expect(rules("src/a.tsx", '<div className="scale-0" />')).toEqual(["scale-zero"])
		expect(rules("src/a.css", ".x { transform: scale(0); }")).toEqual(["scale-zero"])
		expect(rules("src/a.css", ".x { scale: 0; }")).toEqual(["scale-zero"])
	})

	it("keeps curves in the tokens", () => {
		expect(
			rules("src/a.css", ".x { transition-timing-function: cubic-bezier(0.1, 0.2, 0.3, 1) }"),
		).toEqual(["stray-curve"])
		expect(
			rules("src/design-system/tokens/web-scale.ts", 'x: "cubic-bezier(0.23, 1, 0.32, 1)"'),
		).toEqual([])
		expect(
			rules("src/design-system/tokens/tokens.gen.css", "--ease-x: cubic-bezier(0, 0, 1, 1);"),
		).toEqual([])
	})

	it("bans will-change: all and attention-seeking loops", () => {
		expect(rules("src/a.css", ".x { will-change: all }")).toEqual(["will-change-all"])
		expect(rules("src/a.tsx", '<i className="animate-bounce" />')).toEqual(["attention-loop"])
	})

	it("keeps behaviour out of animation events outside the design system", () => {
		expect(rules("src/domains/plan/ui/Row.tsx", "<li onTransitionEnd={save} />")).toEqual([
			"logic-in-animation-event",
		])
		expect(rules("src/actions/runner.ts", 'el.addEventListener("animationend", done)')).toEqual([
			"logic-in-animation-event",
		])
		expect(rules("src/design-system/components/X.tsx", "<li onTransitionEnd={cleanup} />")).toEqual(
			[],
		)
	})

	it("ignores comments and tests", () => {
		expect(rules("src/a.tsx", "// never transition-all here")).toEqual([])
		expect(rules("src/a.test.ts", '"transition-all"')).toEqual([])
	})
})
