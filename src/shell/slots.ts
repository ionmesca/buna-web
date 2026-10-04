// The shell's render slots (P1 owns the hosts; props typed by P0.3 so domain packages can fill them
// before the shell lands). The shell renders frames; domains supply what goes inside.
import type { ComponentType, ReactNode } from "react"

/** Where an Ask surface is shown: the docked desktop panel, or the phone sheet. */
export interface AskContentProps {
	frame: "panel" | "sheet"
	onClose(): void
}

/** The "+" sheet's Ask field, sharing the chat draft. */
export interface PlusAskFieldProps {
	onSubmitted(): void
}

/** The "+" circle while a call is live (S9). */
export interface VoiceFaceProps {
	size: number
}

/** Everything the shell renders that a domain owns. Absent slots render nothing. */
export interface ShellSlots {
	/** S1: signed out, no household or onboarding needed; children when the person may enter. */
	SessionGate: ComponentType<{ children: ReactNode }>
	/** S8 */
	AskContent?: ComponentType<AskContentProps>
	/** S8 */
	PlusAskField?: ComponentType<PlusAskFieldProps>
	/** S9 */
	VoiceFace?: ComponentType<VoiceFaceProps>
	/** S10: the instance owner's setup pill in the sidebar footer. */
	SetupPill?: ComponentType
	/** S4: the unchecked count beside Shopping in the sidebar (a number, nothing when zero). */
	ShoppingCount?: ComponentType
	/** S5: the Collections rows under the sidebar nav. */
	SidebarCollections?: ComponentType
}
