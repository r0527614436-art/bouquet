
- SitePopup (src/components/SitePopup.tsx) is wrapped in Radix `FocusScope` + `DismissableLayer` and uses `hideOthers`, not a Radix Dialog: it must stack above an open Radix dialog (quick-order form) so Tab is trapped in it and Escape closes only the popup. Keep `@radix-ui/react-focus-scope` / `react-dismissable-layer` at the single hoisted version so the layer stacks are shared.
