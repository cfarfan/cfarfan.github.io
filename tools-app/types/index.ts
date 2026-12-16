
export type ToolCategory = 'Software Engineering' | 'Image Processing' | 'Utilities';

export interface Tool {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  icon: string;
  image: string;
  badge?: string;
  exampleInput?: string;
  exampleInput2?: string;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  author: string;
  readTime: string;
  image: string;
}
