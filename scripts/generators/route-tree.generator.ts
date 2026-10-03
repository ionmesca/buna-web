// src/routeTree.gen.ts from src/routes, with the same options the Vite plugin reads (tsr.config.json).
import { Generator, getConfig } from "@tanstack/router-generator"
import { defineGenerator } from "../lib/generator.ts"

export default defineGenerator({
	name: "route tree",
	inputs: ["tsr.config.json", "src/routes"],
	outputs: ["src/routeTree.gen.ts"],
	async generate(root) {
		const config = getConfig({ disableLogging: true }, root)
		await new Generator({ config, root }).run()
	},
})
