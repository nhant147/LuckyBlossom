import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { createEvent, listEvents, updateEvent, type EventInput, type EventStatus, type GameEvent } from './services/events'
import { AdminSidebar, Brand } from './components/AdminSidebar'
import { useAuthSession } from './hooks/useAuthSession'
import { hasAdminRole } from './lib/authorization'
import { GAME_BROADCAST_CHANNEL, SELECTED_EVENT_KEY } from './lib/constants'
import { PrizeRoundsPage } from './features/prizes/PrizeRoundsPage'
import { GameControlPage } from './features/game/GameControlPage'
import { getGameSession, getReservedGameDraw, type ConfirmedWinner, type GameSession, type ReservedGameDraw } from './services/gameDraws'
import { listPrizeRounds, type PrizeRound } from './services/prizeRounds'
import { listParticipants, type Participant } from './services/participants'
import { listGameWinnerSummaries, type GameWinnerSummary } from './services/gameWinners'
import { GameCanvas } from './features/game/GameCanvas'
import { DEFAULT_DISPLAY_SETTINGS, displaySettingsKey, readDisplaySettings, type DisplaySettings } from './services/displaySettings'
import { DisplaySidePanel } from './features/game/DisplaySidePanel'
import { DisplayLogoRow } from './features/game/DisplayLogoRow'
import { DisplayBackgroundMusic } from './features/game/DisplayBackgroundMusic'

const ParticipantsPage = lazy(() => import('./features/participants/ParticipantsPage').then((module) => ({ default: module.ParticipantsPage })))

function ConfigNotice() {
  return (
    <div className="notice" role="status">
      <span className="notice-icon" aria-hidden="true">!</span>
      <div>
        <strong>Chưa kết nối Supabase</strong>
        <p>Thêm <code>VITE_SUPABASE_URL</code> và <code>VITE_SUPABASE_ANON_KEY</code> vào <code>.env.local</code> để bật đăng nhập.</p>
      </div>
    </div>
  )
}

function LoginPage() {
  const { session, loading } = useAuthSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <LoadingScreen />
  if (session) return <Navigate to="/admin" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) setError('Không đăng nhập được. Hãy kiểm tra email, mật khẩu và cấu hình Auth.')
    setBusy(false)
  }

  return (
    <main className="login-shell">
      <section className="login-art" aria-label="Lucky Blossom">
        <div className="art-glow" />
        <div className="art-copy">
          <span className="eyebrow">MÙA XUÂN · MAY MẮN · SUM VẦY</span>
          <h1>Một mùa xuân<br /><em>ngập tràn lộc mới.</em></h1>
          <p>Sân khấu hái lộc đầu năm dành riêng cho sự kiện của bạn.</p>
          <div className="art-blossom blossom-one">✿</div>
          <div className="art-blossom blossom-two">✿</div>
          <div className="art-blossom blossom-three">✿</div>
          <div className="art-stem" />
        </div>
        <span className="art-footer">LUCKY BLOSSOM <i>✦</i> TẾT VIỆT</span>
      </section>

      <section className="login-panel">
        <div className="login-top"><Brand compact /><span className="secure-label"><span /> CỔNG QUẢN TRỊ</span></div>
        <div className="login-content">
          <div className="welcome-mark">✦</div>
          <span className="eyebrow dark-eyebrow">CHÀO MỪNG TRỞ LẠI</span>
          <h2>Đăng nhập</h2>
          <p className="muted">Đăng nhập để chuẩn bị cho khoảnh khắc may mắn.</p>
          {!isSupabaseConfigured && <ConfigNotice />}
          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="email">Email quản trị</label>
            <input id="email" type="email" autoComplete="username" placeholder="ten@congty.vn" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={!supabase} />
            <label htmlFor="password">Mật khẩu</label>
            <input id="password" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={!supabase} />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={!supabase || busy}>
              {busy ? 'Đang xác thực…' : 'Đăng nhập'} <span aria-hidden="true">→</span>
            </button>
          </form>
          <div className="login-divider"><span /> <small>QUẢN TRỊ AN TOÀN</small> <span /></div>
          <p className="login-footnote">Quyền truy cập được xác thực bởi Supabase Auth.</p>
        </div>
        <footer className="panel-footer"><span>© Lucky Blossom</span><Link to="/display">Mở màn hình trình chiếu <span aria-hidden="true">↗</span></Link></footer>
      </section>
    </main>
  )
}

