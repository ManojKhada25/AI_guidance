import React, { useState, useCallback, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatInterface, SendHandlerOptions } from './components/ChatInterface';
import { streamQuery, editImage, generateVideo, textToSpeech } from './services/geminiService';
import { Message, RoadmapTopic, GroundingChunk } from './types';

function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'initial-message',
      role: 'model',
      content: 'Hello! I am your Personal AI Mentor. How can I help you today? Select a topic from the sidebar or ask me anything.'
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<RoadmapTopic | null>(null);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const handleSelectTopic = useCallback((topic: RoadmapTopic) => {
    setSelectedTopic(topic);
    const prompt = `Generate a detailed roadmap for learning ${topic}.`;
    handleSendMessage({ prompt });
  }, []);

  const handleSendMessage = useCallback(async (options: SendHandlerOptions) => {
    const { prompt, file, isEditing, generateVideoFromImage, useThinkingMode, useSearch, useMaps } = options;

    if (!prompt && !file) return;

    setIsLoading(true);

    const userMessageId = `user-${Date.now()}`;
    const userMessage: Message = {
      id: userMessageId,
      role: 'user',
      content: prompt,
      image: file?.data,
    };
    setMessages(prev => [...prev, userMessage]);

    const modelMessageId = `model-${Date.now()}`;
    // Add a placeholder for the model's response immediately.
    setMessages(prev => [...prev, { id: modelMessageId, role: 'model', content: '', grounding: [] }]);

    try {
        if (file && file.mimeType.startsWith('image/')) {
            if (isEditing) {
                const editedImage = await editImage(prompt, file.data, file.mimeType);
                setMessages(prev => prev.map(m => m.id === modelMessageId ? { ...m, image: editedImage, content: "Here is the edited image:" } : m));
                setIsLoading(false);
                return;
            }
            if (generateVideoFromImage) {
                const videoUri = await generateVideo(prompt, file.data, file.mimeType);
                 setMessages(prev => prev.map(m => m.id === modelMessageId ? { ...m, videoUri: videoUri, content: "Here is the generated video:" } : m));
                 setIsLoading(false);
                 return;
            }
        }

        const stream = streamQuery({
            prompt,
            image: file ? { data: file.data, mimeType: file.mimeType } : undefined,
            useThinkingMode,
            useSearch,
            useMaps
        });

        for await (const data of stream) {
            if (data.chunk) {
                setMessages(prev =>
                    prev.map(m =>
                        m.id === modelMessageId ? { ...m, content: m.content + (data.chunk ?? '') } : m
                    )
                );
            }
            if (data.grounding) {
                 setMessages(prev =>
                    prev.map(m =>
                        m.id === modelMessageId ? { ...m, grounding: data.grounding as GroundingChunk[] } : m
                    )
                );
            }
        }
    } catch (e) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        setMessages(prev => prev.map(m => m.id === modelMessageId ? { ...m, content: `Error: ${errorMessage}` } : m));
    } finally {
        setIsLoading(false);
    }
  }, []);

  const handlePlayAudio = useCallback(async (text: string, messageId: string) => {
    if (playingMessageId === messageId) {
        // Stop current playback
        if(audioSourceRef.current) {
            audioSourceRef.current.stop();
            audioSourceRef.current = null;
        }
        if(audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close().catch(console.error);
            audioContextRef.current = null;
        }
        setPlayingMessageId(null);
        return;
    }

    setPlayingMessageId(messageId);
    try {
        const audioBuffer = await textToSpeech(text);
        if (audioBuffer) {
            const context = new (window.AudioContext || (window as any).webkitAudioContext)();
            audioContextRef.current = context;
            const source = context.createBufferSource();
            audioSourceRef.current = source;
            source.buffer = audioBuffer;
            source.connect(context.destination);
            source.onended = () => {
                setPlayingMessageId(null);
                 if(audioContextRef.current && audioContextRef.current.state !== 'closed') {
                    audioContextRef.current.close().catch(console.error);
                }
            };
            source.start(0);
        } else {
             setPlayingMessageId(null);
        }
    } catch (error) {
        console.error("Failed to play audio", error);
        setPlayingMessageId(null);
    }
}, [playingMessageId]);


  return (
    <div className="flex h-screen bg-gray-900 text-white font-sans">
      <Sidebar onSelectTopic={handleSelectTopic} selectedTopic={selectedTopic} />
      <main className="flex-1 flex flex-col">
        <ChatInterface 
            messages={messages} 
            isLoading={isLoading} 
            onSendMessage={handleSendMessage}
            onPlayAudio={handlePlayAudio}
            playingMessageId={playingMessageId}
        />
      </main>
    </div>
  );
}

export default App;
