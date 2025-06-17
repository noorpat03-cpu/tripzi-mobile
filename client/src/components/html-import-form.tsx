import { Upload } from "lucide-react";
import { Label } from "@/components/ui/label";

interface ImportFormProps {
  onSubmit: (data: any) => void;
  isLoading: boolean;
}

export function HtmlImportForm({ onSubmit, isLoading }: ImportFormProps) {
  
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const contentTextarea = document.getElementById('content') as HTMLTextAreaElement;
    const tripNameInput = document.getElementById('tripName') as HTMLInputElement;
    const statusDiv = document.getElementById('upload-status');
    const textModeBtn = document.getElementById('text-mode-btn') as HTMLButtonElement;
    const fileModeBtn = document.getElementById('file-mode-btn') as HTMLButtonElement;
    const textSection = document.getElementById('text-section');
    const fileSection = document.getElementById('file-section');

    if (statusDiv) statusDiv.innerHTML = '<div class="text-sm text-blue-600">Processing file...</div>';

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/extract-text', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Failed to extract text from file');
      }
      
      const result = await response.json();
      
      // Switch to text mode
      if (textModeBtn && fileModeBtn && textSection && fileSection) {
        textModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-3 flex-1';
        fileModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 flex-1';
        textSection.style.display = 'block';
        fileSection.style.display = 'none';
      }
      
      // Populate fields directly
      if (contentTextarea) {
        contentTextarea.value = result.text;
        contentTextarea.focus();
      }
      
      // Auto-generate trip name if empty
      if (tripNameInput && !tripNameInput.value.trim()) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        tripNameInput.value = nameWithoutExt.replace(/[-_]/g, ' ');
      }
      
      if (statusDiv) {
        statusDiv.innerHTML = `<div class="text-sm text-green-600">✓ Loaded from ${file.name} (${result.text.length} characters)</div>`;
      }
      
    } catch (error) {
      console.error('Upload error:', error);
      if (statusDiv) {
        statusDiv.innerHTML = '<div class="text-sm text-red-600">Failed to process file. Please try again.</div>';
      }
    }
  };

  const handleModeSwitch = (mode: string) => {
    const textModeBtn = document.getElementById('text-mode-btn') as HTMLButtonElement;
    const fileModeBtn = document.getElementById('file-mode-btn') as HTMLButtonElement;
    const textSection = document.getElementById('text-section');
    const fileSection = document.getElementById('file-section');

    if (mode === 'text') {
      if (textModeBtn && fileModeBtn && textSection && fileSection) {
        textModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-3 flex-1';
        fileModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 flex-1';
        textSection.style.display = 'block';
        fileSection.style.display = 'none';
      }
    } else {
      if (textModeBtn && fileModeBtn && textSection && fileSection) {
        fileModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-3 flex-1';
        textModeBtn.className = 'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 flex-1';
        textSection.style.display = 'none';
        fileSection.style.display = 'block';
      }
    }
  };

  const handleFormSubmit = () => {
    const contentTextarea = document.getElementById('content') as HTMLTextAreaElement;
    const tripNameInput = document.getElementById('tripName') as HTMLInputElement;
    
    const content = contentTextarea?.value || '';
    const tripName = tripNameInput?.value || '';
    
    if (!content.trim()) {
      alert('Please enter booking information or upload a file.');
      return;
    }
    
    onSubmit({
      content: content.trim(),
      tripName: tripName.trim() || 'My Trip',
      importType: 'text',
    });
  };

  return (
    <div className="space-y-4">
      {/* Upload Method Toggle */}
      <div className="flex gap-2 p-1 bg-muted rounded-lg">
        <button
          id="text-mode-btn"
          type="button"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-3 flex-1"
          onClick={() => handleModeSwitch('text')}
        >
          Paste Text
        </button>
        <button
          id="file-mode-btn"
          type="button"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-3 flex-1"
          onClick={() => handleModeSwitch('file')}
        >
          Upload File
        </button>
      </div>

      <div id="text-section" style={{ display: 'block' }}>
        <Label htmlFor="content">Booking Information</Label>
        <textarea
          id="content"
          placeholder="Paste your booking confirmations, emails, or trip details here..."
          rows={8}
          className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <div id="upload-status"></div>
      </div>

      <div id="file-section" style={{ display: 'none' }}>
        <Label htmlFor="file">Upload Itinerary File</Label>
        <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
          <input
            id="file"
            type="file"
            accept=".txt,.pdf,.docx,.doc,.eml,.msg,text/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <label htmlFor="file" className="cursor-pointer">
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-1">
              Click to upload or drag and drop
            </p>
            <p className="text-xs text-muted-foreground">
              PDF, Word, text files, or email exports
            </p>
          </label>
        </div>
      </div>

      <div>
        <Label htmlFor="tripName">Trip Name (optional)</Label>
        <input
          id="tripName"
          type="text"
          placeholder="e.g., Europe Summer 2024"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <button 
        type="button"
        onClick={handleFormSubmit}
        disabled={isLoading}
        className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2 w-full"
      >
        {isLoading ? 'Importing...' : 'Import Bookings'}
      </button>
    </div>
  );
}