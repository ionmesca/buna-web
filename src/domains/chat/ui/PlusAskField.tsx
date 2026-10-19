// The "+" sheet's Ask field (native FloatingGlassBar ask row): one line on the shared draft. Sending
// asks Buna, opens Ask so the reply has somewhere to land, and closes the "+" sheet. Talk to Buna
// (while the field is empty) starts a call in place and closes the sheet too. Its photo glyph stages a
// photo for Chat and opens Ask, where the question about it is asked (native: a photo pending in the
// bar opens Chat).
import { useRunner } from "@/actions"
import { Composer } from "./Composer"
import { reached, runForChat, useChatStore } from "./use-chat"

export interface PlusAskFieldProps {
	onSubmitted(): void
	/** In the phone's bar, which is the capsule already: the field draws none of its own. */
	inBar?: boolean
}

export default function PlusAskField({ onSubmitted, inBar = false }: PlusAskFieldProps) {
	const runner = useRunner()
	const store = useChatStore()
	return (
		<Composer
			bare={inBar}
			className="w-full"
			streaming={false}
			onStop={() => {}}
			onTalk={onSubmitted}
			photoDoor="glyph"
			onPhotoChosen={() => {
				void runner.run("open_ask", { open: true }, { source: "plus" })
				onSubmitted()
			}}
			onSend={async (message) => {
				const asked = runForChat(runner, "ask_buna", { message }, { source: "plus" })
				void runner.run("open_ask", { open: true }, { source: "plus" })
				onSubmitted()
				return reached(store, await asked)
			}}
		/>
	)
}
