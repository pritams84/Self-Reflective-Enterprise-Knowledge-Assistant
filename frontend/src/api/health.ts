import type { HealthData } from "../types/api";
import { apiRequest } from "./client";

export async function fetchHealth(): Promise<HealthData> {
  const res = await apiRequest<HealthData>("/health");
  return res.data;
}
