// The shell's render slots, filled by the domains that own them (src/shell/slots.ts types them).
// Lead-owned like the catalogue: a domain package adds its one line here when it lands.
//   S1: SessionGate · S8: AskContent, PlusAskField · S9: VoiceFace · S10: SetupPill
//   S4: ShoppingCount · S5: SidebarCollections
import { AskContent, PlusAskField } from "@/domains/chat"
import { SetupPill } from "@/domains/household"
import { SessionGate } from "@/domains/session"
import { ShoppingCount } from "@/domains/shopping"
import { VoiceFace, VoiceHost } from "@/domains/voice"
import type { ShellSlots } from "@/shell/slots"

export const slots: ShellSlots = {
	SessionGate,
	SetupPill,
	VoiceFace,
	VoiceHost,
	ShoppingCount,
	AskContent,
	PlusAskField,
}
