import { useEffect, useRef, useState } from 'react'
import type { DisplaySettings } from '../../services/displaySettings'
import { getDisplayMusic } from '../../services/displayMusic'

export function DisplayBackgroundMusic({ eventId, settings }: { eventId: string; settings: DisplaySettings }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [source, setSource] = useState('')
  const [needsGesture, setNeedsGesture] = useState(false)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    setSource('')
    setNeedsGesture(false)
    setLoadError(false)
    if (!settings.backgroundMusicEnabled || !settings.backgroundMusicName) return

    void getDisplayMusic(eventId).then((blob) => {
      if (!active) return
      if (!blob) {
        setLoadError(true)
        return
      }
      objectUrl = URL.createObjectURL(blob)
      setSource(objectUrl)
    }).catch(() => {
      if (active) setLoadError(true)
    })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [eventId, settings.backgroundMusicEnabled, settings.backgroundMusicName])

  useEffect(() => {
    if (!source || !audioRef.current) return
    void audioRef.current.play().then(() => setNeedsGesture(false)).catch(() => setNeedsGesture(true))
  }, [source])

  if (!settings.backgroundMusicEnabled || !settings.backgroundMusicName) return null

  async function togglePlayback() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      try {
        await audio.play()
        setNeedsGesture(false)
      } catch {
        setNeedsGesture(true)
      }
    } else {
      audio.pause()
      setNeedsGesture(true)
    }
  }

  return <>
    {source && <audio ref={audioRef} src={source} loop preload="auto" />}
    {(needsGesture || loadError) && <button className="display-music-control" type="button" onClick={() => void togglePlayback()} disabled={loadError}>
      {loadError ? 'Không tải được nhạc nền' : '▶ Bật nhạc nền'}
    </button>}
  </>
}
