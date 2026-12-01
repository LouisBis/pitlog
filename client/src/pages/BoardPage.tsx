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
  const userMotoId = Number(id)
  const isValidId = Number.isInteger(userMotoId) && userMotoId > 0
  const [editingKm, setEditingKm] = useState(false)

  const { data: motos, isError } = useUserEquipment()
  const moto = motos?.find((m) => m.id === userMotoId)
  const { data: velocity } = useVelocity(userMotoId)

  useEffect(() => {
    if (!isValidId) navigate('/', { replace: true })
  }, [isValidId, navigate])

  useEffect(() => {
    if (motos && !moto) navigate('/', { replace: true })
  }, [motos, moto, navigate])

  if (!isValidId) return null

  return (
    <div className={styles.page} style={moto ? getAccentStyle(moto) : undefined}>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.logo}>Pitlog</span>
          <div className={styles.meta}>
            <button type="button" className={styles.back} onClick={() => navigate('/garage')}>
              {t('nav.back_to_garage')}
            </button>
            {moto && (
              <>
                <span className={styles.separator}>·</span>
                <span className={styles.motoName}>
                  {moto.brand} {moto.model}
                </span>
                {moto.unit !== 'none' && (
                  <>
                    <span className={styles.separator}>·</span>
                    {editingKm ? (
                      <KmUpdateForm
                        userMotoId={userMotoId}
                        currentValue={moto.currentValue}
                        unit={moto.unit}
                        onClose={() => setEditingKm(false)}
                      />
                    ) : (
                      <button
                        type="button"
                        className={styles.km}
                        onClick={() => setEditingKm(true)}
                        title={t('km_update.label')}
                      >
                        {t('common.value', { count: moto.currentValue, context: moto.unit })}
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {moto && (
              <>
                <span className={styles.separator}>·</span>
                <Link to={`/board/${userMotoId}/history`} className={styles.back}>
                  {t('nav.history')}
                </Link>
              </>
            )}
            {moto?.catalogSlug && (
              <>
                <span className={styles.separator}>·</span>
                <Link to={`/board/${userMotoId}/reference`} className={styles.back}>
                  {t('nav.reference')}
                </Link>
              </>
            )}
            {isError && <span className={styles.error}>{t('common.error.server')}</span>}
          </div>
        </div>
      </header>
      {moto && (
        <KanbanBoard
          userMotoId={userMotoId}
          currentValue={moto.currentValue}
          valuePerDay={velocity?.valuePerDay ?? null}
          unit={moto.unit}
          isCustom={moto.isCustom}
        />
      )}
    </div>
  )
}
