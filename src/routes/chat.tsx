import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"
import { useChatOnScreen } from "@/shell/ui-store"

// Stub (P1). S8 takes this route: /chat?session=
export const Route = createFileRoute("/chat")({ component: ChatStub })

function ChatStub() {
	useChatOnScreen()
	return <RoutePlaceholder title="Chat" note="Your conversation with Buna shows here." />
}
