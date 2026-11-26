import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { AdminSidebar } from '../../components/AdminSidebar'
import { useAuthSession } from '../../hooks/useAuthSession'
import { hasAdminRole } from '../../lib/authorization'
import { GAME_BROADCAST_CHANNEL, SELECTED_EVENT_KEY } from '../../lib/constants'
import { getGameSession, getReservedGameDraw, pauseGameSession, resumeGameSession, startGameSession, type GameSession, type ReservedGameDraw } from '../../services/gameDraws'
import { listEvents, type GameEvent } from '../../services/events'
import { listPrizeRounds, type PrizeRound } from '../../services/prizeRounds'
import { DEFAULT_DISPLAY_SETTINGS, readDisplaySettings, saveDisplaySettings, type DisplaySettings } from '../../services/displaySettings'
import { removeDisplayMusic, saveDisplayMusic } from '../../services/displayMusic'

function GameRoleGuard({ session, loading, children }: { session: Session | null; loading: boolean; children: ReactNode }) {
  const location = useLocation()
  if (loading) return <main className="loading-screen"><span className="loading-flower">✿</span><p>Đang kiểm tra phiên đăng nhập…</p></main>
  if (!session) return <Navigate to="/" replace state={{ from: location }} />
  if (!hasAdminRole(session)) return <main className="access-denied"><h1>Tài khoản chưa được cấp quyền</h1><p>Hãy nhờ quản trị hệ thống cấp quyền Admin rồi đăng nhập lại.</p><Link className="secondary-button" to="/admin">Về tổng quan</Link></main>
  return children
}

export function GameControlPage() {
  const { session, loading } = useAuthSession()
  return <GameRoleGuard session={session} loading={loading}><GameControlWorkspace session={session!} /></GameRoleGuard>
}

