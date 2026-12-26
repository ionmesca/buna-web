// The import hooks' contract: a backend row reads into its status, source and title.
import { expect, test } from "vitest"
import { readImportJob } from "./reads"

test("an import job reads from the backend row into its status, source and title", () => {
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
