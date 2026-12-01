import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import log from '@/lib/logger'
import type { AccentSwatch, AddEquipmentPayload, UserEquipment } from '@/types'

/** Fetches the current user's garage (all owned equipment). */
export const useUserEquipment = () =>
  useQuery({
    queryKey: ['user-equipment'],
    queryFn: api.getUserEquipment,
  })

/** Adds equipment to the user's garage and refreshes the garage list. */
export const useAddEquipment = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: AddEquipmentPayload) => api.addEquipment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-equipment'] })
    },
    onError: (err) => {
      log.error('[useAddEquipment] failed', err)
    },
  })
}

/** Fetches the velocity estimate (value/day) for a given user equipment. */
export const useVelocity = (userEquipmentId: number) =>
  useQuery({
    queryKey: ['velocity', userEquipmentId],
    queryFn: () => api.getVelocity(userEquipmentId),
    enabled: userEquipmentId > 0,
  })

/** Updates the current value (odometer/hours) and refreshes both the garage list and velocity estimate. */
export const useUpdateValue = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (value: number) => api.updateValue(userEquipmentId, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-equipment'] })
      queryClient.invalidateQueries({
        queryKey: ['velocity', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[useUpdateValue] failed', err)
    },
  })
}

/** Sets a custom equipment's accent swatch with an optimistic update.
 *  Rolls back the cache if the server request fails (e.g. the equipment turns out to be catalog-backed). */
export const useSetAccentColor = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userEquipmentId, accentColor }: { userEquipmentId: number; accentColor: AccentSwatch | null }) =>
      api.setAccentColor(userEquipmentId, accentColor),

    onMutate: async ({ userEquipmentId, accentColor }) => {
      await queryClient.cancelQueries({ queryKey: ['user-equipment'] })
      const previous = queryClient.getQueryData<UserEquipment[]>(['user-equipment'])
      if (!previous) return
      queryClient.setQueryData<UserEquipment[]>(['user-equipment'], (old) =>
        old?.map((e) => (e.id === userEquipmentId ? { ...e, accentColor } : e)),
      )
      return { previous }
    },
    onError: (err, _vars, context) => {
      queryClient.setQueryData(['user-equipment'], context?.previous)
      log.error('[useSetAccentColor] failed, rolling back optimistic update', err)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['user-equipment'] })
    },
  })
}

/** Removes equipment from the user's garage and refreshes the garage list. */
export const useDeleteEquipment = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userEquipmentId: number) => api.deleteEquipment(userEquipmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-equipment'] })
    },
    onError: (err) => {
      log.error('[useDeleteEquipment] failed', err)
    },
  })
}
