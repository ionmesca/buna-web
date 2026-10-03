// tokens.gen.css + tokens.gen.ts from the committed native snapshot and the web-only token files.
// Run `bun run gen` after `bun run tokens:refresh` or an edit to src/design-system/tokens/web-*.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { defineGenerator } from "../lib/generator.ts"
import { buildCss, type Inputs } from "./build.ts"
import { buildTs } from "./build-ts.ts"

export const TOKENS_CSS = "src/design-system/tokens/tokens.gen.css"
export const TOKENS_TS = "src/design-system/tokens/tokens.gen.ts"

export default defineGenerator({
	name: "design tokens",
	inputs: [
		"inputs/native-tokens.json",
		"inputs/native-motion.json",
		"inputs/native-fonts.json",
		"src/design-system/tokens/web-extras.ts",
		"src/design-system/tokens/web-scale.ts",
	],
	outputs: [TOKENS_CSS, TOKENS_TS],
	async generate(root) {
		const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"))
		const inputs: Inputs = {
			tokens: json("inputs/native-tokens.json"),
			motion: json("inputs/native-motion.json"),
			fonts: json("inputs/native-fonts.json"),
		}
		mkdirSync(dirname(join(root, TOKENS_CSS)), { recursive: true })
		const css = buildCss(inputs)
		writeFileSync(join(root, TOKENS_CSS), css)
		writeFileSync(join(root, TOKENS_TS), buildTs(inputs, css))
	},
})
