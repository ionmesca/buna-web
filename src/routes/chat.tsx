import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { z } from "zod/mini"
import { ChatRoom, ChatRoomActions } from "@/domains/chat"
import { useFrame } from "@/shell/frame"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"
import { useChatOnScreen } from "@/shell/ui-store"
import { WithAssistant } from "@/shell/WithAssistant"

// /chat?session=<id>: today's room, or a past sitting from History (read-only). Other keys
// (the shell's ?ask=1) pass through untouched.
const search = z.looseObject({
	session: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
})

export const Route = createFileRoute("/chat")({
	validateSearch: (raw) => {
		const { session, ...rest } = search.parse(raw)
		return session ? { ...rest, session } : rest
	},
	// An install without the assistant has no Chat: the address leads to Plan.
	component: () => (
		<WithAssistant otherwise="/plan">
			<ChatRoute />
		</WithAssistant>
	),
})

function ChatRoute() {
	useChatOnScreen()
	const frame = useFrame()
	const { session } = Route.useSearch() as { session?: string }
	const navigate = useNavigate()
	const here = useStillHere(Route.id)
	const onSession = (next: string | undefined) =>
		here() &&
		void navigate({
			to: "/chat",
			search: (prev: Record<string, unknown>) => {
				const { session: _old, ...rest } = prev
				return next ? { ...rest, session: next } : rest
			},
		})
	return (
		<ScreenFrame
			title={session ? "Past chat" : "Chat"}
			actions={<ChatRoomActions frame={frame} session={session} onSession={onSession} />}
		>
			<ChatRoom session={session} frame={frame} onSession={onSession} />
		</ScreenFrame>
	)
}
