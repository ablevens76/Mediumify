export enum BlockType {
  HEADING = 'HEADING',
  PARAGRAPH = 'PARAGRAPH',
  IMAGE_PROMPT = 'IMAGE_PROMPT',
}

export interface ContentBlock {
  type: BlockType;
  content: string; // Text content or Image Prompt
  id: string;
}

export interface ArticleData {
  title: string;
  subtitle?: string;
  author: string;
  publishedAt: string;
  blocks: ContentBlock[];
  topics: string[];
  estimatedReadTime: number;
}