import { NextRequest, NextResponse } from "next/server";
import { getDailySummary, saveDailySummary } from "@/lib/db";
import { fetchArxivCsAiForDate } from "@/lib/arxiv";
import { annotateMit } from "@/lib/mit";
import { summarizeDayWithOpenAI } from "@/lib/summarize";
import { DailyDigest } from "@/lib/types";

export async function GET(request: NextRequest) {
  // Extract query parameters
  const searchParams = request.nextUrl.searchParams;
  const date = searchParams.get("date");
  const refreshParam = searchParams.get("refresh");

  // Validate date parameter
  if (!date) {
    return NextResponse.json(
      { error: "Missing date parameter. Expected format: YYYY-MM-DD" },
      { status: 400 }
    );
  }

  // Check if force refresh is enabled
  const forceRefresh = refreshParam ? /^(1|true|yes)$/i.test(refreshParam) : false;

  try {
    // Check cache only if not forcing refresh
    if (!forceRefresh) {
      const cachedDigest = getDailySummary(date);
      if (cachedDigest) {
        console.log("API: cache HIT for date", date);
        return NextResponse.json(cachedDigest);
      }
    } else {
      console.log("API: forceRefresh enabled – bypassing cache for date", date);
    }

    // Generate new digest
    console.log("API: generating new digest for date", date);

    // Step 1: Fetch arXiv papers for the date
    const papers = await fetchArxivCsAiForDate(date);
    console.log("API: fetched", papers.length, "papers for", date);

    // Step 2: Annotate papers with MIT affiliation
    const mitFlags = await annotateMit(papers);

    // Step 3: Generate summaries using OpenAI
    const { overview, papers: summaries } = await summarizeDayWithOpenAI(papers);
    console.log("API: generated", summaries.length, "summaries for", date);

    // Step 4: Combine everything into a DailyDigest
    const digest: DailyDigest = {
      date,
      overview,
      papers: summaries.map(summary => ({
        ...summary,
        hasMitAuthor: mitFlags[summary.arxivId] || false,
      })),
      generatedAt: new Date().toISOString(),
    };

    // Step 5: Cache the digest
    console.log("API: saving digest for", date);
    saveDailySummary(date, digest);

    return NextResponse.json(digest);
  } catch (error) {
    console.error("API error for date", date, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
