import type { Meta, StoryObj } from "@storybook/react-vite"
import { useRef } from "react"
import { expect } from "storybook/test"
import { FOOD_SCENES } from "../art/food-scenes"
import { ActedScene, type ActedSceneProps } from "./ActedScene"

function Scene(props: Omit<ActedSceneProps, "stage">) {
	const stage = useRef<HTMLDivElement>(null)
	return <ActedScene {...props} stage={stage} className="w-80" />
}

const meta = {
	title: "Components/ActedScene",
	component: Scene,
	args: { scene: FOOD_SCENES.gingerbread, ready: true, playing: true },
} satisfies Meta<typeof Scene>

export default meta
type Story = StoryObj<typeof meta>

/** Plays once, then stands on its last moment. */
export const Playing: Story = {
	play: ({ canvasElement }) => {
		expect(canvasElement.querySelectorAll("[data-sprite]")).toHaveLength(3)
	},
}

/** At rest from the start: seen before, or reduced motion. */
export const AtRest: Story = { tags: ["visual"], args: { playing: false } }
