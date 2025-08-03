import { useState, useCallback, useEffect, useMemo } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

interface PDFViewerProps {
  file: File | string | null
  onTextSelect: (text: string) => void
  onAddToNotes: (text: string) => void
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  selectedText: string
}

const PDFViewer: React.FC<PDFViewerProps> = ({ file, onTextSelect, onAddToNotes }) => {
  const [numPages, setNumPages] = useState<number>(0)
  const [pageNumber, setPageNumber] = useState<number>(1)
  const [pageWidth, setPageWidth] = useState<number>(800)
  const [stablePageWidth, setStablePageWidth] = useState<number>(800)
  const [viewMode, setViewMode] = useState<'paged' | 'continuous'>('paged')
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    selectedText: ''
  })

  const documentOptions = useMemo(() => ({
    cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjs.version}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `https://unpkg.com/pdfjs-dist@${pdfjs.version}/standard_fonts/`,
  }), [pdfjs.version])

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    setPageNumber(1)
    
    // Calculate width to fit entire PDF area
    const container = document.querySelector('.pdf-content')
    if (container) {
      const containerWidth = container.clientWidth - 40 // Account for padding
      setPageWidth(containerWidth)
      setStablePageWidth(containerWidth)
    }
  }

  const onDocumentLoadError = (error: Error) => {
    console.error('PDF load error:', error)
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      stack: error.stack
    })
  }

  const handleContextMenu = useCallback((event: Event) => {
    const mouseEvent = event as MouseEvent
    mouseEvent.preventDefault()
    
    const selection = window.getSelection()
    const selectedText = selection?.toString().trim() || ''
    
    if (selectedText && selectedText.length > 0) {
      setContextMenu({
        visible: true,
        x: mouseEvent.clientX,
        y: mouseEvent.clientY,
        selectedText
      })
      onTextSelect(selectedText)
    }
  }, [onTextSelect])

  const handleSelectionChange = useCallback(() => {
    const selection = window.getSelection()
    const selectedText = selection?.toString().trim() || ''
    if (selectedText && selectedText.length > 0) {
      onTextSelect(selectedText)
    }
  }, [onTextSelect])

  const handleMouseDown = useCallback(() => {
    // Close context menu when starting a new selection
    setContextMenu(prev => ({ ...prev, visible: false }))
  }, [])

  const handleAddToNotes = () => {
    if (contextMenu.selectedText) {
      onAddToNotes(contextMenu.selectedText)
      setContextMenu({ visible: false, x: 0, y: 0, selectedText: '' })
      
      window.getSelection()?.removeAllRanges()
    }
  }

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu({ visible: false, x: 0, y: 0, selectedText: '' })
  }, [])

  useEffect(() => {
    const handleClick = () => handleCloseContextMenu()
    const handleScroll = () => handleCloseContextMenu()
    
    if (contextMenu.visible) {
      document.addEventListener('click', handleClick)
      document.addEventListener('scroll', handleScroll, true)
    }
    
    return () => {
      document.removeEventListener('click', handleClick)
      document.removeEventListener('scroll', handleScroll, true)
    }
  }, [contextMenu.visible, handleCloseContextMenu])

  useEffect(() => {
    // Listen for selection changes globally for better responsiveness
    document.addEventListener('selectionchange', handleSelectionChange)
    
    const attachEvents = () => {
      const pdfContainer = document.querySelector('.pdf-content')
      
      if (pdfContainer) {
        pdfContainer.addEventListener('contextmenu', handleContextMenu)
        pdfContainer.addEventListener('mousedown', handleMouseDown)
        
        return () => {
          pdfContainer.removeEventListener('contextmenu', handleContextMenu)
          pdfContainer.removeEventListener('mousedown', handleMouseDown)
        }
      }
    }

    // Attach events immediately and with delays for reliability
    const cleanup = attachEvents()
    const timeoutId = setTimeout(attachEvents, 200)

    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange)
      clearTimeout(timeoutId)
      if (cleanup) cleanup()
    }
  }, [handleContextMenu, handleSelectionChange, handleMouseDown, pageNumber, file])

  // Listen for window resize to adjust PDF width with debouncing
  useEffect(() => {
    let resizeTimeoutId: NodeJS.Timeout | null = null
    let isResizing = false

    const handleResize = () => {
      // Don't update during active resize to prevent jitter
      if (document.body.classList.contains('resizing')) {
        return
      }

      if (resizeTimeoutId) {
        clearTimeout(resizeTimeoutId)
      }

      resizeTimeoutId = setTimeout(() => {
        const container = document.querySelector('.pdf-content')
        if (container) {
          const containerWidth = container.clientWidth - 40
          setPageWidth(containerWidth)
          // Update stable width only after resize is complete
          setStablePageWidth(containerWidth)
        }
        isResizing = false
      }, 150) // Debounce by 150ms
    }

    const handleResizeStart = () => {
      isResizing = true
    }

    const handleResizeEnd = () => {
      setTimeout(() => {
        if (!isResizing) {
          handleResize()
        }
      }, 100)
    }

    // Listen to window resize
    window.addEventListener('resize', handleResize)
    
    // Listen to resize handle events for smoother experience
    document.addEventListener('mousedown', (e) => {
      if ((e.target as HTMLElement).closest('.resize-handle')) {
        handleResizeStart()
      }
    })
    
    document.addEventListener('mouseup', handleResizeEnd)

    // Use ResizeObserver as fallback for other resize events
    const observer = new ResizeObserver((entries) => {
      // Only respond if not actively resizing
      if (!document.body.classList.contains('resizing')) {
        handleResize()
      }
    })
    
    const pdfSection = document.querySelector('.pdf-section')
    if (pdfSection) {
      observer.observe(pdfSection)
    }

    return () => {
      if (resizeTimeoutId) {
        clearTimeout(resizeTimeoutId)
      }
      window.removeEventListener('resize', handleResize)
      observer.disconnect()
    }
  }, [file])

  if (!file) {
    return (
      <div className="pdf-placeholder">
        <h2>Select a PDF file to start taking notes</h2>
        <p>Use the file input above to choose a PDF document or enter a URL</p>
      </div>
    )
  }

  return (
    <div className="pdf-viewer">
      <div className="pdf-controls">
        <div className="view-mode-toggle">
          <button
            className={`view-mode-btn ${viewMode === 'paged' ? 'active' : ''}`}
            onClick={() => setViewMode('paged')}
          >
            📄 Pages
          </button>
          <button
            className={`view-mode-btn ${viewMode === 'continuous' ? 'active' : ''}`}
            onClick={() => setViewMode('continuous')}
          >
            📜 Scroll
          </button>
        </div>
        
        {viewMode === 'paged' && numPages > 0 && (
          <div className="page-navigation">
            <button
              onClick={() => setPageNumber(prev => Math.max(prev - 1, 1))}
              disabled={pageNumber <= 1}
            >
              Previous
            </button>
            <span>
              Page {pageNumber} of {numPages}
            </span>
            <button
              onClick={() => setPageNumber(prev => Math.min(prev + 1, numPages))}
              disabled={pageNumber >= numPages}
            >
              Next
            </button>
          </div>
        )}
        
        {viewMode === 'continuous' && (
          <div className="continuous-info">
            <span>{numPages} pages • Scroll to navigate</span>
          </div>
        )}
        
      </div>
      
      <div className="pdf-content">
        <Document
          file={file}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={<div className="pdf-loading">Loading PDF...</div>}
          error={<div className="pdf-error">Error loading PDF. Please check the file or URL and try again.</div>}
          options={documentOptions}
        >
          {viewMode === 'paged' ? (
            <Page 
            pageNumber={pageNumber}
            renderTextLayer={true}
            renderAnnotationLayer={false}
            width={pageWidth}
            onRenderError={(error) => {
              console.error('Page render error:', error)
            }}
            onGetTextSuccess={() => {
              // Fix text layer positioning for accurate selection
              setTimeout(() => {
                const textLayer = document.querySelector('.react-pdf__Page__textContent')
                if (textLayer) {
                  const htmlTextLayer = textLayer as HTMLElement
                  
                  // Reset and optimize text layer
                  htmlTextLayer.style.userSelect = 'text'
                  htmlTextLayer.style.pointerEvents = 'auto'
                  htmlTextLayer.style.cursor = 'text'
                  htmlTextLayer.style.transform = 'none'
                  htmlTextLayer.style.position = 'absolute'
                  htmlTextLayer.style.top = '0'
                  htmlTextLayer.style.left = '0'
                  htmlTextLayer.style.width = '100%'
                  htmlTextLayer.style.height = '100%'
                  
                  // Fix all text spans for precise selection
                  const spans = textLayer.querySelectorAll('span')
                  spans.forEach((span, index) => {
                    const htmlSpan = span as HTMLElement
                    
                    // Reset all transforms and positioning
                    htmlSpan.style.userSelect = 'text'
                    htmlSpan.style.pointerEvents = 'auto'
                    htmlSpan.style.cursor = 'text'
                    htmlSpan.style.color = 'transparent'
                    htmlSpan.style.backgroundColor = 'transparent'
                    htmlSpan.style.position = 'absolute'
                    htmlSpan.style.whiteSpace = 'pre'
                    htmlSpan.style.transformOrigin = '0% 0%'
                    htmlSpan.style.fontFamily = 'sans-serif'
                    htmlSpan.style.margin = '0'
                    htmlSpan.style.padding = '0'
                    htmlSpan.style.border = 'none'
                    htmlSpan.style.outline = 'none'
                    htmlSpan.style.boxSizing = 'content-box'
                    htmlSpan.style.display = 'inline'
                    
                    // Remove any transforms that might offset positioning
                    if (htmlSpan.style.transform) {
                      const currentTransform = htmlSpan.style.transform
                      // Only keep scale and rotation, remove translations that cause offset
                      const cleanTransform = currentTransform
                        .replace(/translate\([^)]*\)/g, '')
                        .replace(/translate3d\([^)]*\)/g, '')
                        .replace(/translateX\([^)]*\)/g, '')
                        .replace(/translateY\([^)]*\)/g, '')
                        .replace(/translateZ\([^)]*\)/g, '')
                        .trim()
                      
                      if (cleanTransform) {
                        htmlSpan.style.transform = cleanTransform
                      } else {
                        htmlSpan.style.transform = 'none'
                      }
                    }
                  })
                }
              }, 5)
            }}
            />
          ) : (
            <div className="continuous-view">
              {Array.from(new Array(numPages), (el, index) => (
                <div key={`page_${index + 1}`} className="continuous-page">
                  <div className="page-number-indicator">Page {index + 1}</div>
                  <Page
                    pageNumber={index + 1}
                    renderTextLayer={true}
                    renderAnnotationLayer={false}
                    width={stablePageWidth}
                    onRenderError={(error) => {
                      console.error('Page render error:', error)
                    }}
                    onGetTextSuccess={() => {
                      // Fix text layer positioning for accurate selection
                      setTimeout(() => {
                        const textLayers = document.querySelectorAll('.react-pdf__Page__textContent')
                        textLayers.forEach(textLayer => {
                          if (textLayer) {
                            const htmlTextLayer = textLayer as HTMLElement
                            
                            // Reset and optimize text layer
                            htmlTextLayer.style.userSelect = 'text'
                            htmlTextLayer.style.pointerEvents = 'auto'
                            htmlTextLayer.style.cursor = 'text'
                            htmlTextLayer.style.transform = 'none'
                            htmlTextLayer.style.position = 'absolute'
                            htmlTextLayer.style.top = '0'
                            htmlTextLayer.style.left = '0'
                            htmlTextLayer.style.width = '100%'
                            htmlTextLayer.style.height = '100%'
                            
                            // Fix all text spans for precise selection
                            const spans = textLayer.querySelectorAll('span')
                            spans.forEach((span) => {
                              const htmlSpan = span as HTMLElement
                              
                              // Reset all transforms and positioning
                              htmlSpan.style.userSelect = 'text'
                              htmlSpan.style.pointerEvents = 'auto'
                              htmlSpan.style.cursor = 'text'
                              htmlSpan.style.color = 'transparent'
                              htmlSpan.style.backgroundColor = 'transparent'
                              htmlSpan.style.position = 'absolute'
                              htmlSpan.style.whiteSpace = 'pre'
                              htmlSpan.style.transformOrigin = '0% 0%'
                              htmlSpan.style.fontFamily = 'sans-serif'
                              htmlSpan.style.margin = '0'
                              htmlSpan.style.padding = '0'
                              htmlSpan.style.border = 'none'
                              htmlSpan.style.outline = 'none'
                              htmlSpan.style.boxSizing = 'content-box'
                              htmlSpan.style.display = 'inline'
                              
                              // Remove any transforms that might offset positioning
                              if (htmlSpan.style.transform) {
                                const currentTransform = htmlSpan.style.transform
                                // Only keep scale and rotation, remove translations that cause offset
                                const cleanTransform = currentTransform
                                  .replace(/translate\([^)]*\)/g, '')
                                  .replace(/translate3d\([^)]*\)/g, '')
                                  .replace(/translateX\([^)]*\)/g, '')
                                  .replace(/translateY\([^)]*\)/g, '')
                                  .replace(/translateZ\([^)]*\)/g, '')
                                  .trim()
                                
                                if (cleanTransform) {
                                  htmlSpan.style.transform = cleanTransform
                                } else {
                                  htmlSpan.style.transform = 'none'
                                }
                              }
                            })
                          }
                        })
                      }, 5)
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </Document>
      </div>

      {contextMenu.visible && (
        <div
          className="context-menu"
          style={{
            position: 'fixed',
            top: contextMenu.y,
            left: contextMenu.x,
            zIndex: 1000
          }}
        >
          <button
            className="context-menu-item"
            onClick={handleAddToNotes}
          >
            Add to Notes
          </button>
        </div>
      )}
    </div>
  )
}

export default PDFViewer