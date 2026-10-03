// The Playwright door (`window.__buna.actions`), for dev and e2e builds only. Load it with a
// dynamic import behind `import.meta.env.VITE_E2E === "1"` (read as that literal property, so the
// production build drops the import); scripts/check-dist.ts fails the build if it ships.
import type { ActionResult, ActionSource } from "./define"
import type { Runner } from "./runner"

export interface TestHook {
	actions: {
		list(): string[]
		run(name: string, input: unknown, source?: ActionSource): Promise<ActionResult>
	}
}

export function installTestHook(target: Record<string, unknown>, runner: Runner): () => void {
	const hook: TestHook = {
		actions: {
			list: () => runner.registry.list().map((def) => def.name),
			run: (name, input, source = "test") => runner.run(name, input, { source }),
		},
	}
	target.__buna = hook
	return () => {
		if (target.__buna === hook) delete target.__buna
	}
}
