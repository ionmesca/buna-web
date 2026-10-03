import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/")({ component: Blank })

function Blank() {
	return <main />
}
