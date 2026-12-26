import type { LoginData, UserProfile } from "../types/api";
import { apiRequest } from "./client";

export async function registerUser(input: {
  username: string;
  email: string;
  password: string;
}): Promise<UserProfile> {
  const res = await apiRequest<UserProfile>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<LoginData> {
  const res = await apiRequest<LoginData>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function fetchMe(): Promise<UserProfile> {
  const res = await apiRequest<UserProfile>("/auth/me");
  return res.data;
}
