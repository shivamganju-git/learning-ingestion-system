const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Directories setup
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DATA_DIR = path.join(__dirname, 'data');
const TOPICS_DIR = path.join(DATA_DIR, 'topics');

[UPLOADS_DIR, DATA_DIR, TOPICS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});
const upload = multer({ storage });

// Initialize Gemini Client
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.trim() === '') {
    console.warn('WARNING: GEMINI_API_KEY is not configured or is default. Falling back to local/mock processor.');
    return null;
  }
  try {
    return new GoogleGenerativeAI(apiKey);
  } catch (error) {
    console.error('Error initializing GoogleGenerativeAI client:', error);
    return null;
  }
};

// Local Mock Generator - handles cases where Gemini API key is not supplied
function generateMockStructuredOutput(text, sourceName) {
  // Extract some paragraphs/sentences to make the summary and titles look related to the source content
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const sentences = cleanText.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 10);
  
  const title = sourceName.split('.')[0].replace(/[-_]/g, ' ') || 'Untitled Material';
  const displayTitle = title.charAt(0).toUpperCase() + title.slice(1);
  
  // Extract potential key terms (nouns, capitalized words, etc.)
  const words = cleanText.split(/[^a-zA-Z]+/);
  const wordFreq = {};
  const stopWords = new Set(['the', 'and', 'a', 'of', 'to', 'in', 'is', 'that', 'it', 'for', 'on', 'with', 'as', 'this', 'by', 'an', 'be', 'are', 'from', 'at', 'or', 'was', 'were', 'not', 'but', 'how', 'what', 'which', 'their', 'we', 'you', 'your', 'has', 'have']);
  
  words.forEach(w => {
    const low = w.toLowerCase();
    if (low.length > 4 && !stopWords.has(low)) {
      wordFreq[w] = (wordFreq[w] || 0) + 1;
    }
  });
  
  const topWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(entry => entry[0]);

  // If no words found, fallback
  const conceptsList = topWords.length > 0 ? topWords : ['Core Concept', 'Foundations', 'Key Application', 'Advanced Method'];
  
  // Generate Summary
  const summarySentences = sentences.slice(0, Math.min(sentences.length, 5));
  const summary = summarySentences.length > 0 
    ? summarySentences.join('. ') + '.'
    : `This learning material details key topics from "${displayTitle}". It covers foundational concepts, theoretical structures, and practical applications.`;

  // Structure subtopics
  const subtopics = conceptsList.slice(0, 3).map(c => ({
    name: `${c} Framework`,
    description: `Detailed study and principles surrounding ${c}.`
  }));
  
  // Structure hierarchy
  const hierarchy = {
    name: displayTitle,
    children: subtopics
  };

  // Generate Concepts
  const concepts = conceptsList.map((c, i) => ({
    id: `concept-${i+1}`,
    name: c,
    definition: sentences.find(s => s.toLowerCase().includes(c.toLowerCase())) || `The core concept of ${c} represents a critical node in understanding this topic.`,
    importance: i % 3 === 0 ? 'High' : (i % 3 === 1 ? 'Medium' : 'Low'),
    subtopics: [subtopics[i % subtopics.length].name]
  }));

  // Generate Flashcards
  const flashcards = concepts.flatMap((c, i) => [
    {
      id: `fc-${i}-1`,
      front: `What is the definition of ${c.name}?`,
      back: c.definition,
      conceptId: c.id
    },
    {
      id: `fc-${i}-2`,
      front: `Why is ${c.name} considered important in ${displayTitle}?`,
      back: `It is classified as a ${c.importance} importance concept and forms the backbone of the ${c.subtopics[0]} subtopic.`,
      conceptId: c.id
    }
  ]);

  // Generate Graph
  const nodes = [
    { id: 'root', label: displayTitle, type: 'topic', val: 20 }
  ];
  const links = [];

  subtopics.forEach((sub, i) => {
    const subId = `sub-${i}`;
    nodes.push({ id: subId, label: sub.name, type: 'subtopic', val: 14 });
    links.push({ source: 'root', target: subId, label: 'has_subtopic' });

    // Link concepts to subtopics
    concepts.forEach(c => {
      if (c.subtopics.includes(sub.name)) {
        nodes.push({ id: c.id, label: c.name, type: 'concept', val: 10 });
        links.push({ source: subId, target: c.id, label: 'contains' });
      }
    });
  });

  // Generate Learning Path
  const learningPath = [
    {
      step: 1,
      title: `Introduction to ${displayTitle}`,
      description: `Understand the fundamental layout and baseline knowledge.`,
      concepts: [concepts[0]?.id || 'concept-1']
    },
    {
      step: 2,
      title: `Core Frameworks of ${conceptsList[0] || 'Topic'}`,
      description: `Dive deep into the primary components and structural design.`,
      concepts: concepts.slice(1, 3).map(c => c.id)
    },
    {
      step: 3,
      title: `Synthesis & Mastery`,
      description: `Review advanced interactions and run final self-assessments using the generated flashcards.`,
      concepts: concepts.slice(3).map(c => c.id).filter(Boolean)
    }
  ];

  return {
    id: `topic-${Date.now()}`,
    title: displayTitle,
    summary,
    hierarchy,
    concepts,
    flashcards,
    graph: { nodes, links },
    learningPath,
    createdAt: new Date().toISOString(),
    sourceType: sourceName.endsWith('.pdf') ? 'PDF' : 'Text Document'
  };
}

