# arXiv AI Daily

A Next.js web application that provides daily overviews of arXiv cs.AI papers with AI-generated summaries, intelligent scoring, and deep technical analysis.

A small web app that lets you **“catch up” on a day of arXiv cs.AI papers**:

- Pick a date.
- See a summary of that day’s AI research (problem, method, what’s new).
- Click **Deep dive** on a paper to get a **technical summary from the full PDF** (problem, method, experiments, key concepts & takeaways).

Built as a personal learning tool

![Project Preview](public/images/preview.png)

![Next.js](https://img.shields.io/badge/Next.js-14+-black?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5+-blue?style=flat-square&logo=typescript)
![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4.1-green?style=flat-square&logo=openai)

## ✨ Features

### 📊 Daily Paper Digests
- Fetches all `cs.AI` papers for a given date from arXiv.
- Uses an LLM (OpenAI `gpt-4.1-mini`) to create concise but technical summaries.
- Automatic categorization (Method, Theory, Application, Survey, Dataset/Benchmark)
- Novelty and importance scoring (1-5 scale)
- College-level summaries
- Thematic overview with narrative summaries
- Top papers highlighted based on scores

### 🎓 Deep Technical Analysis
- **Deep Dive** feature: Click any top paper to get an in-depth technical summary
- Analyzes the full PDF (not just the abstract)
- Structured breakdown:
  - Problem statement
  - Method details
  - Novel contributions vs. prior work
  - Experimental results
  - Theory insights (when applicable)
  - Limitations and future work
  - Key concepts and takeaways

### ⚡ Performance & Caching
- SQLite database caching for instant repeated queries
- Force refresh option to regenerate summaries
- Rate-limited API calls to respect external service limits

## 🛠️ Tech Stack

- **Framework**: [Next.js 14+](https://nextjs.org/) (App Router) with TypeScript
- **Database**: SQLite via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- **PDF Parsing**: [pdf2json](https://github.com/modesty/pdf2json)
- **XML Parsing**: [xml2js](https://github.com/Leonidas-from-XIV/node-xml2js)
- **AI**: [OpenAI API](https://openai.com/api/) (GPT-4.1-mini with Responses API)
- **External APIs**:
  - [arXiv API](https://info.arxiv.org/help/api/index.html) for paper metadata
  - [OpenAlex API](https://openalex.org/) for institutional affiliation data

## 🚀 Setup

### Prerequisites
- Node.js 18+ and npm
- OpenAI API key ([get one here](https://platform.openai.com/api-keys))

### Installation

1. **Clone the repository** (or initialize from your existing directory):
   ```bash
   cd arxiv-ai-daily
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   Create a `.env.local` file in the project root:
   ```bash
   OPENAI_API_KEY=sk-your-openai-api-key-here
   ```

4. **Run the development server**:
   ```bash
   npm run dev
   ```

5. **Open your browser**:
   Navigate to [http://localhost:3000](http://localhost:3000)

### Building for Production

```bash
npm run build
npm start
```

## 📁 Project Structure

```
/app                      # Next.js App Router
  /api
    /daily                # GET endpoint for daily digests
      route.ts
    /deep-dive            # POST endpoint for deep technical summaries
      route.ts
  page.tsx                # Main UI with date picker and paper display
  layout.tsx              # Root layout with metadata
  globals.css             # Global styles

/lib                      # Core business logic
  types.ts                # TypeScript type definitions
  arxiv.ts                # arXiv API integration & XML parsing
  mit.ts                  # MIT affiliation detection (heuristic + OpenAlex)
  summarize.ts            # OpenAI summarization with GPT-4.1-mini
  deepDive.ts             # PDF parsing & deep technical analysis
  db.ts                   # SQLite database operations
  pdfParser.js            # CommonJS wrapper for pdf2json

data.sqlite               # SQLite database (created automatically)
package.json              # Dependencies and scripts
tsconfig.json             # TypeScript configuration
next.config.js            # Next.js configuration
```

## 📖 Usage

### Web Interface

1. **Select a date** using the date picker (defaults to today)
2. **Click "Load"** to fetch papers for that date
3. **View the overview** with main themes and narrative summary
4. **Browse top papers** sorted by importance and novelty
5. **Click "Deep dive"** on any top paper for detailed technical analysis
6. **Filter by MIT authors** using the checkbox toggle
7. **Force refresh** to regenerate summaries with updated prompts

### API Endpoints

#### GET `/api/daily`

Fetch or generate a daily digest for a specific date.

**Query Parameters:**
- `date` (required): Date in `YYYY-MM-DD` format
- `refresh` (optional): Set to `1` to bypass cache and regenerate

**Example:**
```bash
curl "http://localhost:3000/api/daily?date=2024-12-01"
```

**Response:**
```json
{
  "date": "2024-12-01",
  "overview": {
    "mainThemes": ["Multimodal Learning", "Efficient Architectures", "LLM Fine-tuning"],
    "narrativeSummary": "Today's papers focus on...",
    "topPapers": ["2412.00123", "2412.00456"]
  },
  "papers": [
    {
      "arxivId": "2412.00123",
      "title": "Efficient Multimodal Transformers...",
      "summaryCollege": "This paper introduces...",
      "tags": ["transformers", "multimodal", "efficiency"],
      "category": "Method",
      "noveltyScore": 4,
      "importanceScore": 5,
      "reasoning": "Novel attention mechanism...",
      "hasMitAuthor": true
    }
  ],
  "generatedAt": "2024-12-01T10:30:00.000Z"
}
```

#### POST `/api/deep-dive`

Generate a deep technical summary for a single paper.

**Request Body:**
```json
{
  "arxivId": "2412.00123v1",
  "title": "Paper Title"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/deep-dive \
  -H "Content-Type: application/json" \
  -d '{"arxivId":"2412.00123v1","title":"Efficient Multimodal Transformers"}'
```

**Response:**
```json
{
  "arxivId": "2412.00123v1",
  "title": "Efficient Multimodal Transformers",
  "problem": "The paper addresses...",
  "method": "The authors propose...",
  "whatsNew": "Unlike prior work...",
  "experiments": "Evaluated on ImageNet...",
  "theoryInsights": "Theoretical analysis shows...",
  "limitations": "The approach has limitations...",
  "futureWork": "Future directions include...",
  "keyConcepts": ["attention", "multimodal fusion", "efficiency"],
  "keyTakeaways": ["Key insight 1...", "Key insight 2..."]
}
```

## 🔧 Configuration

### Rate Limiting

OpenAlex API calls are rate-limited to avoid 429 errors:
- **Max lookups**: 30 papers per request
- **Delay**: 150ms between requests (~6-7 requests/second)

Adjust in `lib/mit.ts`:
```typescript
const MAX_OPENALEX_LOOKUPS = 30;
const DELAY_BETWEEN_REQUESTS_MS = 150;
```

### PDF Text Extraction

PDF parsing uses `pdf2json` and truncates to 15,000 characters for OpenAI processing.

Adjust in `lib/deepDive.ts`:
```typescript
const MAX_CHARS = 15000;
```

### Summarization Prompts

Customize the AI behavior by editing the `SYSTEM_PROMPT` in:
- `lib/summarize.ts` - for daily paper summaries
- `lib/deepDive.ts` - for deep technical analysis

## 🤝 How It Works

### Daily Digest Flow

1. **User selects date** → Frontend calls `/api/daily?date=YYYY-MM-DD`
2. **Check cache** → `getDailySummary()` queries SQLite for existing digest
3. **If cache miss**:
   - `fetchArxivCsAiForDate()` queries arXiv API for `cat:cs.AI` papers
   - `annotateMit()` identifies MIT-affiliated authors
   - `summarizeDayWithOpenAI()` generates summaries using GPT-4.1-mini
   - `saveDailySummary()` stores result in SQLite
4. **Return digest** → JSON response with papers, overview, and metadata

### Deep Dive Flow

1. **User clicks "Deep dive"** → Frontend POSTs to `/api/deep-dive`
2. **Fetch PDF** → Downloads paper from `https://arxiv.org/pdf/{arxivId}.pdf`
3. **Parse PDF** → `pdf2json` extracts text content
4. **Analyze with AI** → GPT-4.1-mini generates structured technical summary
5. **Return summary** → JSON response with detailed breakdown

### MIT Detection Flow

1. **Fast heuristic** → Regex search for "MIT" or "Massachusetts Institute of Technology"
2. **OpenAlex verification** → For remaining papers, query OpenAlex API with arXiv ID
3. **Check ROR** → Verify institution ROR matches MIT (`https://ror.org/042nb2s44`)

## 📝 Development Notes

### OpenAI API

This project uses the **Responses API** (not Chat Completions):
```typescript
await client.responses.create({
  model: "gpt-4.1-mini",
  input: [...],
  text: { format: { type: "json_object" } }
})
```

### PDF Parsing Edge Cases

Some PDFs contain malformed URI-encoded text. The parser handles this gracefully:
```typescript
try {
  text += decodeURIComponent(run.T) + ' ';
} catch (e) {
  text += run.T + ' '; // Use raw text if decoding fails
}
```

### Database Schema

SQLite table structure:
```sql
CREATE TABLE IF NOT EXISTS daily_summaries (
  date TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

## 🐛 Troubleshooting

### "OPENAI_API_KEY is missing"
- Ensure `.env.local` exists with `OPENAI_API_KEY=sk-...`
- Restart the dev server after adding the key

### OpenAlex 429 Rate Limit Errors
- The app automatically handles rate limits with delays
- Reduce `MAX_OPENALEX_LOOKUPS` in `lib/mit.ts` if needed
- Consider adding your email to the OpenAlex URL for better rate limits

### Deep Dive PDF Parsing Errors
- Some PDFs with complex formatting may fail to parse
- The app returns a graceful error message
- Check server logs for detailed error information

### No Papers Found for Date
- arXiv papers are submitted continuously; recent dates may have few papers
- Try dates from 2-3 days ago for more results
- The arXiv API may occasionally be slow or unavailable

## Future ideas:
- multiple-day view
- trends: tag frequency over time
- model selector
- ask questions about a specific paper using RAG-style query

## 📄 License

MIT

## 🙏 Acknowledgments

- [arXiv](https://arxiv.org/) for open access to research papers
- [OpenAlex](https://openalex.org/) for institutional affiliation data
- [OpenAI](https://openai.com/) for GPT-4.1-mini API

---