import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router"
import { lazy, Suspense } from "react"
import { loadOnboardingScreen, ONBOARDING_STEPS, type OnboardingStep } from "@/domains/onboarding"

// /onboarding/$step (S2): the steps are one lazy room; the step lives in the URL. An unknown step
// opens Welcome. The session gate (S1) sends a first-session household here.
const OnboardingScreen = lazy(() =>
	loadOnboardingScreen().then((module) => ({ default: module.OnboardingScreen })),
)

const isStep = (step: string): step is OnboardingStep =>
	(ONBOARDING_STEPS as readonly string[]).includes(step)

export const Route = createFileRoute("/onboarding/$step")({ component: OnboardingRoute })

function OnboardingRoute() {
	const { step } = Route.useParams()
	const navigate = useNavigate()
	if (!isStep(step)) return <Navigate to="/onboarding/$step" params={{ step: "welcome" }} replace />
	return (
		<Suspense fallback={<div className="min-h-dvh bg-background" />}>
			<OnboardingScreen step={step} onNavigate={(href) => void navigate({ href })} />
		</Suspense>
	)
}
