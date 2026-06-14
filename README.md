# RAG Pipeline Project

A quick proof-of-concept for building an AI-powered document search engine. Upload a PDF, index it to RAM, and ask questions about its content using an LLM.

## What's This About?

This project implements a basic Retrieval Augmented Generation (RAG) system. The idea is simple: instead of just asking an LLM random questions, you feed it your documents first so it actually knows what you're talking about.

The workflow is:
1. Upload a PDF file
2. Extract text and convert it to embeddings (stored in RAM)
3. Ask questions about the document
4. Get answers from an LLM that knows your document's content

## Tech Stack

**Backend:**
- Node.js + Express
- PostgreSQL (for session management)
- pgvector (vector storage)
- LangChain text splitters
- PDF extraction tools (pdf-parse, pdfreader, pdf.js-extract)
- CORS enabled for frontend communication

**Frontend:**
- Plain HTML/CSS/JavaScript (no frameworks)
- Simple two-step UI: upload → query

## Project Structure

```
├── backend/
│   ├── app.js                 # Express server setup
│   ├── package.json
│   ├── router/
│   │   └── servicerouter.js   # API routes for upload/query/status
│   ├── services/
│   │   ├── pdfService.js      # PDF text extraction
│   │   └── aiService.js       # LLM integration and embeddings
│   └── db/
│       └── sessionStore.js    # Session management with PostgreSQL
└── frontend/
    ├── index.html             # Main UI
    ├── script.js              # Client-side logic
    └── style.css              # Styling
```

## Getting Started

### Prerequisites

- Node.js
- PostgreSQL (running locally)
- A PDF file to test with

### Installation

1. Clone the repo and navigate to the backend folder:
```bash
cd backend
npm install
```

2. Set up your environment variables:
```bash
# Create a .env file in the backend directory
POSTGRES_URL=postgresql://username:password@localhost:5432/rag_pipeline
# Add any LLM API keys you need (OpenAI, etc.)
```

3. Start the backend server:
```bash
npm start
```
The server will run on `http://localhost:3000`

4. Open the frontend:
- Open `frontend/index.html` in your browser (or use Live Server on port 5500)

## API Endpoints

### POST `/api/upload`
Upload a PDF file for indexing.

**Request:**
- Multipart form-data with `pdfFile` field
- Max file size: 3 MB
- Only accepts PDF files

**Response:**
```json
{
  "message": "PDF successfully indexed into RAM!"
}
```

### POST `/api/query`
Ask a question about the uploaded document.

**Request:**
```json
{
  "query": "What is the main topic discussed?"
}
```

**Response:**
```json
{
  "answer": "The document discusses..."
}
```

### GET `/api/status`
Check if a document is currently loaded for this session.

**Response:**
```json
{
  "hasDocument": true
}
```

## How It Works

1. **PDF Processing**: When you upload a PDF, the backend extracts text using pdf.js
2. **Embeddings**: Text is split into chunks and converted to vector embeddings
3. **Vector Storage**: Embeddings are stored in pgvector for semantic search
4. **Query Time**: Your question gets converted to an embedding and matched against stored vectors
5. **LLM Response**: The most relevant chunks are fed to an LLM to generate an answer

## Sessions

Each user session is tracked in PostgreSQL. This means:
- Your indexed documents persist for the session duration
- Multiple users can have different documents loaded simultaneously
- Sessions automatically expire after a period of inactivity

## Limitations

- Only one PDF per session (for now)
- Everything is stored in RAM - not suitable for large-scale deployments
- No authentication built in
- Limited to 3 MB PDF files

## Future Ideas

- Multiple documents per session
- Persistent vector storage
- User authentication
- Support for other file types (docx, txt, etc.)
- Better error handling and logging
- UI improvements (loading states, better error messages)

## License

ISC

---

Built as a quick MVP for exploring RAG pipelines. Not production-ready, but functional for testing concepts.
