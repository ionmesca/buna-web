// Missing runtime config (ADR 0003): a calm page naming the two values to set, never a crash.
import { BeetMarkTile } from "@/design-system/components/BeetMark"

const NAMES = {
	convexUrl: "convexUrl (your Convex deployment URL)",
	convexSiteUrl: "convexSiteUrl (its HTTP actions URL, ending in .convex.site)",
} as const

export function SetupScreen({ missing }: { missing: ReadonlyArray<keyof typeof NAMES> }) {
	return (
		<main
			data-density="comfortable"
			className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-lg p-xl"
		>
			<BeetMarkTile side={56} tone="logo" />
			<h1 className="text-title text-label-primary">Connect this Buna to its backend</h1>
			<p className="text-body text-label-secondary">
				This copy of Buna doesn't know which backend to use yet. Set these values in config.js, then
				reload.
			</p>
			<ul className="flex flex-col gap-xs rounded-card bg-card p-lg shadow-hairline">
				{missing.map((name) => (
					<li key={name} className="font-mono text-subtitle text-label-primary">
						{NAMES[name]}
					</li>
				))}
			</ul>
			<p className="text-subtitle text-label-secondary">
				The self-host guide in the repository shows where config.js lives.
			</p>
		</main>
	)
}
