
export interface GroundingChunk {
  web?: { uri: string; title: string };
  maps?: { uri: string; title: string };
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  image?: string; // data URL for image
  videoUri?: string; // URI for generated video
  grounding?: GroundingChunk[];
}

export type RoadmapTopic = 'Python' | 'R' | 'AI' | 'ML' | 'DL' | 'NLP' | 'MMLs' | 'Maths for AI' | 'Career Paths';
