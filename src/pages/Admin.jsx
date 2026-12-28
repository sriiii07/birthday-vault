import { useEffect, useState } from 'react'
import { supabase, run } from '../lib/supabase.js'
import { uploadFile, removeFiles } from '../lib/storage.js'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const EMPTY_FORM = {
  id: null,
  name: '',
  birth_year: '',
  birth_month: 1,
  birth_day: 1,
  secret_question: '',
  secret_answer: '',
  hint: '',
  letter_message: '',
  song_type: 'none',
  song_url: '',
  is_published: true,
  force_unlock: false,
}

function makeSlug(email = '') {
  const base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vault'
  const rand = Math.random().toString(36).slice(2, 6)
  return `${base}-${rand}`
}

export default function Admin() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState('password') // 'password' | 'magic'
  const [authError, setAuthError] = useState('')
  const [authMsg, setAuthMsg] = useState('')

  const [vault, setVault] = useState(null)
  const [vaultTitle, setVaultTitle] = useState('')
  const [vaultSubtitle, setVaultSubtitle] = useState('')
  const [copied, setCopied] = useState(false)

  const [tab, setTab] = useState('birthdays')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const [birthdays, setBirthdays] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [selectedBirthdayId, setSelectedBirthdayId] = useState('')
  const [photos, setPhotos] = useState([])
  const [photoCaption, setPhotoCaption] = useState('')

  const [stickers, setStickers] = useState([])
  const [stickerLabel, setStickerLabel] = useState('')
  const [stickerCategory, setStickerCategory] = useState('error_cat')

  const [replies, setReplies] = useState([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) initUserVault(session.user)
  }, [session])

  useEffect(() => {
    if (session && selectedBirthdayId) {
      loadPhotos(selectedBirthdayId)
    } else {
      setPhotos([])
    }
  }, [session, selectedBirthdayId])

  async function initUserVault(user) {
    try {
      let { data: existing, error } = await supabase
        .from('vaults')
        .select('*')
        .eq('owner_id', user.id)
        .maybeSingle()

      if (error) throw error

      if (!existing) {
        const { data: created, error: createErr } = await supabase
          .from('vaults')
          .insert({
            owner_id: user.id,
            slug: makeSlug(user.email),
            title: 'The Birthday Vault',
            subtitle: 'A little corner of the internet, saved just for your day.',
          })
          .select()
          .single()
        if (createErr) throw createErr
        existing = created
      }

      setVault(existing)
      setVaultTitle(existing.title)
      setVaultSubtitle(existing.subtitle)
      await loadAll(user.id)
    } catch (err) {
      setStatus(`Error setting up vault: ${err.message}`)
    }
  }

  async function loadAll(ownerId = session?.user?.id) {
    if (!ownerId) return
    try {
      const [bData, sData, rData] = await Promise.all([
        run(supabase.from('birthdays').select('*').eq('owner_id', ownerId).order('birth_month').order('birth_day')),
        run(supabase.from('stickers').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false })),
        run(supabase.from('replies').select('*, birthdays(name)').eq('owner_id', ownerId).order('created_at', { ascending: false })),
      ])
      setBirthdays(bData || [])
      setStickers(sData || [])
      setReplies(rData || [])
      if (!selectedBirthdayId && bData?.length) setSelectedBirthdayId(bData[0].id)
    } catch (err) {
      setStatus(`Error loading data: ${err.message}`)
    }
  }

  async function loadPhotos(birthdayId) {
    try {
      const data = await run(
        supabase.from('birthday_photos').select('*').eq('birthday_id', birthdayId).order('sort_order')
      )
      setPhotos(data || [])
    } catch (err) {
      setStatus(`Error loading photos: ${err.message}`)
    }
  }

  async function handleSaveVaultInfo(e) {
    e.preventDefault()
    if (!vault) return
    setBusy(true)
    try {
      const updated = await run(
        supabase
          .from('vaults')
          .update({ title: vaultTitle.trim() || 'The Birthday Vault', subtitle: vaultSubtitle.trim() })
          .eq('id', vault.id)
          .select()
          .single()
      )
      setVault(updated)
      setStatus('Vault settings saved!')
    } catch (err) {
      setStatus(`Could not update vault: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  function copyVaultLink() {
    if (!vault) return
    const url = `${window.location.origin}/v/${vault.slug}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleLogin(e) {
    e.preventDefault()
    setAuthError('')
    setAuthMsg('')
    setBusy(true)
    if (authMode === 'magic') {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      })
      setBusy(false)
      if (error) setAuthError(error.message)
      else setAuthMsg('Check your email for the login link!')
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setAuthError(error.message)
  }

  async function handleGoogleLogin() {
    setAuthError('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/admin` },
    })
    if (error) setAuthError(error.message)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setVault(null)
    setBirthdays([])
    setStickers([])
    setReplies([])
  }

  async function handleSaveBirthday(e) {
    e.preventDefault()
    setBusy(true)
    setStatus('')
    try {
      const savedId = await run(
        supabase.rpc('admin_upsert_birthday', {
          p_id: form.id,
          p_name: form.name.trim(),
          p_birth_month: Number(form.birth_month),
          p_birth_day: Number(form.birth_day),
          p_birth_year: form.birth_year ? Number(form.birth_year) : null,
          p_secret_question: form.secret_question.trim(),
          p_secret_answer: form.secret_answer.trim() || null,
          p_hint: form.hint.trim() || null,
          p_letter_message: form.letter_message,
          p_song_type: form.song_type,
          p_song_url: form.song_url.trim() || null,
          p_is_published: form.is_published,
          p_force_unlock: form.force_unlock,
        })
      )
      // Attach owner_id and vault_id so RLS and /v/:slug link it properly
      if (savedId && vault) {
        await supabase
          .from('birthdays')
          .update({ owner_id: session.user.id, vault_id: vault.id })
          .eq('id', savedId)
      }
      setForm(EMPTY_FORM)
      setStatus('Saved birthday ✨')
      await loadAll()
    } catch (err) {
      setStatus(`Save failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleAudioUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const url = await uploadFile('birthday-audio', file, 'songs')
      setForm((prev) => ({ ...prev, song_type: 'audio', song_url: url }))
      setStatus('Audio uploaded!')
    } catch (err) {
      setStatus(`Audio upload failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteBirthday(id) {
    if (!confirm('Delete this birthday and all its photos/replies?')) return
    setBusy(true)
    try {
      const bPhotos = await run(supabase.from('birthday_photos').select('image_url').eq('birthday_id', id))
      if (bPhotos?.length) {
        await removeFiles('birthday-photos', bPhotos.map((p) => p.image_url))
      }
      await run(supabase.from('birthdays').delete().eq('id', id))
      setStatus('Birthday deleted.')
      if (selectedBirthdayId === id) setSelectedBirthdayId('')
      await loadAll()
    } catch (err) {
      setStatus(`Delete failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleUploadPhoto(e) {
    const file = e.target.files?.[0]
    if (!file || !selectedBirthdayId) return
    setBusy(true)
    try {
      const image_url = await uploadFile('birthday-photos', file, selectedBirthdayId)
      await run(
        supabase.from('birthday_photos').insert({
          birthday_id: selectedBirthdayId,
          image_url,
          caption: photoCaption.trim(),
          sort_order: photos.length,
        })
      )
      setPhotoCaption('')
      e.target.value = ''
      setStatus('Polaroid added!')
      await loadPhotos(selectedBirthdayId)
    } catch (err) {
      setStatus(`Photo upload failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeletePhoto(photo) {
    setBusy(true)
    try {
      await removeFiles('birthday-photos', [photo.image_url])
      await run(supabase.from('birthday_photos').delete().eq('id', photo.id))
      await loadPhotos(selectedBirthdayId)
      setStatus('Photo removed.')
    } catch (err) {
      setStatus(`Remove failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleUploadSticker(e) {
    const file = e.target.files?.[0]
    if (!file || !vault) return
    setBusy(true)
    try {
      const image_url = await uploadFile('stickers', file, stickerCategory)
      await run(
        supabase.from('stickers').insert({
          image_url,
          label: stickerLabel.trim(),
          category: stickerCategory,
          owner_id: session.user.id,
          vault_id: vault.id,
        })
      )
      setStickerLabel('')
      e.target.value = ''
      setStatus('Sticker uploaded!')
      await loadAll()
    } catch (err) {
      setStatus(`Sticker upload failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteSticker(sticker) {
    setBusy(true)
    try {
      await removeFiles('stickers', [sticker.image_url])
      await run(supabase.from('stickers').delete().eq('id', sticker.id))
      setStatus('Sticker deleted.')
      await loadAll()
    } catch (err) {
      setStatus(`Delete failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function toggleReplyRead(reply) {
    await run(supabase.from('replies').update({ is_read: !reply.is_read }).eq('id', reply.id))
    await loadAll()
  }

  async function deleteReply(id) {
    if (!confirm('Delete this reply?')) return
    await run(supabase.from('replies').delete().eq('id', id))
    await loadAll()
  }

  if (authLoading) {
    return <main className="p-10 text-center font-hand text-2xl">Opening vault…</main>
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm items-center px-4">
        <div className="w-full rounded-2xl border border-amber-200/80 bg-[#fffdf9] p-6 shadow-md">
          <h1 className="text-center font-hand text-4xl text-[#3e322c]">Vault Keeper</h1>
          <p className="mt-1 text-center text-sm text-[#6d5c53]">Create or manage your Birthday Vault</p>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="mt-5 w-full rounded-lg border border-[#dfd2c0] bg-white py-2 text-sm font-semibold hover:bg-[#f7f1e8]"
          >
            Continue with Google
          </button>

          <div className="my-4 flex items-center gap-2 text-xs text-[#6d5c53]">
            <div className="h-px flex-1 bg-[#e5d9c8]" />
            <span>or</span>
            <div className="h-px flex-1 bg-[#e5d9c8]" />
          </div>

          <form onSubmit={handleLogin}>
            <label className="block text-sm font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e3d7c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d98a6c]"
            />

            {authMode === 'password' && (
              <>
                <label className="mt-3 block text-sm font-medium">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d98a6c]"
                />
              </>
            )}

            {authError && <p className="mt-3 text-sm text-rose-600">{authError}</p>}
            {authMsg && <p className="mt-3 text-sm text-emerald-700">{authMsg}</p>}

            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full rounded-lg bg-[#d98a6c] py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {busy ? 'Please wait…' : authMode === 'magic' ? 'Send Magic Link' : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => { setAuthMode(authMode === 'password' ? 'magic' : 'password'); setAuthError(''); setAuthMsg('') }}
            className="mt-3 w-full text-center text-xs underline decoration-dashed underline-offset-4 text-[#6d5c53]"
          >
            {authMode === 'password' ? 'Use email magic link instead' : 'Use password instead'}
          </button>
        </div>
      </main>
    )
  }

  const unreadCount = replies.filter((r) => !r.is_read).length
  const shareUrl = vault ? `${window.location.origin}/v/${vault.slug}` : ''

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-[#3e322c]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5d9c8] pb-4">
        <div>
          <h1 className="font-hand text-4xl">The Birthday Vault — Dashboard</h1>
          <p className="text-sm text-[#6d5c53]">Signed in as {session.user.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg border border-[#dfd2c0] bg-white px-3 py-1.5 text-sm hover:bg-[#f7f1e8]"
        >
          Sign Out
        </button>
      </header>

      {vault && (
        <section className="mt-5 rounded-2xl border border-[#e5d9c8] bg-[#fffdf9] p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6d5c53]">Your Shareable Vault Link</p>
              <p className="truncate text-sm font-medium">{shareUrl}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={copyVaultLink}
                className="rounded-lg bg-[#d98a6c] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                {copied ? 'Copied! ✨' : 'Copy Link'}
              </button>
              <a
                href={`/v/${vault.slug}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-[#dfd2c0] bg-white px-3 py-1.5 text-xs hover:bg-[#f7f1e8]"
              >
                Open Vault
              </a>
            </div>
          </div>

          <form onSubmit={handleSaveVaultInfo} className="mt-3 flex flex-wrap gap-2 text-sm">
            <input
              value={vaultTitle}
              onChange={(e) => setVaultTitle(e.target.value)}
              placeholder="Vault Title"
              className="rounded-lg border border-[#e3d7c8] bg-white px-3 py-1.5"
            />
            <input
              value={vaultSubtitle}
              onChange={(e) => setVaultSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="min-w-[200px] flex-1 rounded-lg border border-[#e3d7c8] bg-white px-3 py-1.5"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-[#dfd2c0] bg-white px-3 py-1.5 text-xs font-medium hover:bg-[#f7f1e8]"
            >
              Save Title
            </button>
          </form>
        </section>
      )}

      <nav className="mt-5 flex flex-wrap gap-2">
        {[
          ['birthdays', `Birthdays (${birthdays.length})`],
          ['photos', 'Polaroids'],
          ['stickers', `Stickers (${stickers.length})`],
          ['inbox', `Inbox${unreadCount ? ` (${unreadCount} new)` : ''}`],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => { setTab(key); setStatus('') }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === key
                ? 'bg-[#d98a6c] text-white'
                : 'border border-[#dfd2c0] bg-white hover:bg-[#f7f1e8]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {status && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
          {status}
        </p>
      )}

      {/* BIRTHDAYS TAB */}
      {tab === 'birthdays' && (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <form onSubmit={handleSaveBirthday} className="rounded-2xl border border-[#e5d9c8] bg-white p-5 shadow-sm">
            <h2 className="font-hand text-3xl">{form.id ? 'Edit Birthday' : 'Add Birthday'}</h2>

            <div className="mt-3 space-y-3 text-sm">
              <div>
                <label className="font-medium">Friend’s Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-medium">Month</label>
                  <select
                    value={form.birth_month}
                    onChange={(e) => setForm({ ...form, birth_month: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                  >
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium">Day</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={form.birth_day}
                    onChange={(e) => setForm({ ...form, birth_day: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium">Year</label>
                  <input
                    type="number"
                    min="1900"
                    max="2100"
                    placeholder="2027"
                    value={form.birth_year || ''}
                    onChange={(e) => setForm({ ...form, birth_year: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium">Secret Question</label>
                <input
                  required
                  value={form.secret_question}
                  onChange={(e) => setForm({ ...form, secret_question: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                />
              </div>

              <div>
                <label className="font-medium">
                  Secret Answer {form.id && <span className="text-xs text-[#6d5c53]">(leave blank to keep current)</span>}
                </label>
                <input
                  required={!form.id}
                  value={form.secret_answer}
                  onChange={(e) => setForm({ ...form, secret_answer: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                />
              </div>

              <div>
                <label className="font-medium">Optional Hint</label>
                <input
                  value={form.hint}
                  onChange={(e) => setForm({ ...form, hint: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                />
              </div>

              <div>
                <label className="font-medium">Birthday Letter</label>
                <textarea
                  rows="5"
                  required
                  value={form.letter_message}
                  onChange={(e) => setForm({ ...form, letter_message: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                />
              </div>

              <div>
                <label className="font-medium">Music</label>
                <select
                  value={form.song_type}
                  onChange={(e) => setForm({ ...form, song_type: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                >
                  <option value="none">None</option>
                  <option value="spotify">Spotify Track / Playlist URL</option>
                  <option value="audio">Upload MP3 Audio</option>
                </select>
                {form.song_type === 'spotify' && (
                  <input
                    placeholder="https://open.spotify.com/track/..."
                    value={form.song_url}
                    onChange={(e) => setForm({ ...form, song_url: e.target.value })}
                    className="mt-2 w-full rounded-lg border border-[#e3d7c8] px-3 py-2"
                  />
                )}
                {form.song_type === 'audio' && (
                  <div className="mt-2 space-y-1">
                    <input type="file" accept="audio/*" onChange={handleAudioUpload} />
                    {form.song_url && <p className="truncate text-xs text-emerald-700">{form.song_url}</p>}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  />
                  Published on calendar
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.force_unlock}
                    onChange={(e) => setForm({ ...form, force_unlock: e.target.checked })}
                  />
                  Force unlock early
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#d98a6c] px-4 py-2 font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? 'Saving…' : form.id ? 'Update' : 'Add Birthday'}
                </button>
                {form.id && (
                  <button
                    type="button"
                    onClick={() => setForm(EMPTY_FORM)}
                    className="rounded-lg border border-[#dfd2c0] px-4 py-2"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>

          <div className="space-y-3">
            <h2 className="font-hand text-3xl">Saved Birthdays</h2>
            {birthdays.length === 0 && (
              <p className="rounded-xl border border-dashed border-[#dfd2c0] p-4 text-sm text-[#6d5c53]">
                No birthdays yet. Add your first friend on the left!
              </p>
            )}
            {birthdays.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#e5d9c8] bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold">{b.name}</p>
                  <p className="text-xs text-[#6d5c53]">
                    {MONTHS[b.birth_month - 1]} {b.birth_day}
                    {b.birth_year ? ` ${b.birth_year}` : ''} ·{' '}
                    {b.is_published ? 'Published' : 'Draft'}
                    {b.force_unlock ? ' · Force Unlocked' : ''}
                  </p>
                </div>
                <div className="flex gap-2 text-xs">
                  <button
                    onClick={() =>
                      setForm({
                        id: b.id,
                        name: b.name,
                        birth_month: b.birth_month,
                        birth_day: b.birth_day,
                        birth_year: b.birth_year || '',
                        secret_question: b.secret_question,
                        secret_answer: '',
                        hint: b.hint || '',
                        letter_message: b.letter_message,
                        song_type: b.song_type || 'none',
                        song_url: b.song_url || '',
                        is_published: b.is_published,
                        force_unlock: b.force_unlock,
                      })
                    }
                    className="rounded-md border border-[#dfd2c0] px-2.5 py-1 hover:bg-[#f7f1e8]"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteBirthday(b.id)}
                    className="rounded-md border border-rose-200 px-2.5 py-1 text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* POLAROIDS TAB */}
      {tab === 'photos' && (
        <div className="mt-6 rounded-2xl border border-[#e5d9c8] bg-white p-5 shadow-sm">
          <h2 className="font-hand text-3xl">Polaroid Gallery</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select
              value={selectedBirthdayId}
              onChange={(e) => setSelectedBirthdayId(e.target.value)}
              className="rounded-lg border border-[#e3d7c8] px-3 py-2 text-sm"
            >
              <option value="">Select a friend…</option>
              {birthdays.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input
              placeholder="Handwritten caption (optional)"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              className="flex-1 rounded-lg border border-[#e3d7c8] px-3 py-2 text-sm"
            />
            <label className="cursor-pointer rounded-lg bg-[#d98a6c] px-4 py-2 text-sm font-semibold text-white">
              Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadPhoto} disabled={!selectedBirthdayId || busy} />
            </label>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="rounded-lg border border-[#e5d9c8] bg-[#fffdf9] p-2 shadow-sm">
                <img src={p.image_url} alt={p.caption} className="aspect-square w-full rounded object-cover" />
                <p className="mt-2 text-center font-hand text-lg">{p.caption || '—'}</p>
                <button
                  onClick={() => handleDeletePhoto(p)}
                  className="mt-1 w-full rounded border border-rose-200 py-1 text-xs text-rose-600 hover:bg-rose-50"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STICKERS TAB */}
      {tab === 'stickers' && (
        <div className="mt-6 rounded-2xl border border-[#e5d9c8] bg-white p-5 shadow-sm">
          <h2 className="font-hand text-3xl">Stickers</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <input
              placeholder="Label (e.g. Grumpy Cat)"
              value={stickerLabel}
              onChange={(e) => setStickerLabel(e.target.value)}
              className="rounded-lg border border-[#e3d7c8] px-3 py-2"
            />
            <select
              value={stickerCategory}
              onChange={(e) => setStickerCategory(e.target.value)}
              className="rounded-lg border border-[#e3d7c8] px-3 py-2"
            >
              <option value="error_cat">Wrong Answer / Cat Sticker</option>
              <option value="letter_decor">Letter Decoration Sticker</option>
            </select>
            <label className="cursor-pointer rounded-lg bg-[#d98a6c] px-4 py-2 font-semibold text-white">
              Upload Sticker
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadSticker} disabled={busy} />
            </label>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
            {stickers.map((s) => (
              <div key={s.id} className="rounded-lg border border-[#e5d9c8] bg-[#fffdf9] p-2 text-center shadow-sm">
                <img src={s.image_url} alt={s.label} className="mx-auto h-20 w-20 object-contain" />
                <p className="mt-1 truncate text-xs font-medium">{s.label || 'Untitled'}</p>
                <p className="text-[11px] text-[#6d5c53]">{s.category === 'error_cat' ? 'Error Cat' : 'Letter Decor'}</p>
                <button
                  onClick={() => handleDeleteSticker(s)}
                  className="mt-1 w-full rounded border border-rose-200 py-0.5 text-xs text-rose-600 hover:bg-rose-50"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INBOX TAB */}
      {tab === 'inbox' && (
        <div className="mt-6 space-y-3">
          <h2 className="font-hand text-3xl">Private Inbox</h2>
          {replies.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#dfd2c0] bg-white p-4 text-sm text-[#6d5c53]">
              No private messages yet.
            </p>
          )}
          {replies.map((r) => (
            <div
              key={r.id}
              className={`rounded-xl border p-4 shadow-sm ${
                r.is_read ? 'border-[#e5d9c8] bg-white' : 'border-[#d98a6c] bg-amber-50/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {r.sender_name}{' '}
                  <span className="text-xs font-normal text-[#6d5c53]">
                    (on {r.birthdays?.name || 'Unknown'}’s letter · {new Date(r.created_at).toLocaleString()})
                  </span>
                </p>
                <div className="flex gap-2 text-xs">
                  <button
                    onClick={() => toggleReplyRead(r)}
                    className="rounded border border-[#dfd2c0] bg-white px-2.5 py-1 hover:bg-[#f7f1e8]"
                  >
                    {r.is_read ? 'Mark Unread' : 'Mark Read'}
                  </button>
                  <button
                    onClick={() => deleteReply(r.id)}
                    className="rounded border border-rose-200 bg-white px-2.5 py-1 text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{r.message}</p>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}