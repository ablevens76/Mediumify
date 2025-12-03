import { GoogleGenAI, Type } from "@google/genai";
import { ArticleData, BlockType, ContentBlock } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeAndFormatArticle = async (rawText: string, authorName: string): Promise<ArticleData> => {
  const model = "gemini-2.5-flash";

  // The actual logic is handled in the second generateContent call below where fullPrompt is used.
  // We keep the structure consistent with previous, but ensure the prompt is robust.
  
  const fullPrompt = `RAW TEXT TO PROCESS:\n\n${rawText}`;
  
  const finalResponse = await ai.models.generateContent({
    model,
    contents: fullPrompt,
    config: {
      systemInstruction: `You are an expert editor for the platform "Medium". 
      Your task is to structure raw text into a formatted article JSON.
      
      Rules for "blocks":
      - Use HEADING for section titles.
      - Use PARAGRAPH for body text.
      - Use IMAGE_PROMPT to insert image placeholders.

      IMAGE PLACEMENT STANDARDS (Strictly Follow):
      1. TITLE IMAGE: You MUST insert an IMAGE_PROMPT immediately after the Title (and Subtitle if present). This is the "Hero Image".
      2. BODY IMAGES: Insert approximately 1 IMAGE_PROMPT for every 2 minutes of reading time (approx. every 500-600 words) to break up text.
      3. DATA VIZ: If the text contains statistics, trends, or comparisons, you MUST insert an additional IMAGE_PROMPT immediately after to visualize it as a chart/graph.
      
      - IMAGE_PROMPT content: Must be a standalone, high-quality prompt for an image generator (e.g., "A minimalist flat vector illustration of...").
      
      Rules for "topics":
      - Identify 3-5 relevant topics (tags) that would help this article get discovered on Medium (e.g. "Technology", "Self Improvement", "Data Science").
      `,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          topics: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "List of 3-5 relevant categories/tags"
          },
          blocks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { 
                    type: Type.STRING,
                    enum: ["HEADING", "PARAGRAPH", "IMAGE_PROMPT"]
                },
                content: { type: Type.STRING }
              },
              required: ["type", "content"]
            }
          },
          estimatedReadTime: { type: Type.NUMBER }
        },
        required: ["title", "blocks", "estimatedReadTime", "topics"]
      }
    }
  });

  const jsonText = finalResponse.text;
  if (!jsonText) throw new Error("No response from AI");
  
  const parsed = JSON.parse(jsonText);
  
  // Add IDs to blocks for React keys
  const blocksWithIds = parsed.blocks.map((b: any, index: number) => ({
    ...b,
    id: `block-${index}-${Date.now()}`
  }));

  // Format the date like Medium (e.g., "Oct 24")
  const formattedDate = new Date().toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric',
    year: 'numeric' 
  });

  return {
    ...parsed,
    author: authorName,
    publishedAt: formattedDate,
    blocks: blocksWithIds
  };
};

export const generateEditorialImage = async (prompt: string): Promise<string> => {
  // Using gemini-2.5-flash-image (Nano Banana)
  const model = "gemini-2.5-flash-image";

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [{ text: prompt }]
    },
    // No responseMimeType for image generation models
    // No responseSchema for image generation models
  });

  // Extract base64 image from inlineData
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData && part.inlineData.data) {
        // Standardize mimeType or use what's returned (usually image/png or image/jpeg)
        const mimeType = part.inlineData.mimeType || 'image/png';
        return `data:${mimeType};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image data found in response");
};