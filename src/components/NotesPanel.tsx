import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import { saveAs } from 'file-saver'

interface NotesPanelProps {
  notes: string
  onNotesChange: (notes: string) => void
  pdfFileName?: string
  onInsertAtCursor?: (text: string) => void
}

const NotesPanel: React.FC<NotesPanelProps> = ({ notes, onNotesChange, pdfFileName, onInsertAtCursor }) => {
  const [autoSave, setAutoSave] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [viewMode, setViewMode] = useState<'edit' | 'preview' | 'split'>('edit')
  const [cursorPosition, setCursorPosition] = useState<number>(0)
  const [lastKnownPosition, setLastKnownPosition] = useState<number>(0)

  const getMarkdownFileName = () => {
    if (!pdfFileName) return 'notes.md'
    const nameWithoutExtension = pdfFileName.replace(/\.[^/.]+$/, '')
    return `${nameWithoutExtension}-notes.md`
  }

  const saveNotesToFile = () => {
    if (!notes.trim()) {
      alert('No notes to save!')
      return
    }
    const fileName = getMarkdownFileName()
    const blob = new Blob([notes], { type: 'text/markdown;charset=utf-8' })
    saveAs(blob, fileName)
    setLastSaved(new Date())
  }

  const saveToLocalStorage = () => {
    if (notes && pdfFileName) {
      const key = `notes-${pdfFileName}`
      localStorage.setItem(key, notes)
      setLastSaved(new Date())
    }
  }

  // Auto-save to localStorage (not download)
  useEffect(() => {
    if (autoSave && notes && pdfFileName) {
      const timeoutId = setTimeout(() => {
        saveToLocalStorage()
      }, 2000)

      return () => clearTimeout(timeoutId)
    }
  }, [notes, autoSave, pdfFileName])

  // Load from localStorage on component mount
  useEffect(() => {
    if (pdfFileName && !notes) {
      const key = `notes-${pdfFileName}`
      const savedNotes = localStorage.getItem(key)
      if (savedNotes) {
        onNotesChange(savedNotes)
      }
    }
  }, [pdfFileName, notes, onNotesChange])

  // Function to insert text at cursor position
  const insertAtCursor = (textToInsert: string) => {
    if (!textToInsert) return
    
    const currentNotes = notes || ''
    
    // Try to get current cursor position from active textarea first
    const activeTextarea = document.querySelector('.markdown-textarea:focus') as HTMLTextAreaElement
    let insertPosition = lastKnownPosition
    
    if (activeTextarea && typeof activeTextarea.selectionStart === 'number') {
      insertPosition = activeTextarea.selectionStart
    } else {
      // If no active textarea, try to find any textarea and use last known position
      const anyTextarea = document.querySelector('.markdown-textarea') as HTMLTextAreaElement
      if (anyTextarea) {
        insertPosition = lastKnownPosition
      }
    }
    
    const safePosition = Math.max(0, Math.min(insertPosition, currentNotes.length))
    
    const beforeCursor = currentNotes.slice(0, safePosition)
    const afterCursor = currentNotes.slice(safePosition)
    const newNotes = beforeCursor + textToInsert + afterCursor
    
    
    onNotesChange(newNotes)
    
    // Update cursor position and focus back to textarea
    const newPosition = safePosition + textToInsert.length
    setCursorPosition(newPosition)
    setLastKnownPosition(newPosition)
    
    // Set cursor position in the textarea after React updates
    setTimeout(() => {
      const targetTextarea = activeTextarea || document.querySelector('.markdown-textarea') as HTMLTextAreaElement
      if (targetTextarea) {
        targetTextarea.focus()
        targetTextarea.setSelectionRange(newPosition, newPosition)
      }
    }, 0)
  }

  // Expose insert function to parent
  useEffect(() => {
    if (onInsertAtCursor) {
      onInsertAtCursor(insertAtCursor)
    }
  }, [onInsertAtCursor, cursorPosition, notes])

  // Handle cursor position tracking
  const handleSelectionChange = (event: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = event.target as HTMLTextAreaElement
    if (target && typeof target.selectionStart === 'number') {
      setCursorPosition(target.selectionStart)
      setLastKnownPosition(target.selectionStart)
    }
  }

  // Also track cursor on focus
  const handleFocus = (event: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = event.target as HTMLTextAreaElement
    if (target && typeof target.selectionStart === 'number') {
      setCursorPosition(target.selectionStart)
      setLastKnownPosition(target.selectionStart)
    }
  }

  // Store cursor position when textarea loses focus
  const handleBlur = (event: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = event.target as HTMLTextAreaElement
    if (target && typeof target.selectionStart === 'number') {
      setLastKnownPosition(target.selectionStart)
    }
  }

  return (
    <div className="notes-panel">
      <div className="notes-header">
        <h2>📝 Markdown Notes</h2>
        <div className="markdown-tips">
          <small>Tips: **bold**, *italic*, `code`, ## heading, - list, [link](url)</small>
        </div>
        <div className="view-mode-tabs">
          <button 
            className={`tab-button ${viewMode === 'edit' ? 'active' : ''}`}
            onClick={() => setViewMode('edit')}
          >
            Edit
          </button>
          <button 
            className={`tab-button ${viewMode === 'preview' ? 'active' : ''}`}
            onClick={() => setViewMode('preview')}
          >
            Preview
          </button>
          <button 
            className={`tab-button ${viewMode === 'split' ? 'active' : ''}`}
            onClick={() => setViewMode('split')}
          >
            Split
          </button>
        </div>
        <div className="notes-controls">
          <label className="auto-save-toggle">
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
            />
            Auto-save to browser
          </label>
          <button
            className="save-button"
            onClick={saveNotesToFile}
            disabled={!notes?.trim()}
          >
            Download Notes
          </button>
        </div>
        {autoSave && lastSaved && (
          <div className="save-status">
            <small>Last saved: {lastSaved.toLocaleTimeString()}</small>
          </div>
        )}
      </div>
      
      <div className="notes-editor">
        {viewMode === 'edit' && (
          <textarea
            className="markdown-textarea"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            onSelect={handleSelectionChange}
            onKeyUp={handleSelectionChange}
            onMouseUp={handleSelectionChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onClick={handleSelectionChange}
            placeholder="Start writing your markdown notes here..."
            spellCheck={true}
          />
        )}
        
        {viewMode === 'preview' && (
          <div className="markdown-preview">
            {notes.trim() ? (
              <ReactMarkdown>{notes}</ReactMarkdown>
            ) : (
              <div className="preview-placeholder">
                <p>No content to preview</p>
                <p>Switch to Edit mode to start writing markdown</p>
              </div>
            )}
          </div>
        )}
        
        {viewMode === 'split' && (
          <div className="split-view">
            <div className="split-editor">
              <textarea
                className="markdown-textarea split"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                onSelect={handleSelectionChange}
                onKeyUp={handleSelectionChange}
                onMouseUp={handleSelectionChange}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onClick={handleSelectionChange}
                placeholder="Write markdown here..."
                spellCheck={true}
              />
            </div>
            <div className="split-preview">
              <div className="markdown-preview split">
                {notes.trim() ? (
                  <ReactMarkdown>{notes}</ReactMarkdown>
                ) : (
                  <div className="preview-placeholder">
                    <p>Preview will appear here</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      
      {pdfFileName && (
        <div className="notes-footer">
          <small>Notes for: {pdfFileName}</small>
          <br />
          <small>Download as: {getMarkdownFileName()}</small>
          {autoSave && (
            <>
              <br />
              <small>Auto-saved to browser storage</small>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default NotesPanel