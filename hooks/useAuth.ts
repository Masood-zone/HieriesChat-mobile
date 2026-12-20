"use client";

import {
  useMutation,
  useQuery,
  UseMutationResult,
  UseQueryResult,
} from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";

const signInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export type SignInInput = z.infer<typeof signInSchema>;

const signUpSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;

interface SignInResponse {
  user?: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  session?: {
    id: string;
    token: string;
    expiresAt: string;
  } | null;
}

interface SignUpResponse {
  user?: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

interface SessionData {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  session: {
    id: string;
    token: string;
    expiresAt: string;
  } | null;
}

async function signIn(body: SignInInput): Promise<SignInResponse> {
  const res = await api.post<SignInResponse>("/auth/sign-in/email", body);
  return res.data;
}

async function signUp(body: SignUpInput): Promise<SignUpResponse> {
  const res = await api.post<SignUpResponse>("/auth/sign-up/email", body);
  return res.data;
}

async function fetchSession(): Promise<SessionData> {
  const res = await api.get<SessionData>("/auth/get-session");
  return res.data;
}

export function useSignIn(): UseMutationResult<
  SignInResponse,
  Error,
  SignInInput,
  unknown
> {
  return useMutation<SignInResponse, Error, SignInInput>({
    mutationFn: signIn,
  });
}

export function useSignUp(): UseMutationResult<
  SignUpResponse,
  Error,
  SignUpInput,
  unknown
> {
  return useMutation<SignUpResponse, Error, SignUpInput>({
    mutationFn: signUp,
  });
}

export function useSession(): UseQueryResult<SessionData | null, Error> {
  return useQuery<SessionData | null, Error>({
    queryKey: ["session"],
    queryFn: fetchSession,
    staleTime: 0,
  });
}

export { signInSchema, signUpSchema };
