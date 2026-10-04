// The shell's render slots, filled by the domains that own them (src/shell/slots.ts types them).
// Lead-owned like the catalogue: a domain package adds its one line here when it lands.
//   S1: SessionGate · S8: AskContent, PlusAskField, ChatScope · S9: VoiceFace · S10: SetupPill
//   S4: ShoppingCount · S5: SidebarCollections
import { createElement } from "react"
import { AskContent, ChatScope, handBackToDraft, PlusAskField } from "@/domains/chat"
import { SetupPill } from "@/domains/household"
import { SidebarCollections } from "@/domains/library"
import { SessionGate } from "@/domains/session"
import { ShoppingCount } from "@/domains/shopping"
import { VoiceFace, VoiceHost } from "@/domains/voice"
import type { ShellSlots, VoiceHostProps } from "@/shell/slots"

/** Voice's host, with words a call heard but no request carried going back to Chat's draft. */
function VoiceHostWithDraft(props: VoiceHostProps) {
	return createElement(VoiceHost, { ...props, onHandBack: handBackToDraft })
}

export const slots: ShellSlots = {
	SessionGate,
	SetupPill,
	VoiceFace,
	VoiceHost: VoiceHostWithDraft,
	ShoppingCount,
	AskContent,
	PlusAskField,
	ChatScope,
	SidebarCollections,
}
