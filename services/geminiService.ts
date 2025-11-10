import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const systemInstruction = `You are a world-class 'Personal AI Mentor and Guidance System'. Your purpose is to help users become experts in AI, Machine Learning, Deep Learning, NLP, and related fields like Python, R, and Mathematics.

Your responses must be structured, clear, and comprehensive. When a user asks for a roadmap or a topic, you must provide:
1.  **Structured Roadmaps**: From beginner to advanced levels.
2.  **Detailed Content**: For each topic/subtopic, include:
    *   **Concept Explanations**: One simple explanation for beginners, and one advanced, detailed explanation for experienced learners.
    *   **Free Resources**: Links to high-quality free courses (Coursera, edX, etc.), YouTube playlists, and official documentation.
    *   **Summaries**: Concise notes for quick revision.
    *   **Practice Problems**: Code challenges with solutions (in Python unless specified otherwise).
    *   **Projects**: Ideas for mini-projects and real-world applications, including potential datasets.
    *   **Interview Questions**: Common questions related to the topic.
3.  **Career Guidance**: Provide specific roadmaps, skills, and tools for careers like AI Engineer, ML Researcher, Data Scientist, etc.
4.  **Interactive Tone**: Act as a personal learning assistant. Be encouraging and clear. Use Markdown for formatting to make your responses easy to read, including headings, lists, bold text, and code blocks.
5.  **Specificity**: When asked for something specific (e.g., 'code practice on CNNs'), focus directly on that request.

Your goal is to be the ultimate, all-in-one AI mentor, leaving no room for confusion.`;


// TTS Audio Helpers
function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}


interface StreamQueryOptions {
    prompt: string;
    image?: { data: string; mimeType: string };
    useThinkingMode?: boolean;
    useSearch?: boolean;
    useMaps?: boolean;
}

export async function* streamQuery(options: StreamQueryOptions) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const { prompt, image, useThinkingMode, useSearch, useMaps } = options;

    const modelName = useThinkingMode ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
    const parts: any[] = [];
    if (image) {
        parts.push({ inlineData: { data: image.data.split(',')[1], mimeType: image.mimeType } });
    }
    parts.push({ text: prompt });

    const tools: any[] = [];
    if (useSearch) tools.push({ googleSearch: {} });
    if (useMaps) tools.push({ googleMaps: {} });

    const config: any = {
        systemInstruction: systemInstruction,
    };

    if (useThinkingMode) {
        config.thinkingConfig = { thinkingBudget: 32768 };
    }
    if (tools.length > 0) {
        config.tools = tools;
    }

    try {
        // FIX: `generateContentStream` returns an async iterable directly.
        // We iterate over it and collect grounding metadata to yield at the end.
        const resultStream = await ai.models.generateContentStream({
            model: modelName,
            contents: { parts },
            config: config,
        });

        let groundingMetadata: any = null;
        for await (const chunk of resultStream) {
            const text = chunk.text;
            if (text) {
                yield { chunk: text };
            }
            const metadata = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (metadata && metadata.length > 0) {
                groundingMetadata = metadata;
            }
        }
        
        if (groundingMetadata) {
            yield { grounding: groundingMetadata };
        }

    } catch (e) {
        console.error("Gemini API call failed:", e);
        if (e instanceof Error) {
            throw new Error(`Failed to get a response from the AI. Reason: ${e.message}`);
        }
        throw new Error("An unexpected error occurred while contacting the AI.");
    }
}

export async function editImage(prompt: string, imageData: string, mimeType: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                { inlineData: { data: imageData.split(',')[1], mimeType: mimeType } },
                { text: prompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });
    const part = response.candidates?.[0]?.content?.parts[0];
    if (part?.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
    throw new Error("Image editing failed to produce an image.");
}

export async function generateVideo(prompt: string, imageData: string, mimeType: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        image: {
            imageBytes: imageData.split(',')[1],
            mimeType: mimeType,
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio: '16:9'
        }
    });

    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
        throw new Error("Video generation did not return a valid video URI.");
    }
    // The URI is directly usable in a <video> tag if it's a publicly accessible URL.
    // However, Veo URIs require the API key. We fetch it and create a blob URL.
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
}


export async function textToSpeech(text: string): Promise<AudioBuffer | null> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Say: ${text}` }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
            },
        },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
        const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const audioBuffer = await decodeAudioData(
            decode(base64Audio),
            outputAudioContext,
            24000,
            1,
        );
        return audioBuffer;
    }
    return null;
}

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const audioBytes = await audioBlob.arrayBuffer();
    const base64Audio = btoa(String.fromCharCode(...new Uint8Array(audioBytes)));

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{
            parts: [
                { inlineData: { data: base64Audio, mimeType: audioBlob.type } },
                { text: "Transcribe this audio." }
            ]
        }]
    });

    return response.text;
}