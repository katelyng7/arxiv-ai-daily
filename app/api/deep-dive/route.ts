import { NextRequest, NextResponse } from "next/server";
import { generateDeepDive } from "@/lib/deepDive";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const arxivId = typeof body?.arxivId === "string" ? body.arxivId.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";

    if (!arxivId || !title) {
      return NextResponse.json(
        { error: "Missing arxivId or title" },
        { status: 400 }
      );
    }

    const summary = await generateDeepDive(arxivId, title);
    return NextResponse.json(summary);
  } catch (err) {
    console.error("deep-dive API error", err);
    return NextResponse.json(
      { error: "Failed to generate deep dive" },
      { status: 500 }
    );
  }
}

