// The plan interface's expected behaviour (P0.3 stub; S3 drops .fails as it implements).
import { expect, test } from "vitest"
import { createScreenContext } from "@/context"
import { planActions } from "./index"

test.fails("deciding a meal and saving feedback are available to run", () => {
	const screen = createScreenContext()
	for (const def of planActions) expect(def.available?.({ screen }) ?? true).toBe(true)
})
