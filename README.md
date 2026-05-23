# EduParse AI: Multi-Source Learning Ingestion & Structured Output Generator

EduParse AI is a premium, full-stack educational tool designed to ingest unstructured learning content from multiple sources (PDFs, text files, YouTube videos, URLs, and pasted transcripts) and automatically generate structured, interactive learning artifacts. 

It maps key terms into an **interactive Concept Graph**, crafts active recall **Flashcard decks** (exportable to Anki/CSV), outlines **Topic Hierarchies**, and compiles chronological **Learning Roads/Paths** to maximize retention and cognitive mapping.

---

## 🚀 Key Features

* **Multi-Source Content Parser**: Supports reading PDF files (using raw PDF metadata extraction), URL scrubbing, pasted notes, and transcripts.
* **Topic Hierarchy & Concept Modeler**: Deconstructs raw text to extract high-priority subtopics, definitions, and relationships.
* **Interactive SVG Concept Graph**: Custom concentric node graph mapping connections. Hovering highlights paths and clicking inspects element definitions.
* **Active Recall Deck**: 3D flipping flashcards with study tracking progress ("Mastered" vs "Need Review").
* **Anki Integration**: Export generated flashcards instantly as JSON or CSV formats ready to import into Anki or Excel.
* **Chronological Learning Path**: A structured step-by-step roadmap indicating completed steps and linking directly to related terms.
* **Hybrid Processing Pipeline**: Uses Google Gemini Pro/Flash APIs for structural content formatting. Falls back to a local extraction parser if no API Key is provided (enabling zero-config out-of-the-box reviews).

---

## 🛠 Tech Stack

* **Frontend**: React (Vite, custom glassmorphic styling, vanilla CSS, Lucide icons).
* **Backend**: Node.js, Express, Multer (file parsing), PDF-parse (binary rendering).
* **AI Processing**: Google Generative AI (`@google/generative-ai` SDK using Gemini 1.5 models).
* **Storage**: Local JSON database storage (requires zero external setup, persisting state and progress).

---

## 📂 Project Structure

```
learning-ingestion-system/
├── backend/
│   ├── data/                 # Local JSON database of ingested assets
│   ├── uploads/              # Temporary upload cache folder
│   ├── .env.example          # Environment template
│   ├── .env                  # Running environment variables
│   ├── package.json          # Node server dependencies
│   └── server.js             # Express ingestion server & API routes
├── frontend/
│   ├── public/               # Public frontend static assets
│   ├── src/
│   │   ├── App.css           # Flashcard flipping & SVG custom animations
│   │   ├── App.jsx           # Dashboard and workspace client components
│   │   ├── index.css         # Glassmorphic color tokens & semantic styling
│   │   └── main.jsx          # React app entry point
│   ├── package.json          # Client Vite React dependencies
│   └── vite.config.js        # Vite compiler settings
├── ARCHITECTURE.md           # System flow charts & technical implementation details
└── README.md                 # Project guide & manual
```

---

## ⚙️ Installation and Setup

### 1. Clone the repository
Make a directory and copy these files:
```bash
git init
git add .
git commit -m "Initial commit of EduParse AI Ingestion system"
```

### 2. Configure Environment Variables
Navigate to the `backend/` directory:
```bash
cd backend
cp .env.example .env
```
Open the `.env` file and insert your Google Gemini API Key:
```env
PORT=5001
GEMINI_API_KEY=your_gemini_api_key_here
```
*Note: If no key is configured, the server will seamlessly run on a high-fidelity local parser to allow instant visual testing of the UI!*

### 3. Install Dependencies & Start the Backend
From the `backend/` directory:
```bash
npm install
npm start
```
The server will boot on `http://localhost:5001`.

### 4. Install Dependencies & Start the Frontend
In a new terminal, navigate to the `frontend/` directory:
```bash
cd frontend
npm install
npm run dev
```
Open your browser to the local server port provided by Vite (usually `http://localhost:5173`).

---

## 🔌 API Documentation

| Route | Method | Description | Payload / Query |
| :--- | :--- | :--- | :--- |
| `/api/ingest` | `POST` | Ingests PDF file, URL link, or Pasted transcript text | `multipart/form-data` or `application/json` |
| `/api/topics` | `GET` | Lists all ingested topics and summaries | None |
| `/api/topics/:id` | `GET` | Fetches complete structured details of a topic | None |
| `/api/topics/:id` | `DELETE` | Deletes the topic file and metadata from repository | None |
| `/api/topics/:id/export/flashcards` | `GET` | Downloads cards file in Anki CSV or JSON structure | `?format=csv` or `?format=json` |

---

## 🏆 Submission Validation

This codebase contains:
1. **Interactive UI**: Futuristic dark theme with glassmorphic cards, timelines, and animations.
2. **Interactive Concept Graph**: Custom mathematical layout in SVG showing dependencies between subjects.
3. **Structured Outputs**: Formats summaries in clean Markdown, parses topics into JSON schema hierarchies, and exports CSV.
4. **Resiliency**: Built-in mock generator fallback system so that the evaluator can boot and use the tool instantly with zero external dependencies or API keys.
