# PDF Viewer Note Taking App

A React-based web application that allows you to view PDF files and take notes with text selection functionality.

## Features

- **PDF Viewing**: Load and view PDF files with page navigation
- **Multiple Input Methods**: Load PDFs from local files or web URLs
- **Text Selection**: Right-click on selected text in the PDF to add it to your notes
- **Markdown Notes**: Take notes using a markdown editor with syntax highlighting
- **Download as Markdown**: Download your notes as a markdown file

## Getting Started

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start Development Server**
   ```bash
   npm run dev
   ```

3. **Open the Application**
   - Navigate to `http://localhost:5173` in your browser

## How to Use

1. **Load a PDF**: 
   - **From File**: Click the file input button and select a PDF file
   - **From URL**: Enter a PDF URL (e.g., `https://example.com/document.pdf`) and click "Load"
2. **Navigate Pages**: Use the Previous/Next buttons to navigate through the PDF
3. **Select Text**: 
   - Highlight any text in the PDF
   - Right-click on the selected text
   - Choose "Add to Notes" from the context menu
4. **Edit Notes**: Use the markdown editor in the right sidebar to add or edit your notes
5. **Save Notes**: 
   - Notes are automatically saved every 2 seconds (if auto-save is enabled)
   - Or click the "Save Notes" button to save manually
   - Notes are saved as a `.md` file with the same name as your PDF

## Notes

- PDF text selection works best with text-based PDFs (not scanned images)
- Notes are saved to your browser's default download location
- The application works entirely in the browser - no server required
- For URL loading, the PDF must be publicly accessible and allow cross-origin requests
- Some PDF URLs may require CORS headers to load properly

## Example PDF URLs for Testing

You can test the URL loading feature with these publicly available PDFs:
- Sample PDF: `https://arxiv.org/pdf/2506.02153`
