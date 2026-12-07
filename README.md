# iPhone USB Control

A plugin for **Codex** and **Claude Code** that installs the `iphone-control` skill. Ask your agent to open an app, read a screen, tap a control, swipe, or keep the display awake during a task on your paired iPhone.

Xcode Device Hub sends gestures from the Mac. The skill reads the result directly from the iPhone with `devicectl`, so it can still navigate when Device Hub shows a black preview and the phone capture works.

## Install in Codex

```sh
codex plugin marketplace add Reidond/iphone-usb-control
codex plugin add iphone-usb-control@reidond-iphone
```

In a new chat, try `Use $iphone-usb-control:iphone-control to open Calculator on my connected iPhone and verify 7 × 8.`

## Install in Claude Code

```sh
claude plugin marketplace add Reidond/iphone-usb-control
claude plugin install iphone-usb-control@reidond-iphone
```

In a new session, try `/iphone-usb-control:iphone-control Open Calculator on my iPhone and verify 7 × 8.`

## Mac and iPhone setup

- Use full Xcode with Device Hub and the `devicectl device capture screenshot` command. The workflow was tested with Xcode 27.2 and iOS 27.2.1.
- Plug in the iPhone, unlock it, trust the Mac, and enable Developer Mode on the phone for Xcode device services. The owner handles Face ID, passcodes and system permission prompts.
- Install Node.js 20 or later and Cua Driver on the Mac. Use `cua-driver status` to check its service and `cua-driver permissions status` to check macOS Accessibility and Screen Recording access. Both agents use the same local CLI. [Cua Driver setup](https://cua.ai/docs/cua-driver)
- Select the intended phone under **Device Hub → View Screen**. The skill includes a shortcut for opening the paired device and a screenshot fallback if live video times out. [Apple’s Device Hub guide](https://developer.apple.com/documentation/xcode/interacting-with-your-app-in-device-hub)

## Keep the display awake

Ask “Keep my iPhone awake while you do this, then restore my timeout.” The agent records the selected Auto-Lock duration, sets it to **Never** for the task, and verifies the original setting after restoring it. Auto-Lock is a persistent iOS preference. If the session is interrupted, it can also be restored under **Settings → Display & Brightness → Auto-Lock**. [Apple’s Auto-Lock guide](https://support.apple.com/guide/iphone/iph7117338a8/ios)

The plugin runs on demand. Captures go into private temporary directories on the Mac. [Skill and helper](plugins/iphone-usb-control/skills/iphone-control/)
