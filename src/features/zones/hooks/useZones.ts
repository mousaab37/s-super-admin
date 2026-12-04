import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createZone, deleteZone, listZones, updateZone, type ZonePatch } from "../api/zonesApi";

const KEY = ["service-areas"] as const;

export function useZones() {
  return useQuery({ queryKey: KEY, queryFn: listZones });
}

export function useCreateZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createZone,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ZonePatch }) => updateZone(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteZone,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
