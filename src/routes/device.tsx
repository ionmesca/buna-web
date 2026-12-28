import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { sessionScreens, useGo } from "@/domains/session"
import { searchText } from "@/lib/search-params"

// /device?code= : a tool in a terminal asks to use this person's Buna.
export const Route = createFileRoute("/device")({
	validateSearch: z.object({ code: z.optional(z.pipe(z.unknown(), z.transform(searchText))) }),
	component: DeviceRoute,
})

function DeviceRoute() {
	const { code } = Route.useSearch()
	return <sessionScreens.ApproveDeviceScreen code={code} go={useGo("/device")} />
}
