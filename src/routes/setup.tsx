import { createFileRoute, redirect } from "@tanstack/react-router"

// /setup (URL contract): the instance owner's setup lives in Settings › Setup (S10).
export const Route = createFileRoute("/setup")({
	beforeLoad: () => {
		throw redirect({ to: "/settings/$section", params: { section: "setup" }, replace: true })
	},
})