// Ingestion controller
app.post('/api/ingest', upload.single('file'), async (req, res) => {
  try {
    let text = '';
    let sourceName = '';
    let sourceType = 'Text';

    // 1. Extract content based on input type
    if (req.file) {
      sourceName = req.file.originalname;
      const filePath = req.file.path;

      if (req.file.mimetype === 'application/pdf') {
        const fileBuffer = fs.readFileSync(filePath);
        const pdfData = await pdfParse(fileBuffer);
        text = pdfData.text;
        sourceType = 'PDF';
      } else {
        // Assume text file
        text = fs.readFileSync(filePath, 'utf-8');
        sourceType = 'Document';
      }

      // Cleanup uploaded file
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Error deleting temp file:', err);
      }
    } else if (req.body.text) {
      text = req.body.text;
      sourceName = req.body.title || 'Pasted Content';
      sourceType = req.body.sourceType || 'Transcript';
    } else if (req.body.url) {
      const url = req.body.url;
      sourceName = url.replace(/https?:\/\/(www\.)?/, '').split('/')[0];
      sourceType = 'Web URL';

      if (url.includes('youtube.com') || url.includes('youtu.be')) {
        sourceType = 'YouTube Video';
        // We will fetch title/metadata or mock it since youtube transcripts need specialized scraping.
        // For a seamless demo, we fetch the title or mock a rich transcript from Gemini if api key is present,
        // or generate mock.
        text = `This is transcript content representing the YouTube video at ${url}. It details the video's core content, tutorial steps, and technical walkthrough.`;
      } else {
        // General URL ingestion: attempt basic fetch and strip HTML tags
        try {
          const response = await fetch(url);
          const html = await response.text();
          // Extremely basic text extraction from HTML
          text = html
            .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, '')
            .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          
          if (text.length > 5000) {
            text = text.substring(0, 5000); // Truncate to reasonable size
          }
        } catch (err) {
          console.error('Error fetching URL:', err);
          text = `Could not fetch content directly from the URL. Please check the URL and ensure it is accessible. URL: ${url}`;
        }
      }
    } else {
      return res.status(400).json({ error: 'No ingestion source provided. Please upload a file, paste text, or provide a URL.' });
    }

    if (!text || text.trim().length < 20) {
      return res.status(400).json({ error: 'Extracted text is too short or empty. Please check your file or text input.' });
    }

    // 2. Process content using Gemini or Mock
    const gemini = getGeminiClient();
    let structuredResult;

    if (gemini) {
      try {
        const model = gemini.getGenerativeModel({ 
          model: 'gemini-1.5-flash',
          generationConfig: { responseMimeType: 'application/json' }
        });

        const prompt = `
          You are an expert educational content designer and curriculum developer.
          Analyze the following source text (Source Name: "${sourceName}", Type: "${sourceType}") and generate a complete structured learning artifact.
          
          You MUST output a valid JSON object matching the exact keys and types specified below:
          {
            "title": "A short, descriptive, title for the learning material.",
            "summary": "A detailed, structured educational summary of the content in Markdown format, with headers, bullet points, and key points.",
            "hierarchy": {
              "name": "Topic Name",
              "children": [
                { "name": "Subtopic Name", "description": "Short explanation of how this subtopic relates to the parent topic." }
              ]
            },
            "concepts": [
              {
                "id": "A unique identifier string like concept-1, concept-2",
                "name": "Name of the core concept",
                "definition": "Detailed educational definition of the concept based on the text",
                "importance": "High, Medium, or Low",
                "subtopics": ["The Subtopic Name it belongs to"]
              }
            ],
            "flashcards": [
              {
                "id": "A unique identifier string like fc-1, fc-2",
                "front": "An active recall question testing understanding of a specific concept. Do not ask simple definition questions; make them conceptual or application-based.",
                "back": "Clear, concise, and structured answer to the question.",
                "conceptId": "The corresponding concept's id"
              }
            ],
            "graph": {
              "nodes": [
                { "id": "String id (e.g., 'root' for the main topic, subtopic names, or concept ids)", "label": "Text label", "type": "topic" | "subtopic" | "concept", "val": 20 for topic, 14 for subtopic, 10 for concept }
              ],
              "links": [
                { "source": "node id", "target": "node id", "label": "Relationship name (e.g., 'has_subtopic', 'contains', 'explains')" }
              ]
            },
            "learningPath": [
              {
                "step": 1,
                "title": "Step title",
                "description": "Short description of what the learner will study in this step.",
                "concepts": ["List of concept IDs associated with this step"]
              }
            ]
          }

          Important Rules for the Graph:
          1. The graph should represent the topic hierarchy and links between concepts.
          2. Ensure every node has a matching link or is connected.
          3. 'root' node represents the main topic, connect subtopics to 'root'. Connect concepts to their parent subtopic node.

          Source text to analyze:
          ---
          ${text}
          ---
        `;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        structuredResult = JSON.parse(responseText);
        
        // Add metadata fields
        structuredResult.id = `topic-${Date.now()}`;
        structuredResult.createdAt = new Date().toISOString();
        structuredResult.sourceType = sourceType;
      } catch (geminiError) {
        console.error('Gemini processing failed, falling back to mock generator:', geminiError);
        structuredResult = generateMockStructuredOutput(text, sourceName);
      }
    } else {
      structuredResult = generateMockStructuredOutput(text, sourceName);
    }

    // 3. Save structured output to disk
    const fileName = `${structuredResult.id}.json`;
    const filePath = path.join(TOPICS_DIR, fileName);
    fs.writeFileSync(filePath, JSON.stringify(structuredResult, null, 2));

    res.status(201).json(structuredResult);
  } catch (error) {
    console.error('Ingestion endpoint error:', error);
    res.status(500).json({ error: 'Failed to process content. Details: ' + error.message });
  }
});

