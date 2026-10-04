// What a route shows until its screen package lands: the frame's chrome with the screen's name, so
// navigation, the + sheet, keys and the palette can be built and tested before any screen exists.
import { ScreenFrame, type ScreenFrameProps } from "./ScreenFrame"

export function RoutePlaceholder({
	title,
	note,
	back,
}: {
	title: string
	/** What the screen will hold, in a few words. */
	note?: string
	back?: ScreenFrameProps["back"]
}) {
	return (
		<ScreenFrame title={title} back={back}>
			<section data-placeholder={title} className="flex flex-1 flex-col gap-xs px-lg py-xl">
				<p className="text-row-title text-label-primary">{title}</p>
				<p className="text-subtitle text-label-secondary">{note ?? "This screen is on its way."}</p>
			</section>
		</ScreenFrame>
	)
}

/** A page outside the frame (sign-in, claim, Cook) until its package lands. */
export function BarePlaceholder({ title, note }: { title: string; note?: string }) {
	return (
		<main
			data-placeholder={title}
			className="grid min-h-dvh place-content-center gap-xs p-xl text-center"
		>
			<h1 className="text-title text-label-primary">{title}</h1>
			<p className="text-subtitle text-label-secondary">{note ?? "This screen is on its way."}</p>
		</main>
	)
}
