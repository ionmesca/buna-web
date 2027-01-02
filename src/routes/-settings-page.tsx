import { useNavigate } from "@tanstack/react-router"
import { type ComponentProps, useCallback } from "react"
import { SettingsScreen } from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { InSidebar } from "@/shell/InSidebar"
import { useShellPreferences } from "@/shell/preferences"
import { useRest } from "@/shell/Rest"
import { ScreenFrame, type ScreenFrameProps } from "@/shell/ScreenFrame"
import { useConnectSteps } from "./-connect-steps"

type Screen = ComponentProps<typeof SettingsScreen>

/** One page of Settings in the frame: its menu in the sidebar, "Connect an agent" in the card beside it. */
export function SettingsPage({
	title,
	back,
	section,
	...rest
}: Pick<ScreenFrameProps, "title" | "back"> &
	Pick<Screen, "section" | "checkout" | "limit" | "connect">) {
	const navigate = useNavigate()
	const onUnsold = useCallback(() => void navigate({ to: "/settings", replace: true }), [navigate])
	return (
		<ScreenFrame title={title} back={back}>
			<SettingsScreen
				{...rest}
				section={section}
				frame={useFrame()}
				device={useShellPreferences()}
				Side={InSidebar}
				Card={useRest()}
				onConnect={useConnectSteps()}
				onUnsold={onUnsold}
			/>
		</ScreenFrame>
	)
}
