import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useUserEquipment } from '@/queries/useUserEquipment'
import { useCatalogEntry } from '@/queries/useCatalog'
import CategorySection from '@/components/reference/CategorySection'
import TorqueSection from '@/components/reference/TorqueSection'
import { getAccentStyle } from '@/lib/accentColors'
import styles from './ReferencePage.module.css'

/** Technical reference page — catalog intervals grouped by category + torque specs. */
export default function ReferencePage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const userEquipmentId = Number(id)
  const isValidId = Number.isInteger(userEquipmentId) && userEquipmentId > 0

  const { data: equipmentList } = useUserEquipment()
  const equipment = equipmentList?.find((e) => e.id === userEquipmentId)
  const { data: entry, isLoading, isError } = useCatalogEntry(equipment?.catalogSlug)

  useEffect(() => {
    if (!isValidId) navigate('/', { replace: true })
  }, [isValidId, navigate])

  useEffect(() => {
    if (equipmentList && !equipment) navigate('/', { replace: true })
  }, [equipmentList, equipment, navigate])

  // Custom equipment has no catalog — redirect to board
  useEffect(() => {
    if (equipment && !equipment.catalogSlug) navigate(`/board/${userEquipmentId}`, { replace: true })
  }, [equipment, userEquipmentId, navigate])

  if (!isValidId) return null

  return (
    <div className={styles.page} style={equipment ? getAccentStyle(equipment) : undefined}>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.logo}>Pitlog</span>
          <div className={styles.meta}>
            <button type="button" className={styles.back} onClick={() => navigate(`/board/${userEquipmentId}`)}>
              {t('nav.back_to_board')}
            </button>
            {equipment && (
              <>
                <span className={styles.separator}>·</span>
                <span className={styles.equipmentName}>{equipment.brand} {equipment.model}</span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <h1 className={styles.pageTitle}>{t('reference.title')}</h1>
        {equipment && (
          <p className={styles.pageSubtitle}>
            {equipment.brand} {equipment.model} · {entry?.year_start}–{entry?.year_end ?? '…'}
          </p>
        )}

        {isLoading && <p className={styles.state}>{t('common.loading')}</p>}
        {isError && <p className={styles.state}>{t('common.error.loading')}</p>}

        {entry && (
          <>
            {entry.categories.map((cat) => (
              <CategorySection key={cat.slug} category={cat} />
            ))}
            <TorqueSection specs={entry.torque_specs} />
          </>
        )}
      </main>
    </div>
  )
}
