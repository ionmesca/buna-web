#!/usr/bin/env bun
// Adds Buna's recipe catalog (self-host/catalog/recipes.json, 259 recipes with photos on heybuna.com)
// to a self-hosted Buna's library, once its owner has claimed it (self-host/INSTALL.md). Safe to run
// again: recipes already there are skipped.
//
//   bun run self-host:catalog           a dev or self-hosted deployment
//   bun run self-host:catalog --prod    a Convex cloud production one
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { repoRoot } from "./lib/repo.ts"
import { reason } from "./lib/self-host.ts"

const prod = process.argv.includes("--prod")
/** Each batch goes as one command-line argument; Windows takes about 32,000 characters. */
const MOST_CHARS = 24_000

const recipes = JSON.parse(
	readFileSync(join(repoRoot, "self-host/catalog/recipes.json"), "utf8"),
) as unknown[]

const batches: unknown[][] = [[]]
for (const recipe of recipes) {
	const batch = batches.at(-1) as unknown[]
	if (batch.length > 0 && JSON.stringify({ recipes: [...batch, recipe] }).length > MOST_CHARS)
		batches.push([recipe])
	else batch.push(recipe)
}

let added = 0
let skipped = 0
let done = 0
for (const batch of batches) {
	const run = Bun.spawnSync(
		[
			"npx",
			"convex",
			"run",
			"tools:addCatalog",
			JSON.stringify({ recipes: batch }),
			...(prod ? ["--prod"] : []),
		],
		{ cwd: repoRoot, stdout: "pipe", stderr: "pipe" },
	)
	if (run.exitCode !== 0) {
		console.error(`self-host:catalog: stopped after ${added} recipes:`)
		console.error(reason(run.stderr.toString()))
		process.exit(1)
	}
	const answer = JSON.parse(run.stdout.toString()) as { added: number; skipped: number }
	added += answer.added
	skipped += answer.skipped
	done += batch.length
	console.log(`   ${done} of ${recipes.length}`)
}
console.log(`self-host:catalog: added ${added} recipes, ${skipped} were already there`)
