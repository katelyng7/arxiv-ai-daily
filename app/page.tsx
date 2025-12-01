"use client";

import { useState } from "react";

// Type definitions matching the API response
type PaperSummary = {
  arxivId: string;
  title: string;
  summaryCollege: string;
  tags: string[];
  category: "Method" | "Theory" | "Application" | "Survey" | "Dataset/Benchmark";
  noveltyScore: number;
  importanceScore: number;
  reasoning: string;
  hasMitAuthor: boolean;
};

type DailyOverview = {
  mainThemes: string[];
  narrativeSummary: string;
  topPapers: string[];
};

type DailyDigest = {
  date: string;
  overview: DailyOverview | null;
  papers: PaperSummary[];
  generatedAt: string;
};

type DeepDiveSummary = {
  arxivId: string;
  title: string;
  problem: string;
  method: string;
  whatsNew: string;
  experiments: string;
  theoryInsights?: string;
  limitations?: string;
  futureWork?: string;
  keyConcepts: string[];
  keyTakeaways: string[];
};

export default function Home() {
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [digest, setDigest] = useState<DailyDigest | null>(null);
  const [mitOnly, setMitOnly] = useState(false);
  const [forceRefresh, setForceRefresh] = useState(false);
  const [keywordFilter, setKeywordFilter] = useState("");
  
  // Deep dive state
  const [selectedDeepDive, setSelectedDeepDive] = useState<DeepDiveSummary | null>(null);
  const [isDeepDiveLoading, setIsDeepDiveLoading] = useState(false);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);
  const [deepDivePaperId, setDeepDivePaperId] = useState<string | null>(null);

  const handleLoad = async () => {
    if (!selectedDate) {
      setError("Please select a date");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      // Build URL with optional refresh parameter
      let url = `/api/daily?date=${encodeURIComponent(selectedDate)}`;
      if (forceRefresh) {
        url += "&refresh=1";
      }

      const response = await fetch(url);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data: DailyDigest = await response.json();
      setDigest(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      console.error("Error loading daily digest:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Deep dive handlers
  async function handleDeepDive(paper: PaperSummary) {
    try {
      setDeepDiveError(null);
      setSelectedDeepDive(null);
      setIsDeepDiveLoading(true);
      setDeepDivePaperId(paper.arxivId);

      const res = await fetch("/api/deep-dive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          arxivId: paper.arxivId,
          title: paper.title,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const msg =
          (errJson && errJson.error) ||
          `Deep dive request failed with status ${res.status}`;
        setDeepDiveError(msg);
        setIsDeepDiveLoading(false);
        return;
      }

      const data = (await res.json()) as DeepDiveSummary;
      setSelectedDeepDive(data);
      setIsDeepDiveLoading(false);
    } catch (err: any) {
      console.error("Deep dive fetch error", err);
      setDeepDiveError("Unexpected error while generating deep dive.");
      setIsDeepDiveLoading(false);
    }
  }

  function closeDeepDive() {
    setSelectedDeepDive(null);
    setDeepDiveError(null);
    setDeepDivePaperId(null);
  }

  // Filter papers based on MIT toggle and keyword
  const getFilteredPapers = (papers: PaperSummary[]) => {
    let filtered = papers;
    
    if (mitOnly) {
      filtered = filtered.filter(p => p.hasMitAuthor);
    }
    
    if (keywordFilter.trim()) {
      const keyword = keywordFilter.toLowerCase();
      filtered = filtered.filter(p => 
        p.title.toLowerCase().includes(keyword) ||
        p.tags.some(tag => tag.toLowerCase().includes(keyword))
      );
    }
    
    return filtered;
  };

  // Get top papers sorted by importance and novelty
  const getTopPapers = (papers: PaperSummary[]) => {
    const filtered = getFilteredPapers(papers);
    return [...filtered]
      .sort((a, b) => {
        if (b.importanceScore !== a.importanceScore) {
          return b.importanceScore - a.importanceScore;
        }
        return b.noveltyScore - a.noveltyScore;
      })
      .slice(0, 8);
  };

  return (
    <main style={{ padding: "2rem", maxWidth: "900px", margin: "0 auto", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Page Title */}
      <h1 style={{ fontSize: "2.5rem", fontWeight: "bold", marginBottom: "2rem", color: "#111" }}>
        arXiv AI Daily
      </h1>

      {/* Controls */}
      <div style={{ 
        backgroundColor: "#f9fafb", 
        padding: "1.5rem", 
        borderRadius: "8px", 
        marginBottom: "2rem",
        border: "1px solid #e5e7eb"
      }}>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <label htmlFor="date-input" style={{ fontWeight: "600", color: "#374151" }}>
              Select Date:
            </label>
            <input
              id="date-input"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{
                padding: "0.5rem",
                border: "1px solid #d1d5db",
                borderRadius: "4px",
                fontSize: "1rem",
              }}
            />
          </div>
          
          <button
            onClick={handleLoad}
            disabled={isLoading}
            style={{
              padding: "0.5rem 1.5rem",
              backgroundColor: isLoading ? "#9ca3af" : "#2563eb",
              color: "white",
              border: "none",
              borderRadius: "4px",
              fontSize: "1rem",
              cursor: isLoading ? "not-allowed" : "pointer",
              fontWeight: "600",
            }}
          >
            {isLoading ? "Loading..." : "Load"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginLeft: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input
                id="mit-checkbox"
                type="checkbox"
                checked={mitOnly}
                onChange={(e) => setMitOnly(e.target.checked)}
                style={{ width: "1rem", height: "1rem", cursor: "pointer" }}
              />
              <label htmlFor="mit-checkbox" style={{ fontWeight: "500", color: "#374151", cursor: "pointer" }}>
                MIT authors only
              </label>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input
                id="refresh-checkbox"
                type="checkbox"
                checked={forceRefresh}
                onChange={(e) => setForceRefresh(e.target.checked)}
                style={{ width: "1rem", height: "1rem", cursor: "pointer" }}
              />
              <label htmlFor="refresh-checkbox" style={{ fontWeight: "500", color: "#374151", cursor: "pointer" }}>
                Force refresh (ignore cache)
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div style={{
          padding: "1rem",
          backgroundColor: "#fef2f2",
          border: "1px solid #fecaca",
          borderRadius: "6px",
          color: "#991b1b",
          marginBottom: "1.5rem",
        }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && !digest && (
        <div style={{ 
          textAlign: "center", 
          padding: "3rem", 
          color: "#6b7280", 
          fontSize: "1.125rem" 
        }}>
          Select a date and click "Load" to fetch arXiv cs.AI papers.
        </div>
      )}

      {/* Main Content */}
      {digest && (
        <div>
          {/* Daily Digest Header */}
          <div style={{ marginBottom: "2rem" }}>
            <h2 style={{ fontSize: "1.875rem", fontWeight: "bold", marginBottom: "1rem", color: "#111" }}>
              Daily Digest for {digest.date}
            </h2>
            
            <div style={{
              backgroundColor: "#f3f4f6",
              padding: "1rem",
              borderRadius: "6px",
              fontSize: "0.875rem",
              color: "#4b5563",
            }}>
              <div style={{ marginBottom: "0.25rem" }}>
                Generated at: {new Date(digest.generatedAt).toLocaleString()}
              </div>
              <div style={{ marginBottom: "0.25rem" }}>
                Total papers: {digest.papers.length}
              </div>
              <div>
                Papers with MIT authors: {digest.papers.filter(p => p.hasMitAuthor).length}
              </div>
            </div>
          </div>

          {/* Overview Section */}
          {digest.overview && (
            <div style={{ 
              backgroundColor: "#fefce8", 
              border: "2px solid #fde047",
              borderRadius: "8px", 
              padding: "1.5rem", 
              marginBottom: "2rem" 
            }}>
              <h3 style={{ fontSize: "1.5rem", fontWeight: "bold", marginBottom: "1rem", color: "#111" }}>
                Overview
              </h3>
              
              {/* Main Themes */}
              {digest.overview.mainThemes.length > 0 && (
                <div style={{ marginBottom: "1rem" }}>
                  <div style={{ fontWeight: "600", marginBottom: "0.5rem", color: "#374151" }}>
                    Main Themes:
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    {digest.overview.mainThemes.map((theme, idx) => (
                      <span
                        key={idx}
                        style={{
                          backgroundColor: "#fef3c7",
                          border: "1px solid #fcd34d",
                          padding: "0.25rem 0.75rem",
                          borderRadius: "9999px",
                          fontSize: "0.875rem",
                          color: "#78350f",
                          fontWeight: "500",
                        }}
                      >
                        {theme}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Narrative Summary */}
              <div style={{ color: "#374151", lineHeight: "1.6" }}>
                {digest.overview.narrativeSummary.split('\n\n').map((paragraph, idx) => (
                  <p key={idx} style={{ marginBottom: "0.75rem" }}>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Top Papers Section */}
          {getTopPapers(digest.papers).length > 0 && (
            <div style={{ marginBottom: "2rem" }}>
              <h3 style={{ fontSize: "1.5rem", fontWeight: "bold", marginBottom: "1rem", color: "#111" }}>
                Top Papers
              </h3>
              
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                {getTopPapers(digest.papers).map((paper) => (
                  <div
                    key={paper.arxivId}
                    style={{
                      backgroundColor: "white",
                      border: "1px solid #e5e7eb",
                      borderRadius: "8px",
                      padding: "1.5rem",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                    }}
                  >
                    {/* Title */}
                    <h4 style={{ fontSize: "1.125rem", fontWeight: "600", marginBottom: "0.75rem" }}>
                      <a
                        href={`https://arxiv.org/abs/${paper.arxivId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#2563eb", textDecoration: "none" }}
                      >
                        {paper.title}
                      </a>
                    </h4>

                    {/* Badges */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
                      <span style={{
                        backgroundColor: "#dbeafe",
                        color: "#1e40af",
                        padding: "0.25rem 0.75rem",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: "600",
                      }}>
                        {paper.category}
                      </span>
                      
                      {paper.hasMitAuthor && (
                        <span style={{
                          backgroundColor: "#dcfce7",
                          color: "#166534",
                          padding: "0.25rem 0.75rem",
                          borderRadius: "4px",
                          fontSize: "0.75rem",
                          fontWeight: "600",
                        }}>
                          MIT Author
                        </span>
                      )}
                      
                      <span style={{
                        backgroundColor: "#f3f4f6",
                        color: "#374151",
                        padding: "0.25rem 0.75rem",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: "500",
                      }}>
                        Novelty: {paper.noveltyScore}/5 · Importance: {paper.importanceScore}/5
                      </span>
                    </div>

                    {/* Summary */}
                    <p style={{ color: "#374151", lineHeight: "1.6", marginBottom: "0.75rem" }}>
                      {paper.summaryCollege}
                    </p>

                    {/* Tags */}
                    {paper.tags.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", marginBottom: "0.75rem" }}>
                        {paper.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: "#f9fafb",
                              border: "1px solid #e5e7eb",
                              padding: "0.125rem 0.5rem",
                              borderRadius: "4px",
                              fontSize: "0.75rem",
                              color: "#6b7280",
                            }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Reasoning */}
                    <p style={{ 
                      fontSize: "0.875rem", 
                      color: "#6b7280", 
                      fontStyle: "italic",
                      lineHeight: "1.5",
                      marginBottom: "0.75rem"
                    }}>
                      {paper.reasoning}
                    </p>

                    {/* Deep dive button */}
                    <button
                      onClick={() => handleDeepDive(paper)}
                      disabled={isDeepDiveLoading && deepDivePaperId === paper.arxivId}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "0.5rem 0.75rem",
                        fontSize: "0.875rem",
                        borderRadius: "6px",
                        border: "1px solid #d1d5db",
                        backgroundColor: isDeepDiveLoading && deepDivePaperId === paper.arxivId ? "#f3f4f6" : "white",
                        color: "#374151",
                        cursor: isDeepDiveLoading && deepDivePaperId === paper.arxivId ? "not-allowed" : "pointer",
                        fontWeight: "500",
                      }}
                      onMouseOver={(e) => {
                        if (!(isDeepDiveLoading && deepDivePaperId === paper.arxivId)) {
                          e.currentTarget.style.backgroundColor = "#f9fafb";
                        }
                      }}
                      onMouseOut={(e) => {
                        if (!(isDeepDiveLoading && deepDivePaperId === paper.arxivId)) {
                          e.currentTarget.style.backgroundColor = "white";
                        }
                      }}
                    >
                      {isDeepDiveLoading && deepDivePaperId === paper.arxivId
                        ? "Deep diving..."
                        : "Deep dive"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Papers Section */}
          <div style={{ marginBottom: "2rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h3 style={{ fontSize: "1.5rem", fontWeight: "bold", color: "#111" }}>
                All Papers
              </h3>
              
              {/* Keyword Filter */}
              <input
                type="text"
                placeholder="Filter by keyword..."
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                style={{
                  padding: "0.5rem",
                  border: "1px solid #d1d5db",
                  borderRadius: "4px",
                  fontSize: "0.875rem",
                  width: "250px",
                }}
              />
            </div>

            <div style={{ fontSize: "0.875rem", color: "#6b7280", marginBottom: "1rem" }}>
              Showing {getFilteredPapers(digest.papers).length} papers
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {getFilteredPapers(digest.papers).map((paper) => {
                const truncatedSummary = paper.summaryCollege.length > 200
                  ? paper.summaryCollege.substring(0, 200) + "..."
                  : paper.summaryCollege;

                return (
                  <div
                    key={paper.arxivId}
                    style={{
                      backgroundColor: "white",
                      border: "1px solid #e5e7eb",
                      borderRadius: "6px",
                      padding: "1rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "0.5rem" }}>
                      <h4 style={{ fontSize: "1rem", fontWeight: "600", flex: 1 }}>
                        <a
                          href={`https://arxiv.org/abs/${paper.arxivId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#2563eb", textDecoration: "none" }}
                        >
                          {paper.title}
                        </a>
                      </h4>
                      
                      <div style={{ display: "flex", gap: "0.375rem", marginLeft: "1rem" }}>
                        <span style={{
                          backgroundColor: "#f3f4f6",
                          color: "#374151",
                          padding: "0.125rem 0.5rem",
                          borderRadius: "4px",
                          fontSize: "0.75rem",
                          fontWeight: "500",
                          whiteSpace: "nowrap",
                        }}>
                          {paper.category}
                        </span>
                        
                        {paper.hasMitAuthor && (
                          <span style={{
                            backgroundColor: "#dcfce7",
                            color: "#166534",
                            padding: "0.125rem 0.5rem",
                            borderRadius: "4px",
                            fontSize: "0.75rem",
                            fontWeight: "600",
                            whiteSpace: "nowrap",
                          }}>
                            MIT
                          </span>
                        )}
                      </div>
                    </div>

                    <p style={{ fontSize: "0.875rem", color: "#6b7280", lineHeight: "1.5" }}>
                      {truncatedSummary}
                    </p>
                  </div>
                );
              })}
            </div>

            {getFilteredPapers(digest.papers).length === 0 && (
              <div style={{ 
                textAlign: "center", 
                padding: "2rem", 
                color: "#9ca3af",
                fontStyle: "italic" 
              }}>
                No papers match the current filters.
              </div>
            )}
          </div>

          {/* Raw JSON Debug Section */}
          <details style={{ marginTop: "3rem" }}>
            <summary style={{ 
              cursor: "pointer", 
              fontWeight: "600", 
              fontSize: "1.125rem",
              color: "#374151",
              marginBottom: "1rem",
            }}>
              Raw JSON Response
            </summary>
            <pre style={{
              backgroundColor: "#f9fafb",
              border: "1px solid #e5e7eb",
              padding: "1rem",
              borderRadius: "6px",
              overflow: "auto",
              fontSize: "0.75rem",
              lineHeight: "1.5",
              color: "#374151",
            }}>
              {JSON.stringify(digest, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Deep Dive Modal */}
      {(selectedDeepDive || isDeepDiveLoading || deepDiveError) && (
        <div style={{
          position: "fixed",
          inset: "0",
          zIndex: "50",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "rgba(0, 0, 0, 0.5)",
        }}>
          <div style={{
            maxWidth: "48rem",
            width: "100%",
            maxHeight: "90vh",
            overflowY: "auto",
            backgroundColor: "white",
            borderRadius: "8px",
            boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            padding: "1.5rem",
            position: "relative",
          }}>
            <button
              onClick={closeDeepDive}
              style={{
                position: "absolute",
                top: "0.75rem",
                right: "0.75rem",
                fontSize: "0.875rem",
                color: "#6b7280",
                cursor: "pointer",
                border: "none",
                background: "none",
                padding: "0.5rem",
              }}
              onMouseOver={(e) => { e.currentTarget.style.color = "#1f2937"; }}
              onMouseOut={(e) => { e.currentTarget.style.color = "#6b7280"; }}
            >
              ✕
            </button>

            {isDeepDiveLoading && (
              <div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: "600", marginBottom: "0.5rem" }}>
                  Generating deep dive…
                </h3>
                <p style={{ fontSize: "0.875rem", color: "#6b7280" }}>
                  Reading the paper PDF and producing a detailed technical summary.
                </p>
              </div>
            )}

            {!isDeepDiveLoading && deepDiveError && (
              <div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: "600", marginBottom: "0.5rem" }}>
                  Deep dive error
                </h3>
                <p style={{ fontSize: "0.875rem", color: "#dc2626" }}>{deepDiveError}</p>
              </div>
            )}

            {!isDeepDiveLoading && selectedDeepDive && !deepDiveError && (
              <div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: "bold", marginBottom: "0.25rem" }}>
                  {selectedDeepDive.title}
                </h3>
                <p style={{ fontSize: "0.75rem", color: "#6b7280", marginBottom: "1rem" }}>
                  arXiv: {selectedDeepDive.arxivId}
                </p>

                <section style={{ marginBottom: "1rem" }}>
                  <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Problem</h4>
                  <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                    {selectedDeepDive.problem}
                  </p>
                </section>

                <section style={{ marginBottom: "1rem" }}>
                  <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Method</h4>
                  <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                    {selectedDeepDive.method}
                  </p>
                </section>

                <section style={{ marginBottom: "1rem" }}>
                  <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>What's New</h4>
                  <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                    {selectedDeepDive.whatsNew}
                  </p>
                </section>

                <section style={{ marginBottom: "1rem" }}>
                  <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Experiments</h4>
                  <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                    {selectedDeepDive.experiments}
                  </p>
                </section>

                {selectedDeepDive.theoryInsights && (
                  <section style={{ marginBottom: "1rem" }}>
                    <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Theory Insights</h4>
                    <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                      {selectedDeepDive.theoryInsights}
                    </p>
                  </section>
                )}

                {selectedDeepDive.limitations && (
                  <section style={{ marginBottom: "1rem" }}>
                    <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Limitations</h4>
                    <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                      {selectedDeepDive.limitations}
                    </p>
                  </section>
                )}

                {selectedDeepDive.futureWork && (
                  <section style={{ marginBottom: "1rem" }}>
                    <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Future Work</h4>
                    <p style={{ fontSize: "0.875rem", color: "#1f2937", whiteSpace: "pre-line" }}>
                      {selectedDeepDive.futureWork}
                    </p>
                  </section>
                )}

                {selectedDeepDive.keyConcepts.length > 0 && (
                  <section style={{ marginBottom: "1rem" }}>
                    <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Key Concepts</h4>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      {selectedDeepDive.keyConcepts.map((c) => (
                        <span
                          key={c}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            borderRadius: "9999px",
                            backgroundColor: "#f3f4f6",
                            padding: "0.25rem 0.75rem",
                            fontSize: "0.75rem",
                            color: "#1f2937",
                          }}
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                {selectedDeepDive.keyTakeaways.length > 0 && (
                  <section style={{ marginBottom: "0.5rem" }}>
                    <h4 style={{ fontWeight: "600", marginBottom: "0.25rem" }}>Key Takeaways</h4>
                    <ul style={{ listStyleType: "disc", paddingLeft: "1.25rem", fontSize: "0.875rem", color: "#1f2937" }}>
                      {selectedDeepDive.keyTakeaways.map((t, idx) => (
                        <li key={idx} style={{ marginBottom: "0.25rem" }}>{t}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
