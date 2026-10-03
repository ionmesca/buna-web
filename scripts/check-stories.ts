// Every shared component has a story (AGENTS.md › Rules). Stories run as tests with axe in the
// storybook Vitest project, so a story is also the component's accessibility test.
// Applies to src/design-system/primitives/*.tsx and src/design-system/components/**/*.tsx.
import { listRepoFiles, report, type Violation } from "./lib/repo.ts"

const SHARED_UI = /^src\/design-system\/(primitives|components)\/.+\.tsx$/

export function findMissingStories(paths: string[]): Violation[] {
	const present = new Set(paths)
	return paths
		.filter((p) => SHARED_UI.test(p) && !/\.(stories|test|browser\.test)\.tsx$/.test(p))
		.filter((p) => !present.has(p.replace(/\.tsx$/, ".stories.tsx")))
		.map((p) => ({
			file: p,
			rule: "story-missing",
			message: `add ${p.replace(/^.*\//, "").replace(/\.tsx$/, ".stories.tsx")} (light, dark, phone, desktop).`,
		}))
}

if (import.meta.main) {
	process.exit(report("check-stories", findMissingStories(listRepoFiles())))
}
