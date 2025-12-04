import React, { useState, useRef } from 'react';
import { ArticleData, BlockType } from '../types';
import { GeneratedImage } from './GeneratedImage';
import { Download, Tag, FileText, Package, FileImage, FileType } from 'lucide-react';
// @ts-ignore
import html2canvas from 'html2canvas';
// @ts-ignore
import { jsPDF } from 'jspdf';

interface ArticleRendererProps {
  data: ArticleData;
}

export const ArticleRenderer: React.FC<ArticleRendererProps> = ({ data }) => {
  const [activeTab, setActiveTab] = useState<'story' | 'publishing'>('story');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const storyContainerRef = useRef<HTMLDivElement>(null);
  
  const totalImageBlocks = data.blocks.filter(b => b.type === BlockType.IMAGE_PROMPT).length;

  const handleDownloadText = () => {
    // Create a clean text version of the article with prompts
    const textContent = data.blocks.map(b => {
      if (b.type === BlockType.HEADING) return `\n# ${b.content}\n`;
      if (b.type === BlockType.PARAGRAPH) return `${b.content}\n`;
      if (b.type === BlockType.IMAGE_PROMPT) return `\n[[[ ${b.content} ]]]\n`;
      return '';
    }).join('\n');
    
    const fullContent = `# ${data.title}\n## ${data.subtitle || ''}\n\nAuthor: ${data.author}\nDate: ${data.publishedAt}\n\n${textContent}`;
    
    const blob = new Blob([fullContent], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_draft.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    if (!storyContainerRef.current) return;
    setIsGeneratingPdf(true);
    
    // Temporarily ensure story tab is visible for capture if we are on publishing tab
    const previousTab = activeTab;
    if (activeTab !== 'story') {
        setActiveTab('story');
        // Small delay to allow render
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    try {
      const element = storyContainerRef.current;
      const canvas = await html2canvas(element, {
        scale: 2, // Higher quality
        useCORS: true, // Allow loading images
        logging: false,
        onclone: (documentClone) => {
            // Cleanup UI for the PDF
            // Hide buttons inside GeneratedImage components
            const buttons = documentClone.querySelectorAll('button');
            buttons.forEach(b => b.style.display = 'none');
            
            // Hide the footer
            const footer = documentClone.querySelector('footer');
            if (footer) footer.style.display = 'none';
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 1.0);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [canvas.width, canvas.height] // Single long page to preserve flow
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
      pdf.save(`${data.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`);

    } catch (err) {
        console.error("PDF Generation failed", err);
        alert("Failed to generate PDF");
    } finally {
        setIsGeneratingPdf(false);
        if (previousTab !== 'story') {
            setActiveTab(previousTab);
        }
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
            <div ref={storyContainerRef} className="bg-white p-4 md:p-8">
                <header className="mb-10 group">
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
                            <h3 className="text-lg font-bold font-sans-medium">Download & Export</h3>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* PDF Download */}
                        <div className="border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
                            <div className="w-10 h-10 bg-red-50 text-red-600 rounded-lg flex items-center justify-center mb-4">
                                <FileImage size={20} />
                            </div>
                            <h4 className="font-bold text-gray-900 mb-1">Visual PDF</h4>
                            <p className="text-sm text-gray-500 mb-6 min-h-[40px]">
                                Full article with layout and any generated images. Perfect for sharing or reviewing.
                            </p>
                            <button
                                onClick={handleDownloadPdf}
                                disabled={isGeneratingPdf}
                                className={`w-full py-2.5 rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-all
                                    ${isGeneratingPdf 
                                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                                        : 'bg-black text-white hover:bg-gray-800 shadow-sm'}
                                `}
                            >
                                {isGeneratingPdf ? (
                                    <>
                                        <div className="animate-spin rounded-full h-3 w-3 border-2 border-white/20 border-t-white"></div>
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} />
                                        Download PDF
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Text Download */}
                        <div className="border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
                            <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                                <FileType size={20} />
                            </div>
                            <h4 className="font-bold text-gray-900 mb-1">Plain Text Draft</h4>
                            <p className="text-sm text-gray-500 mb-6 min-h-[40px]">
                                Raw text file with <span className="font-mono bg-gray-100 px-1 rounded text-xs">[[[ prompts ]]]</span> inline. Best for copy-pasting to Medium.
                            </p>
                            <button
                                onClick={handleDownloadText}
                                className="w-full py-2.5 rounded-lg font-medium text-sm flex items-center justify-center gap-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 transition-all"
                            >
                                <FileText size={14} />
                                Download .txt
                            </button>
                        </div>
                    </div>
                </section>

            </div>
        </div>

      </div>
    </div>
  );
};