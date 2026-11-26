import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { AdminSidebar } from '../../components/AdminSidebar'
import { useAuthSession } from '../../hooks/useAuthSession'
import { hasAdminRole } from '../../lib/authorization'
import { SELECTED_EVENT_KEY } from '../../lib/constants'
import { listEvents, type GameEvent } from '../../services/events'
import { createPrizeRound, listPrizeRounds, reorderPrizeRounds, updatePrizeRound, type PrizeRound } from '../../services/prizeRounds'

function PrizeRoleGuard({ session, loading, children }: { session: Session | null; loading: boolean; children: ReactNode }) {
  const location = useLocation()
  if (loading) return <main className="loading-screen"><span className="loading-flower">✿</span><p>Đang kiểm tra phiên đăng nhập…</p></main>
  if (!session) return <Navigate to="/" replace state={{ from: location }} />
  if (!hasAdminRole(session)) return <main className="access-denied"><h1>Tài khoản chưa được cấp quyền</h1><p>Hãy nhờ quản trị hệ thống cấp quyền Admin rồi đăng nhập lại.</p><Link className="secondary-button" to="/admin">Về tổng quan</Link></main>
  return children
}

export function PrizeRoundsPage() {
  const { session, loading } = useAuthSession()
  return <PrizeRoleGuard session={session} loading={loading}><PrizeWorkspace session={session!} /></PrizeRoleGuard>
}

