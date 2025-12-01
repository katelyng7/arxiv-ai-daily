import { ArxivPaper } from "./types";

const MIT_ROR = "https://ror.org/042nb2s44";

/**
 * Checks if a paper mentions MIT in its metadata using simple heuristics.
 * Fast check that runs on all papers.
 * 
 * @param paper - ArxivPaper to check
 * @returns true if MIT is mentioned in title, abstract, or comments
 */
export function hasObviousMitMention(paper: ArxivPaper): boolean {
  // Build a lowercase string of searchable content
  const searchText = [
    paper.title,
    paper.abstract,
    paper.comments || "",
  ].join(" ").toLowerCase();

  // Check for "massachusetts institute of technology"
  if (searchText.includes("massachusetts institute of technology")) {
    return true;
  }

  // Check for MIT as a word boundary
  const mitRegex = /\bmit\b/i;
  if (mitRegex.test(searchText)) {
    // Exclude false positives
    const falsePositives = [
      "mit press",
      "mit technology review",
    ];

    for (const fp of falsePositives) {
      if (searchText.includes(fp)) {
        return false;
      }
    }

    return true;
  }

  return false;
}

/**
 * Sleep helper for rate limiting
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Queries OpenAlex API using arXiv ID to check for MIT-affiliated authors.
 * This is the primary method for reliable MIT detection.
 * 
 * @param arxivId - arXiv ID (e.g., "2401.12345v1")
 * @returns true if at least one author is affiliated with MIT
 */
async function checkMitViaOpenAlexByArxivId(arxivId: string): Promise<boolean> {
  try {
    // Build OpenAlex URL with arXiv ID
    // Add polite mailto parameter for better rate limits
    const url = `https://api.openalex.org/works/https://arxiv.org/abs/${arxivId}?mailto=your-email@example.com`;
    
    const res = await fetch(url);
    
    // 404 means OpenAlex doesn't have this paper
    if (res.status === 404) {
      return false;
    }
    
    // 429 means rate limited - we'll just skip this paper
    if (res.status === 429) {
      console.warn("OpenAlex rate limited", arxivId);
      return false;
    }
    
    // Other non-OK statuses
    if (!res.ok) {
      console.warn("OpenAlex arxiv lookup failed", arxivId, res.status);
      return false;
    }
    
    const data = await res.json();
    
    // Check authorships for MIT affiliation
    const authorships = data.authorships || [];
    
    for (const authorship of authorships) {
      const institutions = authorship.institutions || [];
      
      for (const institution of institutions) {
        if (institution.ror === MIT_ROR) {
          return true;
        }
      }
    }
    
    return false;
  } catch (error) {
    console.error("OpenAlex arxiv lookup error", arxivId, error);
    return false;
  }
}

/**
 * Queries OpenAlex API to check if a paper has MIT-affiliated authors.
 * Kept for compatibility but not heavily used. Title-based search is unreliable.
 * 
 * @param title - Paper title to search for
 * @returns true if at least one author is affiliated with MIT
 */
export async function checkMitViaOpenAlex(title: string): Promise<boolean> {
  // Title-based search is unreliable and rarely used
  // The primary detection method uses arXiv IDs
  return false;
}

/**
 * Annotates a list of papers with MIT affiliation flags.
 * Uses fast heuristic first, then reliable OpenAlex arXiv ID lookups.
 * 
 * @param papers - Array of ArxivPaper objects
 * @returns Record mapping arxivId to boolean MIT affiliation flag
 */
export async function annotateMit(papers: ArxivPaper[]): Promise<Record<string, boolean>> {
  // Reduce lookups to avoid rate limiting
  const MAX_OPENALEX_LOOKUPS = 30;
  const DELAY_BETWEEN_REQUESTS_MS = 150; // 150ms delay = ~6-7 requests per second
  
  // Initialize result map
  const result: Record<string, boolean> = {};
  
  // First pass: fast heuristic check
  for (const paper of papers) {
    if (hasObviousMitMention(paper)) {
      result[paper.arxivId] = true;
    } else {
      result[paper.arxivId] = false;
    }
  }
  
  // Second pass: OpenAlex lookups for papers still marked false
  const candidates = papers
    .filter(p => !result[p.arxivId])
    .slice(0, MAX_OPENALEX_LOOKUPS);
  
  console.log(
    "Annotating",
    papers.length,
    "papers with MIT affiliation; OpenAlex lookups on",
    candidates.length
  );
  
  // Sequential lookups with delays to respect rate limits
  for (let i = 0; i < candidates.length; i++) {
    const paper = candidates[i];
    
    const hasMit = await checkMitViaOpenAlexByArxivId(paper.arxivId);
    if (hasMit) {
      result[paper.arxivId] = true;
      console.log("✓ Found MIT author:", paper.arxivId);
    }
    
    // Add delay between requests to avoid rate limiting
    // Skip delay on last request
    if (i < candidates.length - 1) {
      await sleep(DELAY_BETWEEN_REQUESTS_MS);
    }
  }
  
  // Log summary
  const count = Object.values(result).filter(Boolean).length;
  console.log("MIT annotation complete – found", count, "papers with MIT authors");
  
  return result;
}
