import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDroppable } from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import type { Ticket, TicketStatus, Unit } from '@/types'
import TicketCard from './TicketCard'
import CreateTicketForm from './CreateTicketForm'
import styles from './KanbanColumn.module.css'

interface Props {
  status: TicketStatus
  tickets: Ticket[]
  currentValue: number
  valuePerDay: number | null
  unit: Unit
  userEquipmentId: number
  /** When set, the matching ticket opens in edit mode immediately (e.g. after a blocked drop to part_ordered). */
  forceEditId: number | null
  onForceEditDone: () => void
  /** Id of the ticket that just landed in "done" — triggers the green flash animation. */
  justDoneId?: number | null
}

// Exit slides left to visually distinguish from the enter (slide down) animation
const cardVariants = {
  enter: { opacity: 0, y: -10 },
  visible: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: -16 },
}

/** Single kanban column: droppable zone, animated ticket list, and inline ticket creation. */
export default function KanbanColumn({
  status,
  tickets,
  currentValue,
  valuePerDay,
  unit,
  userEquipmentId,
  forceEditId,
  onForceEditDone,
  justDoneId,
}: Props) {
  const { t } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const [showForm, setShowForm] = useState(false)

  return (
    <div className={[styles.column, isOver && styles.over].filter(Boolean).join(' ')}>
      <div className={styles.header}>
        {t(`board.column.${status}`)}
        <span className={styles.count}>{tickets.length}</span>
      </div>
      <div ref={setNodeRef} className={styles.dropZone}>
        <AnimatePresence initial={false}>
          {tickets.map((ticket) => (
            <motion.div
              key={ticket.id}
              layout
              variants={cardVariants}
              initial="enter"
              animate="visible"
              exit="exit"
              transition={{
                layout: { type: 'spring', stiffness: 320, damping: 30 },
                duration: 0.18,
                ease: 'easeOut',
              }}
              className={justDoneId === ticket.id ? styles.doneFlash : undefined}
            >
              <TicketCard
                ticket={ticket}
                currentValue={currentValue}
                valuePerDay={valuePerDay}
                unit={unit}
                userEquipmentId={userEquipmentId}
                forceEdit={forceEditId === ticket.id}
                onForceEditDone={onForceEditDone}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {status === 'todo' && (
        <>
          <AnimatePresence>
            {showForm && (
              <motion.div
                key="create-form"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                <CreateTicketForm userEquipmentId={userEquipmentId} unit={unit} onClose={() => setShowForm(false)} />
              </motion.div>
            )}
          </AnimatePresence>
          {!showForm && (
            <button type="button" className={styles.addButton} onClick={() => setShowForm(true)}>
              {t('ticket.action.new')}
            </button>
          )}
        </>
      )}
    </div>
  )
}