function AdminPage() {
  const { session, loading } = useAuthSession()
  const location = useLocation()
  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/" replace state={{ from: location }} />
  if (!hasAdminRole(session)) return <AccessDenied />

  return (
    <main className="admin-shell">
      <AdminSidebar session={session} section="overview" />

      <section className="admin-main">
        <header className="admin-header"><div><span className="breadcrumb">Lucky Blossom <b>/</b> Tổng quan</span><h1>Chào mừng trở lại <span>✦</span></h1></div><div className="header-status"><span className="status-dot" /> Phiên đã xác thực</div></header>
        <div className="admin-content">
          <div className="setup-banner"><div className="banner-icon">✿</div><div><span className="eyebrow dark-eyebrow">BƯỚC ĐẦU TIÊN</span><h2>Nền tảng đã sẵn sàng</h2><p>Đăng nhập thành công. Các công cụ sự kiện sẽ được bổ sung ở giai đoạn tiếp theo.</p></div><span className="banner-sparkle">✦</span></div>
          <div className="section-heading"><div><span className="eyebrow dark-eyebrow">BẢNG ĐIỀU KHIỂN</span><h2>Tổng quan</h2></div><span className="readiness-pill"><span /> KHỞI TẠO</span></div>
          <div className="overview-grid">
            <article className="overview-card"><div className="card-top"><span className="card-icon red">♧</span><span className="card-arrow">↗</span></div><span className="card-label">SỰ KIỆN</span><strong className="card-value">—</strong><p>Chưa có sự kiện được tạo</p></article>
            <article className="overview-card"><div className="card-top"><span className="card-icon gold">✿</span><span className="card-arrow">↗</span></div><span className="card-label">NGƯỜI THAM GIA</span><strong className="card-value">—</strong><p>Danh sách sẽ hiển thị tại đây</p></article>
            <article className="overview-card"><div className="card-top"><span className="card-icon green">✧</span><span className="card-arrow">↗</span></div><span className="card-label">GIẢI THƯỞNG</span><strong className="card-value">—</strong><p>Các giải thưởng trong sự kiện</p></article>
          </div>
          <div className="next-step"><span className="next-number">01</span><div><strong>Tiếp theo: kết nối và cấu hình dữ liệu sự kiện</strong><p>Các bảng và quyền truy cập Supabase sẽ được thiết kế sau khi kiểm tra schema hiện có.</p></div><span className="next-lock">◷</span></div>
        </div>
      </section>
    </main>
  )
}

type EventFormState = {
  name: string
  organization_name: string
  event_at: string
  description: string
  status: EventStatus
}

const emptyEventForm: EventFormState = {
  name: '',
  organization_name: '',
  event_at: '',
  description: '',
  status: 'draft',
}

