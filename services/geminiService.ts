import { GoogleGenAI, Modality } from '@google/genai';
import { VoiceName } from '../types';
import { decodeAudioData, audioBufferToWav } from './audioUtils';

// Initialize Gemini Client
// @ts-ignore
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const summarizeText = async (text: string): Promise<string> => {
  if (!text.trim()) {
    return "";
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are an expert editor creating audio scripts. Please summarize the following text into a clear, cohesive, and engaging narrative suitable for an audiobook or podcast format. Capture the key points and logical flow while maintaining a natural speaking rhythm.\n\nTEXT:\n${text}`,
    });
    return response.text || text;
  } catch (error: any) {
    console.error("Summarization Error:", error);
    throw new Error("Failed to summarize text: " + (error.message || "Unknown error"));
  }
};

export const generateSpeech = async (
  text: string,
  voice: VoiceName,
  referenceAudioBase64?: string
): Promise<string> => {
  if (!text.trim()) {
    throw new Error("Text content is empty");
  }

  try {
    let model = "gemini-2.5-flash-preview-tts";
    let contents: any = [{ parts: [{ text: text }] }];
    let config: any = {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    };

    // Handle Custom Voice Cloning
    if (voice === VoiceName.Custom) {
      if (!referenceAudioBase64) {
        throw new Error("Custom voice selected but no reference audio provided.");
      }

      // We use the general flash model because it handles multimodal input (audio+text -> audio)
      // better for style transfer/mimicry than the specialized TTS model which expects config.
      model = "gemini-2.5-flash";

      contents = [{
        parts: [
          { 
             text: `Please read the following text aloud. Mimic the voice, tone, and speaking style of the attached audio sample as closely as possible.
             
             TEXT TO READ:
             ${text}` 
          },
          {
            inlineData: {
              mimeType: "audio/wav", // Assuming WAV/MP3 compatibility
              data: referenceAudioBase64
            }
          }
        ]
      }];

      // Remove speechConfig to allow the model to infer voice from the reference audio
      config = {
        responseModalities: [Modality.AUDIO],
      };
    }

    const response = await ai.models.generateContent({
      model,
      contents,
      config,
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("No audio data returned from Gemini API");
    }

    // Process the audio
    // We need an AudioContext to decode the raw PCM from Gemini
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 24000 // Gemini TTS rate
    });
    
    const audioBuffer = await decodeAudioData(base64Audio, audioContext);
    
    // Convert to WAV Blob for easy playback in browser
    const wavBlob = audioBufferToWav(audioBuffer);
    const audioUrl = URL.createObjectURL(wavBlob);
    
    // Close context to free resources as we just needed it for conversion
    await audioContext.close();

    return audioUrl;

  } catch (error: any) {
    console.error("Gemini TTS Error:", error);
    throw new Error(error.message || "Failed to generate audio.");
  }
};