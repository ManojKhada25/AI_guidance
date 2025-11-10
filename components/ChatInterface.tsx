
import React, { useState, useRef, useEffect } from 'react';
import { Message } from '../types';
import { ChatMessage } from './ChatMessage';
import { transcribeAudio } from '../services/geminiService';
import { SendIcon, UploadIcon, MicrophoneIcon, StopIcon, SparklesIcon, SearchIcon, MapIcon, EditIcon, BrainCircuitIcon, XIcon, VideoIcon } from './icons';

export interface SendHandlerOptions {
  prompt: string;
  file?: { data: string; mimeType: string, name: string };
  isEditing?: boolean;
  generateVideoFromImage?: boolean;
  useThinkingMode?: boolean;
  useSearch?: boolean;
  useMaps?: boolean;
}

interface ChatInterfaceProps {
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (options: SendHandlerOptions) => void;
  onPlayAudio: (text: string, messageId: string) => void;
  playingMessageId: string | null;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, isLoading, onSendMessage, onPlayAudio, playingMessageId }) => {
  const [input, setInput] = useState('');
  const [file, setFile] = useState<{ data: string; file: File } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  // Feature toggles
  const [useThinkingMode, setUseThinkingMode] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [generateVideo, setGenerateVideo] = useState(false);


  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((input.trim() || file) && !isLoading) {
      onSendMessage({
        prompt: input.trim(),
        file: file ? { data: file.data, mimeType: file.file.type, name: file.file.name } : undefined,
        isEditing: isEditingImage,
        generateVideoFromImage: generateVideo,
        useThinkingMode,
        useSearch,
        useMaps
      });
      setInput('');
      setFile(null);
      setIsEditingImage(false);
      setGenerateVideo(false);
    }
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
        const reader = new FileReader();
        reader.onloadend = () => {
            setFile({ data: reader.result as string, file: uploadedFile });
        };
        reader.readAsDataURL(uploadedFile);
    }
  };

  const handleRecord = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];
        mediaRecorderRef.current.ondataavailable = event => {
          audioChunksRef.current.push(event.data);
        };
        mediaRecorderRef.current.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          try {
            const transcribedText = await transcribeAudio(audioBlob);
            setInput(prev => prev ? `${prev} ${transcribedText}`: transcribedText);
          } catch(e) {
            console.error(e);
            setInput("Sorry, I couldn't transcribe that.");
          }
           stream.getTracks().forEach(track => track.stop());
        };
        mediaRecorderRef.current.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Microphone access denied:", err);
        alert("Microphone access is required for recording. Please enable it in your browser settings.");
      }
    }
  };

  const clearFile = () => {
    setFile(null);
    setIsEditingImage(false);
    setGenerateVideo(false);
    if(fileInputRef.current) fileInputRef.current.value = "";
  }

  const isImageFile = file?.file.type.startsWith('image/');

  return (
    <div className="flex flex-col h-full bg-gray-800">
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} isLoading={isLoading && msg.content === ''} onPlayAudio={onPlayAudio} isPlaying={playingMessageId === msg.id} />
        ))}
        {isLoading && messages[messages.length - 1]?.role !== 'model' && <ChatMessage message={{id: 'loading', role: 'model', content: ''}} isLoading={true}/>}
        <div ref={messagesEndRef} />
      </div>
      <div className="p-4 bg-gray-900/50 border-t border-gray-700/50">
        {file && (
            <div className='px-4 py-2 relative'>
                 <div className="bg-gray-700 p-2 rounded-lg flex items-center gap-3">
                    {isImageFile ? 
                        <img src={file.data} alt="upload preview" className="w-12 h-12 object-cover rounded"/> :
                        <div className="w-12 h-12 bg-gray-600 rounded flex items-center justify-center"><VideoIcon/></div>
                     }
                    <span className="text-sm text-gray-300 truncate">{file.file.name}</span>
                    <button onClick={clearFile} className="ml-auto text-gray-400 hover:text-white"><XIcon/></button>
                 </div>
                 {isImageFile && <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => {setIsEditingImage(!isEditingImage); setGenerateVideo(false)}} className={`flex items-center gap-2 px-3 py-1 text-xs rounded-full transition-colors ${isEditingImage ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}><EditIcon/> Edit Image</button>
                    <button onClick={() => {setGenerateVideo(!generateVideo); setIsEditingImage(false)}} className={`flex items-center gap-2 px-3 py-1 text-xs rounded-full transition-colors ${generateVideo ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}><VideoIcon/> Generate Video</button>
                  </div>}
            </div>
        )}
        <div className="flex items-center gap-2 text-sm text-gray-400 px-2 pt-1 pb-2 flex-wrap">
            <button onClick={() => setUseThinkingMode(!useThinkingMode)} className={`flex items-center gap-2 px-3 py-1 rounded-full transition-colors ${useThinkingMode ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}><SparklesIcon/> Thinking Mode</button>
            <button onClick={() => setUseSearch(!useSearch)} className={`flex items-center gap-2 px-3 py-1 rounded-full transition-colors ${useSearch ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}><SearchIcon/> Google Search</button>
            <button onClick={() => setUseMaps(!useMaps)} className={`flex items-center gap-2 px-3 py-1 rounded-full transition-colors ${useMaps ? 'bg-indigo-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}><MapIcon/> Google Maps</button>
        </div>
        <form onSubmit={handleSubmit} className="flex items-center space-x-3">
          <input ref={fileInputRef} type="file" onChange={handleFileChange} accept="image/*" className="hidden"/>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="p-3 text-gray-400 hover:text-white transition-colors" aria-label="Upload file"><UploadIcon/></button>
          <button type="button" onClick={handleRecord} className="p-3 text-gray-400 hover:text-white transition-colors" aria-label={isRecording ? 'Stop recording' : 'Start recording'}>
            {isRecording ? <StopIcon className="text-red-500"/> : <MicrophoneIcon/>}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isRecording ? "Recording..." : "Ask your AI Mentor anything..."}
            className="flex-1 w-full bg-gray-700 text-gray-200 rounded-lg px-4 py-3 border border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            disabled={isLoading || isRecording}
          />
          <button
            type="submit"
            disabled={isLoading || isRecording}
            className="bg-indigo-600 text-white p-3 rounded-lg hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center"
          >
            <SendIcon />
          </button>
        </form>
      </div>
    </div>
  );
};
