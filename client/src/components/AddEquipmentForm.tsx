import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogSummary, EquipmentType, Unit } from '@/types'
import { useAddEquipment } from '@/queries/useUserEquipment'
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
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [unit, setUnit] = useState<Unit>('km')
  const [currentValue, setCurrentValue] = useState('')
  const { mutate: addEquipment, isPending, isError } = useAddEquipment()

  // Cascade filtering: models depend on brand, years depend on brand + model.
  // Case-insensitive comparison lets users type freely without matching catalogue casing exactly.
  const brands = useMemo(() => [...new Set(catalogue.map((m) => m.brand))].sort(), [catalogue])
  const models = useMemo(
    () =>
      [...new Set(catalogue.filter((m) => m.brand.toLowerCase() === brand.toLowerCase()).map((m) => m.model))].sort(),
    [catalogue, brand],
  )
  const years = useMemo(
    () =>
      [
        ...new Set(
          catalogue
            .filter(
              (m) => m.brand.toLowerCase() === brand.toLowerCase() && m.model.toLowerCase() === model.toLowerCase(),
            )
            .flatMap((m) => {
              const end = m.year_end ?? new Date().getFullYear()
              return Array.from({ length: end - m.year_start + 1 }, (_, i) => m.year_start + i)
            }),
        ),
      ].sort((a, b) => b - a),
    [catalogue, brand, model],
  )

  const resolvedUnit: Unit = equipmentType === 'other' ? unit : equipmentType === 'tractor' ? 'hours' : 'km'
  const isValid = brand.trim() && model.trim() && (resolvedUnit === 'none' || Number(currentValue) >= 0)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return
    addEquipment(
      {
        brand: brand.trim(),
        model: model.trim(),
        ...(year && { year: Number(year) }),
        equipmentType,
        ...(equipmentType === 'other' && { unit }),
        ...(resolvedUnit !== 'none' && { currentValue: Number(currentValue) }),
      },
      { onSuccess: onClose },
    )
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.title}>{t('add_moto.title')}</h2>

      <div className={styles.fields}>
        <Select
          value={equipmentType}
          onChange={(e) => {
            setEquipmentType(e.target.value as EquipmentType)
            setBrand('')
            setModel('')
            setYear('')
            setCurrentValue('')
          }}
        >
          {EQUIPMENT_TYPE_OPTIONS.map((type) => (
            <option key={type} value={type}>
              {t(`add_moto.type.${type}`)}
            </option>
          ))}
        </Select>

        <Input
          placeholder={t('add_moto.brand')}
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value)
            setModel('')
          }}
          list={equipmentType === 'motorcycle' ? 'brand-list' : undefined}
          autoFocus
        />
        {equipmentType === 'motorcycle' && (
          <datalist id="brand-list">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        )}

        <Input
          placeholder={t('add_moto.model')}
          value={model}
          onChange={(e) => {
            setModel(e.target.value)
            setYear('')
          }}
          list={equipmentType === 'motorcycle' ? 'model-list' : undefined}
        />
        {equipmentType === 'motorcycle' && (
          <datalist id="model-list">
            {models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        )}

        <Input
          placeholder={t('add_moto.year')}
          value={year}
          onChange={(e) => setYear(e.target.value)}
          list={equipmentType === 'motorcycle' ? 'year-list' : undefined}
        />
        {equipmentType === 'motorcycle' && (
          <datalist id="year-list">
            {years.map((y) => (
              <option key={y} value={y} />
            ))}
          </datalist>
        )}

        {equipmentType === 'other' && (
          <Select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {t(`add_moto.unit.${u}`)}
              </option>
            ))}
          </Select>
        )}

        {resolvedUnit !== 'none' && (
          <Input
            type="number"
            placeholder={t(`add_moto.current_value.${resolvedUnit}`)}
            value={currentValue}
            onChange={(e) => setCurrentValue(e.target.value)}
            min={0}
          />
        )}
      </div>

      {isError && <p className={styles.error}>{t('add_moto.error')}</p>}

      <div className={styles.actions}>
        <Button type="submit" disabled={!isValid || isPending}>
          {t('add_moto.submit')}
        </Button>
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('add_moto.cancel')}
        </Button>
      </div>
    </form>
  )
}
