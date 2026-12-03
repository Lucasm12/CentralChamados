import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { deleteTicket, listTickets, saveTicket } from '@/services/tickets';
import type { TicketInput } from '@/lib/validation';

export const TICKETS_KEY = ['tickets'] as const;

export function useTickets(search: string, page: number) {
  return useQuery({
    queryKey: [...TICKETS_KEY, 'list', { search, page }],
    queryFn: () => listTickets(search, page),
    placeholderData: keepPreviousData,
  });
}

export function useSaveTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: TicketInput }) =>
      saveTicket(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TICKETS_KEY }),
  });
}

export function useDeleteTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteTicket,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TICKETS_KEY }),
  });
}
