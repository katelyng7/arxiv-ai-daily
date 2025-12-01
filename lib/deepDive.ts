import { DeepDiveSummary } from "./types";
import OpenAI from "openai";

async function parsePdfBuffer(buffer: Buffer): Promise<any> {
  const PDFParser = require('pdf2json');
  
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser();
    
    pdfParser.on('pdfParser_dataError', (errData: any) => {
      reject(new Error(errData.parserError));
    });
    
    pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
      // Extract text from all pages
      let text = '';
      if (pdfData.Pages) {
        for (const page of pdfData.Pages) {
          if (page.Texts) {
            for (const textItem of page.Texts) {
              if (textItem.R) {
                for (const run of textItem.R) {
                  if (run.T) {
                    try {
                      text += decodeURIComponent(run.T) + ' ';
                    } catch (e) {
                      // If decodeURIComponent fails, use the raw text
                      text += run.T + ' ';
                    }
                  }
                }
              }
            }
          }
        }
      }
      resolve({ text: text.trim() });
    });
    
    pdfParser.parseBuffer(buffer);
  });
}

let cachedClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  const rawKey = process.env.OPENAI_API_KEY;
  const apiKey = rawKey ? rawKey.trim() : "";
  if (!apiKey) {
    console.warn("deepDive: OPENAI_API_KEY missing");
    return null;
  }
  if (!cachedClient) {
    console.log("deepDive: creating OpenAI client");
    cachedClient = new OpenAI({ apiKey });
  }
  return cachedClient;
}

const SYSTEM_PROMPT = `
You are an expert AI researcher. You will read the (possibly truncated) text of a single arXiv cs.AI paper and produce a deep technical summary for an advanced undergraduate / beginning grad student.

Focus on the main ideas, not boilerplate. Be concrete and specific.

You must produce a JSON object matching the DeepDiveSummary type:

{
  "arxivId": string,
  "title": string,
  "problem": string,
  "method": string,
  "whatsNew": string,
  "experiments": string,
  "theoryInsights": string | null,
  "limitations": string | null,
  "futureWork": string | null,
  "keyConcepts": string[],
  "keyTakeaways": string[]
}

Where:
- "problem" clearly states the main problem/setting.
- "method" explains the core algorithm, architecture, or theoretical approach, with enough detail that a student could sketch it on a whiteboard.
- "whatsNew" explicitly contrasts this work with typical prior approaches.
- "experiments" summarizes datasets, baselines, metrics, and key numerical or qualitative results.
- "theoryInsights" is used only if there are substantial theoretical results (otherwise null).
- "limitations" and "futureWork" can be inferred from the paper or left null if unclear.
- "keyConcepts" lists 5–10 key technical concepts or components.
- "keyTakeaways" lists 3–8 short bullet-style sentences capturing the essence of the paper.

Respond ONLY with a single JSON object, no markdown or extra commentary.
`;

export async function generateDeepDive(
  arxivId: string,
  title: string
): Promise<DeepDiveSummary> {
  console.log("========== DEEP DIVE START ==========");
  console.log("arxivId:", arxivId);
  console.log("title:", title);
  
  try {
    // Build the PDF URL
    const pdfUrl = `https://arxiv.org/pdf/${arxivId}.pdf`;
    console.log("pdfUrl:", pdfUrl);

    // Fetch the PDF
    console.log("deepDive: about to fetch PDF for", arxivId);
    const res = await fetch(pdfUrl);
    console.log("deepDive: fetch complete, status:", res.status);
    if (!res.ok) {
      throw new Error(`Failed to fetch PDF for ${arxivId}: ${res.status}`);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    console.log("deepDive: buffer size:", buffer.length);

    // Extract text with pdf-parse
    console.log("deepDive: about to parse PDF for", arxivId);
    const parsed = await parsePdfBuffer(buffer);
    console.log("deepDive: parse complete, got result with keys:", Object.keys(parsed || {}));
    let text = parsed.text || "";

    // Normalize whitespace and truncate to keep tokens manageable
    text = text.replace(/\s+/g, " ").trim();
    const MAX_CHARS = 15000;
    if (text.length > MAX_CHARS) {
      text = text.slice(0, MAX_CHARS);
    }

    console.log("deepDive: extracted", text.length, "chars from PDF");

    // Check for OpenAI client
    const client = getOpenAIClient();
    if (!client) {
      console.log("deepDive: no OpenAI client, returning fallback");
      return {
        arxivId,
        title,
        problem: `PDF parsed successfully. Extracted ${text.length} characters. Cannot generate deep dive because OPENAI_API_KEY is not configured.`,
        method: "",
        whatsNew: "",
        experiments: "",
        theoryInsights: undefined,
        limitations: undefined,
        futureWork: undefined,
        keyConcepts: [],
        keyTakeaways: [],
      };
    }
    console.log("deepDive: have OpenAI client, proceeding");
    console.log("deepDive: calling OpenAI for", arxivId);

    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            arxivId,
            title,
            paperText: text,
          }),
        },
      ],
      text: {
        format: { type: "json_object" },
      },
    });

    // Extract JSON string
    const firstOutput = (response as any).output?.[0];
    const firstContent = firstOutput?.content?.[0];
    const jsonText =
      typeof firstContent === "string" ? firstContent : firstContent?.text;

    if (!jsonText) {
      throw new Error("deepDive: unable to extract JSON text from OpenAI response");
    }

    const parsedJson = JSON.parse(jsonText);

    // Build the final DeepDiveSummary
    const result: DeepDiveSummary = {
      arxivId,
      title,
      problem: parsedJson.problem ?? "",
      method: parsedJson.method ?? "",
      whatsNew: parsedJson.whatsNew ?? "",
      experiments: parsedJson.experiments ?? "",
      theoryInsights: parsedJson.theoryInsights ?? undefined,
      limitations: parsedJson.limitations ?? undefined,
      futureWork: parsedJson.futureWork ?? undefined,
      keyConcepts: Array.isArray(parsedJson.keyConcepts) ? parsedJson.keyConcepts : [],
      keyTakeaways: Array.isArray(parsedJson.keyTakeaways) ? parsedJson.keyTakeaways : [],
    };

    return result;
  } catch (err) {
    console.error("deepDive error for", arxivId);
    console.error("Error details:", err);
    console.error("Error stack:", err instanceof Error ? err.stack : "no stack");
    return {
      arxivId,
      title,
      problem: "Failed to generate deep dive due to an internal error.",
      method: "",
      whatsNew: "",
      experiments: "",
      theoryInsights: undefined,
      limitations: undefined,
      futureWork: undefined,
      keyConcepts: [],
      keyTakeaways: [],
    };
  }
}

