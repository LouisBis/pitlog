import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useUserEquipment, useVelocity } from '@/queries/useUserEquipment'
import KanbanBoard from '@/components/board/KanbanBoard'
import KmUpdateForm from '@/components/board/KmUpdateForm'
import { getAccentStyle } from '@/lib/accentColors'
import styles from './BoardPage.module.css'

export default function BoardPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const userEquipmentId = Number(id)
  const isValidId = Number.isInteger(userEquipmentId) && userEquipmentId > 0
  const [editingKm, setEditingKm] = useState(false)

  const { data: equipmentList, isError } = useUserEquipment()
  const equipment = equipmentList?.find((e) => e.id === userEquipmentId)
  const { data: velocity } = useVelocity(userEquipmentId)

  useEffect(() => {
    if (!isValidId) navigate('/', { replace: true })
  }, [isValidId, navigate])

  useEffect(() => {
    if (equipmentList && !equipment) navigate('/', { replace: true })
  }, [equipmentList, equipment, navigate])

  if (!isValidId) return null

  return (
    <div className={styles.page} style={equipment ? getAccentStyle(equipment) : undefined}>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.logo}>Pitlog</span>
          <div className={styles.meta}>
            <button type="button" className={styles.back} onClick={() => navigate('/garage')}>
              {t('nav.back_to_garage')}
            </button>
            {equipment && (
              <>
                <span className={styles.separator}>·</span>
                <span className={styles.equipmentName}>
                  {equipment.brand} {equipment.model}
                </span>
                {equipment.unit !== 'none' && (
                  <>
                    <span className={styles.separator}>·</span>
                    {editingKm ? (
                      <KmUpdateForm
                        userEquipmentId={userEquipmentId}
                        currentValue={equipment.currentValue}
                        unit={equipment.unit}
                        onClose={() => setEditingKm(false)}
                      />
                    ) : (
                      <button
                        type="button"
                        className={styles.km}
                        onClick={() => setEditingKm(true)}
                        title={t('km_update.label')}
                      >
                        {t('common.value', { count: equipment.currentValue, context: equipment.unit })}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {equipment && (
              <>
                <span className={styles.separator}>·</span>
                <Link to={`/board/${userEquipmentId}/history`} className={styles.back}>
                  {t('nav.history')}
                </Link>
              </>
            )}
            {equipment?.catalogSlug && (
              <>
                <span className={styles.separator}>·</span>
                <Link to={`/board/${userEquipmentId}/reference`} className={styles.back}>
                  {t('nav.reference')}
                </Link>
              </>
            )}
            {isError && <span className={styles.error}>{t('common.error.server')}</span>}
          </div>
        </div>
      </header>
      {equipment && (
        <KanbanBoard
          userEquipmentId={userEquipmentId}
          currentValue={equipment.currentValue}
          valuePerDay={velocity?.valuePerDay ?? null}
          unit={equipment.unit}
          isCustom={equipment.isCustom}
        />
      )}
    </div>
  )
}
