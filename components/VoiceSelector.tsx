import React, { useState, useRef, useEffect, ChangeEvent } from 'react';
import { VoiceName } from '../types';
import { Mic2, Play, Square, Loader2, Check, Upload, User, Trash2, AlertCircle } from 'lucide-react';
import { generateSpeech } from '../services/geminiService';

interface VoiceSelectorProps {
  selectedVoice: VoiceName;
  onVoiceChange: (voice: VoiceName) => void;
  disabled: boolean;
  onCustomVoiceUpload: (base64: string | null) => void;
  customVoiceBase64: string | null;
}

const VOICES = [
  { id: VoiceName.Kore, label: 'Kore', desc: 'Calm & soothing', gender: 'Female' },
  { id: VoiceName.Puck, label: 'Puck', desc: 'Energetic & clear', gender: 'Male' },
  { id: VoiceName.Charon, label: 'Charon', desc: 'Deep & resonant', gender: 'Male' },
  { id: VoiceName.Fenrir, label: 'Fenrir', desc: 'Strong & authoritative', gender: 'Male' },
  { id: VoiceName.Zephyr, label: 'Zephyr', desc: 'Soft & gentle', gender: 'Female' },
  { id: VoiceName.Aoede, label: 'Aoede', desc: 'Deep & confident', gender: 'Female' },
  { id: VoiceName.Clotho, label: 'Clotho', desc: 'Bright & optimistic', gender: 'Female' },
  { id: VoiceName.Calliope, label: 'Calliope', desc: 'Warm & engaging', gender: 'Female' },
];

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({ 
    selectedVoice, 
    onVoiceChange, 
    disabled, 
    onCustomVoiceUpload,
    customVoiceBase64 
}) => {
  const [previewing, setPreviewing] = useState<VoiceName | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<VoiceName | null>(null);
  const [audioCache, setAudioCache] = useState<Record<string, string>>({});
  
  // Custom Voice States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handlePreview = async (e: React.MouseEvent, voice: VoiceName) => {
    e.stopPropagation();

    // Stop if currently playing this voice
    if (previewing === voice) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setPreviewing(null);
      return;
    }

    // Stop any other playback
    if (audioRef.current) {
      audioRef.current.pause();
    }

    setLoadingPreview(voice);
    setPreviewing(null);

    try {
      let url = audioCache[voice];
      
      if (voice === VoiceName.Custom) {
        // Special handling for custom voice preview
        if (!customVoiceBase64) {
            alert("Please upload a voice sample first.");
            setLoadingPreview(null);
            return;
        }
        // For custom preview, we generate a short sample using the custom voice logic
        // We don't cache this as the uploaded file might change
        const text = "This is a preview of your custom voice.";
        url = await generateSpeech(text, VoiceName.Custom, customVoiceBase64);
      } else if (!url) {
        // Generate new preview if not cached for standard voices
        const text = `Hello. This is the ${voice} voice. I can read your textbooks clearly.`;
        url = await generateSpeech(text, voice);
        setAudioCache(prev => ({ ...prev, [voice]: url }));
      }

      const audio = new Audio(url);
      audioRef.current = audio;
      
      audio.onended = () => {
        setPreviewing(null);
      };
      
      audio.onerror = () => {
        setLoadingPreview(null);
        setPreviewing(null);
        console.error("Audio preview playback failed");
      };

      await audio.play();
      setLoadingPreview(null);
      setPreviewing(voice);
    } catch (error) {
      console.error("Preview generation error:", error);
      setLoadingPreview(null);
      setPreviewing(null);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadProgress(0);
    const file = e.target.files?.[0];
    
    if (!file) return;

    // Validation
    if (!file.type.startsWith('audio/')) {
        setUploadError("Invalid file. Please upload audio.");
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
        setUploadError("File too large (max 10MB).");
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
    }

    setIsUploading(true);

    const reader = new FileReader();

    reader.onprogress = (event) => {
        if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            setUploadProgress(percent);
        }
    };

    reader.onload = () => {
        try {
            const result = reader.result as string;
            // Strip the data URL prefix to get raw base64
            const base64 = result.split(',')[1];
            
            // Simulate a brief processing completion delay for UX
            setUploadProgress(100);
            setTimeout(() => {
                onCustomVoiceUpload(base64);
                onVoiceChange(VoiceName.Custom);
                setIsUploading(false);
            }, 500);
        } catch (err) {
            setUploadError("Failed to process file.");
            setIsUploading(false);
        }
    };
    
    reader.onerror = () => {
        setUploadError("Error reading file.");
        setIsUploading(false);
    };
    
    reader.readAsDataURL(file);
  };

  const triggerUpload = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card selection from interfering if needed
    setUploadError(null);
    fileInputRef.current?.click();
  };

  const clearCustomVoice = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCustomVoiceUpload(null);
    setUploadError(null);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
        <Mic2 size={16} />
        Select Narrator
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 gap-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
        {VOICES.map((voice) => {
           const isSelected = selectedVoice === voice.id;
           const isPreviewing = previewing === voice.id;
           const isLoading = loadingPreview === voice.id;

           return (
            <div
                key={voice.id}
                onClick={() => !disabled && onVoiceChange(voice.id)}
                className={`
                relative flex items-center justify-between p-3 rounded-lg border text-left transition-all duration-200 group
                ${isSelected
                    ? 'bg-blue-500/10 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.15)]' 
                    : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 hover:bg-slate-800'}
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                `}
            >
                <div className="flex items-center overflow-hidden flex-grow">
                    <div className={`
                        flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mr-3 transition-colors
                        ${isSelected ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-400'}
                    `}>
                        {isSelected ? <Check size={16} /> : <div className="w-2 h-2 rounded-full bg-slate-500" />}
                    </div>
                    
                    <div className="min-w-0 flex-grow">
                        <div className="flex items-center gap-2">
                            <div className={`font-semibold text-sm truncate ${isSelected ? 'text-blue-400' : 'text-slate-200'}`}>
                                {voice.label}
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-700">
                                {voice.gender}
                            </span>
                        </div>
                        <div className="text-xs text-slate-500 truncate mt-0.5">
                            {voice.desc}
                        </div>
                    </div>
                </div>

                <button
                    onClick={(e) => handlePreview(e, voice.id)}
                    disabled={disabled && !isPreviewing}
                    className={`
                        flex-shrink-0 ml-2 w-8 h-8 rounded-full flex items-center justify-center transition-all z-10
                        ${isPreviewing 
                            ? 'bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.5)]' 
                            : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600 hover:text-white'}
                        ${isLoading ? 'cursor-wait' : ''}
                    `}
                    title="Preview Voice"
                >
                    {isLoading ? (
                        <Loader2 size={14} className="animate-spin" />
                    ) : isPreviewing ? (
                        <Square size={12} fill="currentColor" />
                    ) : (
                        <Play size={14} fill="currentColor" className="ml-0.5" />
                    )}
                </button>
            </div>
           );
        })}

        {/* Custom Voice Card */}
        <div
            onClick={() => !disabled && onVoiceChange(VoiceName.Custom)}
            className={`
            relative flex items-center justify-between p-3 rounded-lg border text-left transition-all duration-200 group
            ${selectedVoice === VoiceName.Custom
                ? 'bg-purple-500/10 border-purple-500/50 shadow-[0_0_15px_rgba(168,85,247,0.15)]' 
                : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 hover:bg-slate-800'}
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
        >
            <div className="flex items-center overflow-hidden flex-grow">
                <div className={`
                    flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mr-3 transition-colors
                    ${selectedVoice === VoiceName.Custom ? 'bg-purple-500 text-white' : 'bg-slate-700 text-slate-400'}
                `}>
                    {selectedVoice === VoiceName.Custom ? <Check size={16} /> : <User size={16} />}
                </div>
                
                <div className="min-w-0 flex-grow pr-2">
                    <div className="flex items-center gap-2">
                        <div className={`font-semibold text-sm truncate ${selectedVoice === VoiceName.Custom ? 'text-purple-400' : 'text-slate-200'}`}>
                            Custom Voice
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-700">
                            Clone
                        </span>
                    </div>

                    {/* Status Feedback Area */}
                    {uploadError ? (
                        <div className="flex items-center gap-1 mt-1 text-xs text-red-400 animate-pulse">
                            <AlertCircle size={12} />
                            <span className="truncate">{uploadError}</span>
                        </div>
                    ) : isUploading ? (
                        <div className="mt-1">
                             <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1">
                                 <span className="flex items-center gap-1">
                                    <Loader2 size={10} className="animate-spin" /> 
                                    Uploading...
                                 </span>
                                 <span>{uploadProgress}%</span>
                             </div>
                             <div className="w-full h-1 bg-slate-700 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-purple-500 transition-all duration-300 ease-out"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                             </div>
                        </div>
                    ) : customVoiceBase64 ? (
                        <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-green-400 flex items-center gap-1">
                                <Check size={12} /> Sample Ready
                            </span>
                            <button 
                                onClick={clearCustomVoice}
                                className="text-xs text-slate-500 hover:text-red-400 z-10 flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-700/50 transition-colors"
                                title="Remove sample"
                            >
                                <Trash2 size={10} /> Remove
                            </button>
                        </div>
                    ) : (
                         <div className="text-xs text-slate-500 truncate mt-0.5">
                            Upload audio reference
                        </div>
                    )}
                </div>
            </div>

            {!customVoiceBase64 && !isUploading ? (
                <button
                    onClick={triggerUpload}
                    disabled={disabled}
                    className="flex-shrink-0 ml-2 w-8 h-8 rounded-full bg-slate-700/50 text-slate-400 hover:bg-slate-600 hover:text-white flex items-center justify-center transition-all z-10"
                    title="Upload Voice Sample"
                >
                    <Upload size={14} />
                </button>
            ) : customVoiceBase64 ? (
                <button
                    onClick={(e) => handlePreview(e, VoiceName.Custom)}
                    disabled={disabled && previewing !== VoiceName.Custom}
                    className={`
                        flex-shrink-0 ml-2 w-8 h-8 rounded-full flex items-center justify-center transition-all z-10
                        ${previewing === VoiceName.Custom
                            ? 'bg-purple-500 text-white shadow-[0_0_10px_rgba(168,85,247,0.5)]' 
                            : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600 hover:text-white'}
                        ${loadingPreview === VoiceName.Custom ? 'cursor-wait' : ''}
                    `}
                    title="Preview Custom Voice"
                >
                     {loadingPreview === VoiceName.Custom ? (
                        <Loader2 size={14} className="animate-spin" />
                    ) : previewing === VoiceName.Custom ? (
                        <Square size={12} fill="currentColor" />
                    ) : (
                        <Play size={14} fill="currentColor" className="ml-0.5" />
                    )}
                </button>
            ) : (
                // Is Uploading placeholder
                 <div className="flex-shrink-0 ml-2 w-8 h-8 flex items-center justify-center">
                    <Loader2 size={14} className="animate-spin text-purple-500" />
                </div>
            )}
            
            <input 
                ref={fileInputRef}
                type="file" 
                accept="audio/*" 
                className="hidden" 
                onChange={handleFileUpload}
            />
        </div>
      </div>
    </div>
  );
};