import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={`brand${compact ? ' brand-compact' : ''}`} to="/">
      <span className="brand-mark" aria-hidden="true">✿</span>
      <span><strong>Lucky Blossom</strong>{!compact && <small>Săn Hoa Mai May Mắn</small>}</span>
    </Link>
  )
}

type AdminSection = 'overview' | 'events' | 'participants' | 'prizes' | 'game'

export function AdminSidebar({ session, section }: { session: Session; section: AdminSection }) {
  const [signingOut, setSigningOut] = useState(false)

  async function signOut() {
    if (!supabase) return
    setSigningOut(true)
    await supabase.auth.signOut()
    setSigningOut(false)
  }

  return (
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-label">KHÔNG GIAN SỰ KIỆN</div>
      <Link className={`side-item${section === 'overview' ? ' active' : ''}`} to="/admin"><span>◈</span> Tổng quan</Link>
      <Link className={`side-item${section === 'events' ? ' active' : ''}`} to="/admin/events"><span>♧</span> Sự kiện</Link>
      <Link className={`side-item${section === 'participants' ? ' active' : ''}`} to="/admin/participants"><span>✿</span> Người tham gia</Link>
      <Link className={`side-item${section === 'prizes' ? ' active' : ''}`} to="/admin/prizes"><span>✧</span> Giải thưởng</Link>
      <Link className={`side-item${section === 'game' ? ' active' : ''}`} to="/admin/game"><span>▶</span> Điều khiển</Link>
      <div className="sidebar-bottom"><div className="profile-avatar">{session.user.email?.slice(0, 1).toUpperCase() ?? 'A'}</div><div className="profile-text"><strong>Quản trị viên</strong><small>{session.user.email}</small></div><button className="icon-button" onClick={signOut} disabled={signingOut} title="Đăng xuất" aria-label="Đăng xuất">↗</button></div>
    </aside>
  )
}
