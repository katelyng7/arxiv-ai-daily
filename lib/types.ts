export type ArxivPaper = {
  arxivId: string;
  title: string;
  abstract: string;
  authors: string[];
  categories: string[];
  comments?: string;
  submittedAt: string;
  urlAbs: string;
  urlPdf: string;
};

export type PaperSummary = {
  arxivId: string;
  title: string;
  summaryCollege: string;
  tags: string[];
  category: "Method" | "Theory" | "Application" | "Survey" | "Dataset/Benchmark";
  noveltyScore: 1 | 2 | 3 | 4 | 5;
  importanceScore: 1 | 2 | 3 | 4 | 5;
  reasoning: string;
};

export type DailyOverview = {
  mainThemes: string[];
  narrativeSummary: string;
  topPapers: string[]; // list of arxivIds
};

export type DailyDigest = {
  date: string; // YYYY-MM-DD
  overview: DailyOverview | null;
  papers: (PaperSummary & { hasMitAuthor: boolean })[];
  generatedAt: string;
};

export type DeepDiveSummary = {
  arxivId: string;
  title: string;

  // High-level structure
  problem: string;         // 2–4 sentences
  method: string;          // 3–6 sentences, focusing on the core model/algorithm
  whatsNew: string;        // 2–4 sentences on novelty vs prior work
  experiments: string;     // 2–6 sentences on experimental setup & results
  theoryInsights?: string; // optional, for theory papers
  limitations?: string;    // optional
  futureWork?: string;     // optional

  // Compact bullet-like fields for quick scanning
  keyConcepts: string[];   // list of important concepts/techniques
  keyTakeaways: string[];  // list of 3–8 short takeaways
};

