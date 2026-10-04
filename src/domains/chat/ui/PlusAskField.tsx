// The "+" sheet's Ask field (native PlusMenuAskField): one line on the shared draft. Sending asks
// Buna, opens Ask so the reply has somewhere to land, and closes the "+" sheet.
import { useRunner } from "@/actions"
import { Composer } from "./Composer"
import { reached, useChatStore } from "./use-chat"

export interface PlusAskFieldProps {
	onSubmitted(): void
}

export default function PlusAskField({ onSubmitted }: PlusAskFieldProps) {
	const runner = useRunner()
	const store = useChatStore()
	return (
		<Composer
			streaming={false}
			onStop={() => {}}
			onSend={async (message) => {
				const asked = runner.run("ask_buna", { message }, { source: "plus" })
				void runner.run("open_ask", { open: true }, { source: "plus" })
				onSubmitted()
				return reached(store, await asked)
			}}
		/>
	)
}
