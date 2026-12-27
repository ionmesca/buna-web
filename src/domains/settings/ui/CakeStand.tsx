// The cake stand of the Plan page: cut-outs from one camera on the page's own ground, so one can take
// another's place without a jump. Decorative: the words beside it say everything.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { type CakeLayer, cakeSrc } from "./plan-cake"

interface CakeStandProps {
	/** What stands there now. */
	file: string
	onBroken: () => void
	/** Pieces cut out of the whole cake, each in its place on it, hidden until something moves them in. */
	pieces?: readonly CakeLayer[]
	/** The whole cake takes over from its pieces. They go once it is really there. */
	whole?: boolean
}

/** A new picture fades in over the old one, which leaves once it is covered. */
export function CakeStand({ file, onBroken, pieces = [], whole = false }: CakeStandProps) {
	const [stack, setStack] = useState([file])
	const [loaded, setLoaded] = useState<string>()
	if (stack.at(-1) !== file) setStack([...stack.filter((other) => other !== file), file])
	return (
		<>
			{stack.map((picture) => (
				<img
					key={picture}
					src={cakeSrc(picture)}
					alt=""
					draggable={false}
					ref={(img) => {
						if (picture === file && img?.complete && img.naturalWidth > 0) setLoaded(file)
					}}
					onLoad={() => setLoaded(picture)}
					onError={onBroken}
					className={cn(
						"absolute inset-0 size-full max-w-none select-none transition-opacity duration-(--dur-color) ease-out",
						(picture === file) === (loaded === file) ? "opacity-100" : "opacity-0",
						picture !== file && "delay-(--dur-color)",
					)}
				/>
			))}
			<div
				className={cn(
					"absolute inset-0",
					whole && loaded === file && "opacity-0 transition-opacity delay-(--dur-color) duration-0",
				)}
			>
				{pieces.map((piece) => (
					<img
						key={piece.file}
						data-layer={piece.file}
						src={cakeSrc(piece.file)}
						alt=""
						draggable={false}
						className="absolute h-auto max-w-none origin-bottom select-none opacity-0"
						style={{ left: `${piece.x}%`, top: `${piece.y}%`, width: `${piece.w}%` }}
					/>
				))}
			</div>
		</>
	)
}
