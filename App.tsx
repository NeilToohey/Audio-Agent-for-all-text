import React, { useState, useEffect } from 'react';
import { BookOpen, Sparkles, Activity, Gauge, Sliders, Volume2, Mic, Plus, Trash2, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { TextInput } from './components/TextInput';
import { VoiceSelector } from './components/VoiceSelector';
import { AudioPlayer } from './components/AudioPlayer';
import { generateSpeech, summarizeText } from './services/geminiService';
import { VoiceName, AudioState } from './types';

interface PronunciationRule {
    original: string;
    replacement: string;
}

const App: React.FC = () => {
  // State Initialization
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(VoiceName.Puck);
  const [speechSpeed, setSpeechSpeed] = useState(1.0);
  const [volume, setVolume] = useState(1.0);
  const [pitch, setPitch] = useState(0); // -2 to 2
  const [pronunciations, setPronunciations] = useState<PronunciationRule[]>([]);
  const [newRule, setNewRule] = useState<PronunciationRule>({ original: '', replacement: '' });
  const [showSettings, setShowSettings] = useState(false);
  const [summarizeEnabled, setSummarizeEnabled] = useState(false);
  const [customVoiceBase64, setCustomVoiceBase64] = useState<string | null>(null);
  
  const [audioState, setAudioState] = useState<AudioState>({
    isGenerating: false,
    audioUrl: null,
    error: null,
  });

  // Load from LocalStorage on mount
  useEffect(() => {
    const savedData = localStorage.getItem('gemini_tts_app_data');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.text) setText(parsed.text);
        if (parsed.selectedVoice) setSelectedVoice(parsed.selectedVoice);
        if (parsed.speechSpeed) setSpeechSpeed(parsed.speechSpeed);
        if (parsed.volume) setVolume(parsed.volume);
        if (parsed.pitch) setPitch(parsed.pitch);
        if (parsed.pronunciations) setPronunciations(parsed.pronunciations);
        if (parsed.summarizeEnabled !== undefined) setSummarizeEnabled(parsed.summarizeEnabled);
      } catch (e) {
        console.error("Failed to load saved state", e);
      }
    }
  }, []);

  // Save to LocalStorage on change
  useEffect(() => {
    const dataToSave = {
      text,
      selectedVoice,
      speechSpeed,
      volume,
      pitch,
      pronunciations,
      summarizeEnabled
    };
    localStorage.setItem('gemini_tts_app_data', JSON.stringify(dataToSave));
  }, [text, selectedVoice, speechSpeed, volume, pitch, pronunciations, summarizeEnabled]);

  const handleAddRule = () => {
    if (newRule.original && newRule.replacement) {
        setPronunciations([...pronunciations, newRule]);
        setNewRule({ original: '', replacement: '' });
    }
  };

  const removeRule = (index: number) => {
    setPronunciations(pronunciations.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    if (!text) return;

    if (selectedVoice === VoiceName.Custom && !customVoiceBase64) {
        setAudioState({ 
            isGenerating: false, 
            audioUrl: null, 
            error: "Please upload a custom voice sample first." 
        });
        return;
    }

    setAudioState({ isGenerating: true, audioUrl: null, error: null });

    try {
      let textToProcess = text;

      // 1. Summarize if enabled
      if (summarizeEnabled) {
        textToProcess = await summarizeText(text);
      }

      // 2. Apply Pronunciation Rules
      let processedText = textToProcess;
      pronunciations.forEach(rule => {
        // Simple global case-insensitive replace
        const regex = new RegExp(rule.original, 'gi');
        processedText = processedText.replace(regex, rule.replacement);
      });

      // 3. Apply Pitch/Tone Instruction (Only if not using Custom Voice, as custom voice uses reference audio)
      let finalPrompt = processedText;
      if (selectedVoice !== VoiceName.Custom) {
        const pitchInstructions: Record<number, string> = {
            [-2]: "Read the following text with a very deep and resonant voice: ",
            [-1]: "Read the following text with a deep voice: ",
            0: "",
            1: "Read the following text with a slightly higher pitched and lighter voice: ",
            2: "Read the following text with a high pitched and energetic voice: "
        };
        
        const instruction = pitchInstructions[pitch];
        if (instruction) {
            finalPrompt = `${instruction}\n\n"${processedText}"`;
        }
      }

      const url = await generateSpeech(finalPrompt, selectedVoice, customVoiceBase64 || undefined);
      setAudioState({ isGenerating: false, audioUrl: url, error: null });
    } catch (err: any) {
      setAudioState({ 
        isGenerating: false, 
        audioUrl: null, 
        error: err.message || "Something went wrong. Please check your text length and try again." 
      });
    }
  };

  // Helper to generate filename based on text content
  const getAudioFilename = () => {
    if (!text) return "gemini-audiobook.wav";
    // Take first 30 chars, replace non-alphanumeric with underscore
    const snippet = text.slice(0, 30).replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_');
    return `${snippet || "audiobook"}.wav`;
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 selection:bg-blue-500/30">
      {/* Background Gradients */}
      <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[100px]" />
      </div>

      <div className="relative max-w-6xl mx-auto p-6 md:p-8 lg:p-12 h-screen flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between mb-8 md:mb-12">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                    <BookOpen className="text-white" size={20} />
                </div>
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-white">Gemini AudioAgent</h1>
                    <p className="text-xs text-slate-400 font-medium">TEXTBOOK TO SPEECH</p>
                </div>
            </div>
            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-800/50 rounded-full border border-slate-700/50">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-xs text-slate-400">Gemini 2.5 Flash TTS Active</span>
            </div>
        </header>

        {/* Main Content Grid */}
        <main className="flex-grow grid grid-cols-1 lg:grid-cols-12 gap-8 min-h-0">
            {/* Left Column: Input */}
            <div className="lg:col-span-7 flex flex-col min-h-[400px]">
                <TextInput 
                    value={text} 
                    onChange={setText} 
                    disabled={audioState.isGenerating} 
                />
            </div>

            {/* Right Column: Controls & Output */}
            <div className="lg:col-span-5 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-1">
                
                {/* Control Panel */}
                <div className="bg-slate-900/50 border border-slate-700/50 p-6 rounded-2xl backdrop-blur-sm">
                    <VoiceSelector 
                        selectedVoice={selectedVoice} 
                        onVoiceChange={setSelectedVoice}
                        disabled={audioState.isGenerating}
                        onCustomVoiceUpload={setCustomVoiceBase64}
                        customVoiceBase64={customVoiceBase64}
                    />

                    {/* Summarization Toggle */}
                    <div className="mt-4 flex items-center justify-between p-3 bg-slate-800/30 rounded-xl border border-slate-700/30 transition-all hover:bg-slate-800/50">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg transition-colors ${summarizeEnabled ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-500'}`}>
                                <FileText size={16} />
                            </div>
                            <div>
                                <div className="text-sm font-medium text-slate-200">Summarize First</div>
                                <div className="text-[10px] text-slate-500">Create a condensed audio overview</div>
                            </div>
                        </div>
                        <button 
                            onClick={() => setSummarizeEnabled(!summarizeEnabled)}
                            disabled={audioState.isGenerating}
                            className={`w-11 h-6 rounded-full relative transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${summarizeEnabled ? 'bg-indigo-500' : 'bg-slate-700'}`}
                        >
                            <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full shadow-sm transition-transform duration-200 ease-in-out ${summarizeEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                        </button>
                    </div>

                    {/* Basic Controls */}
                    <div className="mt-4 border-t border-slate-800 pt-6 grid grid-cols-2 gap-4">
                         {/* Speed Control */}
                        <div>
                            <div className="flex justify-between items-center text-sm font-medium text-slate-400 mb-2">
                                <label className="flex items-center gap-2">
                                    <Gauge size={14} />
                                    Speed
                                </label>
                                <span className="text-slate-200 text-xs font-mono">{speechSpeed.toFixed(1)}x</span>
                            </div>
                            <input
                                type="range"
                                min="0.5"
                                max="2.0"
                                step="0.1"
                                value={speechSpeed}
                                onChange={(e) => setSpeechSpeed(parseFloat(e.target.value))}
                                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                            />
                        </div>
                        
                        {/* Volume Control */}
                        <div>
                            <div className="flex justify-between items-center text-sm font-medium text-slate-400 mb-2">
                                <label className="flex items-center gap-2">
                                    <Volume2 size={14} />
                                    Volume
                                </label>
                                <span className="text-slate-200 text-xs font-mono">{Math.round(volume * 100)}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                value={volume}
                                onChange={(e) => setVolume(parseFloat(e.target.value))}
                                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                            />
                        </div>
                    </div>

                    {/* Advanced Settings Toggle */}
                    <button 
                        onClick={() => setShowSettings(!showSettings)}
                        className="w-full mt-6 flex items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-300 transition-colors py-2 border-t border-slate-800/50"
                    >
                        <span className="flex items-center gap-2">
                            <Sliders size={14} />
                            Studio Settings (Pitch & Pronunciation)
                        </span>
                        {showSettings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {/* Collapsible Settings Area */}
                    {showSettings && (
                        <div className="mt-4 space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
                             
                             {/* Pitch Control */}
                             <div className={`bg-slate-800/30 p-4 rounded-xl border border-slate-700/30 ${selectedVoice === VoiceName.Custom ? 'opacity-50 pointer-events-none' : ''}`}>
                                <div className="flex justify-between items-center text-sm font-medium text-slate-400 mb-3">
                                    <label className="flex items-center gap-2">
                                        <Mic size={14} />
                                        Voice Pitch (Tone)
                                    </label>
                                    <span className="text-[10px] uppercase bg-slate-700 px-1.5 py-0.5 rounded text-slate-300">
                                        {pitch === 0 ? 'Normal' : pitch > 0 ? 'High' : 'Deep'}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min="-2"
                                    max="2"
                                    step="1"
                                    value={pitch}
                                    onChange={(e) => setPitch(parseInt(e.target.value))}
                                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                />
                                <div className="flex justify-between text-[10px] text-slate-500 mt-1.5">
                                    <span>Deep</span>
                                    <span>Normal</span>
                                    <span>High</span>
                                </div>
                                <p className="text-[10px] text-slate-500 mt-2 italic">
                                    {selectedVoice === VoiceName.Custom 
                                        ? "Pitch control disabled for Custom Voice." 
                                        : "*Adjusts generation prompt to modify voice character."}
                                </p>
                             </div>

                             {/* Pronunciation Editor */}
                             <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700/30">
                                <label className="text-sm font-medium text-slate-400 mb-3 block">Pronunciation Fixes</label>
                                <div className="space-y-2 mb-3">
                                    {pronunciations.map((rule, idx) => (
                                        <div key={idx} className="flex items-center gap-2 text-xs bg-slate-900/50 p-2 rounded border border-slate-700/50">
                                            <span className="text-red-300 line-through opacity-70">{rule.original}</span>
                                            <span className="text-slate-500">→</span>
                                            <span className="text-green-300 font-mono">{rule.replacement}</span>
                                            <button 
                                                onClick={() => removeRule(idx)}
                                                className="ml-auto text-slate-500 hover:text-red-400"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    ))}
                                    {pronunciations.length === 0 && (
                                        <p className="text-xs text-slate-600 text-center py-2">No custom rules added</p>
                                    )}
                                </div>
                                
                                <div className="grid grid-cols-5 gap-2">
                                    <input 
                                        placeholder="Word (e.g. SQL)" 
                                        className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:border-blue-500 outline-none"
                                        value={newRule.original}
                                        onChange={(e) => setNewRule({...newRule, original: e.target.value})}
                                    />
                                    <input 
                                        placeholder="Sound (e.g. Sequel)" 
                                        className="col-span-2 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:border-blue-500 outline-none"
                                        value={newRule.replacement}
                                        onChange={(e) => setNewRule({...newRule, replacement: e.target.value})}
                                    />
                                    <button 
                                        onClick={handleAddRule}
                                        disabled={!newRule.original || !newRule.replacement}
                                        className="col-span-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white rounded flex items-center justify-center transition-colors"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                             </div>
                        </div>
                    )}

                    <div className="mt-8">
                        <button
                            onClick={handleGenerate}
                            disabled={!text || audioState.isGenerating}
                            className={`
                                w-full py-4 px-6 rounded-xl font-semibold text-white shadow-lg transition-all duration-300
                                flex items-center justify-center gap-2
                                ${!text || audioState.isGenerating 
                                    ? 'bg-slate-700 cursor-not-allowed text-slate-400' 
                                    : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 hover:shadow-blue-500/25 transform hover:-translate-y-0.5'}
                            `}
                        >
                            {audioState.isGenerating ? (
                                <>
                                    <Activity className="animate-spin" size={20} />
                                    <span>{summarizeEnabled ? 'Summarizing & Generating...' : 'Generating Audio...'}</span>
                                </>
                            ) : (
                                <>
                                    <Sparkles size={20} />
                                    <span>Generate Audio</span>
                                </>
                            )}
                        </button>
                        {audioState.error && (
                            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg">
                                {audioState.error}
                            </div>
                        )}
                    </div>
                </div>

                {/* Output Player */}
                {audioState.audioUrl && (
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <AudioPlayer 
                            src={audioState.audioUrl} 
                            playbackRate={speechSpeed} 
                            volume={volume}
                            fileName={getAudioFilename()}
                        />
                    </div>
                )}
                
                {!audioState.audioUrl && !audioState.isGenerating && (
                    <div className="flex-grow flex items-center justify-center p-8 border-2 border-dashed border-slate-800 rounded-2xl text-slate-600 text-center">
                        <div className="max-w-xs">
                            <p className="text-sm">Select a voice, customize settings, and click Generate.</p>
                        </div>
                    </div>
                )}
            </div>
        </main>
        
        <footer className="mt-8 text-center text-xs text-slate-600 pb-4">
            <p>Powered by Google Gemini 2.5 Flash TTS API</p>
        </footer>
      </div>
    </div>
  );
};

export default App;