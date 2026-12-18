/*
 * نبض (Nabd) service worker v1 — imported by the site's own /nabd-sw.js:
 *   importScripts('https://push.trynabd.com/sdk/web/v1/sw.js')
 * Shows each push, reports "delivered" and "opened" to Nabd, and opens the push's link on a click.
 * A site that has its own service worker adds that same importScripts line to it instead.
 */
;(function () {
  'use strict'
  var API = (self.NABD_API || 'https://push.trynabd.com').replace(/\/+$/, '')

  function receipt(n, e) {
    if (!n || !n.r || !n.a) return Promise.resolve()
    return fetch(API + '/v1/sdk/receipts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ app_id: n.a, items: [{ r: n.r, e: e }] }),
      credentials: 'omit',
      keepalive: true,
    }).catch(function () {})
  }

  self.addEventListener('push', function (event) {
    var n = null
    try {
      n = event.data ? event.data.json().nabd : null
    } catch (e) {}
    if (!n) return // not ours: another library on the same worker handles it
    var opts = {
      body: n.bd || '',
      data: { nabd: n },
      dir: n.l === 'ar' ? 'rtl' : 'auto',
      lang: n.l || '',
    }
    if (n.ic) {
      opts.icon = n.ic
      opts.badge = n.ic
    }
    if (n.i) opts.image = n.i
    if (n.c) {
      opts.tag = n.c
      opts.renotify = true
    }
    if (n.b && n.b.length)
      opts.actions = n.b.slice(0, 2).map(function (b) {
        return { action: b.id, title: b.t }
      })
    var title = n.t || n.st || ''
    if (n.st && n.t) opts.body = n.st + '\n' + opts.body
    event.waitUntil(Promise.all([self.registration.showNotification(title, opts), receipt(n, 'delivered')]))
  })

  self.addEventListener('notificationclick', function (event) {
    var n = event.notification.data && event.notification.data.nabd
    if (!n) return
    event.notification.close()
    var url = n.u || '/'
    if (event.action && n.b) {
      for (var i = 0; i < n.b.length; i++) if (n.b[i].id === event.action && n.b[i].u) url = n.b[i].u
    }
    var target = new URL(url, self.location.origin).href
    event.waitUntil(
      Promise.all([
        receipt(n, 'opened'),
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
          for (var j = 0; j < list.length; j++) {
            if (list[j].url === target && 'focus' in list[j]) return list[j].focus()
          }
          return self.clients.openWindow ? self.clients.openWindow(target) : null
        }),
      ])
    )
  })
})()
