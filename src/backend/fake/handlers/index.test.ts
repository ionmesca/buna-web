import { expect, test } from "vitest"
import { fakeHandlers } from "./index"

// Each handlers file is one owner's (docs/owners.md). A function faked by two files would make
// the spread order in index.ts decide behaviour, so two different fakes for one name fail here.
const modules = import.meta.glob<Record<string, unknown>>(
	["./*.ts", "!./index.ts", "!./*.test.ts"],
	{
		eager: true,
	},
)

const handlersOf = (mod: Record<string, unknown>) =>
	Object.entries(mod).filter(
		(entry): entry is [string, Record<string, unknown>] =>
			entry[0].endsWith("Handlers") && typeof entry[1] === "object" && entry[1] !== null,
	)

test("every faked backend function has one owner", () => {
	const seen = new Map<string, { file: string; fn: unknown }>()
	const clashes: string[] = []
	for (const [file, mod] of Object.entries(modules))
		for (const [, handlers] of handlersOf(mod))
			for (const [name, fn] of Object.entries(handlers)) {
				const first = seen.get(name)
				// A file that re-exports another's handlers carries the same function, not a rival.
				if (first && first.fn !== fn) clashes.push(`${name}: ${first.file} and ${file}`)
				if (!first) seen.set(name, { file, fn })
			}
	expect(clashes).toEqual([])
})

test("every handlers file is registered", () => {
	const missing = Object.entries(modules).flatMap(([file, mod]) =>
		handlersOf(mod).flatMap(([, handlers]) =>
			Object.keys(handlers)
				.filter((name) => !(name in fakeHandlers))
				.map((name) => `${name} (${file})`),
		),
	)
	expect(missing).toEqual([])
})
