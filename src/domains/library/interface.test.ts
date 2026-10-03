// The import hooks' expected behaviour (P0.3 stub; S5 drops .fails as it implements).
import { expect, test } from "vitest"
import { readImportJob } from "./index"

test.fails("an import job reads into its status, source and title", () => {
	expect(
		readImportJob({
			_id: "importJobs_1",
			status: "ready",
			sourceUrl: "https://www.example.com/lentil-curry",
			result: { title: "Lentil curry" },
		}),
	).toMatchObject({
		id: "importJobs_1",
		status: "ready",
		sourceUrl: "https://www.example.com/lentil-curry",
		title: "Lentil curry",
	})
})
