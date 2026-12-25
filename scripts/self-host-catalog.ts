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

const prod = process.argv.includes("--prod")
const BATCH = 20

const recipes = JSON.parse(
	readFileSync(join(repoRoot, "self-host/catalog/recipes.json"), "utf8"),
) as unknown[]

let added = 0
let skipped = 0
for (let at = 0; at < recipes.length; at += BATCH) {
	const batch = JSON.stringify({ recipes: recipes.slice(at, at + BATCH) })
	const run = Bun.spawnSync(
		["npx", "convex", "run", "tools:addCatalog", batch, ...(prod ? ["--prod"] : [])],
		{ cwd: repoRoot, stdout: "pipe", stderr: "pipe" },
	)
	if (run.exitCode !== 0) {
		console.error(`self-host:catalog: stopped after ${added} recipes:`)
		console.error(run.stderr.toString().trim().split("\n").slice(-3).join("\n"))
		process.exit(1)
	}
	const answer = JSON.parse(run.stdout.toString()) as { added: number; skipped: number }
	added += answer.added
	skipped += answer.skipped
	console.log(`   ${Math.min(at + BATCH, recipes.length)} of ${recipes.length}`)
}
console.log(`self-host:catalog: added ${added} recipes, ${skipped} were already there`)
