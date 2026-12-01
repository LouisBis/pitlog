import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type UpdateTicketPayload } from '@/lib/api'
import log from '@/lib/logger'
import type { CreateTicketPayload, UpdateTicketIntervalPayload, Ticket, TicketStatus } from '@/types'

/** Fetches all tickets for a given user equipment. Disabled until a valid id is provided. */
export const useTickets = (userEquipmentId: number) =>
  useQuery({
    queryKey: ['tickets', userEquipmentId],
    queryFn: () => api.getTickets(userEquipmentId),
    enabled: userEquipmentId > 0,
  })

/** Patches a ticket's status with an optimistic update.
 *  Rolls back the cache if the server request fails. */
export const usePatchTicketStatus = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: TicketStatus }) => api.patchTicketStatus(id, status),

    // --- Optimistic update ---
    onMutate: async ({ id, status }) => {
      // Cancel any in-flight refetch to prevent it from overwriting the optimistic state
      await queryClient.cancelQueries({
        queryKey: ['tickets', userEquipmentId],
      })
      const previous = queryClient.getQueryData<Ticket[]>(['tickets', userEquipmentId])
      // Without a snapshot, onError would call setQueryData(key, undefined) and wipe the board
      if (!previous) return
      queryClient.setQueryData<Ticket[]>(
        ['tickets', userEquipmentId],
        (old) => old?.map((t) => (t.id === id ? { ...t, status } : t)) ?? [],
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(['tickets', userEquipmentId], context?.previous)
      log.error('[usePatchTicketStatus] failed, rolling back optimistic update')
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
  })
}

/** Creates a ticket and refreshes the ticket list. */
export const useCreateTicket = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<CreateTicketPayload, 'userEquipmentId'>) =>
      api.createTicket({ ...data, userEquipmentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[useCreateTicket] failed', err)
    },
  })
}

/** Updates the recurrence interval (customValue / customDays) of a ticket. */
export const usePatchTicketInterval = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number } & UpdateTicketIntervalPayload) => api.patchTicketInterval(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[usePatchTicketInterval] failed', err)
    },
  })
}

/** Updates a ticket's operation name and/or target value. */
export const useUpdateTicket = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number } & UpdateTicketPayload) => api.updateTicket(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[useUpdateTicket] failed', err)
    },
  })
}

/** Deletes a ticket and refreshes the ticket list. */
export const useDeleteTicket = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.deleteTicket(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[useDeleteTicket] failed', err)
    },
  })
}

/** Imports catalogue maintenance intervals as tickets for the given equipment. */
export const useImportIntervals = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.importIntervals(userEquipmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['tickets', userEquipmentId],
      })
    },
    onError: (err) => {
      log.error('[useImportIntervals] failed', err)
    },
  })
}
