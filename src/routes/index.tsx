import { createFileRoute, redirect } from "@tanstack/react-router"

// The front door is the Plan.
export const Route = createFileRoute("/")({
	beforeLoad: () => {
		throw redirect({ to: "/plan" })
	},
})