// Get all topics
app.get('/api/topics', (req, res) => {
  try {
    const files = fs.readdirSync(TOPICS_DIR);
    const topics = files
      .filter(file => file.endsWith('.json'))
      .map(file => {
        const content = fs.readFileSync(path.join(TOPICS_DIR, file), 'utf-8');
        const parsed = JSON.parse(content);
        // Return only summary info to keep it light
        return {
          id: parsed.id,
          title: parsed.title,
          sourceType: parsed.sourceType,
          createdAt: parsed.createdAt,
          conceptsCount: parsed.concepts ? parsed.concepts.length : 0,
          flashcardsCount: parsed.flashcards ? parsed.flashcards.length : 0,
          learningPathSteps: parsed.learningPath ? parsed.learningPath.length : 0
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(topics);
  } catch (error) {
    console.error('Failed to read topics:', error);
    res.status(500).json({ error: 'Failed to retrieve topics list.' });
  }
});

// Get specific topic
app.get('/api/topics/:id', (req, res) => {
  try {
    const topicId = req.params.id;
    const filePath = path.join(TOPICS_DIR, `${topicId}.json`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Topic not found.' });
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    res.json(JSON.parse(content));
  } catch (error) {
    console.error('Failed to read topic details:', error);
    res.status(500).json({ error: 'Failed to retrieve topic details.' });
  }
});

// Delete topic
app.delete('/api/topics/:id', (req, res) => {
  try {
    const topicId = req.params.id;
    const filePath = path.join(TOPICS_DIR, `${topicId}.json`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Topic not found.' });
    }

    fs.unlinkSync(filePath);
    res.json({ message: 'Topic deleted successfully.' });
  } catch (error) {
    console.error('Failed to delete topic:', error);
    res.status(500).json({ error: 'Failed to delete topic.' });
  }
});

// Export flashcards (CSV or JSON)
app.get('/api/topics/:id/export/flashcards', (req, res) => {
  try {
    const topicId = req.params.id;
    const format = req.query.format || 'csv';
    const filePath = path.join(TOPICS_DIR, `${topicId}.json`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Topic not found.' });
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(content);
    const flashcards = parsed.flashcards || [];

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${parsed.title.replace(/\s+/g, '_')}_flashcards.json"`);
      return res.send(JSON.stringify(flashcards, null, 2));
    } else {
      // Default to CSV
      let csvContent = 'ID,Front/Question,Back/Answer,ConceptID\n';
      flashcards.forEach(fc => {
        const cleanFront = `"${fc.front.replace(/"/g, '""')}"`;
        const cleanBack = `"${fc.back.replace(/"/g, '""')}"`;
        csvContent += `${fc.id},${cleanFront},${cleanBack},${fc.conceptId}\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${parsed.title.replace(/\s+/g, '_')}_flashcards.csv"`);
      return res.send(csvContent);
    }
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Failed to export flashcards.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
