import OpenAI from "openai";

export function makeOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

export async function routeSummaryWithGPT(openai, routeData) {
  const resp = await openai.responses.create({
    model: "gpt-4.1-mini",
    input: "Explain this route simply:\n" + JSON.stringify(routeData, null, 2)
  });
  return resp.output_text;
}