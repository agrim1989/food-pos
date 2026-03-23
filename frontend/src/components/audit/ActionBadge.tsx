import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { ActionType } from '@/types'

export default function ActionBadge({ action }: { action: ActionType }) {
  const map = {
    CREATE: { cls: 'badge-create', icon: Plus,   label: 'Created' },
    UPDATE: { cls: 'badge-update', icon: Pencil, label: 'Updated' },
    DELETE: { cls: 'badge-delete', icon: Trash2, label: 'Deleted' },
  }
  const { cls, icon: Icon, label } = map[action]
  return (
    <span className={cls}>
      <Icon size={10} />
      {label}
    </span>
  )
}
