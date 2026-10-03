// The shape every code generator in this repo takes. scripts/check-generated.ts finds each
// `scripts/**/*.generator.ts`, runs it in a sandbox holding only its declared inputs, and fails
// when an output differs from the committed copy. A clean clone needs no sibling repo to pass:
// generators read committed inputs (inputs/, src/routes), never $NATIVE or the backend checkout.
// Refreshing inputs/ from those repos is a separate maintainer command (bun run inputs:refresh).

export interface CodeGenerator {
	/** Shown in reports, for example "route tree" or "design tokens". */
	name: string
	/** Repo-relative files or folders the generator reads; copied into the sandbox first. */
	inputs: string[]
	/** Repo-relative files it writes; each must match the committed copy byte for byte. */
	outputs: string[]
	/** Writes every output under `root` (the sandbox, or the repo itself for `bun run gen`). */
	generate(root: string): Promise<void>
}

export function defineGenerator(generator: CodeGenerator): CodeGenerator {
	return generator
}
