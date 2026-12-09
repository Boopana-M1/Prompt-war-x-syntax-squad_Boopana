/**
 * Phase 1 checkpoint verification script.
 * Usage:
 *   npx tsx scripts/verify-pipeline.ts [endpointUrl]
 *
 * Defaults to http://localhost:3000/api/plan.
 * Requires the Next.js server running with GEMINI_API_KEY configured in .env.local.
 */

const endpoint = process.argv[2] ?? "http://localhost:3000/api/plan";
const futureDate = new Date(Date.now() + 7 * 86_400_000)
  .toISOString()
  .slice(0, 10);

const payload = {
  eventType: "Workshop on AI Agents",
  date: futureDate,
  budget: 30000,
  guests: 60,
};

async function main() {
  console.log(`POST ${endpoint}`);
  console.log("Payload:", JSON.stringify(payload));
  console.log("--- Raw SSE Event Stream ---");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    console.error(`HTTP ${response.status}:`, await response.text());
    process.exit(1);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    console.error("Response body is empty.");
    process.exit(1);
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const line = chunk.split("\n").find((l) => l.startsWith("data: "));
      if (!line) continue;
      console.log(line.slice(6));
    }
  }
}

main().catch((err) => {
  console.error("Verification script failed:", err);
  process.exit(1);
});
