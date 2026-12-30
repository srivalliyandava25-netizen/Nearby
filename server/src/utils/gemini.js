const PRIMARY_MODEL = "gemini-3.8-flash";
const RETRY_DELAYS_MS = [2000, 4000, 8000];

export class GeminiBusyError extends Error {
  constructor() {
    super("AI is busy, please try again");
    this.name = "GeminiBusyError";
    this.status = 503;
    this.code = "GEMINI_BUSY";
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function configuredModels() {
  return [PRIMARY_MODEL, process.env.GEMINI_FALLBACK_MODEL]
    .map((model) => String(model || "").trim())
    .filter((model, index, models) => model && models.indexOf(model) === index);
}

export async function generateGeminiContent({ apiKey, contents, generationConfig }) {
  let saw503 = false;

  for (const model of configuredModels()) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      let response;
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        response = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents, generationConfig }),
        });
      } catch (error) {
        console.error("Gemini request failed", {
          model,
          status: "network-error",
        });
        throw error;
      }

      console.info("Gemini response", { model, status: response.status });
      if (response.status !== 503) {
        return response;
      }

      saw503 = true;
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  if (saw503) throw new GeminiBusyError();
  throw new Error("Gemini did not return a response.");
}
