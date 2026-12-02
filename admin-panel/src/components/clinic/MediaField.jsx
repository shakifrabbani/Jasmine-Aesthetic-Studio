import { useEffect, useState } from 'react'
import { Film, ImagePlus } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Biggest video the API takes (GalleryItem::MAX_VIDEO_KB). */
export const MAX_VIDEO_MB = 100
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']

/**
 * A still from a video, drawn here in the browser: its tile on the website
 * before it plays. Taken a second in (the first frame is often black), as a
 * JPEG, never wider than 1280px. Null if the browser cannot read the video.
 */
async function videoStill(file) {
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = url
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve
      video.onerror = () => reject(new Error('unreadable'))
      setTimeout(() => reject(new Error('timeout')), 15000)
    })
    video.currentTime = Math.min(1, (video.duration || 2) / 2)
    await new Promise((resolve) => {
      video.onseeked = resolve
      setTimeout(resolve, 5000)
    })
    const scale = Math.min(1, 1280 / (video.videoWidth || 1280))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round((video.videoWidth || 1280) * scale)
    canvas.height = Math.round((video.videoHeight || 720) * scale)
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    return blob ? new File([blob], `${file.name.replace(/\.[^.]+$/, '')}-still.jpg`, { type: 'image/jpeg' }) : null
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * A photo or a video for the website gallery. The value is
 * `{ file, poster }`: for a video, `poster` is a still taken from it here, so
 * the website shows a picture before it plays. Checks the size before
 * anything is sent, since a video can be large.
 */
export function MediaField({ field, value, current, onChange, error }) {
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const file = value?.file ?? null
  const isVideo = file ? VIDEO_TYPES.includes(file.type) : current?.kind === 'video'

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const choose = async (chosen) => {
    setProblem(null)
    if (!chosen) return onChange(null)
    const video = VIDEO_TYPES.includes(chosen.type)
    if (!video && !['image/jpeg', 'image/png', 'image/webp'].includes(chosen.type)) {
      return setProblem('Choose a photo (JPG, PNG, WebP) or a video (MP4, WebM, MOV).')
    }
    if (video && chosen.size > MAX_VIDEO_MB * 1024 * 1024) {
      return setProblem(`This video is ${Math.round(chosen.size / 1024 / 1024)} MB. Videos can be up to ${MAX_VIDEO_MB} MB: trim it, or send it from the phone in a lower quality.`)
    }
    if (!video && chosen.size > 8 * 1024 * 1024) return setProblem('Photos can be up to 8 MB.')
    if (!video) return onChange({ file: chosen, poster: null })
    setBusy(true)
    const poster = await videoStill(chosen)
    setBusy(false)
    onChange({ file: chosen, poster })
  }

  const shownUrl = preview ?? (isVideo ? current?.media_url : current?.media_url)
  const posterUrl = value?.poster ? null : current?.poster_url

  return (
    <div>
      <p className="mb-1 text-sm font-medium text-gray-700">{field.label}{field.requiredOnCreate && !current ? ' *' : ''}</p>
      <label className={cn('flex cursor-pointer items-center gap-4 rounded-lg border border-dashed p-3 hover:border-primary/50', error || problem ? 'border-red-400' : 'border-gray-300')}>
        <span className="flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-tint text-primary">
          {shownUrl ? (
            isVideo ? (
              <video src={shownUrl} poster={posterUrl ?? undefined} muted playsInline preload="metadata" className="h-full w-full object-cover" />
            ) : (
              <img src={shownUrl} alt="" className="h-full w-full object-cover" />
            )
          ) : isVideo ? <Film size={24} /> : <ImagePlus size={24} />}
        </span>
        <span className="min-w-0 text-sm text-gray-600">
          <span className="block truncate font-medium text-gray-800">
            {busy ? 'Reading the video…' : file ? file.name : current ? 'Choose another photo or video to replace it' : 'Choose a photo or a video'}
          </span>
          {file && <span className="block text-xs text-gray-500">{isVideo ? 'Video' : 'Photo'} · {(file.size / 1024 / 1024).toFixed(1)} MB{isVideo && value?.poster ? ' · cover picture taken from the video' : ''}</span>}
          <span className="mt-1 block text-xs text-gray-500">Photos: JPG, PNG, WebP up to 8 MB. Videos: MP4, WebM or MOV up to {MAX_VIDEO_MB} MB.</span>
        </span>
        <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" className="sr-only" disabled={busy} onChange={(e) => choose(e.target.files?.[0] ?? null)} />
      </label>
      {(problem || error) && <p className="mt-1 text-xs text-red-600">{problem ?? error}</p>}
    </div>
  )
}
