# Spatial Panel (`mdc-spatial-panel`)

Material Design 3 for XR **Spatial Panel** container with live WebXR `XRSession` (`dom-overlay`) binding, `movable` and `resizable` spatial affordances, and `orbiter-*` anchoring slots.

## Features

- **WebXR Session Binding**: Attach a real `XRSession` via `panel.session = xrSession` or `panel.attachSession(xrSession)`. Automatically reflects `xr-active` and `dom-overlay-type` attributes and cleans up when the session ends.
- **Orbiter Anchoring**: Dedicated `orbiter-top`, `orbiter-bottom`, `orbiter-start`, and `orbiter-end` slots for floating navigation controls such as `<mdc-navigation-bar variant="vertical-xr">`.
- **Movable & Resizable**: Opt-in `movable` bottom drag pill (pointer + arrow-key nudging) and `resizable` corner handles with `min-width` / `min-height` / `max-width` / `max-height` clamping.
