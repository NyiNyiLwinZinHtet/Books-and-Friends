function hashString(input: string): number {
  // Simple deterministic hash for stable avatar colors.
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i)
    hash |= 0 // Convert to 32bit integer
  }
  return Math.abs(hash)
}

function pick<T>(arr: T[], index: number): T {
  return arr[index % arr.length]!
}

export function getAvatarFallbackDataUrl(seed: string, size = 256): string {
  const safeSeed = seed || 'reader'
  const h = hashString(safeSeed)
  const initials = safeSeed.trim().slice(0, 1).toUpperCase() || 'M'

  const gradients: Array<[string, string]> = [
    ['#0d9488', '#14b8a6'],
    ['#2563eb', '#22c55e'],
    ['#7c3aed', '#f97316'],
    ['#db2777', '#f59e0b'],
    ['#0891b2', '#a78bfa'],
    ['#16a34a', '#06b6d4'],
  ]
  const [c1, c2] = pick(gradients, h)

  const bgX = 35 + (h % 30)
  const bgY = 30 + ((h >> 3) % 30)

  // SVG as data URL so we don't need to ship image files.
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256" role="img" aria-label="Avatar">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="rg" cx="${bgX / 256}" cy="${bgY / 256}" r="0.9">
      <stop offset="0" stop-color="white" stop-opacity="0.35"/>
      <stop offset="1" stop-color="white" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="256" height="256" rx="80" fill="url(#g)"/>
  <rect width="256" height="256" rx="80" fill="url(#rg)"/>
  <circle cx="128" cy="116" r="46" fill="rgba(255,255,255,0.18)"/>
  <path d="M60 224c10-44 42-72 68-72s58 28 68 72" fill="rgba(255,255,255,0.22)"/>
  <text x="128" y="146" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="86" font-weight="800" fill="rgba(255,255,255,0.95)">${initials}</text>
</svg>
  `.trim()

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

