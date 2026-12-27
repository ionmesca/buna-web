// Ask Buna's open state lives in the URL (`?ask=1`, ADR 0006), so a link can open it and Back
// closes it. The button under the page, the tab capsule and the Ask host all read it here.
import { useLocation } from "@tanstack/react-router"

export const askOpenIn = (searchStr: string) => new URLSearchParams(searchStr).get("ask") === "1"

export function useAskOpen(): boolean {
	return useLocation({ select: (location) => askOpenIn(location.searchStr) })
}
