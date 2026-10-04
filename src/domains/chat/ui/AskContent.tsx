// The Ask surfaces' content (the shell draws the frame and its header): the desktop panel and the
// phone sheet are the same Chat, so a turn started in one keeps streaming in the other and in the
// room. A receipt opened from the sheet closes the sheet first.
import { ChatSurface } from "./ChatSurface"

export interface AskContentProps {
	frame: "panel" | "sheet"
	onClose(): void
}

export default function AskContent({ frame, onClose }: AskContentProps) {
	return <ChatSurface frame={frame} onClose={onClose} />
}
