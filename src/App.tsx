import { useState, useCallback, useEffect } from 'react'
import './App.css'
import PDFViewer from './components/PDFViewer'
import NotesPanel from './components/NotesPanel'
import ErrorBoundary from './components/ErrorBoundary'

function App() {
  const [pdfFile, setPdfFile] = useState<File | string | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string>('')
  const [selectedText, setSelectedText] = useState<string>('')
  const [notes, setNotes] = useState<string>('')
  const [sidebarWidth, setSidebarWidth] = useState<number>(400)
  const [isResizing, setIsResizing] = useState<boolean>(false)
  const [insertAtCursor, setInsertAtCursor] = useState<((text: string) => void) | null>(null)

  const handleFileSelect = (file: File) => {
    setPdfFile(file)
    setPdfUrl('')
    setNotes('')
  }

  const handleUrlLoad = () => {
    if (pdfUrl.trim()) {
      let urlToLoad = pdfUrl.trim()
      
      // Convert arXiv URLs to PDF links
      if (urlToLoad.includes('arxiv.org')) {
        // Handle both abstract and PDF URLs
        if (urlToLoad.includes('/abs/')) {
          // Convert abstract URL to PDF URL: https://arxiv.org/abs/2506.02153 -> https://arxiv.org/pdf/2506.02153.pdf
          const paperIdMatch = urlToLoad.match(/arxiv\.org\/abs\/([0-9]{4}\.[0-9]{4,5}(?:v[0-9]+)?)/i)
          if (paperIdMatch) {
            urlToLoad = `https://arxiv.org/pdf/${paperIdMatch[1]}.pdf`
          }
        } else if (urlToLoad.includes('/pdf/') && !urlToLoad.endsWith('.pdf')) {
          // Add .pdf extension if missing from PDF URL
          const paperIdMatch = urlToLoad.match(/arxiv\.org\/pdf\/([0-9]{4}\.[0-9]{4,5}(?:v[0-9]+)?)/i)
          if (paperIdMatch) {
            urlToLoad = `https://arxiv.org/pdf/${paperIdMatch[1]}.pdf`
          }
        }
      }
      
      // Try to handle CORS issues by using a proxy for some common cases
      if (urlToLoad.includes('drive.google.com')) {
        // Convert Google Drive share links to direct download links
        const fileIdMatch = urlToLoad.match(/\/file\/d\/([a-zA-Z0-9-_]+)/)
        if (fileIdMatch) {
          urlToLoad = `https://drive.google.com/uc?export=download&id=${fileIdMatch[1]}`
        }
      }
      
      console.log('Original URL:', pdfUrl.trim())
      console.log('Loading PDF from URL:', urlToLoad)
      setPdfFile(urlToLoad)
      setNotes('')
    }
  }

  const addTextToNotes = (text: string) => {
    if (!text) return
    
    if (insertAtCursor) {
      // Add some spacing if needed
      const currentNotes = notes || ''
      const textToInsert = text.startsWith('\n') ? text : (currentNotes && !currentNotes.endsWith('\n') ? '\n\n' + text : text)
      insertAtCursor(textToInsert)
    } else {
      // Fallback to append if cursor insertion not available
      setNotes(prev => (prev || '') + ((prev || '') ? '\n\n' : '') + text)
    }
  }

  const startResize = useCallback((e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return
    
    const newWidth = window.innerWidth - e.clientX
    const minWidth = 250
    const maxWidth = window.innerWidth * 0.7
    
    setSidebarWidth(Math.max(minWidth, Math.min(maxWidth, newWidth)))
  }, [isResizing])

  const stopResize = useCallback(() => {
    setIsResizing(false)
  }, [])

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', stopResize)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    } else {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', stopResize)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', stopResize)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, handleMouseMove, stopResize])

  return (
    <div className="app">
      <header className="app-header">
        <h1>PDF Note Taker</h1>
        <div className="pdf-inputs">
          <div className="file-input-group">
            <label>Upload PDF:</label>
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileSelect(file)
              }}
            />
          </div>
          <div className="url-input-group">
            <label>Or load from URL:</label>
            <div className="url-input-container">
              <input
                type="url"
                placeholder="PDF URL (Note: arXiv has CORS restrictions - download and upload file instead)"
                value={pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') handleUrlLoad()
                }}
              />
              <button onClick={handleUrlLoad} disabled={!pdfUrl.trim()}>
                Load
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className={`app-content ${isResizing ? 'resizing' : ''}`}>
        <div className="pdf-section" style={{ width: `calc(100% - ${sidebarWidth}px)` }}>
          <ErrorBoundary>
            <PDFViewer
              file={pdfFile}
              onTextSelect={setSelectedText}
              onAddToNotes={addTextToNotes}
            />
          </ErrorBoundary>
        </div>
        <div 
          className="resize-handle"
          onMouseDown={startResize}
        >
          <div className="resize-handle-line"></div>
        </div>
        <div className="notes-section" style={{ width: `${sidebarWidth}px` }}>
          <NotesPanel
            notes={notes}
            onNotesChange={setNotes}
            pdfFileName={typeof pdfFile === 'string' ? pdfFile.split('/').pop() || 'url-pdf' : pdfFile?.name}
            onInsertAtCursor={setInsertAtCursor}
          />
        </div>
      </div>
    </div>
  )
}

export default App
