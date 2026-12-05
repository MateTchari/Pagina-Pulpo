import { getAuth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
async function handler(request: Request) {
  const handlers = toNextJsHandler(getAuth());
  return request.method === "GET"
    ? handlers.GET(request)
    : handlers.POST(request);
}
export const GET = handler;
export const POST = handler;
