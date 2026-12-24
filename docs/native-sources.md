# Native sources

The native app is the source of truth for behaviour and design. Its repo (`buna-native`) is private, so
the paths below are for maintainers; you do not need them to work on the web app. This repo never
copies its docs; each surface names the native files it mirrors. Native commit at scaffold time:
`d547b2f7` (2026-10-03). Packages update the commit when they re-read a file. The design system
(P0.2) re-read its sources at `90ba57d6` (2026-10-04); the token inputs carry that stamp.

| Surface | Native files (under `BunaNative/` unless noted) |
|---|---|
| Design system | `Assets.xcassets/*.colorset`, `Theme/Theme.swift`, `Theme/Typography.swift`, `Fonts/`, `tools/icons/manifest.json`, `DESIGN.md`, `docs/design-system/` |
| Shell | `Screens/Shell/*`; contracts `plus-menu`, `top-bar`, `acknowledgement-bar`, `household-guard`, `deep-page-nav` |
| Session | `Auth/SignInView.swift`, `Auth/Session.swift` |
| Plan | `Screens/ThisWeekView.swift`, `Screens/PlanViewModel.swift`, `Screens/MealResolveSheet.swift`, `Screens/SwapDrawer.swift`, `Components/MealRow.swift`, `Components/AddMealSheet.swift`, `Components/FeedbackControl.swift`, `Backend/PlanDTO.swift` |
| Shopping | `Screens/ShoppingView.swift`, `Screens/ShoppingViewModel.swift`, `Screens/PantryViewModel.swift`, `Components/ShoppingRows.swift`, `Components/ProgressRing.swift`, `Components/PantryExclusionSection.swift`, `Models/GroceryItem.swift`, `Models/UnitConversion.swift`, `Models/UnitLensStore.swift` |
| Library | `Screens/CookbookView.swift`, `Screens/CookbookViewModel.swift`, `Components/RecipeCard.swift`, `Components/CollectionCard.swift`, `Components/CollectionPicker.swift`, `Components/ActivityListView.swift`, `Import/*` |
| Read | `Screens/RecipeReadView.swift`, `Screens/RecipeDetailStore.swift`, `Components/RecipeBody.swift`, `Components/RecipeMenu.swift`, `Components/StepIngredientChips.swift`, `Components/FactTable.swift` |
| Cook and Done | `Screens/CookView.swift`, `Screens/CookTimers.swift`, `Screens/DoneView.swift` |
| Chat | `Screens/AgentChatView.swift`, `Screens/Agent/*` (session view model, thread, models, stream client, receipts, history, composer); photos re-read at `b72cac8` (2026-10-12): `Screens/Agent/AgentChatAttachments.swift`, `Components/AttachmentStrip.swift`, `Import/ImportAttachments.swift` (Chat photo policy), `docs/ux-decisions/2026-08-31-food-vision-attachments.md` |
| Voice | `Screens/Agent/LiveVoiceController.swift`, `LiveVoiceBackend.swift`, `LiveTimeline.swift`, `WebRTCRealtimeTransport.swift`, `Screens/VoiceMode/*`, `Components/LiveVoiceBar.swift` |
| Settings | `Settings/**` |
