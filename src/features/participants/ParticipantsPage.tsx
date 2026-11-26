import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { AdminSidebar } from '../../components/AdminSidebar'
import { useAuthSession } from '../../hooks/useAuthSession'
import { hasAdminRole } from '../../lib/authorization'
import { GAME_BROADCAST_CHANNEL, SELECTED_EVENT_KEY } from '../../lib/constants'
import { listEvents, type GameEvent } from '../../services/events'
import { addParticipants, clearEventParticipants, listParticipants, setParticipantEligibility, type Participant, type ParticipantInput } from '../../services/participants'
import { downloadParticipantTemplate, MAX_IMPORT_ROWS, parseParticipantFile, suggestColumn, type ParsedParticipantFile } from './import-utils'

type FieldMapping = { full_name: string; department: string; company: string }
type PreviewRow = ParticipantInput & { rowNumber: number; issues: string[]; warnings: string[]; included: boolean }

function normalizeIdentityPart(value: string | null | undefined) {
  return (value ?? '')
    .trim()
    .toLocaleLowerCase('vi-VN')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
}

function participantIdentity(fullName: string, department: string | null, company: string | null) {
  return [fullName, department, company].map(normalizeIdentityPart).join('\u001f')
}

function RoleGuard({ session, loading, children }: { session: Session | null; loading: boolean; children: ReactNode }) {
  const location = useLocation()
  if (loading) return <main className="loading-screen"><span className="loading-flower">✿</span><p>Đang kiểm tra phiên đăng nhập…</p></main>
  if (!session) return <Navigate to="/" replace state={{ from: location }} />
  if (!hasAdminRole(session)) {
    return <main className="access-denied"><h1>Tài khoản chưa được cấp quyền</h1><p>Hãy nhờ quản trị hệ thống cấp quyền Admin rồi đăng nhập lại.</p><Link className="secondary-button" to="/admin">Về tổng quan</Link></main>
  }
  return children
}

export function ParticipantsPage() {
  const { session, loading: authLoading } = useAuthSession()
  return <RoleGuard session={session} loading={authLoading}><ParticipantsWorkspace session={session!} /></RoleGuard>
}

