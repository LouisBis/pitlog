import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateTicket, usePatchTicketInterval } from '@/queries/useTickets'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'
import { Input } from '@/components/ui/Input'
import type { Unit } from '@/types'
import styles from './CreateTicketForm.module.css'

interface Props {
  userEquipmentId: number
  unit: Unit
  onClose: () => void
}

export default function CreateTicketForm({ userEquipmentId, unit, onClose }: Props) {
  const { t } = useTranslation()
  const [operation, setOperation] = useState('')
  const [targetKm, setTargetKm] = useState('')
  const [recurring, setRecurring] = useState(false)
  const [intervalKm, setIntervalKm] = useState('')
  const [intervalDays, setIntervalDays] = useState('')

  const { mutate: createTicket, isPending, isError } = useCreateTicket(userEquipmentId)
  const { mutate: patchInterval } = usePatchTicketInterval(userEquipmentId)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!operation.trim()) return

    createTicket(
      {
        operation: operation.trim(),
        targetValue: targetKm ? Number(targetKm) : undefined,
      },
      {
        onSuccess: (ticket) => {
          if (recurring && (intervalKm || intervalDays)) {
            patchInterval(
              {
                id: ticket.id,
                operation: operation.trim(),
                customValue: intervalKm ? Number(intervalKm) : null,
                customDays: intervalDays ? Number(intervalDays) : null,
              },
              { onSuccess: onClose },
            )
          } else {
            onClose()
          }
        },
      },
    )
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <Input
        placeholder={t('ticket.form.operation.placeholder')}
        value={operation}
        onChange={(e) => setOperation(e.target.value)}
        autoFocus
      />
      {unit !== 'none' && (
        <Input
          type="number"
          placeholder={t('ticket.form.target_value.placeholder', { context: unit })}
          value={targetKm}
          onChange={(e) => setTargetKm(e.target.value)}
          min={0}
        />
      )}
      <label className={styles.switchLabel} htmlFor="recurring">
        {t('ticket.form.recurrence')}
        <Switch id="recurring" checked={recurring} onCheckedChange={setRecurring} />
      </label>
      {recurring && (
        <div className={styles.recurrence}>
          {unit !== 'none' && (
            <Input
              type="number"
              placeholder={t('ticket.form.interval_value.placeholder', { context: unit })}
              value={intervalKm}
              onChange={(e) => setIntervalKm(e.target.value)}
              min={1}
            />
          )}
          <Input
            type="number"
            placeholder={t('ticket.form.interval_days.placeholder')}
            value={intervalDays}
            onChange={(e) => setIntervalDays(e.target.value)}
            min={1}
          />
        </div>
      )}
      <div className={styles.actions}>
        <Button type="submit" className={styles.submit} disabled={!operation.trim() || isPending}>
          {t('ticket.action.add')}
        </Button>
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('ticket.action.cancel')}
        </Button>
      </div>
      {isError && <span className={styles.error}>{t('common.error.server')}</span>}
    </form>
  )
}
