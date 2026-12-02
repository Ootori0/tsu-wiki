// ログイン後に戻る先: 同じサイトの中のパスだけを許す(//example.com などの外部への移動を防ぐ)
export function safeRedirect(value: unknown, fallback = '/') {
  const s = Array.isArray(value) ? value[0] : value
  if (typeof s !== 'string' || !s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\')) return fallback
  if (s.startsWith('/login')) return fallback
  return s
}
