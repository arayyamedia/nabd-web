/** Options for Nabd.init. */
interface NabdInitOptions {
  /** Your Nabd app id (dashboard → App settings). */
  appId: string
  /** Path of the service worker file on your site. Default '/nabd-sw.js'. */
  serviceWorker?: string
  /** Service worker scope. Default '/'. */
  scope?: string
  /** 'ar' or 'en'. Default: the page's lang, then the browser's language. */
  lang?: 'ar' | 'en'
  /** Nabd API address. Default 'https://push.trynabd.com'. */
  api?: string
}

/** An error from the Nabd API. */
interface NabdError extends Error {
  status?: number
  code?: string
}

interface NabdWeb {
  /** Version of the browser protocol this SDK speaks. */
  readonly version: number
  /** Starts Nabd on this page and keeps an already subscribed browser in step. Resolves true when subscribed. */
  init(options: NabdInitOptions): Promise<boolean>
  /** This browser can receive web push. */
  isSupported(): boolean
  /** The notification permission, or 'unsupported'. */
  permission(): NotificationPermission | 'unsupported'
  /** Asks for permission (call it from a click) and subscribes. Resolves true when subscribed. */
  subscribe(): Promise<boolean>
  /** Stops pushes to this browser, here and on Nabd. */
  unsubscribe(): Promise<boolean>
  /** Links this browser to your user id. Pass the identity token from your server when identity verification is on. */
  login(externalId: string, identityToken?: string): Promise<void>
  /** Unlinks this browser from the user. */
  logout(): Promise<void>
  /** { key: 'value' } sets a tag, { key: null } removes it. */
  setTags(tags: Record<string, string | null>): Promise<void>
  /** Language of the pushes this browser gets. */
  setLanguage(lang: 'ar' | 'en'): Promise<void>
}

declare const Nabd: NabdWeb & { readonly Nabd: NabdWeb; readonly default: NabdWeb }
declare namespace Nabd {
  export type { NabdInitOptions, NabdError, NabdWeb }
}
export = Nabd
