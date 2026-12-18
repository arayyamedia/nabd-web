# @trynabd/web

[![npm](https://img.shields.io/npm/v/@trynabd/web.svg)](https://www.npmjs.com/package/@trynabd/web)
[![CI](https://github.com/arayyamedia/nabd-web/actions/workflows/ci.yml/badge.svg)](https://github.com/arayyamedia/nabd-web/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Web push notifications from **[Nabd](https://trynabd.com)** (نبض): subscribe a browser, link it to your signed-in user, tags, language, and «delivered» / «opened» receipts.

Works in Chrome, Edge, Firefox, Opera, Samsung Internet and Safari 16.4+ (on iPhone: for a site added to the Home Screen). No cookies; nothing else is loaded.

## Your first push in 5 minutes

1. Sign up at [trynabd.com](https://trynabd.com), press **New app**, and copy the **App ID**.
2. Install the SDK, add the service worker and call `init` (sections 1 to 3 below). Open your site, press your «allow notifications» button and accept.
3. Create a REST API key in the dashboard (**API keys**), then send:

```bash
curl -X POST https://push.trynabd.com/v1/apps/YOUR-APP-ID/messages \
  -H "Authorization: Key nbk_YOUR_KEY" -H "content-type: application/json" \
  -d '{"target":{"all":true},"title":{"en":"Hello"},"body":{"en":"My first push from Nabd"}}'
```

The dashboard's **Messages** page shows it sent, delivered and opened. A ready page to try it is in [`example/`](example/).

## 1. Install

```bash
npm install @trynabd/web
```

Or without a build step:

```html
<script src="https://push.trynabd.com/sdk/web/v1/nabd.js"></script>
```

## 2. The service worker (once per site)

Your site serves one file at its root, `/nabd-sw.js`. Either copy `node_modules/@trynabd/web/dist/sw.js` there, or make it this one line:

```js
importScripts('https://push.trynabd.com/sdk/web/v1/sw.js')
```

A site that already has a service worker adds that same line to it and passes its path to `init`.

## 3. Use it

```js
import Nabd from '@trynabd/web'

Nabd.init({ appId: 'YOUR-APP-ID' })          // on every page load

button.onclick = () => Nabd.subscribe()       // ask from a click (Safari and Firefox require it)

// after sign-in (the identity token comes from YOUR server)
await Nabd.login(user.id, user.nabdIdentityToken)
await Nabd.setTags({ city: 'kw', premium: '1' })   // null removes a tag
await Nabd.setLanguage('ar')

// on sign-out
await Nabd.logout()
```

| Call | What it does |
|---|---|
| `init({ appId, serviceWorker?, scope?, lang?, api? })` | Starts Nabd on the page and keeps a subscribed browser in step. |
| `isSupported()` | This browser can receive web push. |
| `permission()` | `granted`, `denied`, `default` or `unsupported`. |
| `subscribe()` | Asks for permission and subscribes. Resolves `true` when subscribed. |
| `unsubscribe()` | Stops pushes to this browser. |
| `login(externalId, identityToken?)` / `logout()` | Links the browser to your user, or unlinks it. |
| `setTags(tags)` | Sets or removes tags for segments. |
| `setLanguage('ar' \| 'en')` | Language of the pushes this browser gets. |

With server-side rendering, call these in the browser only (for example inside `useEffect`).

## Links

- Website and dashboard: https://trynabd.com
- Web push guide: https://trynabd.com/docs/web
- API reference and identity tokens: https://trynabd.com/docs/api-reference
- Changes: [CHANGELOG](CHANGELOG.md)
- Security reports: [SECURITY.md](SECURITY.md)
- Licence: MIT
