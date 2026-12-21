import { useRef, useState } from 'react'
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { spotifyEmbedUrl } from '../utils/musicUtils.js'

const clock = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

function Cassette({ src }) {
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [failed, setFailed] = useState(false)

  const toggle = () => (audio.current.paused ? audio.current.play().catch(() => setFailed(true)) : audio.current.pause())

  return (
    <div className="card mx-auto flex max-w-sm items-center gap-3 bg-lavender/40 p-3">
      <audio
        ref={audio} src={src} preload="metadata" muted={muted}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setLength(e.target.duration)}
        onError={() => setFailed(true)}
      />
      <div aria-hidden className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ink ${playing ? 'animate-spin [animation-duration:3s]' : ''}`}>
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blush text-xs">♪</div>
      </div>
      <button className="icon-btn" onClick={toggle} aria-label={playing ? 'Pause song' : 'Play song'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      <div className="min-w-0 flex-1">
        {failed ? <p className="text-sm font-bold">This song couldn’t play.</p> : (
          <>
            <input type="range" className="w-full accent-terracotta" min="0" max={length || 0} step="0.1" value={time} aria-label="Song progress"
              onChange={(e) => { audio.current.currentTime = Number(e.target.value); setTime(Number(e.target.value)) }} />
            <p className="text-xs font-bold tabular-nums">{clock(time)} / {clock(length)}</p>
          </>
        )}
      </div>
      <button className="icon-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
    </div>
  )
}

export default function MusicPlayer({ type, url }) {
  if (!url) return null
  if (type === 'audio') return <div className="my-8"><Cassette src={url} /></div>
  const embed = type === 'spotify' ? spotifyEmbedUrl(url) : null
  if (!embed) return null
  return (
    <iframe title="A song for you" src={embed} className="my-8 w-full rounded-xl" height={embed.includes('/track/') ? 152 : 352}
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
  )
}
