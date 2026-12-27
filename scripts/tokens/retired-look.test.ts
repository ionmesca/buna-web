// The look before 27 December 2026 stays gone (docs/decisions/2026-12-27-new-look.md): its greens, its
// stroked logo and its turning arc. Decision files may still tell the story.
import { describe, expect, it } from "vitest"
import { listRepoFiles, readSources } from "../lib/repo.ts"

const RETIRED = /#(477B51|4F8159|3E6C47)\b|beet[-_ ]?mark|WorkingArc|bg-logo(?![-\w])/i

describe("the retired look", () => {
	it("is nowhere in the app, its scripts or its guides", () => {
		const files = readSources(
			listRepoFiles().filter(
				(p) =>
					/^(src|scripts|public|\.storybook|docs|index\.html|[A-Z]+\.md)/.test(p) &&
					/\.(tsx?|css|html|mdx?|svg|webmanifest)$/.test(p) &&
					!p.startsWith("docs/decisions/") &&
					!p.endsWith("retired-look.test.ts"),
			),
		)
		const found = files.filter(({ text }) => RETIRED.test(text)).map(({ path }) => path)
		expect(found).toEqual([])
	})
})
