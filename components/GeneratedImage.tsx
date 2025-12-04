import React, { useState } from 'react';
import { Copy, Check, Wand2, Image as ImageIcon, AlertCircle, RefreshCw } from 'lucide-react';
import { generateEditorialImage } from '../services/geminiService';

interface GeneratedImageProps {
  id: string;
  prompt: string;
}

export const GeneratedImage: React.FC<GeneratedImageProps> = ({ id, prompt }) => {
  const [copied, setCopied] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textToCopy = `[[[ ${prompt} ]]]`;

  const handleCopy = () => {
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = await generateEditorialImage(prompt);
      setImageUrl(url);
    } catch (err) {
      console.error(err);
      setError("Failed to generate image. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (imageUrl) {
    return (
      <div className="my-12 w-full animate-in fade-in duration-700">
        <div className="relative group overflow-hidden rounded-md shadow-sm">
            <img 
                src={imageUrl} 
                alt={prompt}
                className="w-full h-auto object-cover"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300" />
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                <button 
                    onClick={handleGenerate}
                    disabled={loading}
                    className="bg-white/90 text-gray-900 p-2 rounded-full hover:bg-white shadow-lg transition-all transform hover:scale-105"
                    title="Regenerate Image"
                >
                    <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
                </button>
            </div>
        </div>
        <figcaption className="mt-3 text-center text-sm text-gray-500 font-sans-medium italic max-w-2xl mx-auto leading-relaxed">
            {prompt}
        </figcaption>
      </div>
    );
  }

  return (
    <div className="my-10 w-full font-sans-medium group">
      <div className={`bg-gray-50 border rounded-lg overflow-hidden transition-all duration-300 hover:shadow-md ${error ? 'border-red-300' : 'border-gray-200 hover:border-gray-300'}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gray-100/50 border-b border-gray-200">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <ImageIcon size={14} />
            Image Prompt
          </span>
          <div className="flex items-center gap-2">
            <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded hover:bg-white transition-colors text-gray-600"
                title="Copy prompt"
            >
                {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
            </button>
            <div className="h-4 w-px bg-gray-300 mx-1"></div>
            <button
                onClick={handleGenerate}
                disabled={loading}
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded bg-black text-white hover:bg-gray-800 transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
                {loading ? (
                    <div className="animate-spin h-3 w-3 border-2 border-white/30 border-t-white rounded-full" />
                ) : (
                    <Wand2 size={12} />
                )}
                Generate Image
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 bg-white relative">
            <div className="font-mono text-sm text-gray-700 leading-relaxed break-words">
                <span className="text-gray-400 font-bold select-none">[[[ </span>
                <span className="bg-yellow-50 rounded px-1">
                    {prompt}
                </span>
                <span className="text-gray-400 font-bold select-none"> ]]]</span>
            </div>
            
            {error && (
                <div className="mt-4 flex items-center gap-2 text-xs text-red-600 bg-red-50 p-3 rounded border border-red-100 animate-in slide-in-from-top-2">
                    <AlertCircle size={14} />
                    {error}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};