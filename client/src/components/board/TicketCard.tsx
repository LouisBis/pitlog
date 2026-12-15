import { useMemo, useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import { PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import type { Ticket, Unit } from '@/types'
import { getUrgency, getValueRemaining, getEstimatedDays } from '@/lib/urgency'
import { getOperationLabel } from '@/lib/catalogI18n'
import { useDeleteTicket } from '@/queries/useTickets'
import { useTicketParts } from '@/queries/useTicketParts'
import TicketEditForm from './TicketEditForm'
import TicketCardBody from './TicketCardBody'
import styles from './TicketCard.module.css'

interface Props {
  ticket: Ticket
  currentValue: number
  valuePerDay: number | null
  unit: Unit
  /** Required in all contexts except DragOverlay, where mutations are disabled. */
  userEquipmentId?: number
  /** True when rendered inside DragOverlay — disables drag handle and mutations. */
  overlay?: boolean
  /** Forces the edit form open (e.g. after a blocked drop to part_ordered). */
  forceEdit?: boolean
  onForceEditDone?: () => void
}

/** Displays a ticket in read mode with urgency badges and parts list. Switches to edit mode inline. */
export default function TicketCard({
  ticket,
  currentValue,
  valuePerDay,
  unit,
  userEquipmentId,
  overlay = false,
  forceEdit = false,
  onForceEditDone,
}: Props) {
  const { t } = useTranslation()
  const [editingLocal, setEditingLocal] = useState(false)
  const editing = editingLocal || forceEdit
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const { mutate: deleteTicket, isPending: isDeleting } = useDeleteTicket(userEquipmentId ?? 0)
  const { data: parts = [] } = useTicketParts(ticket.id)

  // --- Drag setup ---
  // Drag is disabled on overlay cards (they live inside DragOverlay and must not re-trigger dnd)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: ticket.id,
    data: { status: ticket.status },
    disabled: overlay || editing || ticket.status === 'done',
  })

  // --- Urgency computation ---
  const urgency = useMemo(
    () => getUrgency(ticket, currentValue, valuePerDay),
    [ticket, currentValue, valuePerDay],
  )
  const remaining = useMemo(() => getValueRemaining(ticket, currentValue), [ticket, currentValue])
  const estimatedDays = useMemo(
    () => (valuePerDay ? getEstimatedDays(ticket, currentValue, valuePerDay) : null),
    [ticket, currentValue, valuePerDay],
  )

  // --- Label formatting ---
  const valueLabel =
    remaining === null || unit === 'none'
      ? null
      : remaining <= 0
        ? t('ticket.urgency.overdue', { count: Math.abs(remaining), context: unit })
        : t('ticket.urgency.remaining', { count: remaining, context: unit })
  const daysLabel = estimatedDays !== null ? t('ticket.urgency.estimated_days', { count: estimatedDays }) : null

  const className = [
    styles.card,
    isDragging && !overlay && styles.dragging,
    overlay && styles.overlay,
    editing && styles.editMode,
  ]
    .filter(Boolean)
    .join(' ')

  const openEdit = () => setEditingLocal(true)
  const closeEdit = () => {
    setEditingLocal(false)
    if (forceEdit) onForceEditDone?.()
  }

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      className={className}
      {...(overlay || editing ? {} : { ...listeners, ...attributes })}
    >
      <div className={styles.header}>
        <p className={styles.operation}>{getOperationLabel(ticket, t)}</p>
        {ticket.status !== 'done' && !overlay && (
          <button
            type="button"
            className={styles.editBtn}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={editing ? closeEdit : openEdit}
            aria-label={t('ticket.edit.title')}
          >
            <PencilSimpleIcon size={14} weight="fill" />
          </button>
        )}
        {ticket.status === 'done' && !overlay && !confirmingDelete && (
          <button
            type="button"
            className={[styles.editBtn, styles.editBtnDanger].join(' ')}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setConfirmingDelete(true)}
            aria-label={t('ticket.edit.delete')}
          >
            <TrashIcon size={14} weight="fill" />
          </button>
        )}
        {ticket.status === 'done' && !overlay && confirmingDelete && (
          <div className={styles.deleteConfirm} onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.deleteConfirmYes}
              onClick={() => deleteTicket(ticket.id)}
              disabled={isDeleting}
            >
              {t('garage.delete_yes')}
            </button>
            <button type="button" className={styles.deleteConfirmNo} onClick={() => setConfirmingDelete(false)}>
              {t('garage.delete_no')}
            </button>
          </div>
        )}
      </div>

      {editing && (
        <TicketEditForm ticket={ticket} userEquipmentId={userEquipmentId ?? 0} unit={unit} forceEdit={forceEdit} onClose={closeEdit} />
      )}

      {!editing && (
        <TicketCardBody
          ticket={ticket}
          parts={parts}
          urgency={urgency}
          valueLabel={valueLabel}
          daysLabel={daysLabel}
          doneAtValueLabel={t('ticket.done.at_value', { count: ticket.doneValue ?? 0, context: unit })}
        />
      )}
    </div>
  )
}
