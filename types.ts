export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr',
  Aoede = 'Aoede',
  Clotho = 'Clotho',
  Calliope = 'Calliope',
  Custom = 'Custom',
}

export interface AudioState {
  isGenerating: boolean;
  audioUrl: string | null;
  error: string | null;
}

export interface TextState {
  content: string;
  charCount: number;
}