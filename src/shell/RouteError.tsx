// The root route's errorComponent: a route that cannot draw shows a calm page with Reload instead of
// the router's bare boundary. A chunk that will not load says Buna has been updated (a tab left open
// across a deploy); anything else says something went wrong. The page loads with the other calm
// pages (SetupScreen.tsx), outside the first load. After a deploy that chunk is usually gone too, so
// if it cannot load (or takes over two seconds) the same page stands on its own, in plain parts.
import type { ErrorComponentProps } from "@tanstack/react-router"
import { type ComponentType, useEffect, useState } from "react"
import { BunaTile } from "@/design-system/components/BunaMark"
import { isChunkLoadError, ROUTE_ERROR } from "./route-error-copy"

type Screen = ComponentType<{ updated: boolean }>

/** The error page over a way to load its full version (tests pass one that fails or stalls). */
export function routeErrorWith(
	loadPage: () => Promise<{ RouteErrorScreen: Screen }>,
	waitMs = 2000,
): (props: ErrorComponentProps) => React.JSX.Element | null {
	return function RouteError({ error }) {
		const updated = isChunkLoadError(error)
		const [page, setPage] = useState<{ Screen: Screen } | "waiting" | "plain">("waiting")
		useEffect(() => globalThis.bunaTrouble?.("page", error), [error])
		useEffect(() => {
			const settle = (next: { Screen: Screen } | "plain") =>
				setPage((now) => (now === "waiting" ? next : now))
			const timer = setTimeout(() => settle("plain"), waitMs)
			loadPage().then(
				(module) => settle({ Screen: module.RouteErrorScreen }),
				() => settle("plain"),
			)
			return () => clearTimeout(timer)
		}, [])
		if (page === "waiting") return null
		if (page !== "plain") return <page.Screen updated={updated} />
		return <PlainPage updated={updated} />
	}
}

export const RouteError = routeErrorWith(() => import("./SetupScreen"))

function PlainPage({ updated }: { updated: boolean }) {
	const copy = updated ? ROUTE_ERROR.updated : ROUTE_ERROR.other
	return (
		<main
			data-density="comfortable"
			className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-lg p-xl"
		>
			<BunaTile side={56} />
			<h1 className="text-title text-label-primary">{copy.title}</h1>
			<p className="text-body text-label-secondary">{copy.body}</p>
			<button
				type="button"
				className="min-h-(--touch-target) cursor-pointer self-start rounded-capsule bg-muted px-lg text-row-title text-label-primary"
				onClick={() => window.location.reload()}
			>
				Reload
			</button>
		</main>
	)
}
