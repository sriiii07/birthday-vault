import { supabase } from './supabase.js'

/** Uploads under a random, unguessable name and returns the public URL. */
export async function uploadFile(bucket, file, folder = '') {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${folder ? folder + '/' : ''}${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type || undefined,
  })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/** Deletes the storage objects behind public URLs. Returns false if any could not be removed. */
export async function removeFiles(bucket, urls) {
  const marker = `/object/public/${bucket}/`
  const paths = urls
    .filter((u) => u && u.includes(marker))
    .map((u) => decodeURIComponent(u.split(marker)[1].split('?')[0]))
  if (!paths.length) return true
  const { error } = await supabase.storage.from(bucket).remove(paths)
  return !error
}
