import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  Database, 
  UploadCloud, 
  Link as LinkIcon, 
  FileText, 
  Brain, 
  Network, 
  Award, 
  TrendingUp, 
  Plus, 
  Trash2, 
  ArrowLeft, 
  CheckCircle, 
  HelpCircle, 
  Sparkles, 
  Download, 
  ChevronRight, 
  Info, 
  Calendar,
  RotateCw,
  Check,
  ChevronDown
} from 'lucide-react';
import './App.css';

const API_BASE_URL = 'http://localhost:5001/api';

const LOADING_STEPS = [
  "Uploading resource material...",
  "Parsing document structure & extracting raw text...",
  "Running natural language semantic analysis...",
  "Extracting topic hierarchy & key concepts...",
  "Generating active recall flashcard sets...",
  "Mapping concept relationships and dependencies...",
  "Building customized sequential learning path...",
  "Structuring output artifact JSON..."
];

export default function App() {
  // Navigation / State
  const [topics, setTopics] = useState([]);
  const [activeTopic, setActiveTopic] = useState(null);
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [activeTab, setActiveTab] = useState('summary'); // summary, graph, flashcards, path
  
  // Loading & Errors
  const [loading, setLoading] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [error, setError] = useState(null);

  // Ingestion inputs
  const [ingestMode, setIngestMode] = useState('file'); // file, url, text
  const [uploadFile, setUploadFile] = useState(null);
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [dragActive, setDragActive] = useState(false);

  // Concept Map interaction
  const [hoveredNode, setHoveredNode] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [graphDimensions, setGraphDimensions] = useState({ width: 600, height: 450 });

  // Flashcards state
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredCards, setMasteredCards] = useState(new Set());
  const [needReviewCards, setNeedReviewCards] = useState(new Set());
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);

  // Learning Path state
  const [completedSteps, setCompletedSteps] = useState(new Set());

  // Fetch topics list
  const fetchTopics = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/topics`);
      if (!res.ok) throw new Error('Failed to load learning assets.');
      const data = await res.json();
      setTopics(data);
    } catch (err) {
      console.error(err);
      setError('Could not connect to the backend server. Make sure it is running on port 5001.');
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  // Fetch individual topic details
  const loadTopicDetails = async (id) => {
    setLoading(true);
    setLoadingStepIndex(1); // Set to text parsing
    try {
      const res = await fetch(`${API_BASE_URL}/topics/${id}`);
      if (!res.ok) throw new Error('Failed to retrieve topic details.');
      const data = await res.json();
      setActiveTopic(data);
      setActiveTopicId(id);
      setActiveTab('summary');
      setSelectedNode(null);
      setHoveredNode(null);
      setCurrentCardIndex(0);
      setIsFlipped(false);
      
      // Load progress from localstorage or reset
      const savedMastered = localStorage.getItem(`mastered-${id}`);
      const savedReview = localStorage.getItem(`review-${id}`);
      const savedSteps = localStorage.getItem(`steps-${id}`);

      setMasteredCards(savedMastered ? new Set(JSON.parse(savedMastered)) : new Set());
      setNeedReviewCards(savedReview ? new Set(JSON.parse(savedReview)) : new Set());
      setCompletedSteps(savedSteps ? new Set(JSON.parse(savedSteps)) : new Set());

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Delete a topic
  const handleDeleteTopic = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this learning asset?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/topics/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete.');
      fetchTopics();
      if (activeTopicId === id) {
        setActiveTopic(null);
        setActiveTopicId(null);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle Ingestion submission
  const handleIngest = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setLoadingStepIndex(0);

    // Loop through processing messages to keep UI active
    const interval = setInterval(() => {
      setLoadingStepIndex((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 2800);

    try {
      let res;
      if (ingestMode === 'file') {
        if (!uploadFile) throw new Error('Please select or drag a file first.');
        const formData = new FormData();
        formData.append('file', uploadFile);
        res = await fetch(`${API_BASE_URL}/ingest`, {
          method: 'POST',
          body: formData,
        });
      } else if (ingestMode === 'url') {
        if (!urlInput) throw new Error('Please enter a valid website or YouTube URL.');
        res = await fetch(`${API_BASE_URL}/ingest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlInput }),
        });
      } else {
        if (!textInput || !titleInput) throw new Error('Please enter a title and paste content.');
        res = await fetch(`${API_BASE_URL}/ingest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textInput, title: titleInput, sourceType: 'Transcript' }),
        });
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Ingestion failed.');
      }

      const newTopic = await res.json();
      await fetchTopics();
      loadTopicDetails(newTopic.id);

      // Clean inputs
      setUploadFile(null);
      setUrlInput('');
      setTextInput('');
      setTitleInput('');

    } catch (err) {
      setError(err.message);
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  // Drag & drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploadFile(e.dataTransfer.files[0]);
    }
  };

  // Convert simple markdown strings to HTML
  const renderMarkdownHTML = (text) => {
    if (!text) return '';
    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
    html = html.replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/gim, '<em>$1</em>');
    html = html.replace(/^\>\s(.*$)/gim, '<blockquote>$1</blockquote>');
    html = html.replace(/\`\`\`([\s\S]*?)\`\`\`/gim, '<pre><code>$1</code></pre>');
    html = html.replace(/\`(.*?)\`/gim, '<code>$1</code>');
    html = html.replace(/^\s*[\-\*]\s+(.*$)/gim, '<li>$1</li>');

    const paragraphs = html.split(/\n\n+/);
    return paragraphs.map(p => {
      if (p.trim().startsWith('<h') || p.trim().startsWith('<blockquote') || p.trim().startsWith('<pre') || p.trim().startsWith('<li')) {
        return p;
      }
      if (p.includes('<li>')) {
        return `<ul>${p}</ul>`;
      }
      return `<p>${p}</p>`;
    }).join('\n');
  };

  // Node placements for Concept Graph (Concentric Layout)
  const getGraphData = () => {
    if (!activeTopic || !activeTopic.graph) return { nodes: [], links: [] };
    const { nodes, links } = activeTopic.graph;

    const width = graphDimensions.width;
    const height = graphDimensions.height;
    const cx = width / 2;
    const cy = height / 2;

    const processedNodes = [];
    const nodeCoords = {};

    // 1. Separate nodes by type
    const rootNode = nodes.find(n => n.id === 'root') || nodes[0];
    const subtopicNodes = nodes.filter(n => n.type === 'subtopic');
    const conceptNodes = nodes.filter(n => n.type === 'concept' || (n.id !== 'root' && n.type !== 'subtopic'));

    // 2. Position Root at Center
    if (rootNode) {
      nodeCoords[rootNode.id] = { x: cx, y: cy };
      processedNodes.push({ ...rootNode, x: cx, y: cy });
    }

    // 3. Position Subtopics on Inner Circle (R = 105)
    const R1 = 105;
    subtopicNodes.forEach((node, idx) => {
      const theta = (idx * 2 * Math.PI) / subtopicNodes.length;
      const x = cx + R1 * Math.cos(theta);
      const y = cy + R1 * Math.sin(theta);
      nodeCoords[node.id] = { x, y };
      processedNodes.push({ ...node, x, y });
    });

    // 4. Position Concepts on Outer Circle (R = 185)
    const R2 = 185;
    conceptNodes.forEach((node, idx) => {
      const parentLink = links.find(l => l.target === node.id && l.source !== 'root');
      let baseTheta = 0;
      if (parentLink && nodeCoords[parentLink.source]) {
        const parentCoord = nodeCoords[parentLink.source];
        baseTheta = Math.atan2(parentCoord.y - cy, parentCoord.x - cx);
      } else {
        baseTheta = (idx * 2 * Math.PI) / conceptNodes.length;
      }
      
      const offset = ((idx % 3) - 1) * 0.28; 
      const theta = baseTheta + offset;
      const x = cx + R2 * Math.cos(theta);
      const y = cy + R2 * Math.sin(theta);
      nodeCoords[node.id] = { x, y };
      processedNodes.push({ ...node, x, y });
    });

    // Map links to absolute coordinates
    const processedLinks = links.map(l => {
      const sourceCoord = nodeCoords[l.source];
      const targetCoord = nodeCoords[l.target];
      return {
        ...l,
        sourceX: sourceCoord?.x || cx,
        sourceY: sourceCoord?.y || cy,
        targetX: targetCoord?.x || cx,
        targetY: targetCoord?.y || cy
      };
    });

    return { nodes: processedNodes, links: processedLinks };
  };

  // Flashcards state management
  const markCardMastered = (cardId) => {
    const nextMastered = new Set(masteredCards);
    const nextReview = new Set(needReviewCards);
    nextMastered.add(cardId);
    nextReview.delete(cardId);
    setMasteredCards(nextMastered);
    setNeedReviewCards(nextReview);
    localStorage.setItem(`mastered-${activeTopicId}`, JSON.stringify(Array.from(nextMastered)));
    localStorage.setItem(`review-${activeTopicId}`, JSON.stringify(Array.from(nextReview)));
    handleNextCard();
  };

  const markCardReview = (cardId) => {
    const nextMastered = new Set(masteredCards);
    const nextReview = new Set(needReviewCards);
    nextReview.add(cardId);
    nextMastered.delete(cardId);
    setMasteredCards(nextMastered);
    setNeedReviewCards(nextReview);
    localStorage.setItem(`mastered-${activeTopicId}`, JSON.stringify(Array.from(nextMastered)));
    localStorage.setItem(`review-${activeTopicId}`, JSON.stringify(Array.from(nextReview)));
    handleNextCard();
  };

  const handleNextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => 
        prev < (activeTopic.flashcards.length - 1) ? prev + 1 : 0
      );
    }, 150);
  };

  const handlePrevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentCardIndex((prev) => 
        prev > 0 ? prev - 1 : activeTopic.flashcards.length - 1
      );
    }, 150);
  };

  // Learning step toggling
  const toggleStepCompleted = (stepIndex) => {
    const nextSteps = new Set(completedSteps);
    if (nextSteps.has(stepIndex)) {
      nextSteps.delete(stepIndex);
    } else {
      nextSteps.add(stepIndex);
    }
    setCompletedSteps(nextSteps);
    localStorage.setItem(`steps-${activeTopicId}`, JSON.stringify(Array.from(nextSteps)));
  };

  // Export files
  const triggerExport = (format) => {
    const url = `${API_BASE_URL}/topics/${activeTopicId}/export/flashcards?format=${format}`;
    const a = document.createElement('a');
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportDropdownOpen(false);
  };

  // Calculated variables
  const graphData = activeTopic ? getGraphData() : { nodes: [], links: [] };
  const currentCard = activeTopic && activeTopic.flashcards ? activeTopic.flashcards[currentCardIndex] : null;
  const scoreProgress = activeTopic && activeTopic.flashcards 
    ? Math.round((masteredCards.size / activeTopic.flashcards.length) * 100) 
    : 0;

  return (
    <div className="app-layout">
      {/* Header bar */}
      <header className="header-bar">
        <div className="logo-group" onClick={() => { setActiveTopic(null); setActiveTopicId(null); }}>
          <div className="logo-icon-wrap">
            <Brain style={{ width: '24px', height: '24px', color: '#fff' }} />
          </div>
          <div className="logo-text">
            <h1>EduParse AI</h1>
            <p>Structured Ingestion Engine</p>
          </div>
        </div>

        <div>
          <div className="header-status">
            <span className="status-dot"></span>
            <span>Services Active</span>
          </div>
        </div>
      </header>

      {/* Main Workspace content */}
      <main className="main-content">
        
        {error && (
          <div style={{
            marginBottom: '24px',
            padding: '16px',
            borderRadius: '12px',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            color: '#ef4444',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Info style={{ width: '20px', height: '20px', flexShrink: 0 }} />
              <p style={{ margin: 0, fontSize: '14px', fontWeight: 500 }}>{error}</p>
            </div>
            <button 
              style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', textDecoration: 'underline', cursor: 'pointer' }} 
              onClick={() => setError(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Global Loading Overlay */}
        {loading && (
          <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(6, 7, 11, 0.95)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center'
          }}>
            <div style={{ position: 'relative', marginBottom: '24px' }}>
              <div style={{
                width: '80px',
                height: '80px',
                border: '4px solid rgba(139, 92, 246, 0.15)',
                borderTop: '4px solid #8b5cf6',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }}></div>
              <Sparkles style={{
                width: '32px',
                height: '32px',
                color: '#a78bfa',
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                animation: 'pulse-glow 2s infinite'
              }} />
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', margin: 0 }}>Analyzing Content Sources</h3>
            <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '8px', textAlign: 'center', maxWidth: '400px', height: '20px' }}>
              {LOADING_STEPS[loadingStepIndex]}
            </p>
            
            <div style={{ marginTop: '32px', width: '256px', backgroundColor: '#1e293b', height: '6px', borderRadius: '99px', overflow: 'hidden' }}>
              <div 
                style={{
                  background: 'linear-gradient(to right, #8b5cf6, #3b82f6)',
                  height: '100%',
                  transition: 'all 0.5s ease',
                  width: `${((loadingStepIndex + 1) / LOADING_STEPS.length) * 100}%`
                }}
              ></div>
            </div>
          </div>
        )}

        {!activeTopic ? (
          /* Dashboard Landing */
          <div className="dashboard-grid">
            {/* Left: Ingestion Card */}
            <div className="glass-panel">
              <div className="panel-header">
                <div className="badge-tag-wrap">
                  <Sparkles style={{ width: '16px', height: '16px' }} />
                  <span>New Learning Asset</span>
                </div>
                <h2 className="panel-title">Ingest Study Material</h2>
                <p className="panel-subtitle">Upload PDFs, transcripts, website links, or text notes. Our parsing engine automatically structures hierarchical topics, summaries, recall flashcards, and concept visualizers.</p>
              </div>

              {/* Ingestion Modes Selector */}
              <div className="mode-selector">
                <button 
                  onClick={() => setIngestMode('file')}
                  className={`mode-btn ${ingestMode === 'file' ? 'active' : ''}`}
                >
                  <UploadCloud style={{ width: '14px', height: '14px' }} />
                  Upload File
                </button>
                <button 
                  onClick={() => setIngestMode('url')}
                  className={`mode-btn ${ingestMode === 'url' ? 'active' : ''}`}
                >
                  <LinkIcon style={{ width: '14px', height: '14px' }} />
                  URL Link
                </button>
                <button 
                  onClick={() => setIngestMode('text')}
                  className={`mode-btn ${ingestMode === 'text' ? 'active' : ''}`}
                >
                  <FileText style={{ width: '14px', height: '14px' }} />
                  Paste Text
                </button>
              </div>

              <form onSubmit={handleIngest}>
                {/* Mode 1: File Upload */}
                {ingestMode === 'file' && (
                  <div className="form-group">
                    <div 
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      onClick={() => document.getElementById('file-picker').click()}
                      className={`file-drop-zone ${dragActive ? 'active' : ''}`}
                    >
                      <input 
                        id="file-picker"
                        type="file" 
                        accept=".pdf,.txt"
                        className="hidden" 
                        onChange={(e) => setUploadFile(e.target.files[0])}
                      />
                      <div className="drop-icon-wrap">
                        <UploadCloud style={{ width: '24px', height: '24px' }} />
                      </div>
                      {uploadFile ? (
                        <div>
                          <p className="drop-title truncate" style={{ maxWidth: '260px' }}>{uploadFile.name}</p>
                          <p className="drop-subtitle">{(uploadFile.size / 1024 / 1024).toFixed(2)} MB • PDF/TXT</p>
                        </div>
                      ) : (
                        <div>
                          <p className="drop-title">Drag & Drop study file here</p>
                          <p className="drop-subtitle">or click to browse from device (PDF, TXT)</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Mode 2: URL */}
                {ingestMode === 'url' && (
                  <div className="form-group">
                    <label className="form-label">Ingest from Webpage or YouTube Video</label>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="url" 
                        required
                        placeholder="https://example.com/article  or  youtube.com/watch?v=..."
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        className="form-input"
                        style={{ paddingRight: '40px' }}
                      />
                      <LinkIcon style={{ width: '16px', height: '16px', color: '#64748b', position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    </div>
                    <span className="help-text">URLs are fetched and extracted. YouTube links will process transcripts into standard topic outline assets.</span>
                  </div>
                )}

                {/* Mode 3: Text */}
                {ingestMode === 'text' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Content Title</label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g., Quantum Physics Basics Lecture Transcript"
                        value={titleInput}
                        onChange={(e) => setTitleInput(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Paste Transcript / Notes Content</label>
                      <textarea 
                        rows={6}
                        required
                        placeholder="Paste raw transcript, meeting notes, book excerpts, or lecture details here..."
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        className="form-textarea"
                      />
                    </div>
                  </div>
                )}

                <button 
                  type="submit" 
                  disabled={
                    (ingestMode === 'file' && !uploadFile) ||
                    (ingestMode === 'url' && !urlInput) ||
                    (ingestMode === 'text' && (!textInput || !titleInput))
                  }
                  className="btn-primary w-full"
                  style={{ marginTop: '20px', justifyContent: 'center' }}
                >
                  <Sparkles style={{ width: '16px', height: '16px' }} />
                  Analyze and Ingest
                </button>
              </form>
            </div>

              {/* Right: Asset Repository */}
            <div className="dashboard-repo">
              {/* Dashboard Statistics */}
              <div className="stats-summary-row">
                <div className="stat-box" style={{ animationDelay: '80ms' }}>
                  <span className="stat-label">Total Assets</span>
                  <div className="stat-val-group">
                    <span className="stat-value">{topics.length}</span>
                    <span className="stat-unit">Topics</span>
                  </div>
                </div>
                
                <div className="stat-box" style={{ animationDelay: '160ms' }}>
                  <span className="stat-label">Concepts Mapped</span>
                  <div className="stat-val-group">
                    <span className="stat-value" style={{ color: '#3b82f6' }}>
                      {topics.reduce((acc, t) => acc + (t.conceptsCount || 0), 0)}
                    </span>
                    <span className="stat-unit">Nodes</span>
                  </div>
                </div>

                <div className="stat-box" style={{ animationDelay: '240ms' }}>
                  <span className="stat-label">Total Cards</span>
                  <div className="stat-val-group">
                    <span className="stat-value" style={{ color: '#10b981' }}>
                      {topics.reduce((acc, t) => acc + (t.flashcardsCount || 0), 0)}
                    </span>
                    <span className="stat-unit">Cards</span>
                  </div>
                </div>
              </div>

              {/* Asset grid */}
              <div className="repo-section">
                <div className="repo-header">
                  <h3 className="repo-title">
                    <Database style={{ width: '16px', height: '16px', color: '#8b5cf6' }} />
                    Ingested Learning Assets
                  </h3>
                  <span className="repo-count">{topics.length} items parsed</span>
                </div>

                {topics.length === 0 ? (
                  <div className="empty-state" style={{ animationDelay: '320ms' }}>
                    <div className="empty-icon-wrap">
                      <BookOpen style={{ width: '20px', height: '20px' }} />
                    </div>
                    <h4 className="empty-title">No learning assets found</h4>
                    <p className="empty-desc">Ingest a PDF file or paste a lecture transcript to initialize your learning graph.</p>
                  </div>
                ) : (
                  <div className="repo-grid">
                    {topics.map((t, idx) => (
                      <div 
                        key={t.id}
                        onClick={() => loadTopicDetails(t.id)}
                        className="glass-card-interactive"
                        style={{ animationDelay: `${320 + idx * 80}ms` }}
                      >
                        <div>
                          <div className="card-top">
                            <span className={`source-badge ${
                              t.sourceType === 'PDF' ? 'pdf' :
                              t.sourceType === 'YouTube Video' ? 'video' :
                              t.sourceType === 'Web URL' ? 'web' : 'doc'
                            }`}>
                              {t.sourceType}
                            </span>
                            <button 
                              onClick={(e) => handleDeleteTopic(e, t.id)}
                              className="btn-delete"
                              title="Delete Asset"
                            >
                              <Trash2 style={{ width: '14px', height: '14px' }} />
                            </button>
                          </div>
                          <h4 className="card-title">{t.title}</h4>
                        </div>

                        <div className="card-footer">
                          <span className="card-footer-item">
                            <Brain style={{ width: '12px', height: '12px' }} />
                            {t.conceptsCount} Concepts
                          </span>
                          <span className="card-footer-item">
                            <Award style={{ width: '12px', height: '12px' }} />
                            {t.flashcardsCount} Cards
                          </span>
                          <span className="card-footer-item">
                            <Calendar style={{ width: '12px', height: '12px' }} />
                            {new Date(t.createdAt).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Active Topic Detail Studio Workspace */
          <div className="workspace-container">
            {/* Topic Navigation bar */}
            <div className="workspace-navbar">
              <div className="navbar-left">
                <button 
                  onClick={() => { setActiveTopic(null); setActiveTopicId(null); }}
                  className="btn-secondary"
                  style={{ padding: '8px 12px' }}
                >
                  <ArrowLeft style={{ width: '16px', height: '16px' }} />
                </button>
                <div>
                  <div className="nav-meta">
                    <span className={`source-badge ${
                      activeTopic.sourceType === 'PDF' ? 'pdf' :
                      activeTopic.sourceType === 'YouTube Video' ? 'video' :
                      activeTopic.sourceType === 'Web URL' ? 'web' : 'doc'
                    }`} style={{ display: 'inline-block' }}>
                      {activeTopic.sourceType}
                    </span>
                    <span className="nav-meta-date">Ingested {new Date(activeTopic.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h2 className="workspace-title">{activeTopic.title}</h2>
                </div>
              </div>

              {/* Tabs and Export Action */}
              <div className="navbar-right">
                <div className="tabs-group">
                  <button 
                    onClick={() => setActiveTab('summary')}
                    className={`tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
                  >
                    Summary
                  </button>
                  <button 
                    onClick={() => setActiveTab('graph')}
                    className={`tab-btn ${activeTab === 'graph' ? 'active' : ''}`}
                  >
                    <Network style={{ width: '14px', height: '14px' }} />
                    Concept Map
                  </button>
                  <button 
                    onClick={() => setActiveTab('flashcards')}
                    className={`tab-btn ${activeTab === 'flashcards' ? 'active' : ''}`}
                  >
                    <Brain style={{ width: '14px', height: '14px' }} />
                    Flashcards
                  </button>
                  <button 
                    onClick={() => setActiveTab('path')}
                    className={`tab-btn ${activeTab === 'path' ? 'active' : ''}`}
                  >
                    <Award style={{ width: '14px', height: '14px' }} />
                    Learning Path
                  </button>
                </div>

                <div className="dropdown-container">
                  <button 
                    onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
                    className="btn-secondary"
                    style={{ padding: '8px 12px', fontSize: '12px' }}
                  >
                    <Download style={{ width: '14px', height: '14px' }} />
                    Export
                    <ChevronDown style={{ width: '12px', height: '12px', color: '#64748b' }} />
                  </button>
                  {exportDropdownOpen && (
                    <div className="dropdown-menu">
                      <button 
                        onClick={() => triggerExport('csv')}
                        className="dropdown-item"
                      >
                        CSV Format (Anki)
                      </button>
                      <button 
                        onClick={() => triggerExport('json')}
                        className="dropdown-item"
                      >
                        JSON Format
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Split Panels */}
            <div className="workspace-grid">
              
              {/* Left Column: Switch Tab Content */}
              <div className="workspace-left">
                
                {/* TAB 1: SUMMARY */}
                {activeTab === 'summary' && (
                  <div className="glass-panel" style={{ padding: '32px' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <BookOpen style={{ width: '20px', height: '20px', color: '#8b5cf6' }} />
                      Comprehensive Study Guide
                    </h3>
                    <div 
                      className="summary-content"
                      dangerouslySetInnerHTML={{ __html: renderMarkdownHTML(activeTopic.summary) }}
                    />
                  </div>
                )}

                {/* TAB 2: INTERACTIVE CONCEPT GRAPH */}
                {activeTab === 'graph' && (
                  <div className="glass-panel" style={{ position: 'relative', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '12px', marginBottom: '16px' }}>
                      <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Network style={{ width: '20px', height: '20px', color: '#8b5cf6' }} />
                          Concept Mappings
                        </h3>
                        <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>Explore connections between concepts. Hover nodes to illuminate paths, and click to inspect details.</p>
                      </div>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#94a3b8' }}>
                          <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#8b5cf6' }}></span> Topic
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#94a3b8' }}>
                          <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3b82f6' }}></span> Subtopic
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#94a3b8' }}>
                          <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#22d3ee' }}></span> Concept
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', background: 'rgba(5,6,10,0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.02)', padding: '16px' }}>
                      <svg 
                        width={graphDimensions.width} 
                        height={graphDimensions.height}
                        style={{ maxWidth: '100%', height: 'auto', display: 'block' }}
                      >
                        <defs>
                          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                          </filter>
                        </defs>
                        
                        {/* 1. Draw Links */}
                        {graphData.links.map((link, idx) => {
                          const isHighlighted = hoveredNode && (link.source === hoveredNode.id || link.target === hoveredNode.id);
                          const isDimmed = hoveredNode && !isHighlighted;
                          
                          return (
                            <line 
                              key={`link-${idx}`}
                              x1={link.sourceX}
                              y1={link.sourceY}
                              x2={link.targetX}
                              y2={link.targetY}
                              className="map-link"
                              stroke={isHighlighted ? '#8b5cf6' : 'rgba(255,255,255,0.12)'}
                              strokeWidth={isHighlighted ? 2.5 : 1}
                              strokeDasharray={link.label === 'contains' ? '3,3' : '0'}
                              opacity={isDimmed ? 0.25 : 1}
                            />
                          );
                        })}

                        {/* 2. Draw Nodes */}
                        {graphData.nodes.map((node) => {
                          const isSelected = selectedNode && selectedNode.id === node.id;
                          const isHovered = hoveredNode && hoveredNode.id === node.id;
                          const isDimmed = hoveredNode && hoveredNode.id !== node.id && 
                            !graphData.links.some(l => (l.source === node.id && l.target === hoveredNode.id) || (l.target === node.id && l.source === hoveredNode.id));

                          let nodeColor = '#3b82f6';
                          if (node.id === 'root' || node.type === 'topic') nodeColor = '#8b5cf6';
                          else if (node.type === 'concept') nodeColor = '#22d3ee';

                          return (
                            <g 
                              key={`node-${node.id}`}
                              className="node-group"
                              transform={`translate(${node.x}, ${node.y})`}
                              onMouseEnter={() => setHoveredNode(node)}
                              onMouseLeave={() => setHoveredNode(null)}
                              onClick={() => {
                                setSelectedNode(node);
                              }}
                              opacity={isDimmed ? 0.35 : 1}
                            >
                              <circle 
                                r={node.id === 'root' || node.type === 'topic' ? 18 : node.type === 'subtopic' ? 12 : 8}
                                fill={nodeColor}
                                className="node-circle"
                                stroke={isSelected || isHovered ? '#ffffff' : 'rgba(255,255,255,0.2)'}
                                strokeWidth={isSelected ? 3 : isHovered ? 2 : 1}
                                filter={isSelected || isHovered ? 'url(#glow)' : ''}
                                style={{ transition: 'all 0.2s ease' }}
                              />
                              <text 
                                y={node.id === 'root' || node.type === 'topic' ? 32 : node.type === 'subtopic' ? 24 : 18}
                                textAnchor="middle"
                                fill={isSelected ? '#ffffff' : isHovered ? '#a78bfa' : '#94a3b8'}
                                fontSize={node.id === 'root' || node.type === 'topic' ? '12px' : '10px'}
                                fontWeight={node.id === 'root' || node.type === 'topic' ? '700' : '500'}
                                style={{ pointerEvents: 'none', transition: 'fill 0.2s ease' }}
                              >
                                {node.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>
                )}

                {/* TAB 3: FLASHCARDS */}
                {activeTab === 'flashcards' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <div className="glass-panel">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '12px', marginBottom: '16px' }}>
                        <div>
                          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Brain style={{ width: '20px', height: '20px', color: '#8b5cf6' }} />
                            Recall Practice Cards
                          </h3>
                          <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>Flip the card to check details, then select your performance level.</p>
                        </div>
                        <span style={{ fontSize: '11px', fontWeight: 650, color: '#94a3b8', background: '#0f111a', border: '1px solid rgba(255,255,255,0.06)', padding: '6px 12px', borderRadius: '99px' }}>
                          Card {currentCardIndex + 1} of {activeTopic.flashcards.length}
                        </span>
                      </div>

                      {currentCard ? (
                        <div style={{ padding: '16px 0', display: 'flex', flexDirection: 'column', gap: '32px' }}>
                          {/* 3D Flashcard Container */}
                          <div className="flashcard-container" onClick={() => setIsFlipped(!isFlipped)}>
                            <div className={`flashcard ${isFlipped ? 'flipped' : ''}`}>
                              {/* Front */}
                              <div className="flashcard-front">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span className="source-badge doc" style={{ textTransform: 'uppercase', fontSize: '9px', fontWeight: 700 }}>
                                    Active Recall
                                  </span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>Click to Flip</span>
                                </div>
                                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                                  <p style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc', margin: 0, lineHeight: '1.6' }}>{currentCard.front}</p>
                                </div>
                                <div style={{ fontSize: '9px', color: '#64748b', textAlign: 'right', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  ID: {currentCard.id}
                                </div>
                              </div>

                              {/* Back */}
                              <div className="flashcard-back">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span className="source-badge web" style={{ textTransform: 'uppercase', fontSize: '9px', fontWeight: 700 }}>
                                    Answer Key
                                  </span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>Click to Hide</span>
                                </div>
                                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', overflowY: 'auto', paddingRight: '4px' }}>
                                  <p style={{ fontSize: '13px', fontWeight: 500, color: '#e2e8f0', margin: 0, lineHeight: '1.6' }}>{currentCard.back}</p>
                                </div>
                                <div style={{ fontSize: '9px', color: '#64748b', textAlign: 'right', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  ID: {currentCard.id}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Deck Control System */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
                            <button 
                              onClick={handlePrevCard} 
                              className="btn-secondary"
                              style={{ padding: '8px 16px', fontSize: '12px' }}
                            >
                              Previous Card
                            </button>
                            
                            <div style={{ display: 'flex', gap: '12px' }}>
                              <button 
                                onClick={() => markCardReview(currentCard.id)}
                                className="btn-danger"
                                style={{ padding: '10px 16px', fontSize: '12px', fontWeight: 700 }}
                              >
                                <RotateCw style={{ width: '14px', height: '14px' }} />
                                Hard / Review
                              </button>
                              <button 
                                onClick={() => markCardMastered(currentCard.id)}
                                className="btn-secondary"
                                style={{ 
                                  padding: '10px 16px', 
                                  fontSize: '12px', 
                                  fontWeight: 700,
                                  borderColor: 'rgba(16, 185, 129, 0.3)',
                                  backgroundColor: masteredCards.has(currentCard.id) ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                                  color: '#10b981'
                                }}
                              >
                                <Check style={{ width: '14px', height: '14px' }} />
                                Mastered
                              </button>
                            </div>

                            <button 
                              onClick={handleNextCard} 
                              className="btn-secondary"
                              style={{ padding: '8px 16px', fontSize: '12px' }}
                            >
                              Next Card
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ textAlign: 'center', padding: '48px 0' }}>
                          <p style={{ color: '#64748b', fontSize: '14px' }}>No flashcards found in this asset.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 4: LEARNING PATH */}
                {activeTab === 'path' && (
                  <div className="glass-panel">
                    <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Award style={{ width: '20px', height: '20px', color: '#8b5cf6' }} />
                      Learning Steps
                    </h3>

                    {activeTopic.learningPath && activeTopic.learningPath.length > 0 ? (
                      <div className="timeline-container">
                        {activeTopic.learningPath.map((step, idx) => {
                          const isCompleted = completedSteps.has(idx);
                          return (
                            <div 
                              key={`step-${idx}`} 
                              className={`timeline-step ${isCompleted ? 'completed' : ''}`}
                            >
                              <button 
                                onClick={() => toggleStepCompleted(idx)}
                                className="timeline-marker"
                                style={{ cursor: 'pointer', outline: 'none' }}
                              >
                                {isCompleted ? <Check style={{ width: '12px', height: '12px', color: '#06070b' }} /> : step.step}
                              </button>
                              
                              <div 
                                className="glass-card-interactive"
                                style={{ marginLeft: '16px', cursor: 'default' }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                                  <h4 style={{ 
                                    margin: 0, 
                                    fontSize: '14px', 
                                    fontWeight: 700, 
                                    color: isCompleted ? '#64748b' : '#fff',
                                    textDecoration: isCompleted ? 'line-through' : 'none'
                                  }}>
                                    {step.title}
                                  </h4>
                                  <button 
                                    onClick={() => toggleStepCompleted(idx)}
                                    className="source-badge doc"
                                    style={{ 
                                      cursor: 'pointer', 
                                      border: 'none', 
                                      padding: '3px 10px',
                                      backgroundColor: isCompleted ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.05)',
                                      color: isCompleted ? '#10b981' : '#94a3b8'
                                    }}
                                  >
                                    {isCompleted ? 'Finished' : 'Mark Done'}
                                  </button>
                                </div>
                                <p style={{ 
                                  margin: '8px 0 0 0', 
                                  fontSize: '12px', 
                                  lineHeight: '1.6', 
                                  color: isCompleted ? '#475569' : '#94a3b8' 
                                }}>
                                  {step.description}
                                </p>
                                
                                {step.concepts && step.concepts.length > 0 && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                                    <span style={{ fontSize: '10px', color: '#64748b', display: 'flex', alignItems: 'center' }}>Focus Concepts:</span>
                                    {step.concepts.map(cid => {
                                      const conceptObj = activeTopic.concepts.find(c => c.id === cid);
                                      return (
                                        <span 
                                          key={cid}
                                          onClick={() => {
                                            const match = activeTopic.concepts.find(c => c.id === cid);
                                            if (match) {
                                              setSelectedNode({ ...match, type: 'concept', label: match.name });
                                            }
                                          }}
                                          style={{ 
                                            fontSize: '9px', 
                                            background: '#090a0f', 
                                            border: '1px solid rgba(255,255,255,0.06)', 
                                            padding: '2px 8px', 
                                            borderRadius: '4px', 
                                            color: '#a78bfa',
                                            cursor: 'pointer' 
                                          }}
                                        >
                                          {conceptObj ? conceptObj.name : cid}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '48px 0' }}>
                        <p style={{ color: '#64748b', fontSize: '14px' }}>No learning path configured.</p>
                      </div>
                    )}
                  </div>
                )}

              </div>

              {/* Right Column: Detailed Inspector Sidebar */}
              <div className="workspace-right">
                
                {/* Workspace Statistics widget */}
                <div className="stats-widget">
                  <h4 className="widget-title">
                    <TrendingUp style={{ width: '14px', height: '14px', color: '#8b5cf6' }} />
                    Workspace Statistics
                  </h4>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Flashcard completion */}
                    <div className="progress-group">
                      <div className="progress-labels">
                        <span style={{ color: '#94a3b8' }}>Cards Mastered</span>
                        <span style={{ color: '#10b981' }}>{masteredCards.size} / {activeTopic.flashcards?.length || 0}</span>
                      </div>
                      <div className="progress-bar-bg">
                        <div 
                          className="progress-bar-fill emerald"
                          style={{ width: `${scoreProgress}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Timeline progress */}
                    <div className="progress-group">
                      <div className="progress-labels">
                        <span style={{ color: '#94a3b8' }}>Steps Completed</span>
                        <span style={{ color: '#3b82f6' }}>{completedSteps.size} / {activeTopic.learningPath?.length || 0}</span>
                      </div>
                      <div className="progress-bar-bg">
                        <div 
                          className="progress-bar-fill blue"
                          style={{ width: `${((completedSteps.size) / (activeTopic.learningPath?.length || 1)) * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Needs Review */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '12px' }}>
                      <span style={{ color: '#94a3b8' }}>Flagged for Review</span>
                      <span style={{ color: '#ef4444', fontWeight: 700, backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: '2px 10px', borderRadius: '99px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                        {needReviewCards.size} cards
                      </span>
                    </div>
                  </div>
                </div>

                {/* Focus Concept Inspector Panel */}
                <div className="inspector-card">
                  <h4 className="widget-title" style={{ marginBottom: '16px' }}>
                    <Info style={{ width: '14px', height: '14px', color: '#8b5cf6' }} />
                    Element Inspector
                  </h4>

                  {selectedNode ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div>
                        <div className="inspector-header">
                          <span className={`tag-badge ${
                            selectedNode.type === 'concept' ? 'concept' :
                            selectedNode.type === 'subtopic' ? 'subtopic' : 'topic'
                          }`}>
                            {selectedNode.type || 'Concept'}
                          </span>
                          
                          {selectedNode.importance && (
                            <span className={`priority-badge ${selectedNode.importance.toLowerCase()}`}>
                              {selectedNode.importance} Importance
                            </span>
                          )}
                        </div>
                        <h4 className="inspector-title">{selectedNode.label || selectedNode.name}</h4>
                      </div>

                      <div>
                        <span className="inspector-section-label">Definition & Context</span>
                        <div className="inspector-content-box">
                          {selectedNode.definition || selectedNode.description || 'Core learning element from parsed workspace content.'}
                        </div>
                      </div>

                      {/* Flashcard filters related to selected node */}
                      {selectedNode.type === 'concept' && (
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '12px' }}>
                          <span className="related-cards-title">Associated Flashcards</span>
                          {activeTopic.flashcards.filter(fc => fc.conceptId === selectedNode.id).length > 0 ? (
                            <div>
                              {activeTopic.flashcards
                                .filter(fc => fc.conceptId === selectedNode.id)
                                .map((fc) => (
                                  <div 
                                    key={fc.id}
                                    onClick={() => {
                                      setActiveTab('flashcards');
                                      const idx = activeTopic.flashcards.findIndex(card => card.id === fc.id);
                                      if (idx !== -1) {
                                        setCurrentCardIndex(idx);
                                        setIsFlipped(false);
                                      }
                                    }}
                                    className="related-card-item"
                                  >
                                    <p className="related-card-text">{fc.front}</p>
                                    <ChevronRight style={{ width: '12px', height: '12px', color: '#64748b', flexShrink: 0 }} />
                                  </div>
                                ))}
                            </div>
                          ) : (
                            <p style={{ fontSize: '11px', color: '#64748b', margin: 0, fontStyle: 'italic' }}>No specific flashcards bound to this concept.</p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '32px 16px', border: '1px dashed rgba(255,255,255,0.06)', borderRadius: '12px', backgroundColor: 'rgba(5,6,10,0.15)' }}>
                      <HelpCircle style={{ width: '24px', height: '24px', color: '#475569', margin: '0 auto 8px auto' }} />
                      <p style={{ fontSize: '11px', color: '#64748b', margin: 0 }}>Click elements in the Concept Map or study guides to inspect their detailed definitions, connections, and associated flashcard assets.</p>
                    </div>
                  )}
                </div>

                {/* Topic structure Hierarchy outline */}
                {activeTopic.hierarchy && (
                  <div className="inspector-card">
                    <h4 className="widget-title" style={{ marginBottom: '16px' }}>
                      <Network style={{ width: '14px', height: '14px', color: '#8b5cf6' }} />
                      Hierarchy Outline
                    </h4>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, color: '#f1f5f9' }}>
                        <BookOpen style={{ width: '14px', height: '14px', color: '#8b5cf6' }} />
                        {activeTopic.hierarchy.name}
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingLeft: '16px', borderLeft: '1px solid rgba(255,255,255,0.06)', marginLeft: '6px', marginTop: '4px' }}>
                        {activeTopic.hierarchy.children && activeTopic.hierarchy.children.map((sub, idx) => (
                          <div 
                            key={`sub-out-${idx}`}
                            onClick={() => {
                              const match = activeTopic.graph.nodes.find(n => n.label === sub.name && n.type === 'subtopic');
                              if (match) {
                                setSelectedNode({ ...match, definition: sub.description });
                                setActiveTab('graph');
                              }
                            }}
                            style={{ cursor: 'pointer' }}
                          >
                            <span style={{ fontSize: '11px', fontWeight: 600, color: '#e2e8f0', display: 'block' }}>{sub.name}</span>
                            <span style={{ fontSize: '10px', color: '#64748b', display: 'block', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '200px' }}>{sub.description}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

              </div>

            </div>
          </div>
        )}

      </main>
      
      {/* Footer bar */}
      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '24px', textAlign: 'center', fontSize: '12px', color: '#475569', marginTop: 'auto' }}>
        <p>© 2026 EduParse Ingestion & Structured Output Generator. Built for Challenge 3.</p>
      </footer>
    </div>
  );
}
