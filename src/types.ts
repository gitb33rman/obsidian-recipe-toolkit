export interface RecipeFrontmatter {
  creation_date?: string;
  tags?: string[];
  life_area?: string[];
  url?: string;
  course?: string[];
  cuisine?: string[];
  equipment?: string[];
  ingredients?: string[];
  prep_time?: number | string;
  cook_time?: number | string;
  servings?: number | string;
  vegetarian?: boolean | string;
  favorite?: boolean | string;
  tried?: boolean | string;
  // Legacy/incorrect fields (uppercase versions)
  URL?: string;
  Servings?: number | string;
  Favorite?: boolean | string;
  date?: string;
  dietry?: any;
  vegatarian?: any;
}

export interface ValidationIssue {
  file: string;
  line?: number;
  severity: 'error' | 'warning';
  rule: string;
  message: string;
}

export interface ValidationResult {
  file: string;
  issues: ValidationIssue[];
}

export interface LinterConfig {
  recipesPath: string;
  coursesPath: string;
  cuisinesPath: string;
  ingredientsPath: string;
  equipmentPath: string;
  requiredFields: string[];
  optionalFields: string[];
}
