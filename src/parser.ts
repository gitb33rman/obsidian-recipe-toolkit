import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { glob } from 'glob';
import { RecipeFrontmatter } from './types';

export interface ParsedRecipe {
  filePath: string;
  fileName: string;
  frontmatter: RecipeFrontmatter;
  content: string;
  raw: string;
}

/**
 * Parse a single recipe markdown file
 */
export function parseRecipe(filePath: string): ParsedRecipe {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = matter(raw);

  return {
    filePath,
    fileName: path.basename(filePath),
    frontmatter: data as RecipeFrontmatter,
    content,
    raw
  };
}

/**
 * Get all recipe files from the recipes directory
 */
export async function getAllRecipes(recipesPath: string): Promise<string[]> {
  const pattern = path.join(recipesPath, '**', '*.md').replace(/\\/g, '/');
  return await glob(pattern);
}

/**
 * Load reference data (courses, cuisines, ingredients, equipment)
 */
export function loadReferenceData(dirPath: string): Set<string> {
  const files = fs.readdirSync(dirPath);
  return new Set(
    files
      .filter(f => f.endsWith('.md'))
      .map(f => f.replace('.md', ''))
  );
}
