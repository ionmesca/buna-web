// public/manifest.webmanifest and public/icons/buna.svg (the tab icon and the manifest's vector
// icon) from the B mark and the tokens (art.ts). The PNGs need a browser to rasterise, so they
// come from render-icons.ts instead, and pwa.test.ts flags them when they fall behind the art.
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { defineGenerator } from "../lib/generator.ts"
import { iconSvg, MANIFEST, SVG_ICON, webManifest } from "./art.ts"

function write(root: string, file: string, text: string) {
	const path = join(root, file)
	mkdirSync(dirname(path), { recursive: true })
	writeFileSync(path, text)
}

export default defineGenerator({
	name: "web app manifest",
	inputs: ["src/design-system/art/buna-mark.art.ts", "src/design-system/tokens/tokens.gen.ts"],
	outputs: [MANIFEST, SVG_ICON],
	async generate(root) {
		write(root, MANIFEST, `${JSON.stringify(webManifest(), null, 2)}\n`)
		write(root, SVG_ICON, iconSvg("rounded"))
	},
})
