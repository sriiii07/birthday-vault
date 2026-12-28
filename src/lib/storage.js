import { supabase } from './supabase.js'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024   // 5 MB raw limit
const MAX_AUDIO_BYTES = 10 * 1024 * 1024  // 10 MB audio limit
const MAX_IMAGE_DIM = 1200                // Max width or height in px

function compressImage(file) {
  return new Promise((resolve) => {
    // Keep PNG transparency and animated GIFs untouched
    if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/png') {
      return resolve(file)
    }

    const img = new Image()
    const objectUrl = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      let { width, height } = img

      if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
        if (width > height) {
          height = Math.round((height * MAX_IMAGE_DIM) / width)
          width = MAX_IMAGE_DIM
        } else {
          width = Math.round((width * MAX_IMAGE_DIM) / height)
          height = MAX_IMAGE_DIM
        }
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file)
          const cleanName = file.name.replace(/\.[^.]+$/, '.jpg')
          resolve(new File([blob], cleanName, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.8
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }

    img.src = objectUrl
  })
}

export async function uploadFile(bucket, file, folder = '') {
  if (!file) throw new Error('No file selected.')

  const isAudio = file.type.startsWith('audio/')
  const isImage = file.type.startsWith('image/')

  if (isAudio && file.size > MAX_AUDIO_BYTES) {
    throw new Error('Audio file is too large (max 10 MB).')
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image is too large (max 5 MB).')
  }

  const finalFile = isImage ? await compressImage(file) : file
  const ext = finalFile.name.split('.').pop()?.toLowerCase() || 'bin'
  const path = `${folder ? `${folder}/` : ''}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage.from(bucket).upload(path, finalFile, {
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

export async function removeFiles(bucket, urls = []) {
  const marker = `/storage/v1/object/public/${bucket}/`
  const paths = urls
    .map((u) => (typeof u === 'string' && u.includes(marker) ? u.split(marker)[1] : null))
    .filter(Boolean)

  if (!paths.length) return
  const { error } = await supabase.storage.from(bucket).remove(paths)
  if (error) throw error
}