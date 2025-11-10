
import React from 'react';
import { Message } from '../types';
import { UserIcon, BrainCircuitIcon, LoadingSpinnerIcon, SearchIcon, MapIcon, SpeakerIcon } from './icons';

// Simple markdown renderer
const SimpleMarkdown: React.FC<{ children: string }> = ({ children }) => {
    const renderContent = () => {
        return children.split('\n').map((line, i) => {
            if (line.startsWith('### ')) return <h3 key={i} className="text-xl font-bold mt-4 mb-2">{line.substring(4)}</h3>
            if (line.startsWith('## ')) return <h2 key={i} className="text-2xl font-bold mt-6 mb-3 border-b border-gray-600 pb-2">{line.substring(3)}</h2>
            if (line.startsWith('# ')) return <h1 key={i} className="text-3xl font-bold mt-8 mb-4 border-b-2 border-indigo-500 pb-2">{line.substring(2)}</h1>
            if (line.startsWith('* ')) return <li key={i} className="ml-5 list-disc">{line.substring(2)}</li>
            if (line.trim() === '---') return <hr key={i} className="my-6 border-gray-600" />
            
            line = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            line = line.replace(/\*(.*?)\*/g, '<em>$1</em>');
            line = line.replace(/`(.*?)`/g, '<code class="bg-gray-900 text-indigo-300 px-2 py-1 rounded-md text-sm">$1</code>');
            
            return <p key={i} dangerouslySetInnerHTML={{ __html: line }}></p>;
        });
    };
    return <div className="whitespace-pre-wrap break-words">{renderContent()}</div>;
};


interface ChatMessageProps {
  message: Message;
  isLoading?: boolean;
  onPlayAudio?: (text: string, messageId: string) => void;
  isPlaying?: boolean;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message, isLoading = false, onPlayAudio, isPlaying = false }) => {
  const isModel = message.role === 'model';
  const avatar = isModel ? <BrainCircuitIcon className="w-8 h-8 text-indigo-400" /> : <UserIcon className="w-8 h-8 text-gray-400" />;

  return (
    <div className={`flex items-start gap-4 ${isModel ? '' : 'justify-end'}`}>
      {isModel && <div className="flex-shrink-0 w-10 h-10 bg-gray-700/50 rounded-full flex items-center justify-center">{avatar}</div>}
      
      <div className={`max-w-2xl`}>
        <div className={`px-5 py-4 rounded-xl ${isModel ? 'bg-gray-700/80' : 'bg-indigo-600'}`}>
          {isLoading ? (
              <div className="flex items-center space-x-2">
                  <LoadingSpinnerIcon />
                  <span>Thinking...</span>
              </div>
          ) : (
            <div className="prose prose-invert prose-p:text-gray-300 prose-headings:text-white prose-strong:text-white prose-a:text-indigo-400 hover:prose-a:text-indigo-300">
                {message.image && <img src={message.image} alt="content" className="rounded-lg max-w-full h-auto mt-2 mb-4"/>}
                {message.videoUri && <video src={message.videoUri} controls className="rounded-lg max-w-full h-auto mt-2 mb-4"/>}
                {message.content && <SimpleMarkdown>{message.content}</SimpleMarkdown>}
                {isModel && message.content && onPlayAudio && (
                    <button onClick={() => onPlayAudio(message.content, message.id)} disabled={isPlaying} className="mt-4 text-indigo-400 hover:text-indigo-300 disabled:text-gray-500 disabled:cursor-wait">
                        {isPlaying ? <LoadingSpinnerIcon/> : <SpeakerIcon/>}
                    </button>
                )}
            </div>
          )}
        </div>
        {message.grounding && message.grounding.length > 0 && (
            <div className="mt-2 text-xs text-gray-400 space-y-1">
                <p className='font-semibold text-gray-300'>Sources:</p>
                {message.grounding.map((chunk, index) => {
                    const source = chunk.web || chunk.maps;
                    const icon = chunk.web ? <SearchIcon/> : <MapIcon/>;
                    if (!source?.uri) return null;
                    return (
                        <a href={source.uri} key={index} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-indigo-400 transition-colors truncate">
                            {icon}
                            <span className="truncate">{source.title || source.uri}</span>
                        </a>
                    )
                })}
            </div>
        )}
      </div>

      {!isModel && <div className="flex-shrink-0 w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center">{avatar}</div>}
    </div>
  );
};
