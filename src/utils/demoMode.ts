const demoStoragePrefix = 're-talk:demo:v1:'
const demoSessionKey = 're-talk:demo-mode:active'

let memoryDemoMode = false

export function isDemoMode() {
  try {
    memoryDemoMode = window.sessionStorage.getItem(demoSessionKey) === 'true'
  } catch {
    // Keep the in-memory state when session storage is unavailable.
  }
  return memoryDemoMode
}

export function scopedStorageKey(key: string) {
  return isDemoMode() ? `${demoStoragePrefix}${key}` : key
}

export function demoStorageKey(key: string) {
  return `${demoStoragePrefix}${key}`
}

export function startDemoMode() {
  try {
    window.sessionStorage.setItem(demoSessionKey, 'true')
    memoryDemoMode = true
    return null
  } catch {
    return '시연 모드를 시작하지 못했어요. 브라우저 세션 저장소를 확인해 주세요.'
  }
}

export function endDemoMode() {
  try {
    window.sessionStorage.removeItem(demoSessionKey)
    memoryDemoMode = false
    return null
  } catch {
    return '시연 모드를 종료하지 못했어요. 브라우저 세션 저장소를 확인해 주세요.'
  }
}
