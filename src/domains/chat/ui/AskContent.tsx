// What the shell's Ask panel holds on a desktop (it draws the frame and its header): the same Chat as
// the room, so a turn started in one keeps streaming in the other. On a phone Ask is the room itself.
import { ChatSurface } from "./ChatSurface"

export interface AskContentProps {
	frame: "panel"
	onClose(): void
}

export default function AskContent({ frame }: AskContentProps) {
	return <ChatSurface frame={frame} />
}
