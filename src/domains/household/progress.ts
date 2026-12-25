// How far the instance owner's setup has got, with this device's choices (email skipped) counted:
// the sidebar pill, Settings' nav count and the Plan card read the same numbers.
import { useAssistant } from "@/backend"
import { useSetupStatus } from "./data"
import { useSetupDevice } from "./device"
import { setupChecklist } from "./rules"

export interface SetupProgress {
	done: number
	total: number
}

/** Null until the setup status has answered, and for anyone who is not the instance owner. */
export function useSetupProgress(): SetupProgress | null {
	const setup = useSetupStatus()
	const device = useSetupDevice()
	const assistant = useAssistant()
	if (setup.status !== "ready" || !setup.data) return null
	const items = setupChecklist(setup.data, { emailSkipped: device.emailSkipped, assistant })
	return { done: items.filter((item) => item.done).length, total: items.length }
}