function GameControlWorkspace({ session }: { session: Session }) {
  const [events, setEvents] = useState<GameEvent[]>([])
  const [eventId, setEventId] = useState(() => localStorage.getItem(SELECTED_EVENT_KEY) ?? '')
  const [rounds, setRounds] = useState<PrizeRound[]>([])
  const [gameSession, setGameSession] = useState<GameSession | null>(null)
  const [reservedDraw, setReservedDraw] = useState<ReservedGameDraw | null>(null)
  const [eventsLoading, setEventsLoading] = useState(true)
  const [snapshotLoading, setSnapshotLoading] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS)
  const [logoError, setLogoError] = useState('')

  const selectedEvent = events.find((event) => event.id === eventId) ?? null
  const nextRound = rounds.find((round) => round.status !== 'completed') ?? null
  const sessionUsesCurrentRound = gameSession && ['running', 'paused', 'capturing', 'no_eligible_participants'].includes(gameSession.status)
  const currentRound = sessionUsesCurrentRound
    ? rounds.find((round) => round.id === gameSession.current_round_id) ?? nextRound
    : nextRound
  const hasPendingRecovery = Boolean(reservedDraw && (!gameSession || gameSession.current_draw_id !== reservedDraw.draw_id))
  const status = gameSession?.status ?? 'ready'
  const winnerSlotsLeft = currentRound ? currentRound.winner_count : 0
  const activeState = status === 'running' || status === 'capturing'
  function publishSnapshot(nextSession: GameSession | null, nextDraw: ReservedGameDraw | null, availableRounds = rounds) {
    if (!eventId || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
    channel.postMessage({
      type: 'game-state',
      eventId,
      session: nextSession,
      round: availableRounds.find((round) => round.id === nextSession?.current_round_id) ?? null,
      draw: nextDraw,
    })
    channel.close()
  }

  async function refreshSnapshot(forEventId: string) {
    setSnapshotLoading(true)
    setError('')
    try {
      const [roundRows, savedSession, pendingDraw] = await Promise.all([
        listPrizeRounds(forEventId),
        getGameSession(forEventId),
        getReservedGameDraw(forEventId),
      ])
      setRounds(roundRows)
      setGameSession(savedSession)
      setReservedDraw(pendingDraw)
      publishSnapshot(savedSession, pendingDraw, roundRows)
    } catch {
      setError('Không tải được trạng thái trò chơi. Kiểm tra migration điều khiển, RLS và kết nối Supabase.')
    } finally {
      setSnapshotLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    void listEvents().then((rows) => {
      if (!active) return
      setEvents(rows)
      const savedId = localStorage.getItem(SELECTED_EVENT_KEY) ?? ''
      if (savedId && rows.some((event) => event.id === savedId)) setEventId(savedId)
      else if (savedId) {
        localStorage.removeItem(SELECTED_EVENT_KEY)
        setEventId('')
      }
    }).catch(() => {
      if (active) setError('Không tải được sự kiện. Kiểm tra kết nối Supabase.')
    }).finally(() => {
      if (active) setEventsLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (eventId) void refreshSnapshot(eventId)
    else {
      setRounds([])
      setGameSession(null)
      setReservedDraw(null)
    }
    // Event selection is the load key for the persisted game snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  useEffect(() => {
    setDisplaySettings(eventId ? readDisplaySettings(eventId) : DEFAULT_DISPLAY_SETTINGS)
    setLogoError('')
  }, [eventId])

  useEffect(() => {
    if (!eventId || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
    channel.onmessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string; eventId?: string; session?: GameSession | null; round?: PrizeRound | null; draw?: ReservedGameDraw | null }
      if (payload.type === 'game-reset' && payload.eventId === eventId) {
        void refreshSnapshot(eventId)
        return
      }
      if (payload.type !== 'game-state' || payload.eventId !== eventId) return
      setGameSession(payload.session ?? null)
      setReservedDraw(payload.draw ?? null)
      if (payload.round) setRounds((current) => current.map((round) => round.id === payload.round!.id ? payload.round! : round))
    }
    return () => channel.close()
  }, [eventId])

  function chooseEvent(nextEventId: string) {
    setEventId(nextEventId)
    setDisplaySettings(nextEventId ? readDisplaySettings(nextEventId) : DEFAULT_DISPLAY_SETTINGS)
    setLogoError('')
    setMessage('')
    setError('')
    if (nextEventId) localStorage.setItem(SELECTED_EVENT_KEY, nextEventId)
    else localStorage.removeItem(SELECTED_EVENT_KEY)
  }

  function updateDisplaySettings(patch: Partial<DisplaySettings>, targetEventId = eventId) {
    if (!targetEventId) return
    const base = targetEventId === eventId ? displaySettings : readDisplaySettings(targetEventId)
    const next = { ...base, ...patch }
    if (targetEventId === eventId) setDisplaySettings(next)
    saveDisplaySettings(targetEventId, next)
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
      channel.postMessage({ type: 'display-settings', eventId: targetEventId, settings: next })
      channel.close()
    }
  }

  function readLogoFile(index: number, file?: File) {
    const targetEventId = eventId
    setLogoError('')
    if (!file || !targetEventId) return
    if (!file.type.startsWith('image/')) {
      setLogoError('Vui lòng chọn tệp hình ảnh.')
      return
    }
    if (file.size > 1024 * 1024) {
      setLogoError('Logo cần nhỏ hơn 1 MB để đồng bộ ổn định giữa các màn hình.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const logoDataUrls = [...readDisplaySettings(targetEventId).logoDataUrls]
        logoDataUrls[index] = reader.result
        updateDisplaySettings({ logoDataUrls }, targetEventId)
      }
    }
    reader.onerror = () => {
      if (eventId === targetEventId) setLogoError('Không đọc được tệp logo này.')
    }
    reader.readAsDataURL(file)
  }

  async function readMusicFile(file?: File) {
    if (!file || !eventId) return
    setLogoError('')
    if (!file.type.startsWith('audio/')) {
      setLogoError('Vui lòng chọn tệp âm thanh.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setLogoError('Tệp nhạc cần nhỏ hơn 20 MB.')
      return
    }
    try {
      await saveDisplayMusic(eventId, file)
      updateDisplaySettings({ backgroundMusicName: file.name, backgroundMusicEnabled: true })
      setMessage('Đã lưu nhạc nền cho sự kiện này.')
    } catch {
      setLogoError('Không lưu được tệp nhạc trong trình duyệt này.')
    }
  }

  async function clearMusic() {
    if (!eventId) return
    try {
      await removeDisplayMusic(eventId)
      updateDisplaySettings({ backgroundMusicName: null, backgroundMusicEnabled: false })
    } catch {
      setLogoError('Không gỡ được tệp nhạc nền.')
    }
  }

  async function runControlAction() {
    if (!eventId) return
    setActionBusy(true)
    setError('')
    setMessage('')
    try {
      let nextSession: GameSession
      if (status === 'paused') {
        nextSession = await resumeGameSession(eventId)
        setMessage(nextSession.current_draw_id ? 'Đã khôi phục lượt bắt đang chờ; mục tiêu vẫn được giữ nguyên.' : 'Đã tiếp tục lượt chơi.')
      } else if (activeState) {
        nextSession = await pauseGameSession(eventId)
        setMessage('Đã tạm dừng. Trạng thái và lượt bắt đang chờ được giữ nguyên.')
      } else if (hasPendingRecovery && reservedDraw) {
        nextSession = await startGameSession(eventId, reservedDraw.round_id)
        setMessage('Đã khôi phục lượt bắt đang chờ và đặt trò chơi ở trạng thái tạm dừng.')
      } else if (currentRound) {
        nextSession = await startGameSession(eventId, currentRound.id)
        setMessage(nextSession.status === 'no_eligible_participants'
          ? `Không đủ người đủ điều kiện: còn ${nextSession.available_participants ?? 0}, cần ${nextSession.required_participants ?? currentRound.winner_count}.`
          : gameSession?.status === 'round_completed' ? 'Đã bắt đầu giải tiếp theo.' : 'Đã bắt đầu lượt. Canvas sẽ được nối vào bước kế tiếp; chưa chạy hoạt ảnh hoặc chọn người.')
      } else {
        setError('Sự kiện chưa có giải thưởng để bắt đầu.')
        return
      }
      setGameSession(nextSession)
      if (nextSession.current_draw_id) {
        const draw = await getReservedGameDraw(eventId)
        setReservedDraw(draw)
        publishSnapshot(nextSession, draw)
      } else {
        setReservedDraw(null)
        publishSnapshot(nextSession, null)
      }
    } catch (actionError) {
      const serverMessage = actionError instanceof Error ? actionError.message : ''
      setError(serverMessage.includes('NOT_ENOUGH_ELIGIBLE_PARTICIPANTS')
        ? 'Không đủ người đủ điều kiện để hoàn tất số lượng giải này.'
        : 'Không thực hiện được thao tác. Tải lại trạng thái và kiểm tra quyền/migration Supabase.')
      await refreshSnapshot(eventId)
    } finally {
      setActionBusy(false)
    }
  }

  const actionLabel = useMemo(() => {
    if (status === 'paused') return 'Tiếp tục'
    if (activeState) return 'Tạm dừng'
    if (status === 'completed') return 'Sự kiện đã hoàn tất'
    if (status === 'no_eligible_participants') return 'Kiểm tra lại & START'
    if (status === 'round_completed') return 'Bắt đầu giải tiếp theo'
    return 'START'
  }, [status, activeState])

  const currentDraw = gameSession?.current_draw_id && reservedDraw?.draw_id === gameSession.current_draw_id ? reservedDraw : null

  return (
    <main className="admin-shell">
      <AdminSidebar session={session} section="game" />
      <section className="admin-main">
        <header className="admin-header"><div><span className="breadcrumb">Lucky Blossom <b>/</b> Điều khiển</span><h1>Điều khiển trò chơi <span>✦</span></h1></div><div className="header-status"><span className="status-dot" /> Phiên đã xác thực</div></header>
        <div className="admin-content game-control-content">
          <div className="game-control-heading"><div><span className="eyebrow dark-eyebrow">SÂN KHẤU LUCKY BLOSSOM</span><h2>START / PAUSE</h2><p>Điều khiển từ máy quản trị; trạng thái được lưu để khôi phục khi tải lại.</p></div><Link className="secondary-button" to="/display" target="_blank" rel="noopener noreferrer">Mở màn hình trình chiếu ↗</Link></div>

          {eventsLoading ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải sự kiện…</p></div> : events.length === 0 ? <div className="events-empty"><span>♧</span><h3>Chưa có sự kiện</h3><p>Tạo sự kiện và giải thưởng trước khi bắt đầu trò chơi.</p><Link className="secondary-button" to="/admin/events">Mở quản lý sự kiện</Link></div> : <div className="selected-event-bar"><label htmlFor="game-event">Sự kiện</label><select id="game-event" value={eventId} onChange={(event) => chooseEvent(event.target.value)}><option value="">Chọn sự kiện…</option>{events.map((event) => <option value={event.id} key={event.id}>{event.name}</option>)}</select>{selectedEvent && <span className={`event-status status-${selectedEvent.status}`}>{selectedEvent.status === 'active' ? 'Đang diễn ra' : selectedEvent.status === 'completed' ? 'Đã hoàn tất' : 'Bản nháp'}</span>}</div>}

          {eventId && <section className="display-settings-card">
            <div className="display-settings-heading"><div><span className="eyebrow dark-eyebrow">TÙY CHỈNH MÀN HÌNH</span><h3>Logo, kết quả & tốc độ bắt hoa</h3><p>Chọn tối đa 3 logo; thiết lập được lưu riêng cho sự kiện đang chọn.</p></div></div>
            <div className="display-logo-slots">{[0, 1, 2].map((index) => <label key={index}>Logo {index + 1}<input type="file" accept="image/*" onChange={(event) => readLogoFile(index, event.target.files?.[0])} />{displaySettings.logoDataUrls[index] ? <><img src={displaySettings.logoDataUrls[index]!} alt={`Xem trước logo ${index + 1}`} /><button type="button" className="text-button" onClick={() => updateDisplaySettings({ logoDataUrls: displaySettings.logoDataUrls.map((logo, logoIndex) => logoIndex === index ? null : logo) })}>Gỡ logo</button></> : <small>PNG, JPG hoặc SVG; tối đa 1 MB.</small>}</label>)}</div>
            <div className="display-music-settings"><div><strong>Nhạc nền</strong><small>{displaySettings.backgroundMusicName ?? 'Chưa chọn tệp nhạc'}</small></div><label className="secondary-button music-file-button">{displaySettings.backgroundMusicName ? 'Đổi nhạc' : 'Thêm nhạc'}<input type="file" accept="audio/*" onChange={(event) => { void readMusicFile(event.target.files?.[0]); event.currentTarget.value = '' }} /></label>{displaySettings.backgroundMusicName && <><label className="display-winner-toggle"><input type="checkbox" checked={displaySettings.backgroundMusicEnabled} onChange={(event) => updateDisplaySettings({ backgroundMusicEnabled: event.target.checked })} /> Phát nhạc nền</label><button type="button" className="text-button" onClick={() => void clearMusic()}>Gỡ nhạc</button></>}<small>MP3, WAV hoặc định dạng âm thanh trình duyệt hỗ trợ; tối đa 20 MB. Nhạc được lưu cho sự kiện này trên thiết bị hiện tại.</small></div>
            <div className="display-settings-grid">
              <label>Kích thước logo <strong>{displaySettings.logoSize}px</strong><input type="range" min="40" max="220" step="4" value={displaySettings.logoSize} onChange={(event) => updateDisplaySettings({ logoSize: Number(event.target.value) })} /></label>
              <label>Tốc độ vòng quay <strong>{displaySettings.wheelSpeed}° / giây</strong><input type="range" min="10" max="180" step="5" value={displaySettings.wheelSpeed} onChange={(event) => updateDisplaySettings({ wheelSpeed: Number(event.target.value) })} /><small>Có thể chỉnh rất chậm hoặc tăng tốc.</small></label>
              <label>Thời gian quay <strong>{displaySettings.spinSeconds} giây</strong><input type="range" min="3" max="30" step="1" value={displaySettings.spinSeconds} onChange={(event) => updateDisplaySettings({ spinSeconds: Number(event.target.value) })} /><small>Thời gian vòng hoa quay trước khi chọn điểm dừng.</small></label>
              <label>Thời gian hiện thẻ CHÚC MỪNG <strong>{displaySettings.winnerDisplaySeconds === 0 ? 'Tắt' : `${displaySettings.winnerDisplaySeconds} giây`}</strong><input type="range" min="0" max="30" step="1" value={displaySettings.winnerDisplaySeconds} onChange={(event) => updateDisplaySettings({ winnerDisplaySeconds: Number(event.target.value) })} /><small>Điều chỉnh thời gian hiện tên người trúng và giải thưởng sau khi hoa vào bình; mặc định 5 giây, 0 giây để tắt.</small></label>
              <label>Thời gian bắt hoa <strong>{displaySettings.captureSeconds.toFixed(1)} giây</strong><input type="range" min="1" max="10" step="0.5" value={displaySettings.captureSeconds} onChange={(event) => updateDisplaySettings({ captureSeconds: Number(event.target.value) })} /><small>Thời gian ngắn hơn sẽ làm hoa vào bình nhanh hơn.</small></label>
              <label className="display-winner-toggle">Danh sách trúng giải <strong>{displaySettings.showWinnerList ? 'Đang hiện' : 'Đang ẩn'}</strong><input type="checkbox" checked={displaySettings.showWinnerList} onChange={(event) => updateDisplaySettings({ showWinnerList: event.target.checked })} /></label>
            </div>
            {logoError && <p className="form-error" role="alert">{logoError}</p>}
          </section>}

          {message && <div className="participants-success" role="status"><span>✓</span>{message}<button onClick={() => setMessage('')} aria-label="Đóng thông báo">×</button></div>}
          {error && <div className="events-error" role="alert"><span>!</span><p>{error}</p>{eventId && <button className="secondary-button" onClick={() => void refreshSnapshot(eventId)}>Tải lại</button>}</div>}

          {eventId && <>
            {snapshotLoading ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang khôi phục trạng thái trò chơi…</p></div> : <>
              {hasPendingRecovery && reservedDraw && <section className="recovery-card"><div className="recovery-symbol">↻</div><div className="recovery-copy"><span className="eyebrow dark-eyebrow">PHỤC HỒI LƯỢT BẮT</span><h3>Có lượt bắt chưa xác nhận</h3><p><strong>{reservedDraw.participant_name}</strong> · {rounds.find((round) => round.id === reservedDraw.round_id)?.prize_name ?? 'Giải thưởng'} · Lượt bắt được giữ từ {new Date(reservedDraw.reserved_at).toLocaleString('vi-VN')}.</p><small>Kết quả chưa được công bố. Hệ thống sẽ tiếp tục đúng mục tiêu này, không chọn người khác.</small></div><button className="primary-button" disabled={actionBusy} onClick={() => void runControlAction()}>{actionBusy ? 'Đang khôi phục…' : 'Khôi phục lượt bắt'} <span aria-hidden="true">→</span></button></section>}

              {!hasPendingRecovery && <section className="game-state-card">
                <div className={`game-state-orb state-${status}`}><span>{status === 'paused' ? 'Ⅱ' : status === 'completed' ? '✓' : status === 'round_completed' ? '✦' : status === 'capturing' ? '✿' : status === 'no_eligible_participants' ? '!' : '▶'}</span></div>
                <div className="game-state-copy"><span className="eyebrow dark-eyebrow">TRẠNG THÁI HIỆN TẠI</span><h3>{status === 'paused' ? 'Đang tạm dừng' : status === 'running' ? 'Đang chạy' : status === 'capturing' ? 'Đang bắt hoa' : status === 'round_completed' ? 'Đã hoàn tất giải' : status === 'completed' ? 'Sự kiện hoàn tất' : status === 'no_eligible_participants' ? 'Thiếu người đủ điều kiện' : 'Sẵn sàng'}</h3><p>{currentRound ? `${currentRound.prize_name} · ${currentRound.winner_count} người trúng` : 'Chọn sự kiện và tạo giải thưởng để bắt đầu.'}</p>{currentRound && <small>{status === 'round_completed' ? 'Đợi quản trị viên nhấn START để mở giải tiếp theo.' : 'Chưa chạy hoạt ảnh hoặc chọn người; Canvas sẽ được nối sau bước điều khiển.'}</small>}</div>
                <div className="game-control-action"><button className={status === 'paused' ? 'resume-button' : 'primary-button'} disabled={actionBusy || snapshotLoading || (!activeState && status !== 'paused' && !currentRound) || status === 'completed'} onClick={() => void runControlAction()}>{actionBusy ? 'Đang xử lý…' : actionLabel}{(activeState || status === 'paused') && <span aria-hidden="true">{status === 'paused' ? '▶' : 'Ⅱ'}</span>}</button><span>Thao tác chỉ dành cho Admin</span></div>
              </section>}

              {currentDraw && <section className="active-draw-card"><div className="active-draw-icon">✿</div><div><span className="eyebrow dark-eyebrow">MỤC TIÊU ĐÃ GIỮ</span><h3>{currentDraw.participant_name}</h3><p>{currentDraw.department || 'Chưa có phòng ban'} <span>·</span> {currentDraw.company || 'Chưa có công ty'}</p><small>Draw ID: {currentDraw.draw_id} · Chưa ghi nhận kết quả cho đến khi hoạt ảnh hoàn tất và backend xác nhận.</small></div><span className="event-status status-draft">{status === 'paused' ? 'ĐÃ TẠM DỪNG' : 'ĐANG CHỜ CANVAS'}</span></section>}

              {currentRound && <section className="game-round-summary"><div><span className="eyebrow dark-eyebrow">GIẢI ĐANG CHỌN</span><h3>{currentRound.prize_name}</h3><p>Thứ tự {currentRound.round_number} <span>·</span> Cần {winnerSlotsLeft} người trúng</p></div><span className={`event-status status-${currentRound.status === 'completed' ? 'completed' : currentRound.status === 'in_progress' ? 'active' : 'draft'}`}>{currentRound.status === 'completed' ? 'ĐÃ HOÀN TẤT' : currentRound.status === 'in_progress' ? 'ĐANG DIỄN RA' : 'CHƯA BẮT ĐẦU'}</span></section>}

              {!currentRound && rounds.length === 0 && <div className="select-event-hint">Sự kiện này chưa có giải thưởng. <Link to="/admin/prizes">Thêm giải thưởng</Link> rồi quay lại đây.</div>}
              {status === 'completed' && <div className="select-event-hint">Tất cả giải đã hoàn tất. Sự kiện sẽ không tự chạy lại.</div>}
            </>}
          </>}
        </div>
      </section>
    </main>
  )
}
