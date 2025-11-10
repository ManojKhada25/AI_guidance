
import React from 'react';
import { RoadmapTopic } from '../types';
import { BrainCircuitIcon, CodeIcon, CareerIcon, NlpIcon, PythonIcon, MathIcon } from './icons';

interface SidebarProps {
  onSelectTopic: (topic: RoadmapTopic) => void;
  selectedTopic: RoadmapTopic | null;
}

const topics: { name: RoadmapTopic; icon: React.ReactNode }[] = [
  { name: 'Python', icon: <PythonIcon /> },
  { name: 'R', icon: <CodeIcon /> },
  { name: 'AI', icon: <BrainCircuitIcon /> },
  { name: 'ML', icon: <BrainCircuitIcon /> },
  { name: 'DL', icon: <BrainCircuitIcon /> },
  { name: 'NLP', icon: <NlpIcon /> },
  { name: 'MMLs', icon: <MathIcon /> },
  { name: 'Maths for AI', icon: <MathIcon /> },
  { name: 'Career Paths', icon: <CareerIcon /> },
];

export const Sidebar: React.FC<SidebarProps> = ({ onSelectTopic, selectedTopic }) => {
  return (
    <nav className="w-64 h-full bg-gray-900 border-r border-gray-700/50 p-4 flex flex-col">
      <div className="flex items-center mb-8">
        <div className="p-2 bg-indigo-600 rounded-lg">
           <BrainCircuitIcon className="w-8 h-8 text-white"/>
        </div>
        <h1 className="text-xl font-bold ml-3 text-white">AI Mentor</h1>
      </div>
      <ul className="flex flex-col space-y-2">
        {topics.map(topic => (
          <li key={topic.name}>
            <button
              onClick={() => onSelectTopic(topic.name)}
              className={`w-full text-left flex items-center px-4 py-2.5 rounded-lg transition-colors duration-200 ${
                selectedTopic === topic.name
                  ? 'bg-indigo-600/20 text-indigo-400'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
              }`}
            >
              <span className="w-6 h-6 mr-3">{topic.icon}</span>
              <span>{topic.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};
