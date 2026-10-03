import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { checkGenerator, findUnclaimed } from "./check-generated.ts"
import { type CodeGenerator, defineGenerator } from "./lib/generator.ts"

let root: string
const write = (rel: string, text: string) => {
	mkdirSync(dirname(join(root, rel)), { recursive: true })
	writeFileSync(join(root, rel), text)
}

// A tiny generator: shouts its input into an output file.
const shout: CodeGenerator = defineGenerator({
	name: "shout",
	inputs: ["in"],
	outputs: ["out/word.gen.txt"],
	async generate(at) {
		mkdirSync(join(at, "out"), { recursive: true })
		writeFileSync(
			join(at, "out/word.gen.txt"),
			readFileSync(join(at, "in/word.txt"), "utf8").toUpperCase(),
		)
	},
})

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "buna-gen-test-"))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("check-generated", () => {
	test("passes when the committed output matches a fresh build", async () => {
		write("in/word.txt", "basil")
		write("out/word.gen.txt", "BASIL")
		expect(await checkGenerator(shout, root)).toEqual([])
	})

	test("reports drift when the input changed but the output was not regenerated", async () => {
		write("in/word.txt", "thyme")
		write("out/word.gen.txt", "BASIL")
		expect((await checkGenerator(shout, root)).map((v) => `${v.rule} ${v.file}`)).toEqual([
			"generated-drift out/word.gen.txt",
		])
	})

	test("reports a generator that rewrites its own input", async () => {
		const tidy = defineGenerator({
			...shout,
			async generate(at) {
				writeFileSync(join(at, "in/word.txt"), "tidied")
				await shout.generate(at)
			},
		})
		write("in/word.txt", "basil")
		write("out/word.gen.txt", "TIDIED")
		expect((await checkGenerator(tidy, root)).map((v) => v.rule)).toEqual([
			"generator-rewrote-input",
		])
	})

	test("every *.gen.* file needs a generator that claims it", () => {
		expect(
			findUnclaimed(["out/word.gen.txt", "src/stray.gen.ts", "src/main.tsx"], [shout]),
		).toEqual([
			expect.objectContaining({ file: "src/stray.gen.ts", rule: "unclaimed-generated-file" }),
		])
	})
})
