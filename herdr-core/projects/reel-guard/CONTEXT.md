# reel-guard

Shared context for every agent on this project. Keep it short: facts an agent needs before touching code.

## What it is

An Android app for Pranav that stops Instagram Reels scrolling while leaving the rest of Instagram usable:
DMs, stories, the home feed, profiles, posts and search keep working. Sideloaded debug APK on Pranav's own
phone; no Play Store, no network, no analytics. Nothing the app sees on screen is stored or sent anywhere.

## Behaviour (decided with Pranav, 2027-01-01)

- The Reels tab and the full-screen Reels viewer in `com.instagram.android` are blocked: the app performs
  Back (GLOBAL_ACTION_BACK) and Pranav lands where they came from.
- A reel sent in DMs may play once. Swiping to the next reel from it is blocked (Back).
- Everything else in Instagram is untouched. Other apps are never watched.

## Architecture

- One Kotlin app with an AccessibilityService scoped to `com.instagram.android` (packageNames in the
  service XML), listening to window-state and content-change events.
- Detection uses several signals because Instagram renames view ids in updates: the Reels tab's selected
  state / content-description, clips viewer ids, and the full-screen vertical-pager layout. Keep the
  matchers in one place with unit tests on recorded node-tree fixtures.
- A debug screen (in the app) that dumps the current Instagram node tree to a local file, so matchers can
  be re-tuned after an Instagram update.
- A main screen: service on/off state, a button to the accessibility settings, a count of blocks today.

## Build

- `./build-apk.sh` writes `dist/reel-guard.apk` (debug-signed), modelled on oracle's android/build-apk.sh.
- Toolchain: JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home,
  ANDROID_HOME=/opt/homebrew/share/android-commandlinetools, system `gradle`.

## Decisions

- 2027-01-01: Android only (iOS cannot watch other apps). Accessibility service, not VPN/DNS blocking,
  because Reels and DMs share Instagram's hosts.
