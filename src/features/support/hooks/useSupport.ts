import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supportApi, type TicketFilters } from "../api/supportApi";
import type { TicketStatus } from "../labels";

const KEY = ["support-tickets"] as const;

export const useTickets = (filters: TicketFilters) =>
  useQuery({
    queryKey: [...KEY, "list", filters],
    queryFn: () => supportApi.listTickets(filters),
    placeholderData: keepPreviousData,
  });

export const useNewTicketsCount = () =>
  useQuery({
    queryKey: [...KEY, "new-count"],
    queryFn: async () => {
      const r = await supportApi.listTickets({
        status: "new",
        sender: "",
        from: "",
        to: "",
        search: "",
        page: 0,
        pageSize: 1,
      });
      return r.total;
    },
  });

export const useTicketMessages = (ticketId: string | null) =>
  useQuery({
    queryKey: [...KEY, "messages", ticketId],
    queryFn: () => supportApi.getTicketMessages(ticketId as string),
    enabled: Boolean(ticketId),
  });

export const useReplyTicket = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => supportApi.replyTicket(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

export const useSetTicketStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) => supportApi.setTicketStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};
