/**
 * Shrinks big phone photos before upload (faster for friends, kinder to free storage).
 * GIFs are left alone so they stay animated.
 */
export async function prepareImage(file, { maxSide = 1800, keepType = false } = {}) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  if (file.type === 'image/gif' || (keepType && allowed.includes(file.type))) return file
  let bitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`“${file.name}” can’t be read here. iPhone HEIC photos need saving as JPG first.`)
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && allowed.includes(file.type) && file.size < 1.5e6) return file
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // transparent PNGs would otherwise turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.86))
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}
