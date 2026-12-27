export function pulseContact() {
  if (typeof navigator.vibrate === 'function') navigator.vibrate(16)
}
