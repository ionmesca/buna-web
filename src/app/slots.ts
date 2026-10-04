// The shell's render slots, filled by the domains that own them (src/shell/slots.ts types them).
// Lead-owned like the catalogue: a domain package adds its one line here when it lands.
//   S1: SessionGate · S8: AskContent, PlusAskField · S9: VoiceFace · S10: SetupPill
//   S4: ShoppingCount · S5: SidebarCollections
import { SetupPill } from "@/domains/household"
import { ShoppingCount } from "@/domains/shopping"
import { VoiceFace, VoiceHost } from "@/domains/voice"
import type { ShellSlots } from "@/shell/slots"
import { PassThroughGate } from "@/shell/slots-context"

export const slots: ShellSlots = {
	SessionGate: PassThroughGate,
	SetupPill,
	VoiceFace,
	VoiceHost,
	ShoppingCount,
}
