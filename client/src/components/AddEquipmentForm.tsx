import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogSummary, EquipmentType, Unit } from '@/types'
import { useAddEquipmentForm } from '@/hooks/useAddEquipmentForm'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import styles from './AddEquipmentForm.module.css'

interface Props {
  /** Catalogue entries used to populate the brand/model datalists (motorcycle type only). */
  catalogue: CatalogSummary[]
  onClose: () => void
}

const EQUIPMENT_TYPE_OPTIONS: EquipmentType[] = ['motorcycle', 'tractor', 'bike', 'other']
const UNIT_OPTIONS: Unit[] = ['km', 'hours', 'none']

/** Form to add equipment to the user's garage. Catalogue-backed datalists for motorcycle
 *  brand/model; a type selector drives which fields show (unit picker only for "other"). */
export default function AddEquipmentForm({ catalogue, onClose }: Props) {
  const { t } = useTranslation()
  const [equipmentType, setEquipmentType] = useState<EquipmentType>('motorcycle')
  const { form, set, setBrand, setModel, reset, resolvedUnit, isValid, isPending, isError, handleSubmit } =
    useAddEquipmentForm(equipmentType, onClose)

  // Cascade filtering: models depend on brand, years depend on brand + model.
  // Case-insensitive comparison lets users type freely without matching catalogue casing exactly.
  const brands = useMemo(() => [...new Set(catalogue.map((m) => m.brand))].sort(), [catalogue])
  const models = useMemo(
    () =>
      [
        ...new Set(catalogue.filter((m) => m.brand.toLowerCase() === form.brand.toLowerCase()).map((m) => m.model)),
      ].sort(),
    [catalogue, form.brand],
  )
  const years = useMemo(
    () =>
      [
        ...new Set(
          catalogue
            .filter(
              (m) =>
                m.brand.toLowerCase() === form.brand.toLowerCase() && m.model.toLowerCase() === form.model.toLowerCase(),
            )
            .flatMap((m) => {
              const end = m.year_end ?? new Date().getFullYear()
              return Array.from({ length: end - m.year_start + 1 }, (_, i) => m.year_start + i)
            }),
        ),
      ].sort((a, b) => b - a),
    [catalogue, form.brand, form.model],
  )

  const isMotorcycle = equipmentType === 'motorcycle'

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.title}>{t('add_equipment.title')}</h2>

      <div className={styles.fields}>
        <Select
          value={equipmentType}
          onChange={(e) => {
            setEquipmentType(e.target.value as EquipmentType)
            reset()
          }}
        >
          {EQUIPMENT_TYPE_OPTIONS.map((type) => (
            <option key={type} value={type}>
              {t(`add_equipment.type.${type}`)}
            </option>
          ))}
        </Select>

        <Input
          placeholder={t('add_equipment.brand')}
          value={form.brand}
          onChange={(e) => setBrand(e.target.value)}
          list={isMotorcycle ? 'brand-list' : undefined}
          autoFocus
        />
        {isMotorcycle && (
          <datalist id="brand-list">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        )}

        <Input
          placeholder={t('add_equipment.model')}
          value={form.model}
          onChange={(e) => setModel(e.target.value)}
          list={isMotorcycle ? 'model-list' : undefined}
        />
        {isMotorcycle && (
          <datalist id="model-list">
            {models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        )}

        <Input
          placeholder={t('add_equipment.year')}
          value={form.year}
          onChange={(e) => set('year', e.target.value)}
          list={isMotorcycle ? 'year-list' : undefined}
        />
        {isMotorcycle && (
          <datalist id="year-list">
            {years.map((y) => (
              <option key={y} value={y} />
            ))}
          </datalist>
        )}

        {equipmentType === 'other' && (
          <Select value={form.unit} onChange={(e) => set('unit', e.target.value as Unit)}>
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {t(`add_equipment.unit.${u}`)}
              </option>
            ))}
          </Select>
        )}

        {resolvedUnit !== 'none' && (
          <Input
            type="number"
            placeholder={t(`add_equipment.current_value.${resolvedUnit}`)}
            value={form.currentValue}
            onChange={(e) => set('currentValue', e.target.value)}
            min={0}
          />
        )}
      </div>

      {isError && <p className={styles.error}>{t('add_equipment.error')}</p>}

      <div className={styles.actions}>
        <Button type="submit" disabled={!isValid || isPending}>
          {t('add_equipment.submit')}
        </Button>
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('add_equipment.cancel')}
        </Button>
      </div>
    </form>
  )
}