function ParticipantsWorkspace({ session }: { session: Session }) {
  const [events, setEvents] = useState<GameEvent[]>([])
  const [eventId, setEventId] = useState(() => localStorage.getItem(SELECTED_EVENT_KEY) ?? '')
  const [eventsLoading, setEventsLoading] = useState(true)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [participantsLoading, setParticipantsLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [fileName, setFileName] = useState('')
  const [parsedFile, setParsedFile] = useState<ParsedParticipantFile | null>(null)
  const [mapping, setMapping] = useState<FieldMapping>({ full_name: '', department: '', company: '' })
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null)
  const [importError, setImportError] = useState('')
  const [validating, setValidating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [eligibilityBusy, setEligibilityBusy] = useState<string | null>(null)
  const [clearingParticipants, setClearingParticipants] = useState(false)
  const [clearError, setClearError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const selectedEvent = events.find((event) => event.id === eventId) ?? null
  const eligibleCount = useMemo(() => participants.filter((participant) => participant.is_eligible).length, [participants])
  const includedCount = previewRows?.filter((row) => row.included && row.issues.length === 0).length ?? 0
  const selectableCount = previewRows?.filter((row) => row.issues.length === 0).length ?? 0
  const safeCount = previewRows?.filter((row) => row.issues.length === 0 && row.warnings.length === 0).length ?? 0
  const warningCount = previewRows?.filter((row) => row.warnings.length > 0).length ?? 0
  const issueCount = previewRows?.filter((row) => row.issues.length > 0).length ?? 0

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
      if (active) setLoadError('Không tải được sự kiện. Kiểm tra kết nối và quyền Supabase.')
    }).finally(() => {
      if (active) setEventsLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!eventId) {
      setParticipants([])
      return
    }
    let active = true
    setParticipantsLoading(true)
    setLoadError('')
    void listParticipants(eventId).then((rows) => {
      if (active) setParticipants(rows)
    }).catch(() => {
      if (active) setLoadError('Không tải được người tham gia. Có thể migration chưa được áp dụng hoặc RLS chưa cấp quyền.')
    }).finally(() => {
      if (active) setParticipantsLoading(false)
    })
    return () => { active = false }
  }, [eventId])

  function chooseEvent(nextEventId: string) {
    setEventId(nextEventId)
    setSuccessMessage('')
    setClearError('')
    if (nextEventId) localStorage.setItem(SELECTED_EVENT_KEY, nextEventId)
    else localStorage.removeItem(SELECTED_EVENT_KEY)
  }

  async function clearParticipants() {
    if (!eventId || participants.length === 0 || !selectedEvent || clearingParticipants) return
    const confirmed = window.confirm(`Xóa toàn bộ ${participants.length.toLocaleString('vi-VN')} người tham gia khỏi sự kiện “${selectedEvent.name}”? Thao tác này không thể hoàn tác. Nếu sự kiện đã có lượt quay hoặc kết quả, hãy đưa sự kiện về Bản nháp trước.`)
    if (!confirmed) return
    setClearingParticipants(true)
    setClearError('')
    setSuccessMessage('')
    try {
      const removedCount = await clearEventParticipants(eventId)
      setParticipants([])
      setPreviewRows(null)
      setSuccessMessage(`Đã xóa ${removedCount.toLocaleString('vi-VN')} người khỏi danh sách sự kiện.`)
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(GAME_BROADCAST_CHANNEL)
        channel.postMessage({ type: 'participants-cleared', eventId })
        channel.close()
      }
    } catch (error) {
      setClearError(error instanceof Error ? error.message : 'Không xóa được danh sách người tham gia.')
    } finally {
      setClearingParticipants(false)
    }
  }

  function resetImport() {
    setFileName('')
    setParsedFile(null)
    setMapping({ full_name: '', department: '', company: '' })
    setPreviewRows(null)
    setImportError('')
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    resetImport()
    setFileName(file.name)
    try {
      const parsed = await parseParticipantFile(file)
      setParsedFile(parsed)
      setMapping({
        full_name: suggestColumn(parsed.headers, 'full_name'),
        department: suggestColumn(parsed.headers, 'department'),
        company: suggestColumn(parsed.headers, 'company'),
      })
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Không đọc được tệp đã chọn.')
    }
  }

  async function validateRows() {
    if (!parsedFile || !eventId) return
    if (mapping.full_name === '') {
      setImportError('Hãy chọn cột Họ và tên trước khi kiểm tra.')
      return
    }
    const selectedColumns = [mapping.full_name, mapping.department, mapping.company].filter(Boolean)
    if (new Set(selectedColumns).size !== selectedColumns.length) {
      setImportError('Mỗi trường cần được ghép với một cột riêng.')
      return
    }
    setValidating(true)
    setImportError('')
    try {
      const existing = await listParticipants(eventId)
      const existingIdentities = new Set(existing.map((participant) => participantIdentity(participant.full_name, participant.department, participant.company)))
      const staged = parsedFile.rows.map((cells, index) => {
        const nameColumn = Number(mapping.full_name)
        const departmentColumn = mapping.department === '' ? -1 : Number(mapping.department)
        const companyColumn = mapping.company === '' ? -1 : Number(mapping.company)
        return {
          rowNumber: index + 2,
          full_name: cells[nameColumn]?.trim() ?? '',
          department: departmentColumn < 0 ? '' : cells[departmentColumn]?.trim() ?? '',
          company: companyColumn < 0 ? '' : cells[companyColumn]?.trim() ?? '',
        }
      })
      const occurrences = new Map<string, number>()
      for (const row of staged) {
        if (!row.full_name) continue
        const identity = participantIdentity(row.full_name, row.department || null, row.company || null)
        occurrences.set(identity, (occurrences.get(identity) ?? 0) + 1)
      }
      setPreviewRows(staged.map((row) => {
        const issues: string[] = []
        if (!row.full_name) issues.push('Thiếu họ và tên')
        else if (row.full_name.length > 160) issues.push('Họ tên quá 160 ký tự')
        if (row.department && row.department.length > 160) issues.push('Phòng ban quá 160 ký tự')
        if (row.company && row.company.length > 160) issues.push('Công ty quá 160 ký tự')
        const identity = participantIdentity(row.full_name, row.department || null, row.company || null)
        const warnings: string[] = []
        if (row.full_name && (occurrences.get(identity) ?? 0) > 1) warnings.push('Có dòng trùng thông tin trong tệp')
        if (row.full_name && existingIdentities.has(identity)) warnings.push('Thông tin này đã có trong sự kiện')
        return {
          ...row,
          department: row.department || null,
          company: row.company || null,
          issues,
          warnings,
          included: issues.length === 0 && warnings.length === 0,
        }
      }))
    } catch {
      setImportError('Không kiểm tra được mã hiện có trong sự kiện. Kiểm tra RLS/kết nối rồi thử lại.')
    } finally {
      setValidating(false)
    }
  }

  function togglePreviewRow(rowNumber: number, checked: boolean) {
    setPreviewRows((rows) => rows?.map((row) => row.rowNumber === rowNumber && row.issues.length === 0 ? { ...row, included: checked } : row) ?? null)
  }

  function toggleAllValid(checked: boolean) {
    setPreviewRows((rows) => rows?.map((row) => row.issues.length === 0 ? { ...row, included: checked } : row) ?? null)
  }

  async function importSelectedRows() {
    if (!eventId || !previewRows) return
    const chosen = previewRows.filter((row) => row.included && row.issues.length === 0)
    if (chosen.length === 0) return
    setImporting(true)
    setImportError('')
    try {
      await addParticipants(eventId, chosen.map((row) => ({
        full_name: row.full_name.trim(),
        department: row.department?.trim() || null,
        company: row.company?.trim() || null,
      })))
      setSuccessMessage(`Đã nhập ${chosen.length.toLocaleString('vi-VN')} người tham gia.`)
      setImportOpen(false)
      resetImport()
      setParticipants(await listParticipants(eventId))
    } catch {
      setImportError('Chưa nhập được dữ liệu. Có thể mã vừa được thêm ở phiên khác; hãy kiểm tra lại để không tạo dòng trùng.')
    } finally {
      setImporting(false)
    }
  }

  async function toggleEligibility(participant: Participant, checked: boolean) {
    if (!eventId) return
    setEligibilityBusy(participant.id)
    setLoadError('')
    setParticipants((rows) => rows.map((row) => row.id === participant.id ? { ...row, is_eligible: checked } : row))
    try {
      await setParticipantEligibility(participant.id, eventId, checked)
    } catch {
      setParticipants((rows) => rows.map((row) => row.id === participant.id ? { ...row, is_eligible: participant.is_eligible } : row))
      setLoadError(`Không cập nhật được trạng thái của ${participant.full_name}.`)
    } finally {
      setEligibilityBusy(null)
    }
  }

  return (
    <main className="admin-shell">
      <AdminSidebar session={session} section="participants" />
      <section className="admin-main">
        <header className="admin-header"><div><span className="breadcrumb">Lucky Blossom <b>/</b> Người tham gia</span><h1>Người tham gia <span>✦</span></h1></div><div className="header-status"><span className="status-dot" /> Phiên đã xác thực</div></header>
        <div className="admin-content participants-content">
          <div className="participants-heading"><div><span className="eyebrow dark-eyebrow">DANH SÁCH DỰ THƯỞNG</span><h2>Người tham gia</h2><p>Nhập danh sách, kiểm tra dữ liệu và chọn người đủ điều kiện.</p></div>
            <div className="participant-heading-actions"><Link className="secondary-button" to="/admin/events">Quản lý sự kiện</Link><button className="primary-button" onClick={() => { setImportOpen((value) => !value); setSuccessMessage(''); setImportError('') }} disabled={!eventId}>⇧ &nbsp;Nhập danh sách</button></div>
          </div>

          {eventsLoading ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải sự kiện…</p></div> : events.length === 0 ? <div className="events-empty"><span>♧</span><h3>Chưa có sự kiện</h3><p>Tạo sự kiện trước, sau đó nhập danh sách người tham gia.</p><Link className="secondary-button" to="/admin/events">Tạo sự kiện</Link></div> : <div className="selected-event-bar"><label htmlFor="participant-event">Sự kiện</label><select id="participant-event" value={eventId} onChange={(event) => chooseEvent(event.target.value)}><option value="">Chọn sự kiện…</option>{events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}</select>{selectedEvent && <span className={`event-status status-${selectedEvent.status}`}>{selectedEvent.status === 'active' ? 'Đang diễn ra' : selectedEvent.status === 'completed' ? 'Đã hoàn tất' : 'Bản nháp'}</span>}</div>}

          {successMessage && <div className="participants-success" role="status"><span>✓</span>{successMessage}<button onClick={() => setSuccessMessage('')} aria-label="Đóng thông báo">×</button></div>}
          {loadError && <div className="events-error" role="alert"><span>!</span><p>{loadError}</p><button className="secondary-button" onClick={() => eventId && void listParticipants(eventId).then(setParticipants).catch(() => undefined)}>Thử lại</button></div>}

          {importOpen && eventId && <section className="import-panel">
            <div className="event-form-heading"><div><span className="eyebrow dark-eyebrow">NHẬP DỮ LIỆU</span><h3>Thêm người tham gia</h3></div><button type="button" className="close-button" onClick={() => { setImportOpen(false); resetImport() }} aria-label="Đóng nhập dữ liệu">×</button></div>
            <div className="import-top-actions"><p>Chọn tệp Excel hoặc CSV. Tệp được xử lý ngay trên trình duyệt và không tải lên Storage.</p><button className="text-button" onClick={downloadParticipantTemplate}>Tải mẫu CSV</button></div>
            <label className="file-drop"><input type="file" accept=".xlsx,.xls,.csv" onChange={(event) => void handleFileChange(event)} /><span className="upload-symbol">⇧</span><strong>{fileName || 'Chọn tệp danh sách'}</strong><small>Định dạng .xlsx, .xls, .csv · Tối đa 10 MB / {MAX_IMPORT_ROWS.toLocaleString('vi-VN')} dòng</small></label>
            {parsedFile && <>
              <div className="column-mapping"><div className="mapping-title"><strong>Đối chiếu cột</strong><span>{parsedFile.rows.length.toLocaleString('vi-VN')} dòng dữ liệu</span></div>
                <label>Họ và tên <b>*</b><select value={mapping.full_name} onChange={(event) => { setMapping({ ...mapping, full_name: event.target.value }); setPreviewRows(null) }}><option value="">Chọn cột…</option>{parsedFile.headers.map((header, index) => <option value={String(index)} key={`name-${index}`}>{header || `Cột ${index + 1}`}</option>)}</select></label>
                <label>Phòng ban<select value={mapping.department} onChange={(event) => { setMapping({ ...mapping, department: event.target.value }); setPreviewRows(null) }}><option value="">Không nhập</option>{parsedFile.headers.map((header, index) => <option value={String(index)} key={`dept-${index}`}>{header || `Cột ${index + 1}`}</option>)}</select></label>
                <label>Công ty<select value={mapping.company} onChange={(event) => { setMapping({ ...mapping, company: event.target.value }); setPreviewRows(null) }}><option value="">Không nhập</option>{parsedFile.headers.map((header, index) => <option value={String(index)} key={`company-${index}`}>{header || `Cột ${index + 1}`}</option>)}</select></label>
                <button className="secondary-button validate-button" onClick={() => void validateRows()} disabled={validating}>{validating ? 'Đang kiểm tra…' : 'Kiểm tra & xem trước'}</button>
              </div>
              {previewRows && <div className="preview-section"><div className="preview-summary"><div><strong>{includedCount.toLocaleString('vi-VN')}</strong> sẽ nhập <span>·</span> {safeCount.toLocaleString('vi-VN')} không trùng <span>·</span> {warningCount.toLocaleString('vi-VN')} nghi trùng <span>·</span> {issueCount.toLocaleString('vi-VN')} lỗi</div><button className="text-button" onClick={() => toggleAllValid(includedCount !== selectableCount)}>{includedCount === selectableCount ? 'Bỏ chọn tất cả' : 'Chọn tất cả dòng không lỗi'}</button></div>
                <div className="preview-table-wrap"><table className="participant-table preview-table"><thead><tr><th><span className="sr-only">Chọn</span></th><th>Dòng</th><th>Họ và tên</th><th>Phòng ban</th><th>Công ty</th><th>Kiểm tra</th></tr></thead><tbody>{previewRows.map((row) => <tr className={row.issues.length ? 'row-invalid' : row.warnings.length ? 'row-warning' : ''} key={row.rowNumber}><td><input aria-label={`Nhập dòng ${row.rowNumber}`} type="checkbox" disabled={row.issues.length > 0 || importing} checked={row.included} onChange={(event) => togglePreviewRow(row.rowNumber, event.target.checked)} /></td><td>{row.rowNumber}</td><td>{row.full_name || <em>Trống</em>}</td><td>{row.department || '—'}</td><td>{row.company || '—'}</td><td>{row.issues.length ? <span className="row-issues">{row.issues.join(' · ')}</span> : row.warnings.length ? <span className="row-warning-text">{row.warnings.join(' · ')}</span> : <span className="row-valid">Hợp lệ</span>}</td></tr>)}</tbody></table></div>
                <div className="import-footer"><span>Dòng thiếu họ tên bị loại; nghi trùng cần được bạn xác nhận bằng cách chọn.</span><button className="primary-button" onClick={() => void importSelectedRows()} disabled={importing || includedCount === 0}>{importing ? 'Đang nhập…' : `Nhập ${includedCount.toLocaleString('vi-VN')} người`} <span aria-hidden="true">→</span></button></div>
              </div>}
            </>}
            {importError && <p className="form-error import-error" role="alert">{importError}</p>}
          </section>}

          {eventId && <section className="participant-list-section"><div className="participant-list-heading"><div><h3>Danh sách</h3><p>{participants.length.toLocaleString('vi-VN')} người · {eligibleCount.toLocaleString('vi-VN')} đủ điều kiện</p></div><div className="participant-list-actions">{participants.length > 0 && <><span className="participant-count-pill">{eligibleCount} / {participants.length} ĐỦ ĐIỀU KIỆN</span><button type="button" className="clear-participants-button" onClick={() => void clearParticipants()} disabled={clearingParticipants || participantsLoading || importing || Boolean(eligibilityBusy)}>{clearingParticipants ? 'Đang xóa…' : 'Xóa toàn bộ danh sách'}</button></>}</div></div>
            {clearError && <p className="form-error" role="alert">{clearError}</p>}
            {!participantsLoading && participants.length === 0 && !loadError ? <div className="participants-empty"><span>✿</span><strong>Danh sách đang trống</strong><p>Nhập tệp để thêm người tham gia vào sự kiện này.</p><button className="secondary-button" onClick={() => setImportOpen(true)}>＋ Nhập danh sách</button></div> : participantsLoading ? <div className="events-loading"><span className="loading-flower">✿</span><p>Đang tải danh sách…</p></div> : participants.length > 0 && <div className="participant-table-wrap"><table className="participant-table"><thead><tr><th>Họ và tên</th><th>Phòng ban</th><th>Công ty</th><th>Đủ điều kiện</th></tr></thead><tbody>{participants.map((participant) => <tr className={participant.is_eligible ? '' : 'participant-excluded'} key={participant.id}><td>{participant.full_name}</td><td>{participant.department || '—'}</td><td>{participant.company || '—'}</td><td><label className="eligibility-toggle"><input type="checkbox" checked={participant.is_eligible} disabled={eligibilityBusy === participant.id} onChange={(event) => void toggleEligibility(participant, event.target.checked)} /><span>{participant.is_eligible ? 'Có' : 'Đã bỏ chọn'}</span></label></td></tr>)}</tbody></table></div>}
          </section>}
          {!eventId && !eventsLoading && events.length > 0 && <div className="select-event-hint">Chọn một sự kiện để xem và quản lý người tham gia.</div>}
        </div>
      </section>
    </main>
  )
}
