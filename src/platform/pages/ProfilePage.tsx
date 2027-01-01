import { useEffect, useState } from 'react'
import { ArrowLeft, KeyRound, LogOut, Mail, Save, Trash2, User } from 'lucide-react'
import { findGame } from '../../games/registry'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'
import { avatarColors, PlayerDetails } from '../components/lobby/PlayerDetails'
import { PlayerAvatar } from '../components/lobby/PlayerAvatar'
import { DEFAULT_AVATAR_ID } from '../lib/avatars'
import type { AvatarId } from '../lib/avatars'
import {
  deleteOwnProfileData,
  fetchOwnProfile,
  getProfileSession,
  isSchemaUnavailableError,
  requestProfileEmailCode,
  saveOwnProfile,
  signInProfileWithGoogle,
  signOutProfile,
  verifyProfileEmailCode,
} from '../lib/profileAuth'
import { deletePersonalHistoryEntry, fetchPersonalHistory } from '../lib/profileHistory'
import type { PersonalHistoryEntry } from '../lib/profileHistory'

type AuthPhase = 'loading' | 'signed-out' | 'code-sent' | 'signed-in'

export function ProfilePage() {
  const [phase, setPhase] = useState<AuthPhase>('loading')
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [alias, setAlias] = useState('')
  const [color, setColor] = useState(avatarColors[0]!.value)
  const [avatarId, setAvatarId] = useState<AvatarId>(DEFAULT_AVATAR_ID)
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false)
  const [consentGiven, setConsentGiven] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [history, setHistory] = useState<PersonalHistoryEntry[]>([])
  const [historyNote, setHistoryNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadSignedIn = async (uid: string) => {
    setUserId(uid)
    setPhase('signed-in')
    try {
      const profile = await fetchOwnProfile(uid)
      if (profile) {
        setAlias(profile.alias)
        setColor(profile.color)
        setAvatarId(profile.avatarId)
        setLeaderboardOptIn(profile.leaderboardOptIn)
      }
    } catch (reason) {
      if (isSchemaUnavailableError(reason)) {
        setNotice('Profile storage is not connected on this environment yet. You can still play as a guest.')
      } else {
        setError(reason instanceof Error ? reason.message : 'Could not load your profile.')
      }
    }
    try {
      const result = await fetchPersonalHistory(uid)
      setHistory(result.entries)
      setHistoryNote(result.message ?? null)
    } catch (reason) {
      setHistoryNote(reason instanceof Error ? reason.message : 'Could not load match history.')
    }
  }

  useEffect(() => {
    let active = true
    void getProfileSession()
      .then((session) => {
        if (!active) return
        if (session) void loadSignedIn(session.user.id)
        else setPhase('signed-out')
      })
      .catch((reason: unknown) => {
        if (!active) return
        setPhase('signed-out')
        if (isSchemaUnavailableError(reason)) {
          setNotice('Optional profiles are not configured on this environment yet. Guest play remains available.')
        }
      })
    return () => { active = false }
  }, [])

  const onGoogle = async () => {
    setBusy(true); setError(null); setNotice(null)
    try {
      await signInProfileWithGoogle()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Google sign-in could not start.')
    } finally {
      setBusy(false)
    }
  }

  const onRequestCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(null); setNotice(null)
    try {
      await requestProfileEmailCode(email)
      setPhase('code-sent')
      setNotice('Verification code sent. Check your email inbox.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not send the verification code.')
    } finally {
      setBusy(false)
    }
  }

  const onVerifyCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(null); setNotice(null)
    try {
      const session = await verifyProfileEmailCode(email, code)
      setCode('')
      await loadSignedIn(session.user.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That code was invalid or expired.')
    } finally {
      setBusy(false)
    }
  }

  const onSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!userId) return
    setBusy(true); setError(null); setNotice(null)
    try {
      const saved = await saveOwnProfile({ userId, alias, color, avatarId, leaderboardOptIn })
      setAlias(saved.alias)
      setNotice('Profile saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save your profile.')
    } finally {
      setBusy(false)
    }
  }

  const onDeleteHistory = async (entryId: string) => {
    if (!userId) return
    setBusy(true); setError(null)
    try {
      await deletePersonalHistoryEntry(entryId)
      setHistory((prev) => prev.filter((item) => item.id !== entryId))
      setNotice('Result removed from your personal history.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not remove that result.')
    } finally {
      setBusy(false)
    }
  }

  const onDeleteAccountData = async () => {
    if (!userId) return
    setConfirmDelete(false)
    setBusy(true); setError(null); setNotice(null)
    try {
      await deleteOwnProfileData()
      await signOutProfile()
      setUserId(null)
      setAlias('')
      setHistory([])
      setLeaderboardOptIn(false)
      setConsentGiven(false)
      setPhase('signed-out')
      setNotice('Your profile, match history, and linked Hall of Fame entries have been deleted.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete your profile data.')
    } finally {
      setBusy(false)
    }
  }

  const onSignOut = async () => {
    setBusy(true); setError(null)
    try {
      await signOutProfile()
      setUserId(null)
      setHistory([])
      setPhase('signed-out')
      setNotice('Signed out of your profile. Any active guest room seat is unaffected.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign out.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="page profile-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><span className="soft-label">PROFILE</span><ThemeControl /></div>
    </header>
    {error && <div className="notice" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}

    {phase === 'loading' && <section className="profile-card"><p role="status">Checking profile session…</p></section>}

    {(phase === 'signed-out' || phase === 'code-sent') && <section className="profile-card" aria-labelledby="profile-title">
      <h1 id="profile-title">Optional profile</h1>
      <p>Guest play always works without an account or personal data. Sign in only if you want to save your alias, avatar, and personal match history across devices. Signing in never ends an active game seat.</p>
      <label className="setting-toggle profile-opt-in">
        <input type="checkbox" checked={consentGiven} onChange={(event) => setConsentGiven(event.target.checked)} />
        <span>
          I confirm I am 18+ (or have verifiable parental consent) and consent to YayPlay processing my email, alias, avatar, and optional match history as described in the <a href="/privacy">Privacy Policy</a>.
        </span>
      </label>
      <div className="profile-actions">
        <button type="button" className="button button-primary" disabled={busy || !consentGiven} onClick={() => void onGoogle()}>
          <User aria-hidden="true" />Continue with Google
        </button>
      </div>
      {phase === 'signed-out' ? (
        <form className="profile-form" onSubmit={(event) => void onRequestCode(event)}>
          <label htmlFor="profile-email">Or sign in with email code</label>
          <input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com" autoComplete="email" required />
          <button type="submit" className="button button-secondary" disabled={busy || !consentGiven}>
            <Mail aria-hidden="true" />Send verification code
          </button>
        </form>
      ) : (
        <form className="profile-form" onSubmit={(event) => void onVerifyCode(event)}>
          <label htmlFor="profile-code">Verification code sent to {email}</label>
          <input id="profile-code" type="text" inputMode="numeric" value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="6-digit code" autoComplete="one-time-code" required />
          <div className="profile-actions">
            <button type="submit" className="button button-primary" disabled={busy || code.length < 6}>
              <KeyRound aria-hidden="true" />Verify code
            </button>
            <button type="button" className="button button-secondary" disabled={busy}
              onClick={() => setPhase('signed-out')}>Change email</button>
          </div>
        </form>
      )}
      <div className="profile-footer-link">
        <a className="button button-quiet" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
      </div>
    </section>}

    {phase === 'signed-in' && <div className="profile-signed-in">
      <section className="profile-card" aria-labelledby="profile-settings-title">
        <div className="profile-head">
          <div className="phone-identity">
            <PlayerAvatar avatarId={avatarId} color={color} name={alias || 'Player'} className="phone-identity-avatar" />
            <div>
              <h1 id="profile-settings-title">{alias || 'Your profile'}</h1>
              <p className="field-help">Account details never appear on shared TV boards.</p>
            </div>
          </div>
          <button type="button" className="button button-secondary" disabled={busy} onClick={() => void onSignOut()}>
            <LogOut aria-hidden="true" />Sign out
          </button>
        </div>
        <form className="profile-form" onSubmit={(event) => void onSave(event)}>
          <PlayerDetails name={alias} color={color} avatarId={avatarId}
            onNameChange={setAlias} onColorChange={setColor} onAvatarChange={setAvatarId}
            nameLabel="Display alias" />
          <label className="setting-toggle profile-opt-in">
            <input type="checkbox" checked={leaderboardOptIn}
              onChange={(event) => setLeaderboardOptIn(event.target.checked)} />
            Include my future wins in the opt-in global Hall of Fame
          </label>
          <button type="submit" className="button button-primary" disabled={busy || !alias.trim()}>
            <Save aria-hidden="true" />Save profile
          </button>
          <button type="button" className="button button-secondary" disabled={busy} onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden="true" />Withdraw consent &amp; delete profile data
          </button>
        </form>
        {confirmDelete && (
          <div className="notice" role="alertdialog" aria-labelledby="confirm-delete-title" aria-describedby="confirm-delete-desc">
            <strong id="confirm-delete-title">Delete all profile data?</strong>
            <p id="confirm-delete-desc">This permanently removes your profile, saved match history, and linked Hall of Fame wins. This cannot be undone.</p>
            <div className="profile-actions">
              <button type="button" className="button button-danger" disabled={busy} onClick={() => void onDeleteAccountData()}>
                <Trash2 aria-hidden="true" />Yes, delete permanently
              </button>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="profile-card" aria-labelledby="profile-history-title">
        <h2 id="profile-history-title">My match history</h2>
        {historyNote && <p className="field-help">{historyNote}</p>}
        {history.length === 0 ? (
          <p className="field-help">No saved matches yet. Completed matches you link will appear here.</p>
        ) : (
          <ul className="profile-history-list">
            {history.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{entry.gameId.toUpperCase()}</strong>
                  <span>{findGame(entry.gameId)?.team
                    ? entry.isWinner ? 'Team won' : 'Team lost'
                    : `Rank #${entry.rank}${entry.isWinner ? ' · Winner' : ''}`}</span>
                  <small>{new Date(entry.playedAt).toLocaleDateString()}</small>
                </div>
                <button type="button" className="button button-secondary" disabled={busy}
                  aria-label={`Remove ${entry.gameId} result`}
                  onClick={() => void onDeleteHistory(entry.id)}>
                  <Trash2 aria-hidden="true" />Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>}
  </main>
}
