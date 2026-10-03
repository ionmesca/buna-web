// Layering rules for src/ (AGENTS.md › Shape, plan 1.3). Run: bunx depcruise src --config .dependency-cruiser.cjs
// Layers point down: routes -> shell -> domains -> actions/context -> backend; design-system and lib are leaves.

const TESTS = "\\.(test|browser\\.test|stories)\\.tsx?$"

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
	forbidden: [
		{
			name: "no-circular",
			severity: "error",
			comment: "Cycles hide which module owns what.",
			from: {},
			to: { circular: true },
		},
		{
			name: "not-to-unresolvable",
			severity: "error",
			from: {},
			to: { couldNotResolve: true },
		},
		{
			name: "lib-is-a-leaf",
			severity: "error",
			comment:
				"src/lib holds generic helpers with no domain words; it imports nothing else in src.",
			from: { path: "^src/lib/" },
			to: { path: "^src/", pathNot: "^src/lib/" },
		},
		{
			name: "design-system-is-a-leaf",
			severity: "error",
			comment: "The design system knows nothing about the app (ADR 0007).",
			from: { path: "^src/design-system/" },
			to: { path: "^src/", pathNot: "^src/(design-system|lib)/" },
		},
		{
			name: "backend-is-a-leaf",
			severity: "error",
			comment:
				"src/backend is the only door to Convex and better-auth; it knows no domain, screen or action (ADR 0004).",
			from: { path: "^src/backend/" },
			to: { path: "^src/", pathNot: "^src/(backend|lib)/" },
		},
		{
			name: "only-backend-talks-to-convex",
			severity: "error",
			comment:
				"Second fence behind Biome's noRestrictedImports; also catches dynamic imports and type-only imports (ADR 0004).",
			from: { path: "^src/(?!backend/)" },
			to: { path: "node_modules/(convex|better-auth|@convex-dev)/" },
		},
		{
			name: "phosphor-only-in-icons",
			severity: "error",
			comment:
				"Screens and primitives use <Icon>; Phosphor is imported only in src/design-system/icons (ADR 0007).",
			from: { path: "^src/(?!design-system/icons/)" },
			to: { path: "node_modules/@phosphor-icons/" },
		},
		{
			name: "fakes-stay-out-of-the-app",
			severity: "error",
			comment:
				"Fake adapters load only inside src/backend behind a dev/e2e flag, or from tests and stories (ADR 0004, check-dist).",
			from: { path: "^src/", pathNot: [`^src/backend/`, TESTS] },
			to: { path: "^src/backend/fake/" },
		},
		{
			name: "actions-core-imports-no-domain",
			severity: "error",
			comment:
				"The action layer is generic; domains register into it and src/app assembles the catalog (ADR 0005).",
			from: { path: "^src/actions/" },
			to: { path: "^src/(domains|shell|routes|app)/" },
		},
		{
			name: "context-imports-no-domain",
			severity: "error",
			comment: "Screen context is a read-only store domains publish into.",
			from: { path: "^src/context/" },
			to: { path: "^src/(domains|shell|routes|app)/" },
		},
		{
			name: "only-main-imports-app",
			severity: "error",
			comment: "src/app is the composition root; only src/main.tsx imports it.",
			from: { path: "^src/", pathNot: ["^src/main\\.tsx$", "^src/app/", TESTS] },
			to: { path: "^src/app/" },
		},
		{
			name: "domains-only-through-index",
			severity: "error",
			comment: "Outside a domain, import only its index.ts (its interface).",
			from: { path: "^src/(?!domains/)" },
			to: { path: "^src/domains/[^/]+/", pathNot: "^src/domains/[^/]+/index\\.tsx?$" },
		},
		{
			name: "domains-talk-through-index",
			severity: "error",
			comment: "Domain A imports domain B only through B's index.ts.",
			from: { path: "^src/domains/([^/]+)/" },
			to: {
				path: "^src/domains/[^/]+/",
				pathNot: ["^src/domains/$1/", "^src/domains/[^/]+/index\\.tsx?$"],
			},
		},
		{
			name: "domains-stay-below-the-frame",
			severity: "error",
			comment: "Domains do not import the shell, routes or the composition root.",
			from: { path: "^src/domains/" },
			to: { path: "^src/(shell|routes|app)/" },
		},
		{
			name: "shell-stays-below-routes",
			severity: "error",
			from: { path: "^src/shell/" },
			to: { path: "^src/(routes|app)/" },
		},
		{
			name: "routes-are-thin",
			severity: "error",
			comment: "Routes reach data through a domain index, never src/backend directly.",
			from: { path: "^src/routes/" },
			to: { path: "^src/backend/" },
		},
		{
			name: "rules-are-pure",
			severity: "error",
			comment:
				"rules.ts, rows.ts, machine.ts and timeline.ts import no React and no backend: they are tested without a renderer.",
			from: { path: "(^|/)(rules|rows|machine|timeline)\\.ts$" },
			to: { path: ["^src/backend/", "node_modules/(react|react-dom)/"] },
		},
	],
	options: {
		// Generated files stay in the graph: an exclude would also drop the edges INTO them, so a route
		// or a pure rules.ts could import src/backend/api.gen.ts unseen.
		doNotFollow: { path: "node_modules" },
		tsPreCompilationDeps: true,
		tsConfig: { fileName: "tsconfig.app.json" },
		enhancedResolveOptions: {
			exportsFields: ["exports"],
			conditionNames: ["import", "require", "node", "default", "types"],
			extensions: [".ts", ".tsx", ".js", ".jsx", ".d.ts"],
		},
		reporterOptions: { text: { highlightFocused: true } },
	},
}
