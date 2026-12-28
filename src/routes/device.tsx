import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { sessionScreens, useGo } from "@/domains/session"

// /device?code= : a tool in a terminal asks to use this person's Buna. A code of digits alone reads
// as a number.
const codeText = z.catch(
	z.optional(z.pipe(z.union([z.string(), z.number()]), z.transform(String))),
	undefined,
)

export const Route = createFileRoute("/device")({
	validateSearch: z.object({ code: codeText }),
	component: DeviceRoute,
})

function DeviceRoute() {
	const { code } = Route.useSearch()
	return <sessionScreens.ApproveDeviceScreen code={code} go={useGo("/device")} />
}
