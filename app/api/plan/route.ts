import { NextRequest, NextResponse } from "next/server";
import { runPlanOrchestrator } from "@/lib/orchestrator";
import { EventInputSchema } from "@/lib/schemas";

export const maxDuration = 60;
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = EventInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your event details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const abortController = new AbortController();

  const onRequestAbort = () => {
    abortController.abort();
  };
  request.signal.addEventListener("abort", onRequestAbort, { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const safeEnqueue = (chunk: string) => {
        if (abortController.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          abortController.abort();
        }
      };

      try {
        for await (const event of runPlanOrchestrator(parsed.data, {
          signal: abortController.signal,
        })) {
          if (abortController.signal.aborted) {
            break;
          }
          safeEnqueue(`data: ${JSON.stringify(event)}\n\n`);
        }
      } catch (error) {
        if (!abortController.signal.aborted) {
          const message =
            error instanceof Error
              ? error.message
              : "Unexpected streaming error.";
          safeEnqueue(
            `data: ${JSON.stringify({
              type: "error",
              timestamp: new Date().toISOString(),
              message,
            })}\n\n`
          );
        }
      } finally {
        request.signal.removeEventListener("abort", onRequestAbort);
        try {
          controller.close();
        } catch {
          // Stream already closed on client disconnect
        }
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
