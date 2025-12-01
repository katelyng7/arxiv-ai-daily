import OpenAI from "openai";
import { ArxivPaper, DailyOverview, PaperSummary } from "./types";

export type SummarizeResult = {
  overview: DailyOverview;
  papers: PaperSummary[];
};

let cachedClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  const rawKey = process.env.OPENAI_API_KEY;
  const apiKey = rawKey ? rawKey.trim() : "";

  if (!apiKey) {
    console.warn("getOpenAIClient: OPENAI_API_KEY is missing or empty in server env");
    return null;
  }

  if (!cachedClient) {
    console.log("getOpenAIClient: OPENAI_API_KEY is present, creating OpenAI client");
    cachedClient = new OpenAI({ apiKey });
  }

  return cachedClient;
}

const SYSTEM_PROMPT = `You are an expert AI research mentor summarizing daily arXiv cs.AI papers for an advanced undergraduate student who already knows basic machine learning and deep learning.

INPUT:

You receive a JSON array of papers, each with: arxivId, title, abstract, categories, comments.

YOUR TASK:

For EACH paper, produce a PaperSummary object with fields:

arxivId

title

summaryCollege

tags

category

noveltyScore

importanceScore

reasoning

Rules for summaryCollege (VERY IMPORTANT):

Write 4–7 sentences.

Be specific and technical, not vague.

Avoid generic phrases like "a diverse array of advancements", "various techniques", "numerous applications", "this paper explores", etc.

Focus on the meat of the paper:

What PROBLEM is being solved? (1 sentence)

What is the CORE METHOD or MODEL? (1–2 sentences)

What is TECHNICALLY NEW compared to prior work? (1–2 sentences)

What are the MAIN RESULTS or EVALUATIONS? (1–2 sentences; include what was improved or demonstrated, even qualitatively.)

Why should a researcher care? (1 sentence: impact, use cases, or limitations.)

It is okay to use some technical terms (e.g., diffusion models, GNNs, variational inference), but briefly explain any niche or new ideas.

Rules for other fields:

category: one of "Method", "Theory", "Application", "Survey", "Dataset/Benchmark".

tags: 3–7 short tags like ["LLMs", "Robotics", "Offline RL"].

noveltyScore: integer 1–5, where 5 = highly novel idea; 1 = minor variation.

importanceScore: integer 1–5, where 5 = likely to matter broadly (e.g., strong benchmarks, widely applicable methods, or substantial empirical gains).

reasoning: 1–2 sentences that justify the novelty and importance scores; be concrete (e.g., "introduces a new training objective for X" or "shows 20–30% improvement on standard benchmarks").

GLOBAL OVERVIEW:

Also produce a DailyOverview object:

mainThemes: 3–8 recurring technical themes you detect (e.g., "Efficient fine-tuning of LLMs", "Robust RL under distribution shift").

narrativeSummary: 2–4 paragraphs that describe the day's main ideas in clear, technical language, again avoiding vague phrases and pointing to specific families of methods or problems.

topPapers: an array of 5–10 arxivIds you judge as especially important or novel today.

OUTPUT FORMAT (CRITICAL):

Respond ONLY with a single JSON object of the form:
{
"overview": { ...DailyOverview... },
"papers": [ ...array of PaperSummary objects in the same order as input... ]
}
No markdown, no commentary, no backticks.`;

/**
 * Truncates text to a maximum length, normalizing whitespace.
 */
function truncate(text: string, maxLen = 400): string {
  const normalized = text.trim().replace(/\s+/g, " ");
  return normalized.length <= maxLen ? normalized : normalized.slice(0, maxLen) + "...";
}

/**
 * Uses OpenAI API to generate structured summaries for a day's worth of papers.
 * Falls back to abstract-based summaries if API key is not configured.
 * 
 * @param papers - Array of ArxivPaper objects to summarize
 * @returns SummarizeResult containing overview and per-paper summaries
 */
export async function summarizeDayWithOpenAI(papers: ArxivPaper[]): Promise<SummarizeResult> {
  // Handle empty papers array
  if (papers.length === 0) {
    return {
      overview: {
        mainThemes: [],
        narrativeSummary: "No cs.AI papers for this date.",
        topPapers: [],
      },
      papers: [],
    };
  }

  // Get OpenAI client (lazy initialization)
  const client = getOpenAIClient();

  // Fallback if no API key
  if (client === null) {
    console.warn("OPENAI_API_KEY not set – using fallback summaries based on abstracts.");
    
    const fallbackSummaries: PaperSummary[] = papers.map(p => ({
      arxivId: p.arxivId,
      title: p.title,
      summaryCollege: truncate(p.abstract),
      tags: [],
      category: "Application" as const,
      noveltyScore: 3 as const,
      importanceScore: 3 as const,
      reasoning: "Fallback summary generated from abstract because OPENAI_API_KEY is not configured.",
    }));

    const overview: DailyOverview = {
      mainThemes: ["Fallback summaries (no OpenAI API key set)"],
      narrativeSummary: "OPENAI_API_KEY is missing; summaries use truncated abstracts.",
      topPapers: [],
    };

    return { overview, papers: fallbackSummaries };
  }

  // Use OpenAI API
  console.log("Summarizing", papers.length, "papers using OpenAI");

  try {
    // Build payload with essential paper info
    const payload = papers.map(p => ({
      arxivId: p.arxivId,
      title: p.title,
      abstract: p.abstract,
      categories: p.categories,
      comments: p.comments ?? "",
    }));

    // Call OpenAI Responses API
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(payload) },
      ],
      text: {
        format: { type: "json_object" },
      },
    });

    // Extract JSON from response
    const firstOutput = response.output[0];
    const firstContent = (firstOutput as any).content?.[0];
    const jsonText = typeof firstContent === "string" ? firstContent : firstContent?.text;
    const parsed = JSON.parse(jsonText) as SummarizeResult;

    // Basic validation
    if (!Array.isArray(parsed.papers)) {
      throw new Error("Invalid response: papers is not an array");
    }

    // Validate each paper has arxivId
    for (const paper of parsed.papers) {
      if (!paper.arxivId) {
        throw new Error("Invalid response: missing arxivId in paper");
      }
    }

    console.log("Generated", parsed.papers.length, "summaries from OpenAI");

    return parsed;
  } catch (error) {
    console.error("OpenAI API error:", error);
    console.warn("Falling back to abstract-based summaries");

    // Fallback on error
    const fallbackSummaries: PaperSummary[] = papers.map(p => ({
      arxivId: p.arxivId,
      title: p.title,
      summaryCollege: truncate(p.abstract),
      tags: [],
      category: "Application" as const,
      noveltyScore: 3 as const,
      importanceScore: 3 as const,
      reasoning: "Fallback summary generated from abstract because OPENAI_API_KEY is not configured.",
    }));

    const overview: DailyOverview = {
      mainThemes: ["Fallback summaries (no OpenAI API key set)"],
      narrativeSummary: "OPENAI_API_KEY is missing; summaries use truncated abstracts.",
      topPapers: [],
    };

    return { overview, papers: fallbackSummaries };
  }
}
