// The section nav draws its selected row's icon in Fill (owner ruling: Phosphor Regular, Fill when
// active). An icon with no Fill art quietly stays Regular, so every section's icon must carry one.
import { describe, expect, it } from "vitest"
import { ICONS } from "@/design-system/icons/catalogue.gen"
import { SECTION_ICON } from "./section-icons"

describe("Settings section icons", () => {
	it("each has a Fill glyph for its selected row", () => {
		const regularOnly = Object.entries(SECTION_ICON)
			.filter(([, name]) => !("fill" in ICONS[name]))
			.map(([section, name]) => `${section} (${name})`)
		expect(regularOnly).toEqual([])
	})
})
