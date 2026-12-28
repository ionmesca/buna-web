// The shell's render slots (P1 owns the hosts; props typed by P0.3 so domain packages can fill them
// before the shell lands). The shell renders frames; domains supply what goes inside.
import type { ComponentType, ReactNode } from "react"

/** The Ask surface beside the page: the desktop panel (a phone has the Chat room). */
export interface AskContentProps {
	frame: "panel"
	onClose(): void
}

/** The "+" sheet's Ask field, sharing the chat draft. */
export interface PlusAskFieldProps {
	onSubmitted(): void
	/** The phone's bar is the field's capsule already, so the field draws none of its own. */
	inBar?: boolean
}

/** The "+" circle while a call is live (S9). */
export interface VoiceFaceProps {
	size: number
}

/** Voice's one host inside the signed-in frame (S9): binds the call controller and renders the
 *  consent sheet and the reply capsule shown away from Chat. */
export interface VoiceHostProps {
	/** A Chat surface is on screen (the Chat page, or the Ask panel). */
	chatOnScreen: boolean
	/** The + sheet is open. */
	plusOpen: boolean
}

/** Everything the shell renders that a domain owns. Absent slots render nothing. */
export interface ShellSlots {
	/** S1: signed out, no household or onboarding needed; children when the person may enter. */
	SessionGate: ComponentType<{ children: ReactNode }>
	/** S8 */
	AskContent?: ComponentType<AskContentProps>
	/** S8: rendered once inside the session gate; keeps Chat to the signed-in person and household. */
	ChatScope?: ComponentType
	/** S8 */
	PlusAskField?: ComponentType<PlusAskFieldProps>
	/** S9: the + circle's face while a call is live (phone circle and desktop sidebar +). */
	VoiceFace?: ComponentType<VoiceFaceProps>
	/** S9: rendered once inside the session gate, on every signed-in page (frame and covers). */
	VoiceHost?: ComponentType<VoiceHostProps>
	/** S10: the instance owner's setup pill in the sidebar footer. */
	SetupPill?: ComponentType
	/** S4: the unchecked count beside Shopping in the sidebar (a number, nothing when zero). */
	ShoppingCount?: ComponentType
	/** S5: the Collections rows under the sidebar nav; folded, their pictures alone. */
	SidebarCollections?: ComponentType<{ folded: boolean }>
}
