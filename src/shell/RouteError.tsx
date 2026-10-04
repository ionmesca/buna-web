// The root route's errorComponent: a route that cannot draw shows a calm page with Reload instead of
// the router's bare boundary. A chunk that will not load says Buna has been updated (a tab left open
// across a deploy); anything else says something went wrong. The page loads with the other calm
// pages (SetupScreen.tsx), outside the first load. After a deploy that chunk is usually gone too, so
// if it cannot load (or takes over two seconds) the same page stands on its own, in plain parts.
import type { ErrorComponentProps } from "@tanstack/react-router"
import { type ComponentType, useEffect, useState } from "react"
import { BeetMarkTile } from "@/design-system/components/BeetMark"
import { isChunkLoadError, ROUTE_ERROR } from "./route-error-copy"

type Screen = ComponentType<{ updated: boolean }>

export function RouteError({ error }: ErrorComponentProps) {
	const updated = isChunkLoadError(error)
	const [page, setPage] = useState<{ Screen: Screen } | "waiting" | "plain">("waiting")
	useEffect(() => {
		const settle = (next: { Screen: Screen } | "plain") =>
			setPage((now) => (now === "waiting" ? next : now))
		const timer = setTimeout(() => settle("plain"), 2000)
		import("./SetupScreen").then(
			(module) => settle({ Screen: module.RouteErrorScreen }),
			() => settle("plain"),
		)
		return () => clearTimeout(timer)
	}, [])
	if (page === "waiting") return null
	if (page !== "plain") return <page.Screen updated={updated} />
	const copy = updated ? ROUTE_ERROR.updated : ROUTE_ERROR.other
	return (
		<main
			data-density="comfortable"
			className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-lg p-xl"
		>
			<BeetMarkTile side={56} tone="logo" />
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
