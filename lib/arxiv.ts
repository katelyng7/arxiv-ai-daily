import { ArxivPaper } from "./types";
import { parseStringPromise } from "xml2js";

/**
 * Fetches arXiv papers from the cs.AI category for a given date.
 * 
 * @param date - Date in YYYY-MM-DD format
 * @returns Array of ArxivPaper objects
 * @throws Error if date format is invalid or API request fails
 */
export async function fetchArxivCsAiForDate(date: string): Promise<ArxivPaper[]> {
  // 1. Validate date format (YYYY-MM-DD)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) {
    throw new Error(`Invalid date format: ${date}. Expected YYYY-MM-DD.`);
  }

  // 2. Convert YYYY-MM-DD to YYYYMMDD for arXiv query
  const dateCompact = date.replace(/-/g, "");
  const dateStart = `${dateCompact}000000`;
  const dateEnd = `${dateCompact}235959`;

  // 3. Build arXiv API URL
  const baseUrl = "http://export.arxiv.org/api/query";
  const params = new URLSearchParams({
    search_query: `cat:cs.AI AND submittedDate:[${dateStart} TO ${dateEnd}]`,
    start: "0",
    max_results: "500",
    sortBy: "submittedDate",
    sortOrder: "ascending",
  });
  const url = `${baseUrl}?${params.toString()}`;

  console.log(`Fetching arXiv papers for ${date}...`);

  // 4. Fetch from arXiv API
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `arXiv API request failed with status ${response.status}: ${response.statusText}`
    );
  }

  const xmlText = await response.text();

  // 5. Parse XML using xml2js
  const parsed = await parseStringPromise(xmlText, {
    explicitArray: true,
    trim: true,
  });

  // 6. Extract entries
  const entries = parsed?.feed?.entry;
  if (!entries || entries.length === 0) {
    console.log(`No arXiv papers found for ${date}`);
    return [];
  }

  // 7. Map entries to ArxivPaper objects
  const papers: ArxivPaper[] = entries.map((entry: any) => {
    // Extract arXiv ID from the full URL (e.g., "http://arxiv.org/abs/2510.12345v1")
    const idUrl = entry.id?.[0] || "";
    const arxivId = idUrl.split("/").pop() || "";

    // Extract title and normalize whitespace
    const title = normalizeWhitespace(entry.title?.[0] || "");

    // Extract abstract (can be in summary[0] or summary[0]._)
    const summaryRaw = entry.summary?.[0];
    const abstract = normalizeWhitespace(
      typeof summaryRaw === "string" ? summaryRaw : summaryRaw?._ || ""
    );

    // Extract authors
    const authors = (entry.author || []).map((author: any) => author.name?.[0] || "");

    // Extract categories
    const categories = (entry.category || []).map((cat: any) => cat.$?.term || "");

    // Extract comments (arxiv:comment if present)
    const commentField = entry["arxiv:comment"]?.[0];
    const comments = commentField ? normalizeWhitespace(commentField) : undefined;

    // Extract submitted date
    const submittedAt = entry.published?.[0] || entry.updated?.[0] || "";

    // Extract URLs
    const links = entry.link || [];
    
    // Find alternate link (abstract page)
    const altLink = links.find((link: any) => link.$?.rel === "alternate");
    const urlAbs = altLink?.$?.href || "";

    // Find PDF link
    const pdfLink = links.find((link: any) => link.$?.title === "pdf");
    let urlPdf = pdfLink?.$?.href || "";
    
    // If no PDF link, derive from abstract URL
    if (!urlPdf && urlAbs) {
      urlPdf = urlAbs.replace("/abs/", "/pdf/");
    }

    return {
      arxivId,
      title,
      abstract,
      authors,
      categories,
      comments,
      submittedAt,
      urlAbs,
      urlPdf,
    };
  });

  console.log("Fetched", papers.length, "cs.AI papers for", date);

  return papers;
}

/**
 * Normalizes whitespace in a string by trimming and collapsing multiple spaces.
 */
function normalizeWhitespace(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

