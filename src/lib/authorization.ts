import type { Session } from '@supabase/supabase-js'

// Roles are read from server-managed app_metadata, never user-editable user_metadata.
export function hasAdminRole(session: Session | null) {
  const metadata = session?.user.app_metadata
  return metadata?.role === 'admin' || (Array.isArray(metadata?.roles) && metadata.roles.includes('admin'))
}
