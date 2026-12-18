/*
 * نبض (Nabd) browser SDK v1 — https://push.trynabd.com/sdk/web/v1/nabd.js
 * Chrome, Edge, Firefox, Opera, Samsung Internet, Safari 16.4+ (on iPhone: only for a site added to the Home Screen).
 *
 *   <script src="https://push.trynabd.com/sdk/web/v1/nabd.js"></script>
 *   <script>Nabd.init({ appId: 'YOUR-APP-ID' })</script>
 *   button.onclick = () => Nabd.subscribe()          // ask from a click (Safari and Firefox require it)
 *
 * The site also serves ONE file at its root, /nabd-sw.js, containing a single line:
 *   importScripts('https://push.trynabd.com/sdk/web/v1/sw.js')
 *
 * Nothing here uses cookies. The browser's credential (device id + secret) lives in localStorage of the site.
 */
'use strict'
var Nabd = (function () {
  'use strict'
  var VERSION = 1
  var cfg = null
  var ready = null
  var queue = Promise.resolve()

  function key(k) {
    return 'nabd:' + cfg.appId + ':' + k
  }
  function get(k) {
    try {
      return localStorage.getItem(key(k))
    } catch (e) {
      return null
    }
  }
  function put(k, v) {
    try {
      if (v === null || v === undefined) localStorage.removeItem(key(k))
      else localStorage.setItem(key(k), v)
    } catch (e) {}
  }
  function serial(fn) {
    var p = queue.then(fn, fn)
    queue = p.catch(function () {})
    return p
  }
  function need() {
    if (!cfg) throw new Error('Call Nabd.init({ appId }) first.')
  }

  function call(method, path, body, auth) {
    var h = { 'content-type': 'application/json' }
    if (auth) h.authorization = auth
    return fetch(cfg.api + path, {
      method: method,
      headers: h,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      cache: 'no-store',
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null
        try {
          j = t ? JSON.parse(t) : null
        } catch (e) {}
        if (!r.ok) {
          var err = new Error((j && j.error && j.error.message) || 'Nabd ' + r.status)
          err.status = r.status
          err.code = j && j.error && j.error.code
          throw err
        }
        return j
      })
    })
  }

  function cred() {
    var c = get('device')
    if (!c) return null
    try {
      var o = JSON.parse(c)
      return { id: o.id, auth: 'Device ' + o.id + '.' + o.secret }
    } catch (e) {
      return null
    }
  }

  function b64uToBytes(s) {
    var p = '='.repeat((4 - (s.length % 4)) % 4)
    var raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'))
    var out = new Uint8Array(raw.length)
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
    return out
  }
  function bytesToB64u(buf) {
    var b = new Uint8Array(buf)
    var s = ''
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i])
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }

  function supported() {
    return (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    )
  }

  function webConfig() {
    var c = get('web')
    if (c) {
      try {
        var o = JSON.parse(c)
        if (Date.now() - o.at < 6 * 3600 * 1000) return Promise.resolve(o)
      } catch (e) {}
    }
    return call('GET', '/v1/sdk/apps/' + cfg.appId + '/web').then(function (r) {
      var o = { key: r.vapid_public_key, at: Date.now() }
      put('web', JSON.stringify(o))
      return o
    })
  }

  function registration() {
    return navigator.serviceWorker.register(cfg.serviceWorker, { scope: cfg.scope }).then(function () {
      return navigator.serviceWorker.ready
    })
  }

  function browserName() {
    var ua = navigator.userAgent
    var m = ua.match(/(Edg|OPR|SamsungBrowser|Firefox|Chrome|Version)\/[\d]+/)
    if (!m) return null
    var name = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', Version: 'Safari' }[m[1]] || m[1]
    return (name + ' ' + m[0].split('/')[1] + (/Mobile|Android|iPhone|iPad/.test(ua) ? ' mobile' : '')).slice(0, 64)
  }

  function langNow() {
    if (cfg.lang) return cfg.lang
    var l = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase()
    return l === 'ar' ? 'ar' : 'en'
  }

  /** Sends this browser's subscription to Nabd (new or changed); keeps the credential. */
  function register(sub) {
    var c = cred()
    var tz = null
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch (e) {}
    var body = {
      app_id: cfg.appId,
      platform: 'web',
      token: sub.toJSON(),
      permission: 'granted',
      lang: langNow(),
      timezone: tz,
      sdk_version: VERSION,
      model: browserName(),
    }
    return call('POST', '/v1/sdk/devices', body, c ? c.auth : null).then(function (r) {
      if (r.device_secret) {
        put('device', JSON.stringify({ id: r.device_id, secret: r.device_secret }))
        // a new credential drops the old login on Nabd: send it again
        var ext = get('external_id')
        if (ext) put('pending_login', ext)
      }
      put('endpoint', sub.endpoint)
      put('seen', String(Date.now()))
      return flush()
    })
  }

  /** Login / tags waiting for a subscription (or for Nabd to answer). */
  function flush() {
    var c = cred()
    if (!c) return Promise.resolve()
    var p = Promise.resolve()
    var lo = get('pending_logout')
    if (lo) {
      p = p.then(function () {
        return call('POST', '/v1/sdk/apps/' + cfg.appId + '/devices/' + c.id + '/logout', {}, c.auth).then(function () {
          put('pending_logout', null)
        })
      })
    }
    var li = get('pending_login')
    if (li) {
      p = p.then(function () {
        return call(
          'POST',
          '/v1/sdk/apps/' + cfg.appId + '/devices/' + c.id + '/login',
          { external_id: li, identity_token: get('identity_token') || undefined },
          c.auth
        ).then(function () {
          put('pending_login', null)
        })
      })
    }
    var tg = get('pending_tags')
    if (tg) {
      p = p.then(function () {
        return call('PATCH', '/v1/sdk/apps/' + cfg.appId + '/devices/' + c.id, { tags: JSON.parse(tg) }, c.auth).then(function () {
          put('pending_tags', null)
        })
      })
    }
    return p
  }

  /** On every page load: a browser that is subscribed stays in step (new endpoint, rotated key, once a day). */
  function sync() {
    if (!supported() || Notification.permission !== 'granted') return Promise.resolve(false)
    return Promise.all([webConfig(), registration()]).then(function (r) {
      var key = r[0].key
      var reg = r[1]
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub && sub.options && sub.options.applicationServerKey) {
          if (bytesToB64u(sub.options.applicationServerKey) !== key)
            return sub.unsubscribe().then(function () {
              return subscribeWith(reg, key)
            })
        }
        if (!sub) return subscribeWith(reg, key)
        var stale = Date.now() - Number(get('seen') || 0) > 24 * 3600 * 1000
        if (sub.endpoint !== get('endpoint') || stale || !cred()) return register(sub).then(function () { return true })
        return flush().then(function () { return true })
      })
    })
  }

  function subscribeWith(reg, key) {
    return reg.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key) })
      .then(function (sub) {
        return register(sub).then(function () {
          return true
        })
      })
  }

  var Nabd = {
    version: VERSION,

    /** init({ appId, serviceWorker = '/nabd-sw.js', scope = '/', lang, api = 'https://push.trynabd.com' }) */
    init: function (o) {
      if (!o || !o.appId) throw new Error('Nabd.init needs { appId }.')
      cfg = {
        appId: o.appId,
        serviceWorker: o.serviceWorker || '/nabd-sw.js',
        scope: o.scope || '/',
        lang: o.lang || null,
        api: (o.api || 'https://push.trynabd.com').replace(/\/+$/, ''),
      }
      ready = serial(function () {
        return sync().catch(function (e) {
          if (window.console) console.warn('[Nabd]', e && e.message)
          return false
        })
      })
      return ready
    },

    isSupported: supported,

    /** 'granted' | 'denied' | 'default' | 'unsupported' */
    permission: function () {
      return supported() ? Notification.permission : 'unsupported'
    },

    /** Asks the person (call it from a click) and subscribes this browser. Resolves true when subscribed. */
    subscribe: function () {
      need()
      if (!supported()) return Promise.resolve(false)
      // the permission prompt must start inside the click: ask first, then queue the rest
      var asked = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission()
      return Promise.resolve(asked).then(function (p) {
        if (p !== 'granted') return false
        return serial(sync)
      })
    },

    /** Stops pushes to this browser (the subscription is removed here and on Nabd). */
    unsubscribe: function () {
      need()
      return serial(function () {
        if (!supported()) return false
        return registration()
          .then(function (reg) {
            return reg.pushManager.getSubscription()
          })
          .then(function (sub) {
            var c = cred()
            var p = sub ? sub.unsubscribe() : Promise.resolve()
            return p.then(function () {
              if (c) return call('PATCH', '/v1/sdk/apps/' + cfg.appId + '/devices/' + c.id, { push_enabled: false }, c.auth)
            })
          })
          .then(function () {
            put('endpoint', null)
            return true
          })
      })
    },

    /** Links this browser to your user id (identityToken from your server when identity verification is on). */
    login: function (externalId, identityToken) {
      need()
      put('external_id', externalId)
      put('identity_token', identityToken || null)
      put('pending_login', externalId)
      put('pending_logout', null)
      return serial(flush)
    },

    logout: function () {
      need()
      put('external_id', null)
      put('identity_token', null)
      put('pending_login', null)
      put('pending_tags', null)
      if (cred()) put('pending_logout', '1')
      return serial(flush)
    },

    /** { key: 'value' } sets, { key: null } removes. */
    setTags: function (tags) {
      need()
      var cur = {}
      try {
        cur = JSON.parse(get('pending_tags') || '{}')
      } catch (e) {}
      for (var k in tags) if (Object.prototype.hasOwnProperty.call(tags, k)) cur[k] = tags[k]
      put('pending_tags', JSON.stringify(cur))
      return serial(flush)
    },

    setLanguage: function (lang) {
      need()
      cfg.lang = lang === 'ar' ? 'ar' : 'en'
      var c = cred()
      if (!c) return Promise.resolve()
      return serial(function () {
        return call('PATCH', '/v1/sdk/apps/' + cfg.appId + '/devices/' + c.id, { lang: cfg.lang }, c.auth)
      })
    },
  }

  return Nabd
})()
module.exports = Nabd
module.exports.Nabd = Nabd
module.exports.default = Nabd