function dateToLocalInput(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function dateToDisplay(value: string | null) {
  if (!value) return 'Chưa đặt ngày'
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function eventStatusLabel(status: EventStatus) {
  if (status === 'active') return 'Đang diễn ra'
  if (status === 'completed') return 'Đã hoàn tất'
  return 'Bản nháp'
}

function EventsPage() {
  const { session, loading: authLoading } = useAuthSession()
  const location = useLocation()
  const [events, setEvents] = useState<GameEvent[]>([])
  const [selectedEventId, setSelectedEventId] = useState(() => localStorage.getItem(SELECTED_EVENT_KEY) ?? '')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [form, setForm] = useState<EventFormState>(emptyEventForm)

  async function refreshEvents() {
    setLoading(true)
    setError('')
    try {
      const rows = await listEvents()
      setEvents(rows)
      if (selectedEventId && !rows.some((event) => event.id === selectedEventId)) {
        localStorage.removeItem(SELECTED_EVENT_KEY)
        setSelectedEventId('')
      }
    } catch {
      setError('Không tải được danh sách sự kiện. Kiểm tra migration đã được áp dụng và quyền RLS của tài khoản.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session && hasAdminRole(session)) void refreshEvents()
    else if (!authLoading) setLoading(false)
    // refreshEvents intentionally runs when the authenticated page is entered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, authLoading])

  if (authLoading) return <LoadingScreen />
  if (!session) return <Navigate to="/" replace state={{ from: location }} />
  if (!hasAdminRole(session)) return <AccessDenied />

  function openCreateForm() {
    setEditingEventId(null)
    setForm(emptyEventForm)
    setFormError('')
    setFormOpen(true)
  }

  function openEditForm(event: GameEvent) {
    setEditingEventId(event.id)
    setForm({
      name: event.name,
      organization_name: event.organization_name ?? '',
      event_at: dateToLocalInput(event.event_at),
      description: event.description ?? '',
      status: event.status,
    })
    setFormError('')
    setFormOpen(true)
  }

  function selectEvent(event: GameEvent) {
    localStorage.setItem(SELECTED_EVENT_KEY, event.id)
    setSelectedEventId(event.id)
  }

  async function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    setSaving(true)
    setFormError('')
    const input: EventInput = {
      name: form.name.trim(),
      organization_name: form.organization_name.trim() || null,
      event_at: form.event_at ? new Date(form.event_at).toISOString() : null,
      description: form.description.trim() || null,
      status: form.status,
    }

    try {
      if (editingEventId) await updateEvent(editingEventId, input)
      else await createEvent(input, session.user.id)
      setFormOpen(false)
      await refreshEvents()
    } catch {
      setFormError('Không lưu được sự kiện. Kiểm tra kết nối, migration và quyền truy cập Supabase.')
    } finally {
      setSaving(false)
    }
  }

  const isResettingGame = Boolean(editingEventId && form.status === 'draft' && events.find((item) => item.id === editingEventId)?.status !== 'draft')

  return (
    <main className="admin-shell">
      <AdminSidebar session={session} section="events" />
      <section className="admin-main">
        <header className="admin-header"><div><span className="breadcrumb">Lucky Blossom <b>/</b> Sự kiện</span><h1>Quản lý sự kiện <span>✦</span></h1></div><div className="header-status"><span className="status-dot" /> Phiên đã xác thực</div></header>
        <div className="admin-content events-content">
          <div className="events-heading"><div><span className="eyebrow dark-eyebrow">KHÔNG GIAN SỰ KIỆN</span><h2>Sự kiện</h2><p>Tạo và chuẩn bị sự kiện Lucky Blossom.</p></div><button className="primary-button create-event-button" onClick={openCreateForm}><span>＋</span> Tạo sự kiện</button></div>
          {formOpen && <form className="event-form-card" onSubmit={submitEvent}>
            <div className="event-form-heading"><div><span className="eyebrow dark-eyebrow">{editingEventId ? 'CHỈNH SỬA' : 'SỰ KIỆN MỚI'}</span><h3>{editingEventId ? 'Cập nhật sự kiện' : 'Tạo sự kiện'}</h3></div><button type="button" className="close-button" onClick={() => setFormOpen(false)} aria-label="Đóng biểu mẫu">×</button></div>
            <div className="event-form-grid">
              <label className="field-wide">Tên sự kiện <span>*</span><input autoFocus maxLength={160} required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ví dụ: Tiệc Tất niên 2026" /></label>
              <label>Tên công ty/đơn vị<input maxLength={160} value={form.organization_name} onChange={(event) => setForm({ ...form, organization_name: event.target.value })} placeholder="Tên đơn vị tổ chức" /></label>
              <label>Thời gian<input type="datetime-local" value={form.event_at} onChange={(event) => setForm({ ...form, event_at: event.target.value })} /></label>
              <label>Trạng thái<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as EventStatus })}><option value="draft">Bản nháp</option><option value="active">Đang diễn ra</option><option value="completed">Đã hoàn tất</option></select></label>
              {isResettingGame && <p className="form-warning field-wide">Chuyển sự kiện về bản nháp sẽ xóa danh sách người trúng, lượt quay đã lưu và đưa tất cả giải về trạng thái chưa bắt đầu.</p>}
              <label className="field-wide">Ghi chú<textarea maxLength={2000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Thông tin chuẩn bị hoặc ghi chú nội bộ" /></label>
            </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="event-form-actions"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>Hủy</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'Đang lưu…' : editingEventId ? 'Lưu thay đổi' : 'Tạo sự kiện'} <span aria-hidden="true">→</span></button></div>
          </form>}
          {error && <div className="events-error" role="alert"><span>!</span><p>{error}</p><button className="secondary-button" onClick={() => void refreshEvents()}>Thử lại</button></div>}
          {!error && loading && <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải sự kiện…</p></div>}
          {!error && !loading && events.length === 0 && <div className="events-empty"><span>♧</span><h3>Chưa có sự kiện nào</h3><p>Tạo sự kiện đầu tiên để bắt đầu quản lý người tham gia và giải thưởng.</p><button className="secondary-button" onClick={openCreateForm}>＋ Tạo sự kiện đầu tiên</button></div>}
          {!loading && events.length > 0 && <div className="event-list">{events.map((event) => <article className={`event-card${event.id === selectedEventId ? ' event-selected' : ''}`} key={event.id}>
            <div className="event-card-main"><div className="event-card-icon">♧</div><div className="event-card-copy"><div className="event-card-title-row"><h3>{event.name}</h3><span className={`event-status status-${event.status}`}>{eventStatusLabel(event.status)}</span>{event.id === selectedEventId && <span className="selected-label">ĐANG CHỌN</span>}</div><p>{event.organization_name || 'Chưa thêm đơn vị'} <span>·</span> {dateToDisplay(event.event_at)}</p>{event.description && <small>{event.description}</small>}</div></div>
            <div className="event-card-actions"><button className={event.id === selectedEventId ? 'secondary-button selected-button' : 'secondary-button'} onClick={() => selectEvent(event)}>{event.id === selectedEventId ? '✓ Đang chọn' : 'Chọn sự kiện'}</button><button className="edit-event-button" onClick={() => openEditForm(event)}>Chỉnh sửa</button></div>
          </article>)}</div>}
          {!loading && events.length > 0 && <p className="event-count">{events.length} sự kiện</p>}
        </div>
      </section>
    </main>
  )
}

function AccessDenied() {
  const [busy, setBusy] = useState(false)

  async function signOut() {
    if (!supabase) return
    setBusy(true)
    await supabase.auth.signOut()
    setBusy(false)
  }

  return (
    <main className="access-denied">
      <Brand />
      <span className="denied-mark">⌑</span>
      <h1>Tài khoản chưa được cấp quyền</h1>
      <p>Phiên đăng nhập hợp lệ nhưng chưa có vai trò Admin. Hãy nhờ quản trị hệ thống cấp quyền rồi đăng nhập lại.</p>
      <button className="primary-button" onClick={signOut} disabled={busy}>{busy ? 'Đang đăng xuất…' : 'Đăng xuất'} <span aria-hidden="true">→</span></button>
      <small>Quyền Admin cần được gán qua Supabase ở phía server.</small>
    </main>
  )
}

function DisplayPage() {
  const [eventId, setEventId] = useState(() => localStorage.getItem(SELECTED_EVENT_KEY) ?? '')
  const [displaySession, setDisplaySession] = useState<GameSession | null>(null)
  const [displayRound, setDisplayRound] = useState<PrizeRound | null>(null)
  const [displayRounds, setDisplayRounds] = useState<PrizeRound[]>([])
  const [displayParticipants, setDisplayParticipants] = useState<Participant[]>([])
  const [winnerSummaries, setWinnerSummaries] = useState<GameWinnerSummary[]>([])
  const [reservedDraw, setReservedDraw] = useState<ReservedGameDraw | null>(null)
  const [latestWinnerName, setLatestWinnerName] = useState<string | null>(null)
  const [displayEventName, setDisplayEventName] = useState('Lucky Blossom')
  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS)
  const [displayLoading, setDisplayLoading] = useState(false)
  const [displayRefreshKey, setDisplayRefreshKey] = useState(0)
  const [roundEndDisplaySeconds, setRoundEndDisplaySeconds] = useState<number | null>(null)

  useEffect(() => {
    if (roundEndDisplaySeconds === null) return
    const timer = window.setTimeout(() => setRoundEndDisplaySeconds(null), roundEndDisplaySeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [roundEndDisplaySeconds])

  function broadcastState(nextSession: GameSession, nextDraw: ReservedGameDraw | null, winner?: ConfirmedWinner) {
    setDisplaySession(nextSession)
    setReservedDraw(nextDraw)
    const round = displayRound?.id === nextSession.current_round_id ? displayRound : null
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
      channel.postMessage({ type: 'game-state', eventId, session: nextSession, round, draw: nextDraw, winner })
      channel.close()
    }
  }

  function handleWinner(winner: ConfirmedWinner, nextSession: GameSession) {
    setRoundEndDisplaySeconds(['round_completed', 'completed'].includes(nextSession.status) ? displaySettings.winnerDisplaySeconds : null)
    setLatestWinnerName(winner.participant_name)
    setWinnerSummaries((current) => current.some((row) => row.participant_id === winner.participant_id)
      ? current
      : [...current, { participant_id: winner.participant_id, round_id: winner.round_id, won_at: winner.won_at }])
    broadcastState(nextSession, null, winner)
    void listPrizeRounds(eventId).then((rows) => {
      setDisplayRounds(rows)
      setDisplayRound(rows.find((row) => row.id === nextSession.current_round_id) ?? null)
    }).catch(() => undefined)
  }

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SELECTED_EVENT_KEY) setEventId(event.newValue ?? '')
      if (event.key === displaySettingsKey(eventId)) setDisplaySettings(readDisplaySettings(eventId))
    }
    window.addEventListener('storage', onStorage)
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
      channel.onmessage = (event: MessageEvent) => {
        const payload = event.data as { type?: string; eventId?: string; session?: GameSession | null; round?: PrizeRound | null; draw?: ReservedGameDraw | null; winner?: ConfirmedWinner; settings?: DisplaySettings }
        if (payload.type === 'game-reset' && payload.eventId === eventId) {
          setDisplaySession(null)
          setDisplayRound(null)
          setDisplayRounds([])
          setWinnerSummaries([])
          setReservedDraw(null)
          setLatestWinnerName(null)
          setDisplayRefreshKey((current) => current + 1)
          return
        }
        if (payload.type === 'display-settings' && payload.eventId === eventId && payload.settings) {
          setDisplaySettings(payload.settings)
          return
        }
        if (payload.type === 'participants-cleared' && payload.eventId === eventId) {
          setDisplayParticipants([])
          return
        }
        if (payload.type === 'game-state' && payload.eventId === eventId) {
          setDisplaySession(payload.session ?? null)
          if (payload.round) {
            setDisplayRound(payload.round)
            setDisplayRounds((current) => current.map((round) => round.id === payload.round!.id ? payload.round! : round))
          }
          setReservedDraw(payload.draw ?? null)
          if (payload.winner) {
            setLatestWinnerName(payload.winner.participant_name)
            setWinnerSummaries((current) => current.some((row) => row.participant_id === payload.winner?.participant_id)
              ? current
              : [...current, { participant_id: payload.winner!.participant_id, round_id: payload.winner!.round_id, won_at: payload.winner!.won_at }])
          }
        }
      }
      return () => {
        window.removeEventListener('storage', onStorage)
        channel.close()
      }
    }
    return () => window.removeEventListener('storage', onStorage)
  }, [eventId])

  useEffect(() => {
    setDisplaySettings(eventId ? readDisplaySettings(eventId) : DEFAULT_DISPLAY_SETTINGS)
    setRoundEndDisplaySeconds(null)
  }, [eventId])

  useEffect(() => {
    if (!eventId) {
      setDisplaySession(null)
      setDisplayRound(null)
      setDisplayParticipants([])
      setWinnerSummaries([])
      setReservedDraw(null)
      return
    }
    let active = true
    setDisplayLoading(true)
    void Promise.all([
      getGameSession(eventId),
      listPrizeRounds(eventId),
      listParticipants(eventId),
      listGameWinnerSummaries(eventId),
      getReservedGameDraw(eventId),
      listEvents(),
    ]).then(([savedSession, rounds, people, savedWinners, pendingDraw, events]) => {
      if (!active) return
      setDisplaySession(savedSession)
      const roundId = savedSession?.current_round_id
      setDisplayRounds(rounds)
      setDisplayRound(rounds.find((round) => round.id === roundId) ?? null)
      setDisplayParticipants(people)
      setWinnerSummaries(savedWinners)
      setReservedDraw(pendingDraw)
      setDisplayEventName(events.find((event) => event.id === eventId)?.name ?? 'Lucky Blossom')
      const latest = savedWinners.at(-1)
      setLatestWinnerName(latest ? people.find((person) => person.id === latest.participant_id)?.full_name ?? null : null)
    }).catch(() => {
      // Display remains a presentation-only screen when no authenticated Admin session is available.
      if (active) {
        setDisplaySession(null)
        setDisplayRound(null)
        setDisplayParticipants([])
        setWinnerSummaries([])
        setReservedDraw(null)
      }
    }).finally(() => {
      if (active) setDisplayLoading(false)
    })
    return () => { active = false }
  }, [eventId, displayRefreshKey])

  const activeEngine = Boolean(displaySession && displayRound && (['running', 'capturing', 'paused'].includes(displaySession.status) || (roundEndDisplaySeconds !== null && ['round_completed', 'completed'].includes(displaySession.status))))
  const winningIds = winnerSummaries.map((winner) => winner.participant_id)
  const roundWinnerCount = displayRound ? winnerSummaries.filter((winner) => winner.round_id === displayRound.id).length : 0
  const latestRoundWinnerName = displayRound
    ? winnerSummaries.filter((winner) => winner.round_id === displayRound.id).at(-1)
      ? displayParticipants.find((person) => person.id === winnerSummaries.filter((winner) => winner.round_id === displayRound.id).at(-1)?.participant_id)?.full_name ?? latestWinnerName
      : null
    : latestWinnerName
  const winnerGroups = displayRounds.map((round) => ({
    roundId: round.id,
    roundNumber: round.round_number,
    prizeName: round.prize_name,
    winners: winnerSummaries.filter((winner) => winner.round_id === round.id).map((winner) => {
      const participant = displayParticipants.find((person) => person.id === winner.participant_id)
      return { participantId: winner.participant_id, name: participant?.full_name ?? 'Người trúng thưởng', department: participant?.department ?? null, company: participant?.company ?? null }
    }),
  })).filter((group) => group.winners.length > 0)

  if (activeEngine && displayRound && displaySession && !displayLoading) {
    return <>
    <DisplayBackgroundMusic eventId={eventId} settings={displaySettings} />
    <GameCanvas
      eventId={eventId}
      eventName={displayEventName}
      round={displayRound}
      session={displaySession}
      participants={displayParticipants}
      winnerIds={winningIds}
      roundWinnerCount={roundWinnerCount}
      latestWinnerName={latestRoundWinnerName}
      initialDraw={reservedDraw}
      displaySettings={displaySettings}
      winnerGroups={winnerGroups}
      onSnapshot={(nextSession, nextDraw) => broadcastState(nextSession, nextDraw)}
      onWinner={handleWinner}
      onError={(message) => console.error(message)}
    />
    </>
  }

  const displayStatusText = displaySession?.status === 'running'
    ? 'Lượt chơi đã khởi tạo · Hoạt ảnh đang chờ Game Engine'
    : displaySession?.status === 'paused'
      ? 'Trò chơi đang tạm dừng'
      : displaySession?.status === 'capturing'
        ? 'Lượt bắt được giữ an toàn để tiếp tục'
        : displaySession?.status === 'round_completed'
          ? 'Giải đã hoàn tất · Đang chờ giải tiếp theo'
          : displaySession?.status === 'completed'
            ? 'Sự kiện đã hoàn tất'
            : displaySession?.status === 'no_eligible_participants'
              ? 'Không đủ người tham gia hợp lệ'
              : 'Đang chờ quản trị viên khởi tạo sự kiện'

  return (
    <>
    <DisplayBackgroundMusic eventId={eventId} settings={displaySettings} />
    <main className="display-shell">
      <div className="display-center"><span className="display-flower">✿</span><span className="eyebrow">CHÀO MỪNG BẠN ĐẾN VỚI CHƯƠNG TRÌNH</span><h1>Săn Hoa Mai<br /><em>May Mắn</em></h1><p>Một mùa xuân rực rỡ · Một khởi đầu may mắn</p><p className="display-greeting-footer">CHÚC MỪNG NĂM MỚI <b>✦</b> VẠN SỰ NHƯ Ý</p>{displayRound && <div className="display-round-line">QUAY LẦN {displayRound.round_number} &nbsp;·&nbsp; {displayRound.prize_name} &nbsp;·&nbsp; {displayRound.winner_count} NGƯỜI TRÚNG</div>}<div className="display-rule"><span />✦<span /></div><div className={`display-awaiting${displaySession?.status === 'paused' ? ' display-paused' : ''}`}><span className="status-dot" /> {displayStatusText}</div></div>
      <DisplayLogoRow settings={displaySettings} />
      <DisplaySidePanel winnerGroups={winnerGroups} visible={displaySettings.showWinnerList} />
    </main>
    </>
  )
}

function LoadingScreen() {
  return <main className="loading-screen"><span className="loading-flower">✿</span><p>Đang kiểm tra phiên đăng nhập…</p></main>
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/admin/events" element={<EventsPage />} />
      <Route path="/admin/participants" element={<Suspense fallback={<LoadingScreen />}><ParticipantsPage /></Suspense>} />
      <Route path="/admin/prizes" element={<PrizeRoundsPage />} />
      <Route path="/admin/game" element={<GameControlPage />} />
      <Route path="/display" element={<DisplayPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
