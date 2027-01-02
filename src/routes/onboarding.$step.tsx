import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router"
import { lazy, Suspense, useCallback } from "react"
import { loadOnboardingScreen, ONBOARDING_STEPS, type OnboardingStep } from "@/domains/onboarding"
import { WithAssistant } from "@/shell/WithAssistant"

// /onboarding/$step (S2): the steps are one lazy room; the step lives in the URL. An unknown step
// opens the first. The session gate (S1) sends a first-session household here. Onboarding is the
// agent's first plan, so an install without the assistant leads to Plan instead.
const OnboardingScreen = lazy(() =>
	loadOnboardingScreen().then((module) => ({ default: module.OnboardingScreen })),
)

const isStep = (step: string): step is OnboardingStep =>
	(ONBOARDING_STEPS as readonly string[]).includes(step)

export const Route = createFileRoute("/onboarding/$step")({ component: OnboardingRoute })

function OnboardingRoute() {
	const { step } = Route.useParams()
	const navigate = useNavigate()
	const go = useCallback(
		(href: string, options?: { replace?: boolean }) => void navigate({ href, ...options }),
		[navigate],
	)
	if (!isStep(step)) return <Navigate to="/onboarding/$step" params={{ step: "who" }} replace />
	return (
		<WithAssistant otherwise="/plan">
			<Suspense fallback={<div className="min-h-dvh bg-background" />}>
				<OnboardingScreen step={step} onNavigate={go} />
			</Suspense>
		</WithAssistant>
	)
}
