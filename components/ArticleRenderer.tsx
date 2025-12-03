import React, { useState } from 'react';
import { ArticleData, BlockType } from '../types';
import { GeneratedImage } from './GeneratedImage';
import { Download, Tag, FileText, Package } from 'lucide-react';
// @ts-ignore
import JSZip from 'jszip';

interface ArticleRendererProps {
  data: ArticleData;
}

export const ArticleRenderer: React.FC<ArticleRendererProps> = ({ data }) => {
  const [activeTab, setActiveTab] = useState<'story' | 'publishing'>('story');
  const [isZipping, setIsZipping] = useState(false);

  const totalImageBlocks = data.blocks.filter(b => b.type === BlockType.IMAGE_PROMPT).length;

  const handleDownloadZip = async () => {
    try {
      setIsZipping(true);
      const zip = new JSZip();
      
      // Create a clean text version of the article
      const textContent = data.blocks.map(b => {
        if (b.type === BlockType.HEADING) return `\n# ${b.content}\n`;
        if (b.type === BlockType.PARAGRAPH) return `${b.content}\n`;
        // Format image prompts as requested
        if (b.type === BlockType.IMAGE_PROMPT) return `\n[[[ ${b.content} ]]]\n`;
        return '';
      }).join('\n');
      
      const fullContent = `# ${data.title}\n## ${data.subtitle || ''}\n\nAuthor: ${data.author}\nDate: ${data.publishedAt}\n\n${textContent}`;
      
      zip.file("article.txt", fullContent);

      // Generate the zip
      const content = await zip.generateAsync({ type: "blob" });
      
      // Trigger download
      const url = window.URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = "mediumifier_draft.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to zip", e);
      alert("Failed to create zip file");
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="w-full">
      {/* Tab Navigation */}
      <div className="sticky top-16 z-40 bg-white/95 backdrop-blur-sm border-b border-gray-100 mb-8">
        <div className="max-w-[720px] mx-auto px-5 flex gap-8">
            <button 
                onClick={() => setActiveTab('story')}
                className={`py-4 text-sm font-sans-medium font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'story' ? 'border-black text-black' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
            >
                <FileText size={16} />
                Story
            </button>
            <button 
                onClick={() => setActiveTab('publishing')}
                className={`py-4 text-sm font-sans-medium font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'publishing' ? 'border-black text-black' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
            >
                <Package size={16} />
                Publishing & Assets
            </button>
        </div>
      </div>

      <div className="max-w-[720px] mx-auto px-5 pb-20">
        
        {/* STORY TAB */}
        <div className={activeTab === 'story' ? 'block' : 'hidden'}>
            <header className="mb-10">
                <h1 className="text-4xl md:text-5xl font-serif-medium font-bold text-gray-900 leading-tight mb-4 tracking-tight">
                {data.title}
                </h1>
                {data.subtitle && (
                <h2 className="text-xl md:text-2xl text-gray-500 font-serif-medium leading-snug mb-8">
                    {data.subtitle}
                </h2>
                )}
                
                <div className="flex items-center gap-4 text-sm font-sans-medium border-t border-b border-gray-100 py-6 my-8">
                    <div className="flex flex-col">
                        <span className="font-semibold text-gray-900 text-base">{data.author}</span>
                    </div>
                </div>
            </header>

            <div className="font-serif-medium text-lg md:text-xl text-gray-800 leading-relaxed md:leading-loose">
                {data.blocks.map((block) => {
                switch (block.type) {
                    case BlockType.HEADING:
                    return (
                        <h3 key={block.id} className="font-sans-medium font-bold text-2xl md:text-3xl text-gray-900 mt-12 mb-4 leading-tight">
                        {block.content}
                        </h3>
                    );
                    case BlockType.PARAGRAPH:
                    return (
                        <p key={block.id} className="mb-6">
                        {block.content}
                        </p>
                    );
                    case BlockType.IMAGE_PROMPT:
                    return (
                        <GeneratedImage 
                            key={block.id} 
                            id={block.id}
                            prompt={block.content} 
                        />
                    );
                    default:
                    return null;
                }
                })}
            </div>

            <footer className="mt-20 pt-10 border-t border-gray-100 text-center text-gray-400 text-sm font-sans-medium">
                <p>Formatted by Mediumifier with Gemini 2.5</p>
            </footer>
        </div>

        {/* PUBLISHING TAB */}
        <div className={activeTab === 'publishing' ? 'block' : 'hidden'}>
            <div className="space-y-8">
                
                {/* Topics Section */}
                <section className="bg-gray-50 rounded-xl p-8 border border-gray-100">
                    <div className="flex items-center gap-2 mb-4 text-gray-900">
                        <Tag className="w-5 h-5" />
                        <h3 className="text-lg font-bold font-sans-medium">Recommended Topics</h3>
                    </div>
                    <p className="text-gray-500 text-sm mb-6">Add these topics to your Medium story settings to improve discovery.</p>
                    <div className="flex flex-wrap gap-2">
                        {data.topics && data.topics.length > 0 ? (
                            data.topics.map((topic, i) => (
                                <span key={i} className="px-4 py-2 bg-white border border-gray-200 rounded-full text-sm text-gray-700 font-medium shadow-sm">
                                    {topic}
                                </span>
                            ))
                        ) : (
                            <span className="text-gray-400 italic">No specific topics detected.</span>
                        )}
                    </div>
                </section>

                {/* Assets Download Section */}
                <section className="bg-white rounded-xl p-8 border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2 text-gray-900">
                            <Download className="w-5 h-5" />
                            <h3 className="text-lg font-bold font-sans-medium">Download Draft</h3>
                        </div>
                        <div className="text-sm font-medium px-3 py-1 bg-gray-100 rounded-full text-gray-600">
                           {totalImageBlocks} Prompts Included
                        </div>
                    </div>
                    
                    <p className="text-gray-500 text-sm mb-8 leading-relaxed">
                        Download a .zip file containing the formatted article text with embedded image prompts (Markdown format).
                    </p>

                    <button
                        onClick={handleDownloadZip}
                        disabled={isZipping}
                        className={`w-full py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-all
                            ${isZipping 
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                                : 'bg-black text-white hover:bg-gray-800 shadow-md hover:shadow-lg'}
                        `}
                    >
                        {isZipping ? (
                            <>
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-white"></div>
                                Zipping...
                            </>
                        ) : (
                            <>
                                <Download className="w-4 h-4" />
                                Download Text Package
                            </>
                        )}
                    </button>
                </section>

            </div>
        </div>

      </div>
    </div>
  );
};