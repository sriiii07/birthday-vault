/** Turns a Spotify share link or URI into an embed URL, or null if it isn't one. */
export function spotifyEmbedUrl(input) {
  if (!input) return null
  const text = input.trim()
  let m = text.match(/^spotify:(track|playlist|album):([A-Za-z0-9]+)$/)
  if (!m) {
    try {
      const u = new URL(text)
      if (u.hostname !== 'open.spotify.com') return null
      // handles /intl-xx/ and /embed/ prefixes
      m = u.pathname.match(/\/(track|playlist|album)\/([A-Za-z0-9]+)/)
    } catch {
      return null
    }
  }
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null
}
