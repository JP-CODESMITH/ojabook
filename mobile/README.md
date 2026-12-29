# Ojabook mobile

A cross-platform Expo (iOS + Android) app for Ojabook, living entirely in this
folder. It shares no build config, dependencies or source files with the web
app in the repository root, so web deploys are unaffected.

## Run

```bash
cd mobile
bun install
bun run start        # then press i / a, or scan the QR with Expo Go
bun run android      # open on a connected Android device/emulator
bun run ios          # open on macOS simulator
```

Checks:

```bash
bun run typecheck    # tsc --noEmit
bun run lint         # expo lint
bun run test         # bun test (pure ledger logic)
bun run export:android   # Metro production bundle check
```

## Structure

- `src/app/` - expo-router routes: `(tabs)` for Home, Add, Debts and History,
  plus `edit/[id]`.
- `src/lib/ledger.ts` - pure ledger logic, a mobile copy of the web app's
  domain functions (cash-basis profit, debt allocation, CSV and backup parsing).
- `src/lib/storage.ts` - AsyncStorage persistence under the same `ledger.v1`
  key and JSON shape as the web app.
- `src/lib/store.ts` - `useLedger()` hook, same actions as web, optimistic
  writes serialised so older saves never overwrite newer ones.
- `src/lib/backup.ts` - share CSV/JSON backups and restore from a picked file.
- `src/components/` - native React Native components (no WebView).
- `src/theme.ts` - design tokens mirroring the web palette.

Backups are interchangeable with the web app: a JSON backup shared from mobile
restores on the website and vice versa.

## Dependencies

Kept deliberately small: Expo Router, safe-area/screens, AsyncStorage,
`react-native-svg` (chart and tab icons, no icon fonts), and the three modules
needed for backup files. No UI kit, remote updates or analytics. Release builds
are generated with Continuous Native Generation (`ios/` and `android/` are not
committed).

`react-native-reanimated` and `react-native-worklets` are declared at the
SDK-compatible versions (`4.7.1` / `0.13.3`) because Bun installs those optional
Expo Router peers automatically; pinning them keeps the native worklets
integration in `expo-modules-core` compiling. The app does not import them.

## Releasing Android (no EAS account)

`.github/workflows/mobile-release.yml` builds the release **AAB** and **APK**
with a local `expo prebuild` + Gradle and publishes both to a GitHub Release.

Add these repository secrets (Settings -> Secrets and variables -> Actions):

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 android-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias, e.g. `ojabook` |
| `ANDROID_KEY_PASSWORD` | key password |

Create the keystore once (keep it and its passwords safe; Play requires every
update to be signed with the same key):

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore android-release.jks \
  -alias ojabook -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 android-release.jks
```

Then bump `expo.version` and `expo.android.versionCode` in `app.json` (Play
requires a new `versionCode` for every upload), commit, and push a tag:

```bash
git tag mobile-v1.0.1
git push origin mobile-v1.0.1
```

The workflow attaches the AAB and four APKs to the release: `arm64-v8a`
(most phones), `armeabi-v7a` (older 32-bit phones), `x86_64` (emulators) and a
`universal` fallback. Use the `arm64-v8a` APK unless your device needs another.
Install with `adb install ojabook-mobile-v1.0.1-arm64-v8a.apk` or by opening the
downloaded file on the phone.
A manual run (Actions -> Mobile Release -> Run workflow) builds the same signed
files and keeps them as workflow artifacts without creating a release. Locally,
`bunx expo prebuild --platform android --clean` followed by
`cd android && ./gradlew assembleRelease` works without any Expo login; without
`android/keystore.properties` it signs with the debug key.

## App identity

- Name: Ojabook
- Scheme: `ojabook`
- Bundle ID / package: `com.ojabook.app`
