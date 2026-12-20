import { auth } from "@/lib/auth";
import { NextRequest } from "next/server";

async function handler(request: NextRequest) {
  return auth.handler(request);
}

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const PUT = handler;
export const DELETE = handler;