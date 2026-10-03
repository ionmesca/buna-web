// The import hooks' expected behaviour (P0.3 stub; S5 drops .fails as it implements).
import { expect, test } from "vitest"
import { readImportJob } from "./index"

test.fails("an import job reads from the backend row into its status, source and title", () => {
	expect(
		readImportJob({
			_id: "importJobs_1",
			_creationTime: 1,
			status: "review",
			url: "https://www.example.com/lentil-curry",
			extractedData: { title: "Lentil curry", ingredients: [], instructions: [] },
		}),
	).toEqual({
		id: "importJobs_1",
		status: "review",
		url: "https://www.example.com/lentil-curry",
		title: "Lentil curry",
	})
	expect(
		readImportJob({
			_id: "importJobs_2",
			_creationTime: 2,
			status: "failed",
			error: "No recipe found",
		}),
	).toMatchObject({ id: "importJobs_2", status: "failed", error: "No recipe found" })
})
