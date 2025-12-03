import React, { useState } from 'react';
import { Wand2, UserCircle } from 'lucide-react';

interface ArticleInputProps {
  onAnalyze: (text: string, author: string) => void;
  isAnalyzing: boolean;
}

export const ArticleInput: React.FC<ArticleInputProps> = ({ onAnalyze, isAnalyzing }) => {
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      onAnalyze(text, author.trim() || 'Anonymous');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-20">
      <div className="text-center mb-12">
        <h1 className="text-5xl font-serif-medium font-bold text-gray-900 mb-4 tracking-tight">
          Mediumifier
        </h1>
        <p className="text-xl text-gray-500 font-sans-medium max-w-lg mx-auto leading-relaxed">
          Paste your rough draft. We'll format it, add beautiful typography, and generate custom AI illustrations and charts.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="relative space-y-4">
        {/* Author Input */}
        <div className="relative group max-w-md mx-auto">
             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <UserCircle size={20} />
             </div>
             <input 
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Author Name (optional)"
                className="w-full pl-10 pr-4 py-3 bg-white rounded-lg shadow-sm border border-gray-200 focus:ring-2 focus:ring-black focus:border-transparent outline-none font-sans-medium transition-all"
             />
        </div>

        {/* Text Input */}
        <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-gray-200 to-gray-100 rounded-lg blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your article text here..."
            className="relative w-full h-96 p-8 bg-white rounded-lg shadow-2xl border-0 ring-1 ring-gray-900/5 focus:ring-2 focus:ring-black placeholder:text-gray-300 text-lg font-serif-medium resize-none focus:outline-none transition-shadow"
            />
        </div>

        <div className="mt-8 flex justify-center">
          <button
            type="submit"
            disabled={!text.trim() || isAnalyzing}
            className={`
              group flex items-center gap-3 px-8 py-4 rounded-full text-lg font-medium transition-all duration-300
              ${!text.trim() || isAnalyzing 
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                : 'bg-black text-white hover:bg-gray-800 hover:scale-105 shadow-xl hover:shadow-2xl'
              }
            `}
          >
            {isAnalyzing ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white/20 border-t-white"></div>
                <span>Analyzing Content...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                <span>Format & Generate Visuals</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 text-center font-sans-medium">
        <div className="p-4">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-xl font-bold">Tt</span>
            </div>
            <h3 className="font-bold text-gray-900 mb-2">Clean Typography</h3>
            <p className="text-sm text-gray-500">Optimized for reading with elegant serif fonts and proper spacing.</p>
        </div>
        <div className="p-4">
            <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-xl font-bold">Ai</span>
            </div>
            <h3 className="font-bold text-gray-900 mb-2">Smart Illustrations</h3>
            <p className="text-sm text-gray-500">Automatically detects where visual breaks are needed and creates them.</p>
        </div>
        <div className="p-4">
            <div className="w-12 h-12 bg-green-50 text-green-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                <span className="text-xl font-bold">Do</span>
            </div>
            <h3 className="font-bold text-gray-900 mb-2">Data Viz</h3>
            <p className="text-sm text-gray-500">Converts text descriptions of data into visual charts and graphs.</p>
        </div>
      </div>
    </div>
  );
};