function PrizeWorkspace({ session }: { session: Session }) {
  const [events, setEvents] = useState<GameEvent[]>([])
  const [eventId, setEventId] = useState(() => localStorage.getItem(SELECTED_EVENT_KEY) ?? '')
  const [rounds, setRounds] = useState<PrizeRound[]>([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [loadingRounds, setLoadingRounds] = useState(false)
  const [pageError, setPageError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [prizeName, setPrizeName] = useState('')
  const [winnerCount, setWinnerCount] = useState('1')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  const selectedEvent = events.find((event) => event.id === eventId) ?? null
  const totalWinners = useMemo(() => rounds.reduce((total, round) => total + round.winner_count, 0), [rounds])

  useEffect(() => {
    let active = true
    void listEvents().then((rows) => {
      if (!active) return
      setEvents(rows)
      const savedEvent = localStorage.getItem(SELECTED_EVENT_KEY) ?? ''
      if (savedEvent && rows.some((event) => event.id === savedEvent)) setEventId(savedEvent)
      else if (savedEvent) {
        localStorage.removeItem(SELECTED_EVENT_KEY)
        setEventId('')
      }
    }).catch(() => {
      if (active) setPageError('Không tải được sự kiện. Kiểm tra kết nối và quyền Supabase.')
    }).finally(() => {
      if (active) setLoadingEvents(false)
    })
    return () => { active = false }
  }, [])

  async function refreshRounds(forEventId: string) {
    setLoadingRounds(true)
    setPageError('')
    try {
      setRounds(await listPrizeRounds(forEventId))
    } catch {
      setPageError('Không tải được giải thưởng. Có thể migration chưa được áp dụng hoặc RLS chưa cấp quyền.')
    } finally {
      setLoadingRounds(false)
    }
  }

  useEffect(() => {
    if (eventId) void refreshRounds(eventId)
    else setRounds([])
    // refresh on event change; the selected event is the only input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  function chooseEvent(nextEventId: string) {
    setEventId(nextEventId)
    setSuccessMessage('')
    setPageError('')
    if (nextEventId) localStorage.setItem(SELECTED_EVENT_KEY, nextEventId)
    else localStorage.removeItem(SELECTED_EVENT_KEY)
  }

  function openCreate() {
    setEditingId(null)
    setPrizeName('')
    setWinnerCount('1')
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(round: PrizeRound) {
    setEditingId(round.id)
    setPrizeName(round.prize_name)
    setWinnerCount(String(round.winner_count))
    setFormError('')
    setFormOpen(true)
  }

  async function submitPrize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!eventId) return
    const count = Number(winnerCount)
    if (!Number.isInteger(count) || count < 1 || count > 10000) {
      setFormError('Số người trúng phải là số nguyên từ 1 đến 10.000.')
      return
    }
    if (!prizeName.trim()) {
      setFormError('Nhập tên giải thưởng.')
      return
    }
    setSaving(true)
    setFormError('')
    setPageError('')
    try {
      if (editingId) await updatePrizeRound(editingId, prizeName.trim(), count)
      else await createPrizeRound(eventId, prizeName.trim(), count, rounds.length + 1)
      setFormOpen(false)
      setSuccessMessage(editingId ? 'Đã cập nhật giải thưởng.' : 'Đã thêm giải thưởng.')
      await refreshRounds(eventId)
    } catch {
      setFormError('Không lưu được giải thưởng. Kiểm tra migration, kết nối và quyền RLS.')
    } finally {
      setSaving(false)
    }
  }

  async function moveRound(index: number, direction: -1 | 1) {
    if (!eventId) return
    const target = index + direction
    if (target < 0 || target >= rounds.length) return
    const ordered = [...rounds]
    ;[ordered[index], ordered[target]] = [ordered[target], ordered[index]]
    setReordering(true)
    setPageError('')
    try {
      await reorderPrizeRounds(eventId, ordered.map((round) => round.id))
      setRounds(await listPrizeRounds(eventId))
      setSuccessMessage('Đã cập nhật thứ tự giải.')
    } catch {
      setPageError('Chưa đổi được thứ tự. Hãy xác nhận migration prize_rounds đã tạo RPC reorder_prize_rounds.')
    } finally {
      setReordering(false)
    }
  }

  return (
    <main className="admin-shell">
      <AdminSidebar session={session} section="prizes" />
      <section className="admin-main">
        <header className="admin-header"><div><span className="breadcrumb">Lucky Blossom <b>/</b> Giải thưởng</span><h1>Quản lý giải thưởng <span>✦</span></h1></div><div className="header-status"><span className="status-dot" /> Phiên đã xác thực</div></header>
        <div className="admin-content prizes-content">
          <div className="prizes-heading"><div><span className="eyebrow dark-eyebrow">CƠ CẤU GIẢI</span><h2>Giải thưởng</h2><p>Sắp xếp thứ tự và đặt số người trúng cho từng giải.</p></div><button className="primary-button" onClick={openCreate} disabled={!eventId}>＋ &nbsp;Thêm giải</button></div>

          {loadingEvents ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải sự kiện…</p></div> : events.length === 0 ? <div className="events-empty"><span>♧</span><h3>Chưa có sự kiện</h3><p>Tạo sự kiện trước khi thêm giải thưởng.</p><Link className="secondary-button" to="/admin/events">Tạo sự kiện</Link></div> : <div className="selected-event-bar"><label htmlFor="prize-event">Sự kiện</label><select id="prize-event" value={eventId} onChange={(event) => chooseEvent(event.target.value)}><option value="">Chọn sự kiện…</option>{events.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>{selectedEvent && <span className={`event-status status-${selectedEvent.status}`}>{selectedEvent.status === 'active' ? 'Đang diễn ra' : selectedEvent.status === 'completed' ? 'Đã hoàn tất' : 'Bản nháp'}</span>}</div>}

          {successMessage && <div className="participants-success" role="status"><span>✓</span>{successMessage}<button onClick={() => setSuccessMessage('')} aria-label="Đóng thông báo">×</button></div>}
          {pageError && <div className="events-error" role="alert"><span>!</span><p>{pageError}</p>{eventId && <button className="secondary-button" onClick={() => void refreshRounds(eventId)}>Thử lại</button>}</div>}

          {formOpen && eventId && <form className="event-form-card prize-form" onSubmit={submitPrize}>
            <div className="event-form-heading"><div><span className="eyebrow dark-eyebrow">{editingId ? 'CHỈNH SỬA' : 'GIẢI MỚI'}</span><h3>{editingId ? 'Cập nhật giải thưởng' : 'Thêm giải thưởng'}</h3></div><button type="button" className="close-button" onClick={() => setFormOpen(false)} aria-label="Đóng biểu mẫu">×</button></div>
            <div className="event-form-grid">
              <label className="field-wide">Tên giải thưởng <span>*</span><input autoFocus required maxLength={160} value={prizeName} onChange={(event) => setPrizeName(event.target.value)} placeholder="Ví dụ: Giải Khuyến Khích" /></label>
              <label>Số người trúng <span>*</span><input type="number" min={1} max={10000} step={1} required value={winnerCount} onChange={(event) => setWinnerCount(event.target.value)} /></label>
              {editingId && <label>Trạng thái<input value={rounds.find((round) => round.id === editingId)?.status === 'completed' ? 'Đã hoàn tất' : rounds.find((round) => round.id === editingId)?.status === 'in_progress' ? 'Đang diễn ra' : 'Chưa bắt đầu'} readOnly /></label>}
            </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="event-form-actions"><button type="button" className="secondary-button" onClick={() => setFormOpen(false)}>Hủy</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : editingId ? 'Lưu thay đổi' : 'Thêm giải'} <span aria-hidden="true">→</span></button></div>
          </form>}

          {eventId && <section className="prize-list-section"><div className="prize-list-heading"><div><h3>Danh sách giải</h3><p>{rounds.length} giải <span>·</span> {totalWinners.toLocaleString('vi-VN')} suất trúng</p></div>{rounds.length > 0 && <span className="prize-sequence-label">THỨ TỰ CHẠY GIẢI</span>}</div>
            {loadingRounds ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải giải thưởng…</p></div> : rounds.length === 0 && !pageError ? <div className="events-empty"><span>✧</span><h3>Chưa có giải thưởng</h3><p>Thêm giải đầu tiên, sau đó điều chỉnh số người trúng và thứ tự.</p><button className="secondary-button" onClick={openCreate}>＋ Thêm giải đầu tiên</button></div> : rounds.length > 0 && <div className="prize-list">{rounds.map((round, index) => <article className="prize-card" key={round.id}>
              <div className="prize-order"><span>{String(index + 1).padStart(2, '0')}</span><div className="order-buttons"><button onClick={() => void moveRound(index, -1)} disabled={index === 0 || reordering} aria-label={`Chuyển ${round.prize_name} lên`}>⌃</button><button onClick={() => void moveRound(index, 1)} disabled={index === rounds.length - 1 || reordering} aria-label={`Chuyển ${round.prize_name} xuống`}>⌄</button></div></div>
              <div className="prize-card-copy"><span className="prize-kicker">GIẢI {String(index + 1).padStart(2, '0')}</span><h4>{round.prize_name}</h4><span className="prize-status">{round.status === 'in_progress' ? 'Đang diễn ra' : round.status === 'completed' ? 'Đã hoàn tất' : 'Chưa bắt đầu'}</span></div>
              <div className="prize-winner-count"><strong>{round.winner_count}</strong><span>NGƯỜI TRÚNG</span></div>
              <button className="edit-event-button" onClick={() => openEdit(round)}>Chỉnh sửa</button>
            </article>)}</div>}
          </section>}
          {!eventId && !loadingEvents && events.length > 0 && <div className="select-event-hint">Chọn sự kiện để cấu hình cơ cấu giải thưởng.</div>}
          <p className="prize-note">Trạng thái giải được cập nhật bởi luồng trò chơi; trang này chỉ quản lý tên, số lượng người trúng và thứ tự.</p>
        </div>
      </section>
    </main>
  )
}
