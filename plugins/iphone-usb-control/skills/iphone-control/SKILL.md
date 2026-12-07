---
name: iphone-control
description: Operate a paired physical iPhone from macOS with Xcode Device Hub. Use for opening apps, reading the phone screen, tapping, swiping, or temporarily keeping it awake during a device task.
---

# iPhone control

Use Device Hub for input and an independent device screenshot for verification. The bundled helper works from either agent's shell. Resolve `scripts/phone.mjs` relative to this SKILL.md and assign its absolute path to `phone` in the examples.

## Select the phone

Run `xcrun devicectl list devices` and select the intended physical iPhone. Assign its identifier to `device`. When names collide, confirm the identifier in Device Hub before using the window. A full Xcode installation, Node.js 20+, and a running Cua Driver with Accessibility and Screen Recording permissions support the whole workflow.

```sh
node "$phone" view "$device"
```

Select **View Screen** if the device window offers it. To operate the Mac interface, use Cua Driver's `list_windows` and `get_window_state` for the exact Device Hub window, then `run_steps` to press the button by element token. Use the same named session across these calls. If Device Hub crashes on launch, try opening it fresh once and select the phone again.

```sh
open -F -a "$(xcode-select -p)/../Applications/DeviceHub.app"
```

Launch a requested app by its installed bundle ID. This opens Calculator.

```sh
xcrun devicectl device process launch --device "$device" com.apple.calculator
```

Use `xcrun devicectl device info apps --device "$device" --include-all-apps` to find another ID. Ask the owner to unlock the phone or complete Face ID when prompted.

## Read and act

```sh
frame=$(node "$phone" frame "$device")
```

Inspect `$frame/phone.png` for the actual phone UI and `$frame/hub.png` for the current position of the phone display in the Mac window. If only the phone capture succeeded, it is usable for reading. Re-establish the Device Hub window before sending gestures.

For a black preview, locate the **inside edge of the display** in `hub.png`. Exclude the sidebar, bezel and toolbar. A target halfway across and one third down `phone.png` maps to those same fractions of the display in `hub.png`. More generally, a normalized phone position `(u, v)` maps to `(left + u × width, top + v × height)`. Use the pixel dimensions of the saved hub image. Recheck geometry when the window moves, rotates or shows an error banner. If the display edges or current screen are ambiguous, get another frame before acting.

Pass the mapped window-local coordinates to the helper.

```sh
node "$phone" tap "$frame" "$x" "$y"
# For a swipe, take a fresh frame and map both endpoints.
node "$phone" swipe "$frame" "$from_x" "$from_y" "$to_x" "$to_y"
```

Each frame supports one gesture. Capture a new frame to verify the actual phone state. A successful dispatch only confirms delivery to Device Hub. If the owner takes over the screen, let them finish and capture again. If a gesture had an uncertain result, inspect the phone before considering another attempt. For a request to inspect information, stop at the requested screen. Submitting a payment, purchase or other commitment requires the owner's authorization for that action.

Store frames locally for the task and clean up the temporary directories you created when finished, unless the owner wants the captures. A screenshot can contain private app data or notifications.

## Keep awake during a session

When the owner wants the screen kept awake, open Auto-Lock.

```sh
xcrun devicectl device process launch --device "$device" \
  --payload-url 'prefs:root=DISPLAY&path=AUTOLOCK' com.apple.Preferences
```

If the link opens a different page, navigate through **Settings → Display & Brightness → Auto-Lock**. Read the checked row on the phone and record its exact value and the device in the task notes **before changing it**. Tap **Never** if available and verify the checkmark from a new device capture. Return to the requested app.

At task completion, cancellation or recoverable failure, revisit Auto-Lock and restore the recorded value. Verify the checkmark and return to the app the owner was using. If the phone disconnects before cleanup, tell the owner which duration to restore. If the setting is unavailable or managed, report what the phone shows. A prior value of **Never** needs no change.
