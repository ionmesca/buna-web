// Every shared component has a story (AGENTS.md › Rules). Stories run as tests with axe in the
// storybook Vitest project, so a story is also the component's accessibility test.
//
// Applies to every .tsx under src/design-system (primitives, components, icons, doodles, …)
// except tokens/, styles/ and hooks/. The sibling story may be .stories.tsx or .stories.ts, and
// must be runnable: Storybook's CSF reader finds at least one story in it. Shell and domain parts
// are not each required to have one, but the story files they do have must be runnable too.
// Light, dark, phone and desktop come from the Storybook globals in .storybook/preview.tsx
// (P0.2), so each story runs in every mode without repeating them per file.
import { loadCsf } from "storybook/internal/csf-tools"
import { listRepoFiles, readSources, report, type SourceFile, type Violation } from "./lib/repo.ts"

const SHARED_UI = /^src\/design-system\/(?!(tokens|styles|hooks)\/).+\.tsx$/
const NOT_A_COMPONENT = /\.(stories|test|browser\.test)\.tsx$/
const STORY = /\.stories\.tsx?$/

export function findStoryViolations(files: SourceFile[]): Violation[] {
	const byPath = new Map(files.map((f) => [f.path, f]))
	const violations: Violation[] = []
	for (const { path } of files) {
		if (!SHARED_UI.test(path) || NOT_A_COMPONENT.test(path)) continue
		const base = path.replace(/\.tsx$/, "")
		const story = byPath.get(`${base}.stories.tsx`) ?? byPath.get(`${base}.stories.ts`)
		if (!story)
			violations.push({
				file: path,
				rule: "story-missing",
				message: `add ${base.replace(/^.*\//, "")}.stories.tsx with its states.`,
			})
	}
	for (const file of files)
		if (STORY.test(file.path) && !isRunnable(file))
			violations.push({
				file: file.path,
				rule: "story-not-runnable",
				message: "Storybook finds no story here: add a meta and at least one story.",
			})
	return violations
}

/** Parsed by Storybook's own CSF reader, so classic meta + stories and CSF factories
 * (`preview.meta()` / `meta.story()`) both count, exactly as Storybook will index them. */
function isRunnable({ path, text }: SourceFile): boolean {
	try {
		const csf = loadCsf(text, {
			fileName: path,
			makeTitle: (title?: string) => title ?? path,
		}).parse()
		return csf.stories.length > 0
	} catch {
		return false
	}
}

if (import.meta.main) {
	const files = readSources(
		listRepoFiles().filter((p) => p.startsWith("src/") && (SHARED_UI.test(p) || STORY.test(p))),
	)
	process.exit(report("check-stories", findStoryViolations(files)))
}
