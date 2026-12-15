import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUpdateValue } from '@/queries/useUserEquipment'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { Unit } from '@/types'
import styles from './KmUpdateForm.module.css'

interface Props {
  userEquipmentId: number
  currentValue: number
  /** Drives the unit-aware placeholder (km/heures). Never rendered for unit "none". */
  unit: Unit
  onClose: () => void
}

/** Inline form to record a new odometer/hour-meter reading. Not rendered for unit "none" equipment. */
export default function KmUpdateForm({ userEquipmentId, currentValue, unit, onClose }: Props) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)
  const { mutate: updateValue, isPending, isError: isServerError } = useUpdateValue(userEquipmentId)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const newValue = Number(value)
    if (!newValue || newValue <= currentValue) {
      setError(true)
      return
    }
    updateValue(newValue, { onSuccess: onClose })
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <Input
        type="number"
        size="sm"
        error={error}
        placeholder={t('km_update.placeholder', { context: unit })}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setError(false)
        }}
        min={currentValue + 1}
        autoFocus
      />
      <Button size="sm" type="submit" disabled={!value || isPending}>
        {t('km_update.confirm')}
      </Button>
      <Button size="sm" variant="ghost" type="button" onClick={onClose}>
        {t('km_update.cancel')}
      </Button>
      {error && <span className={styles.error}>{t('km_update.error.lower')}</span>}
      {isServerError && <span className={styles.error}>{t('common.error.server')}</span>}
    </form>
  )
}
