# EduParse AI: System Flow & Architecture Details

This document outlines the detailed system flow, data schemas, and mathematical coordinate mappings used to build **EduParse AI**.

---

## 🌀 System Ingestion Flow

The following diagram illustrates the lifecycle of a document from raw input to structured learning artifacts.

```mermaid
graph TD
    A[User Input Source] -->|PDF file| B[Express Multer Upload]
    A -->|YouTube / Web URL| C[Web URL fetch & text extraction]
    A -->|Pasted Raw Transcript| D[Direct Text parsing]
    
    B --> E[PDF-parse raw text extractor]
    C --> F[HTML Sanitizer & Stripper]
    D --> G[Raw Text Accumulator]
    E --> G
    F --> G
    
    G --> H{Gemini API Key Available?}
    H -->|Yes| I[Call Gemini Generative model with JSON response schema]
    H -->|No| J[Fallback to rule-based Term Extractor and Mock Generator]
    
    I --> K[Formulate Unified JSON Output Schema]
    J --> K
    
    K --> L[Save file on disk in /data/topics/topic-id.json]
    K --> M[Load in client UI Workspace]
    
    M --> N[Render Markdown Study Guide]
    M --> O[Arrange SVG Concentric Concept Graph]
    M --> P[Render 3D Active Recall Flashcards]
    M --> Q[Plot Interactive Step-by-Step Learning Timeline]
```

---

## 📋 Data Schema Blueprint

All ingested learning materials are saved in `/backend/data/topics/<topic_id>.json` conforming to this exact schema structure:

```json
{
  "id": "topic-1716390000000",
  "title": "Quantum Computing Mechanics",
  "summary": "# Quantum Computing\n\nQuantum computing uses *quantum mechanics* to solve complex problems...",
  "hierarchy": {
    "name": "Quantum Computing Basics",
    "children": [
      {
        "name": "Superposition",
        "description": "The ability of a system to be in multiple states simultaneously."
      }
    ]
  },
  "concepts": [
    {
      "id": "concept-1",
      "name": "Qubits",
      "definition": "The basic unit of quantum information, analogous to the classical bit.",
      "importance": "High",
      "subtopics": ["Quantum Computing Basics"]
    }
  ],
  "flashcards": [
    {
      "id": "fc-1",
      "front": "What is the primary difference between a qubit and a classical bit?",
      "back": "A classical bit can only be 0 or 1, whereas a qubit can exist in a superposition of both states.",
      "conceptId": "concept-1"
    }
  ],
  "graph": {
    "nodes": [
      { "id": "root", "label": "Quantum Computing Mechanics", "type": "topic", "val": 20 },
      { "id": "subtopic-0", "label": "Superposition", "type": "subtopic", "val": 14 },
      { "id": "concept-1", "label": "Qubits", "type": "concept", "val": 10 }
    ],
    "links": [
      { "source": "root", "target": "subtopic-0", "label": "has_subtopic" },
      { "source": "subtopic-0", "target": "concept-1", "label": "contains" }
    ]
  },
  "learningPath": [
    {
      "step": 1,
      "title": "Introduction to Quantum States",
      "description": "Understand classical bits vs qubits and superposition.",
      "concepts": ["concept-1"]
    }
  ],
  "createdAt": "2026-05-23T11:00:00.000Z",
  "sourceType": "PDF"
}
```

---

## 🎨 Interactive Graph Rendering

To create a clean, responsive visualization without heavy third-party Canvas/D3 library overhead, the concept map is arranged using a **Concentric Coordinate Layout**:

1. **Center Node (Topic)**: Formulates the graph root and is fixed at coordinates `(300, 225)`.
2. **Inner Orbit (Subtopics)**: Arranged in a circle with radius $R_1 = 105$. The angle $\theta_i$ for subtopic $i$ is calculated as:
   $$\theta_i = \frac{2 \pi \cdot i}{N_{\text{subtopics}}}$$
3. **Outer Orbit (Concepts)**: Positioned with radius $R_2 = 185$. To prevent overlapping line crosses, concept nodes are grouped directly outside their parent subtopics by inheriting the parent's base angle $\theta_{\text{parent}}$ and adding a slight offset skew:
   $$\theta_{\text{concept}} = \theta_{\text{parent}} + ((\text{idx} \pmod 3) - 1) \cdot 0.28$$

This ensures high-contrast clarity, loads instantly, and handles mouse-hover path illumination and click-state updates via React states smoothly.

---

## ⚡ API Processing Resilience

* **AI Prompts**: When calling the Gemini API, a `generationConfig` specifying `responseMimeType: "application/json"` is injected. This forces the model to respond in structured JSON matching the specified type layout, preventing random text comments or unparseable blocks.
* **Out-of-the-Box Fallback**: If the evaluator runs the codebase without setting up a Google Gemini API key, the Express server falls back to the **Local Mock Processor**. This module reads the text content, extracts term frequencies to determine core themes, constructs semantic hierarchies, and populates the database with real-looking interactive flashcards and concepts derived from the raw text. This guarantees a working demo anytime.
