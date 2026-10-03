// Motion rails (plan 1.10, scout motion.md §2.4). Fails `bun run check`.
//
//   no `transition: all` / transition-all      name the properties you animate
//   no ease-in on UI                            it starts slow and feels laggy; ease-in-out is fine
//   no scale(0) / scale-0 / scale: 0            nothing enters from nothing (0.6 for badges, 0.97 for overlays)
//   no cubic-bezier( outside the tokens         curves live in tokens (src/design-system/tokens)
//   no will-change: all, animate-bounce/-ping   promote layers deliberately; no attention-seeking loops
//   no behaviour in animation events            actions resolve on the data commit, never on transitionend
//                                               (the design system may clean up its own presentation)
import {
	isTestOrStory,
	lineOf,
	listRepoFiles,
	readSources,
	report,
	type SourceFile,
	type Violation,
} from "./lib/repo.ts"

const TOKEN_FILES = /^src\/design-system\/tokens\//
const RULES: Array<{ rule: string; pattern: RegExp; message: string; skip?: RegExp }> = [
	{
		rule: "transition-all",
		pattern: /transition:\s*["'`]?all\b|\btransition-all\b/,
		message: "name the properties you transition",
	},
	{
		rule: "ease-in",
		pattern: /\bease-in\b(?!-)/,
		message: "ease-in feels laggy on UI; use ease-out, ease-enter or a spring",
	},
	{
		rule: "scale-zero",
		pattern: /\bscale-0\b|scale\(0\)|\bscale:\s*0(?![.\d])/,
		message: "nothing enters from scale 0",
	},
	{
		rule: "stray-curve",
		pattern: /cubic-bezier\(/,
		message:
			"curves live in the tokens; use ease-out, ease-snappy, ease-enter, ease-drawer or ease-draw",
		skip: TOKEN_FILES,
	},
	{
		rule: "will-change-all",
		pattern: /(will-change|willChange):\s*["'`]?all\b/,
		message: "promote only the properties that animate",
	},
	{
		rule: "attention-loop",
		pattern: /\banimate-(bounce|ping)\b/,
		message: "no attention-seeking loops",
	},
	{
		rule: "logic-in-animation-event",
		pattern: /\bon(Transition|Animation)End\b|["'](transitionend|animationend)["']/,
		message: "behaviour never waits for an animation; resolve on the data commit",
		skip: /^src\/design-system\//,
	},
]

function stripComments(text: string): string {
	return text
		.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
		.replace(
			/(^|[^:"'`\\])\/\/[^\n]*/g,
			(m, lead: string) => lead + " ".repeat(m.length - lead.length),
		)
}

export function findMotionViolations(files: SourceFile[]): Violation[] {
	const violations: Violation[] = []
	for (const { path, text } of files) {
		if (!path.startsWith("src/") || !/\.(tsx?|css)$/.test(path) || isTestOrStory(path)) continue
		const body = stripComments(text)
		for (const r of RULES) {
			if (r.skip?.test(path)) continue
			const m = r.pattern.exec(body)
			if (m)
				violations.push({
					file: path,
					line: lineOf(body, m.index),
					rule: r.rule,
					message: r.message,
				})
		}
	}
	return violations
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && /\.(tsx?|css)$/.test(p)),
	)
	process.exit(report("check-motion", findMotionViolations(files)))
}
