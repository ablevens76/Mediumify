import React, { useState } from 'react';
import { ArticleInput } from './components/ArticleInput';
import { ArticleRenderer } from './components/ArticleRenderer';
import { analyzeAndFormatArticle } from './services/geminiService';
import { ArticleData } from './types';
import { Edit3 } from 'lucide-react';

const App: React.FC = () => {
  const [articleData, setArticleData] = useState<ArticleData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async (text: string, author: string) => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const data = await analyzeAndFormatArticle(text, author);
      setArticleData(data);
    } catch (err) {
      console.error(err);
      setError("Something went wrong while processing the article. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setArticleData(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation Bar */}
      <nav className="fixed top-0 left-0 right-0 h-16 bg-white/90 backdrop-blur-md border-b border-gray-100 flex items-center justify-between px-6 z-50">
        <div className="flex items-center gap-2 font-serif-medium font-bold text-xl tracking-tight cursor-pointer" onClick={handleReset}>
          <div className="w-8 h-8 bg-black text-white rounded-full flex items-center justify-center font-serif-medium italic pr-0.5 text-lg">M</div>
          Mediumifier
        </div>
        
        {articleData && (
          <button 
            onClick={handleReset}
            className="flex items-center gap-2 text-sm font-sans-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            <Edit3 size={16} />
            Write New
          </button>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="pt-16">
        {error && (
          <div className="max-w-md mx-auto mt-8 p-4 bg-red-50 text-red-600 rounded-lg text-center font-sans-medium text-sm">
            {error}
          </div>
        )}

        {!articleData ? (
          <ArticleInput onAnalyze={handleAnalyze} isAnalyzing={isAnalyzing} />
        ) : (
          <ArticleRenderer data={articleData} />
        )}
      </main>
    </div>
  );
};

export default App;