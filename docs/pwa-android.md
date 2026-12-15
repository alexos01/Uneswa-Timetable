# Publishing UNESWA Timetable as an installable app

The site is a Progressive Web App (PWA). It meets the checks Chrome's install prompt and
[PWABuilder](https://www.pwabuilder.com) make, and `tests/unit/manifest.test.mjs` keeps it that way.

## What is already in place

| Requirement | Where |
| --- | --- |
| Web app manifest with `id`, `name`, `short_name`, `start_url`, `scope`, `display: standalone`, colours, `lang`, categories | `manifest.webmanifest` |
| Icons 192 and 512, "any" and "maskable" | `icons/` (maskable ones built by `node scripts/make-pwa-icons.mjs`) |
| Install-prompt screenshots, wide and narrow | `screenshots/` (rebuilt by `node scripts/make-screenshots.mjs`) |
| App shortcuts (Today, Agenda, Announcements) | `shortcuts` in the manifest, handled by `js/lib/launch.js` |
| Service worker that opens the app offline | `sw.js` |
| HTTPS, responsive viewport, theme colour, Apple touch icon | `index.html` (HTTPS comes from the host) |
| Terms, Privacy and Cookie Policy pages, which Google Play asks for | `terms.html`, `privacy.html`, `cookies.html` |
| Reminders that work with the app closed | Web Push (`js/push.js`) |

## Hosting it on uneswa.ac.sz

1. Upload the repository files (everything except `node_modules/`, `android/`, `ios/`, `tests/`, `supabase/`) to a folder or subdomain, for example `https://timetable.uneswa.ac.sz/`. It must be served over **HTTPS**.
2. Every path in the manifest and service worker is relative, so it works at the root or in a folder. If you use a folder such as `/timetable/`, the scope becomes that folder.
3. Serve `manifest.webmanifest` as `application/manifest+json` (or `application/json`) and `sw.js` with no long cache.
4. In the Supabase dashboard, add the new site address under **Authentication, URL Configuration** (site URL and redirect URLs) so staff email confirmation and password-reset links come back to it.
5. Turn on **Confirm email** under **Authentication, Providers, Email** if you want staff to verify their address. The app already shows a "Check your email" screen with a resend button.
6. Check it at <https://www.pwabuilder.com> by pasting the address. It should show a manifest, a service worker and no blocking errors.

## Option A: PWABuilder (quickest)

1. Open PWABuilder, enter the site address, and choose **Package for stores**.
2. **Android**: choose the Trusted Web Activity package. Set a **package ID** you own (for example `sz.ac.uneswa.timetable`), the app name, and let it generate a signing key. **Keep the key file and its passwords safe**: you need the same key for every update.
3. Download the zip. It contains a signed `.aab` (for the Play Store), an `.apk` (for testing) and `assetlinks.json`.
4. Put `assetlinks.json` at **`https://your-site/.well-known/assetlinks.json`**. This proves you own the site; without it the app shows a browser address bar. Use the SHA-256 fingerprint PWABuilder prints (or Play Console shows under **App signing**, which is the one to use once Google signs the app). Template:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "sz.ac.uneswa.timetable",
    "sha256_cert_fingerprints": ["REPLACE:WITH:YOUR:SHA256:FINGERPRINT"]
  }
}]
```

## Option B: Android Studio (Capacitor, already in this repo)

The `android/` folder is a Capacitor project that wraps the same code and fires reminders with the app closed.

```
npm install
npm run sync        # copies the site into the Android project
npm run android     # opens Android Studio
```

Change `appId` in `capacitor.config.json` to the package ID you want before the first release. Then in Android Studio: **Build, Generate Signed Bundle / APK**.

## Before you submit to Google Play

- A **privacy policy URL**: use `https://your-site/privacy.html`. Have the text reviewed to be sure it matches how you run the service.
- The **Data safety form**: collected data is student number, name, campus, module choices, tasks and study plan; staff email; optional push subscription. Data is encrypted in transit; users can ask for deletion (see the Privacy Policy).
- A **content rating** questionnaire, a **feature graphic** (1024x500), an **icon** (512x512, `icons/icon-512.png`) and at least 2 phone screenshots (`screenshots/narrow-*.png`).
- **Target audience**: university students (not a children's app).
- A one-off Play Console fee applies.

## Pictures from uneswa.ac.sz

The five photos on the welcome page are copies of pictures from the University of Eswatini website, saved in `img/uneswa/` and listed in `js/views/landing.js` (`PHOTOS`). Because they are part of the app they always show, work offline and need no request to another site. They belong to the university: ask for permission to use them, or swap in the university's own files with the same names.
