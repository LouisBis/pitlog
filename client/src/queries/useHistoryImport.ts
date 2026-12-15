import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import log from '@/lib/logger'
import type { HistoryImportEntry } from '@/types'

/** Bulk-imports history entries for a piece of equipment and refreshes its ticket list. */
export const useImportHistory = (userEquipmentId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (entries: HistoryImportEntry[]) => api.importHistory(userEquipmentId, entries),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets', userEquipmentId] })
    },
    onError: (err) => {
      log.error('[useImportHistory] failed', err)
    },
  })
}
