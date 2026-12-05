import { useQuery } from "@tanstack/react-query";
import { listVehicleTypes } from "../api/vehicleTypesApi";

export const VEHICLE_TYPES_KEY = ["vehicle-types"] as const;

export const useVehicleTypes = () =>
  useQuery({ queryKey: VEHICLE_TYPES_KEY, queryFn: listVehicleTypes });
