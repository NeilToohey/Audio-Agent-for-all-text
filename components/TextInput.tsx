import React, { useRef, ChangeEvent, useState } from 'react';
import { Upload, X, FileText, Loader2, Download } from 'lucide-react';
import { parseFile } from '../services/fileParser';

interface TextInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

export const TextInput: React.FC<TextInputProps> = ({ value, onChange, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const processFile = async (file: File) => {
    if (!file) return;

    setIsParsing(true);
    try {
      const text = await parseFile(file);
      if (text) {
        onChange(text);
      } else {
        alert("Could not extract text from this file.");
      }
    } catch (error: any) {
      console.error("File processing error:", error);
      alert(error.message || "Error processing file");
    } finally {
      setIsParsing(false);
      // Reset input so same file can be selected again if needed
      if (fileInputRef.current) {
          fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleClear = () => {
    if (window.confirm("Are you sure you want to clear the text?")) {
        onChange('');
    }
  };

  const handleDownloadText = () => {
    if (!value) return;
    const blob = new Blob([value], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transcript.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex justify-between items-center">
        <label className="text-sm font-medium text-slate-400">
          Source Text (Textbooks, Docs, PDFs)
        </label>
        <div className="flex gap-2">
            <button
                onClick={handleDownloadText}
                disabled={!value || disabled || isParsing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-blue-400 disabled:opacity-50 disabled:hover:text-slate-400 transition-colors"
                title="Save Transcript"
            >
                <Download size={14} />
                Save Text
            </button>
            <button
                onClick={handleClear}
                disabled={!value || disabled || isParsing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-red-400 disabled:opacity-50 disabled:hover:text-slate-400 transition-colors"
            >
                <X size={14} />
                Clear
            </button>
            <button
                onClick={triggerFileUpload}
                disabled={disabled || isParsing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-blue-400 rounded-md transition-colors disabled:opacity-50"
            >
                <Upload size={14} />
                Upload File
            </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.pdf,.docx"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <div 
        className={`relative flex-grow group transition-all duration-200 ${dragActive ? 'scale-[1.01]' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || isParsing}
          placeholder={isParsing ? "Extracting text..." : "Paste your textbook content here, upload a PDF/Doc, or drag and drop a file..."}
          className={`
            w-full h-64 md:h-full p-4 bg-slate-900/50 border rounded-xl 
            focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-slate-200 placeholder-slate-600 
            resize-none transition-all duration-200 text-sm leading-relaxed font-mono custom-scrollbar
            ${dragActive ? 'border-blue-500 bg-slate-800/80 ring-2 ring-blue-500/30' : 'border-slate-700'}
            ${isParsing ? 'opacity-50 cursor-wait' : ''}
          `}
        />
        
        {/* Empty State / Drag Overlay */}
        {!value && !isParsing && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-600 opacity-50">
                <FileText size={48} className={`mb-2 transition-transform duration-300 ${dragActive ? 'scale-110 text-blue-400' : ''}`} />
                <p className="text-sm">{dragActive ? "Drop file to upload" : "No content loaded"}</p>
            </div>
        )}

        {/* Loading Overlay */}
        {isParsing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/50 backdrop-blur-sm rounded-xl z-10 border border-slate-700">
                <Loader2 size={32} className="text-blue-500 animate-spin mb-3" />
                <p className="text-sm font-medium text-slate-300">Extracting text from file...</p>
                <p className="text-xs text-slate-500 mt-1">This might take a moment for large PDFs</p>
            </div>
        )}
      </div>
      
      <div className="flex justify-between items-center text-xs text-slate-500 px-1">
        <span>{value.length} characters</span>
        <span>Estimated time: ~{Math.ceil(value.length / 15 / 60)} min audio</span>
      </div>
    </div>
  );
};