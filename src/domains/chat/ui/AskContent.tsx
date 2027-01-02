// What the shell's Ask panel holds on a desktop (it draws the frame and its header): the same Chat as
// the room, so a turn started in one keeps streaming in the other. On a phone Ask is the room itself.
// In Cook it asks about the step on screen (`place`), on both.
import { AskHere, type AskPlace } from "./AskHere"
import { ChatSurface } from "./ChatSurface"

export interface AskContentProps {
	frame: "panel"
	onClose(): void
	/** Cook's step or ingredient, in Cook's own frame. */
	place?: AskPlace
}

export default function AskContent({ frame, place }: AskContentProps) {
	if (!place) return <ChatSurface frame={frame} />
	const { recipeId, step, ingredient } = place.about
	// Another place is another conversation, with its own scroll and its own first question.
	return <AskHere key={`${recipeId}/${step}/${ingredient}`} place={place} />
}
