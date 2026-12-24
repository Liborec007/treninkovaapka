// Most mezi webem a appkou pro Android a iPhone. Na webu je prázdný, v appce ho při startu naplní mobile/src/main.jsx.
let bridge = null
export const setNative = (b) => {
  bridge = b
}
export const native = () => bridge

// Appka v telefonu nemá vlastní server, volá ten na webu
export const SITE = process.env.NEXT_PUBLIC_SITE || ''

export const canBuzz = () => !!(bridge || (typeof navigator !== 'undefined' && navigator.vibrate))
export const buzz = (kind) => (bridge ? bridge.buzz(kind) : navigator.vibrate?.(kind === 'end' ? [200, 100, 200] : 30))
