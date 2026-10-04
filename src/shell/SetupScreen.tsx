// The calm pages shown instead of the app: missing runtime config (ADR 0003), a backend that won't
// start, and a route that cannot draw (RouteError.tsx). This module loads only when one is needed.
import type { ReactNode } from "react"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { Button } from "@/design-system/primitives/button"
import { ROUTE_ERROR } from "./route-error-copy"

function CalmPage({ title, children }: { title: string; children: ReactNode }) {
	return (
		<main
			data-density="comfortable"
			className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-lg p-xl"
		>
			<BeetMarkTile side={56} tone="logo" />
			<h1 className="text-title text-label-primary">{title}</h1>
			{children}
		</main>
	)
}

function ReloadButton() {
	return (
		<Button className="self-start" onClick={() => window.location.reload()}>
			Reload
		</Button>
	)
}

const NAMES = {
	convexUrl: "convexUrl (your Convex deployment URL)",
	convexSiteUrl: "convexSiteUrl (its HTTP actions URL, ending in .convex.site)",
} as const

export function SetupScreen({ missing }: { missing: ReadonlyArray<keyof typeof NAMES> }) {
	return (
		<CalmPage title="Connect this Buna to its backend">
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
		</CalmPage>
	)
}

/** The backend wouldn't start (a wrong URL in config.js, or it is down): what to check, and Reload. */
export function BootFailedScreen({ message }: { message: string }) {
	return (
		<CalmPage title="Buna couldn't reach its backend">
			<p className="text-body text-label-secondary">
				Check convexUrl and convexSiteUrl in config.js, or try again in a moment.
			</p>
			<p className="rounded-card bg-card p-lg font-mono text-subtitle text-label-secondary shadow-hairline">
				{message}
			</p>
			<ReloadButton />
		</CalmPage>
	)
}

/** A route that cannot draw (RouteError.tsx): after a deploy, or for any other reason. */
export function RouteErrorScreen({ updated }: { updated: boolean }) {
	return (
		<CalmPage title={updated ? ROUTE_ERROR.updated.title : ROUTE_ERROR.other.title}>
			<p className="text-body text-label-secondary">
				{updated ? ROUTE_ERROR.updated.body : ROUTE_ERROR.other.body}
			</p>
			<ReloadButton />
		</CalmPage>
	)
}
