import { LinterConfig } from './types';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load .env file if it exists
dotenv.config();

// Load configuration from environment variables or use defaults
const getEnvPath = (envVar: string, defaultPath: string): string => {
  return process.env[envVar] || defaultPath;
};

// Default base path - users should set OBSIDIAN_VAULT_PATH environment variable
const vaultPath = process.env.OBSIDIAN_VAULT_PATH || '';

export const config: LinterConfig = {
  recipesPath: getEnvPath('RECIPES_PATH', path.join(vaultPath, 'Recipes')),
  coursesPath: getEnvPath('COURSES_PATH', path.join(vaultPath, 'Course')),
  cuisinesPath: getEnvPath('CUISINES_PATH', path.join(vaultPath, 'Cuisine')),
  ingredientsPath: getEnvPath('INGREDIENTS_PATH', path.join(vaultPath, 'Ingredient')),
  equipmentPath: getEnvPath('EQUIPMENT_PATH', path.join(vaultPath, 'Equipment')),
  requiredFields: [
    'creation_date',
    'tags',
    'life_area',
    'course',
    'cuisine',
    'prep_time',
    'cook_time',
    'servings'
  ],
  optionalFields: [
    'url',
    'vegetarian',
    'favorite',
    'tried',
    'ingredients',
    'equipment'
  ]
};
