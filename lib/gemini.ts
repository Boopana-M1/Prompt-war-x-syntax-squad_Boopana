import { ApiError, GoogleGenAI, type Schema } from "@google/genai";
import type { z } from "zod";
import type { AgentId } from "./events";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const MAX_RETRY_ATTEMPTS = 4;
const BASE_BACKOFF_MS = 1000;

export type RetryReason = "rate_limit" | "server_error" | "invalid_json";

export interface AgentRetryInfo {
  attempt: number;
  maxAttempts: number;
  delayMs: number;
  reason: RetryReason;
  message: string;
}

export class AgentCallError extends Error {
  readonly agent?: AgentId;
  readonly statusCode?: number;

  constructor(
    message: string,
    options?: { agent?: AgentId; statusCode?: number; cause?: unknown }
  ) {
    super(message, { cause: options?.cause });
    this.name = "AgentCallError";
    this.agent = options?.agent;
    this.statusCode = options?.statusCode;
  }
}

export type GenerateJsonFn = (params: {
  model: string;
  systemPrompt: string;
  contents: string;
  responseSchema: Schema;
  signal?: AbortSignal;
}) => Promise<string>;

export interface CallAgentParams<T> {
  systemPrompt: string;
  userPayload: unknown;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  agent?: AgentId;
  onRetry?: (info: AgentRetryInfo) => void | Promise<void>;
  signal?: AbortSignal;
  /** Optional override for unit testing without hitting the Gemini network API. */
  generateJson?: GenerateJsonFn;
  /** Optional override for backoff sleep (useful in unit tests). */
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AgentCallError(
      "GEMINI_API_KEY is not configured. Add it to .env.local or your deployment environment variables."
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function defaultGenerateJson(params: {
  model: string;
  systemPrompt: string;
  contents: string;
  responseSchema: Schema;
  signal?: AbortSignal;
}): Promise<string> {
  const client = getGeminiClient();
  const response = await client.models.generateContent({
    model: params.model,
    contents: params.contents,
    config: {
      systemInstruction: params.systemPrompt,
      responseMimeType: "application/json",
      responseSchema: params.responseSchema,
      abortSignal: params.signal,
    },
  });
  return response.text ?? "";
}

function extractStatusCode(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    return error.status;
  }
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  if (error instanceof Error) {
    if (/\b429\b|RESOURCE_EXHAUSTED|rate limit/i.test(error.message)) {
      return 429;
    }
    const match = error.message.match(/\b(50[0-4])\b/);
    if (match) return Number(match[1]);
  }
  return undefined;
}

function isRetryableStatus(status: number | undefined): RetryReason | null {
  if (status === 429) return "rate_limit";
  if (status !== undefined && status >= 500 && status < 600) {
    return "server_error";
  }
  return null;
}

function computeBackoffMs(attempt: number): number {
  const exponential = BASE_BACKOFF_MS * 2 ** (attempt - 1);
  const jitter = Math.floor(Math.random() * 450);
  return Math.min(exponential + jitter, 8000);
}

async function callWithHttpRetries(params: {
  model: string;
  systemPrompt: string;
  contents: string;
  responseSchema: Schema;
  agent?: AgentId;
  onRetry?: (info: AgentRetryInfo) => void | Promise<void>;
  signal?: AbortSignal;
  generateJson: GenerateJsonFn;
  sleepFn: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<string> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    if (params.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    try {
      return await params.generateJson({
        model: params.model,
        systemPrompt: params.systemPrompt,
        contents: params.contents,
        responseSchema: params.responseSchema,
        signal: params.signal,
      });
    } catch (error) {
      if (error instanceof AgentCallError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw error;
      }

      lastError = error;
      const status = extractStatusCode(error);
      const retryReason = isRetryableStatus(status);

      if (!retryReason || attempt === MAX_RETRY_ATTEMPTS) {
        const friendly =
          status === 429
            ? "The AI model is currently rate-limited. Please wait a moment and try again."
            : status !== undefined && status >= 500
              ? "The AI model service is temporarily unavailable. Please try again."
              : status === 404
                ? `Configured Gemini model "${params.model}" was not found or is unavailable. Check GEMINI_MODEL.`
                : status === 401 || status === 403
                  ? "Gemini API authentication failed. Please check GEMINI_API_KEY on the server."
                  : "Failed to get a response from the AI model.";
        throw new AgentCallError(friendly, {
          agent: params.agent,
          statusCode: status,
          cause: error,
        });
      }

      const delayMs = computeBackoffMs(attempt);
      const message =
        retryReason === "rate_limit"
          ? `Model is busy (429), retrying in ${Math.ceil(delayMs / 1000)}s (attempt ${attempt + 1}/${MAX_RETRY_ATTEMPTS})...`
          : `Model hit a temporary server error (${status}), retrying in ${Math.ceil(delayMs / 1000)}s (attempt ${attempt + 1}/${MAX_RETRY_ATTEMPTS})...`;

      await params.onRetry?.({
        attempt: attempt + 1,
        maxAttempts: MAX_RETRY_ATTEMPTS,
        delayMs,
        reason: retryReason,
        message,
      });

      await params.sleepFn(delayMs, params.signal);
    }
  }

  throw new AgentCallError("Exhausted model retry attempts.", {
    agent: params.agent,
    cause: lastError,
  });
}

function parseAndValidate<T>(rawText: string, zodSchema: z.ZodType<T>): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const parsedJson = JSON.parse(cleaned);
  return zodSchema.parse(parsedJson);
}

/**
 * Calls Gemini with structured JSON output and Zod validation.
 * Retries up to 4 attempts on 429/5xx with exponential backoff + jitter,
 * and retries once with a "return valid JSON only" nudge if parsing/validation fails.
 */
export async function callAgent<T>(params: CallAgentParams<T>): Promise<T> {
  const model = getGeminiModel();
  const generateJson = params.generateJson ?? defaultGenerateJson;
  const sleepFn = params.sleepFn ?? defaultSleep;
  const serializedPayload =
    typeof params.userPayload === "string"
      ? params.userPayload
      : JSON.stringify(params.userPayload, null, 2);

  const firstRaw = await callWithHttpRetries({
    model,
    systemPrompt: params.systemPrompt,
    contents: serializedPayload,
    responseSchema: params.responseSchema,
    agent: params.agent,
    onRetry: params.onRetry,
    signal: params.signal,
    generateJson,
    sleepFn,
  });

  try {
    return parseAndValidate(firstRaw, params.zodSchema);
  } catch (firstParseError) {
    const errorHint =
      firstParseError instanceof Error
        ? firstParseError.message.slice(0, 300)
        : "Invalid JSON structure";

    await params.onRetry?.({
      attempt: 2,
      maxAttempts: 2,
      delayMs: 0,
      reason: "invalid_json",
      message: "Response did not match the expected JSON format, nudging model to return valid JSON...",
    });

    const nudgeContents = `${serializedPayload}\n\nIMPORTANT: Return valid JSON only matching the required schema. Your previous response failed validation: ${errorHint}`;

    const secondRaw = await callWithHttpRetries({
      model,
      systemPrompt: params.systemPrompt,
      contents: nudgeContents,
      responseSchema: params.responseSchema,
      agent: params.agent,
      onRetry: params.onRetry,
      signal: params.signal,
      generateJson,
      sleepFn,
    });

    try {
      return parseAndValidate(secondRaw, params.zodSchema);
    } catch (secondParseError) {
      throw new AgentCallError(
        "The AI agent returned malformed data that could not be validated. Please try again.",
        { agent: params.agent, cause: secondParseError }
      );
    }
  }
}
