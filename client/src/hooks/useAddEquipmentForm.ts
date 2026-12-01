import { useState } from 'react'
import type { AddEquipmentPayload, EquipmentType, Unit } from '@/types'
import { useAddEquipment } from '@/queries/useUserEquipment'

interface FormState {
  brand: string
  model: string
  year: string
  unit: Unit
  currentValue: string
}

const initialState = (): FormState => ({ brand: '', model: '', year: '', unit: 'km', currentValue: '' })

/** Manages the add-equipment field state (brand/model/year/unit/currentValue), their
 *  cascading resets, and the submit mutation. `equipmentType` lives in the caller since it
 *  drives which fields render; this hook only derives the resolved unit and payload from it. */
export function useAddEquipmentForm(equipmentType: EquipmentType, onClose: () => void) {
  const [form, setForm] = useState<FormState>(initialState)
  const { mutate: addEquipment, isPending, isError } = useAddEquipment()

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  // Cascade reset: changing brand invalidates model+year, changing model invalidates year.
  const setBrand = (value: string) => setForm((prev) => ({ ...prev, brand: value, model: '', year: '' }))
  const setModel = (value: string) => setForm((prev) => ({ ...prev, model: value, year: '' }))

  /** Resets all fields, called when the equipment type itself changes. */
  const reset = () => setForm(initialState())

  const resolvedUnit: Unit = equipmentType === 'other' ? form.unit : equipmentType === 'tractor' ? 'hours' : 'km'
  const isValid = Boolean(form.brand.trim() && form.model.trim() && (resolvedUnit === 'none' || Number(form.currentValue) >= 0))

  function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault()
    if (!isValid) return
    const payload: AddEquipmentPayload = {
      brand: form.brand.trim(),
      model: form.model.trim(),
      ...(form.year && { year: Number(form.year) }),
      equipmentType,
      ...(equipmentType === 'other' && { unit: form.unit }),
      ...(resolvedUnit !== 'none' && { currentValue: Number(form.currentValue) }),
    }
    addEquipment(payload, { onSuccess: onClose })
  }

  return { form, set, setBrand, setModel, reset, resolvedUnit, isValid, isPending, isError, handleSubmit }
}
