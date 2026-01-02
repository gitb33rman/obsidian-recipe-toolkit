# Obsidian Recipe Toolkit

A comprehensive CLI toolkit for managing and exploring your recipe collection in Obsidian. Validate recipe metadata, improve data quality, track your culinary journey across different cuisines, and identify knowledge gaps in your cooking skills.

Perfect for food enthusiasts who want to organize their digital recipe collection and systematically improve their cooking knowledge.

## Features

### Validation & Quality
- Validates recipe frontmatter against a standardized format
- Checks for missing or empty required fields
- Validates field types (numbers, booleans, arrays)
- Verifies links to courses, cuisines, ingredients, and equipment
- Detects legacy and incorrect field names
- Auto-fix for common issues

### Cuisine Explorer & Learning Tracker
- **Track your culinary journey** across different cuisines
- **Identify knowledge gaps** with foundation recipe coverage analysis
- **Get personalized suggestions** for next recipes to try based on your skill level
- **Monitor diversity** with breadth (cuisines explored) and depth (mastery level) metrics
- **Discover missing ingredients** and course categories for each cuisine
- Built-in foundation recipes database for 11 major world cuisines

### Automation
- Smart inference for missing fields from recipe content
- Bulk cleanup of duplicate metadata
- Color-coded terminal output

## Prerequisites

- Node.js 16+ installed
- An Obsidian vault with recipe notes
- Basic folder structure in your vault for recipes, courses, cuisines, ingredients, and equipment

## Installation

1. Clone this repository:
```bash
git clone https://github.com/yourusername/obsidian-recipe-toolkit.git
cd obsidian-recipe-toolkit
```

2. Install dependencies:
```bash
npm install
```

3. Configure your vault paths by creating a `.env` file:
```bash
cp .env.example .env
# Edit .env with your Obsidian vault path
```

4. Build the project:
```bash
npm run build
```

## Usage

### Lint recipes (validation only)

```bash
npm run dev
# or
npm start
```

### Auto-fix obvious issues

```bash
npm run dev -- --fix
```

### Smart inference for missing fields

```bash
npm run dev -- --infer
```

This will automatically fill missing mandatory fields using smart inference:
- Only processes recipes that have actual content (shopping lists & instructions)
- Skips empty recipe templates
- Extracts `creation_date` from body text (e.g., "Created On: April 12, 2023") or sets to today's date
- Extracts `url` from body text (e.g., "Link: https://...")
- Attempts to extract `prep_time`, `cook_time`, and `servings` from recipe content
- Extracts boolean fields (`vegetarian`, `favorite`, `tried`) from body text
- Creates backups before modifying files

### Clean duplicate metadata from recipe bodies

```bash
npm run dev -- --clean
```

This removes duplicate metadata from recipe body text that's already in the frontmatter:
- Removes duplicate fields like "Link:", "Created On:", "prep_time:", "cook_time:", etc.
- Keeps recipes clean with metadata only in frontmatter
- Creates backups before modifying files

### Report recipes with empty sections

```bash
npm run dev -- --report-empty
```

Generates a report of recipes with empty shopping lists or instructions (default).

You can specify which fields/sections to check:
```bash
npm run dev -- --report-empty shopping_list,instructions,ingredients,equipment
```

Available options:
- **Sections**: `shopping_list`, `instructions`
- **Fields**: `course`, `cuisine`, `ingredients`, `equipment`, `prep_time`, `cook_time`, `servings`, `url`, `vegetarian`, `favorite`, `tried`

### Explore your cuisine journey

#### Overview of all cuisines
```bash
npm run dev -- --explore-cuisines
```

This provides a high-level view of your culinary exploration:
- **Breadth score**: Percentage of cuisines you've explored
- **Depth score**: Average foundation coverage of your top 3 cuisines
- **Top cuisines**: Ranked by number of recipes
- **Unexplored cuisines**: With suggested starter recipes
- **Cuisines to deepen**: Where you have recipes but low foundation coverage

#### Deep dive into a specific cuisine
```bash
npm run dev -- --explore-cuisine Italian
```

Detailed analysis including:
- **Foundation coverage**: Percentage of essential recipes you've covered
- **Missing recipes**: Organized by category (pasta, mains, desserts, etc.) with difficulty and importance ratings
- **Missing ingredients**: Key ingredients you haven't used yet
- **Missing course categories**: Types of dishes you haven't tried
- **Personalized suggestions**: Top 5 recipes you should try next, prioritized by:
  - Your current skill level (based on recipes you've tried)
  - Recipe importance for the cuisine
  - Techniques it will teach you
- **Skill level**: Estimated difficulty rating based on tried recipes

Available cuisines: Italian, Thai, Indian, Japanese, Mexican, Chinese, Korean, Greek, Vietnamese, Persian, South American

### Analyze your culinary gaps

```bash
npm run dev -- --analyze-gaps
```

Performs a comprehensive analysis of your cooking skills and knowledge gaps:

**Technique Gaps**:
- Lists cooking techniques you haven't practiced yet
- Shows which cuisines use each technique
- Suggests specific recipes to learn each technique
- Displays techniques you've already mastered

**Ingredient Blind Spots**:
- Identifies key ingredients from your cuisines that you've never used
- Shows "gateway recipes" that introduce new ingredients gradually
- Highlights which ingredients introduce the fewest other new ingredients (easier learning)

**Ingredient Usage**:
- Your most-used ingredients ranked by frequency
- Shows how many cuisines you've used each ingredient in
- Helps identify if you're overrelying on certain ingredients

**Difficulty Plateau Detection**:
- Analyzes your recent recipe difficulty progression
- Detects if you're stuck in a comfort zone
- Suggests when to challenge yourself with harder recipes

**Course Distribution**:
- Shows balance across different meal types (mains, desserts, sides, etc.)
- Identifies underrepresented categories
- Helps ensure well-rounded cooking skills

### Combine multiple operations

```bash
npm run dev -- --fix --infer --clean
```

## Recipe Format

Your recipes should follow this frontmatter structure:

```yaml
---
creation_date: "[[2024-01-06]]"
tags:
  - Cooking
life_area:
  - "[[Cooking]]"
url: https://example.com/recipe
course:
  - "[[Mains]]"
  - "[[Salads]]"
cuisine:
  - "[[Italian]]"
  - "[[Asian]]"
equipment:
  - "[[Pressure cooker]]"
  - "[[Oven]]"
ingredients:
  - "[[Chicken]]"
  - "[[Pasta]]"
prep_time: 20
cook_time: 30
servings: 4
vegetarian: false
favorite: true
tried: true
---
```

## Field Specifications

### Required Fields

| Field | Type | Format | Description |
|-------|------|--------|-------------|
| `creation_date` | string | `"[[YYYY-MM-DD]]"` | Date the recipe was created |
| `tags` | array | Must include `Cooking` | Recipe tags |
| `life_area` | array | Must be `["[[Cooking]]"]` | Life area categorization |
| `course` | array | `["[[Course Name]]"]` | Course type(s) - must match files in Course folder |
| `cuisine` | array | `["[[Cuisine Name]]"]` | Cuisine type(s) - must match files in Cuisine folder |
| `prep_time` | number | Minutes | Preparation time in minutes |
| `cook_time` | number | Minutes | Cooking time in minutes |
| `servings` | number | Count | Number of servings |

### Optional Fields

| Field | Type | Format | Description |
|-------|------|--------|-------------|
| `url` | string | URL | Source recipe URL |
| `equipment` | array | `["[[Equipment Name]]"]` | Required equipment - must match files in Equipment folder |
| `ingredients` | array | `["[[Ingredient Name]]"]` | Main ingredients - must match files in Ingredient folder |
| `vegetarian` | boolean | `true`/`false` | Whether recipe is vegetarian |
| `favorite` | boolean | `true`/`false` | Marked as favorite |
| `tried` | boolean | `true`/`false` | Whether you've tried the recipe |

## Validation Rules

The linter checks for:

1. **Missing required fields** - All required fields must exist
2. **Empty required fields** - Required fields cannot be empty or null
3. **Invalid field types** - Time and servings must be numbers, not strings
4. **Invalid links** - Course, cuisine, ingredient, and equipment links must reference existing files
5. **Legacy field names** - Detects old field names like `date` (should be `creation_date`)
6. **Deprecated fields** - Flags fields like `dietry` that should be removed
7. **Spelling errors** - Detects `vegatarian` (should be `vegetarian`)
8. **Date format** - `creation_date` must be in `[[YYYY-MM-DD]]` format
9. **Required tags** - `tags` must include `Cooking`
10. **Life area format** - `life_area` must be exactly `["[[Cooking]]"]`

## Auto-Fix Capabilities

The `--fix` flag automatically corrects:

- Renames `date` → `creation_date`
- Renames `vegatarian` → `vegetarian`
- Renames uppercase fields to lowercase: `URL` → `url`, `Servings` → `servings`, `Favorite` → `favorite`
- Removes deprecated `dietry` field
- Converts string numbers to numbers (e.g., `"20"` → `20`)
- Converts string booleans to booleans (e.g., `"true"` → `true`)
- Reorders fields so the first 4 are always: `creation_date`, `tags`, `life_area`, `url`
- Creates backups before modifying files

## Configuration

Configure the tool by setting environment variables:

### Option 1: Environment Variables

Set the `OBSIDIAN_VAULT_PATH` to your Obsidian vault's cooking folder:

```bash
# Windows (PowerShell)
$env:OBSIDIAN_VAULT_PATH="C:\Users\YourName\Documents\MyVault\Cooking"

# macOS/Linux
export OBSIDIAN_VAULT_PATH="/Users/yourname/Documents/MyVault/Cooking"
```

The tool will then look for these subfolders within your vault path:
- `Recipes/` - Your recipe markdown files
- `Course/` - Course type reference files (Mains, Desserts, etc.)
- `Cuisine/` - Cuisine reference files (Italian, Thai, etc.)
- `Ingredient/` - Ingredient reference files
- `Equipment/` - Equipment reference files

### Option 2: Individual Path Variables

For more control, set each path individually:

```bash
export RECIPES_PATH="/path/to/your/vault/Recipes"
export COURSES_PATH="/path/to/your/vault/Course"
export CUISINES_PATH="/path/to/your/vault/Cuisine"
export INGREDIENTS_PATH="/path/to/your/vault/Ingredient"
export EQUIPMENT_PATH="/path/to/your/vault/Equipment"
```

### Option 3: Create a `.env` File

Copy `.env.example` to `.env` and customize the paths:

```bash
cp .env.example .env
# Edit .env with your paths
```

## Output

The linter provides color-coded output:

- **Red (✗)** - Errors that must be fixed
- **Yellow (⚠)** - Warnings (non-critical issues)
- **Green (✓)** - Success message when all recipes are valid

### Example Output

```
🍳 Obsidian Recipe Linter

Loading reference data...
  - 9 courses
  - 12 cuisines
  - 34 ingredients
  - 10 equipment

Scanning recipe files...
Found 77 recipe files

Validation Results:
────────────────────────────────────────────────────────────────────────────────

Caesar salad.md
  ✗ [deprecated-field] Field 'dietry' should be removed (deprecated)
  ✗ [invalid-field-type] Field 'prep_time' should be a number (minutes), got string '20'
  ✗ [invalid-field-type] Field 'Servings' should be a number, got string '5'

────────────────────────────────────────────────────────────────────────────────

Summary:
  Total files checked: 77
  Files with issues: 3
  Errors: 8
  Warnings: 2
  Total issues: 10
```

## Project Structure

```
obsidian-recipe-toolkit/
├── src/
│   ├── cli.ts              # CLI interface and output formatting
│   ├── config.ts           # Configuration loader (env variables)
│   ├── parser.ts           # Markdown and frontmatter parsing
│   ├── validator.ts        # Validation rules and logic
│   ├── fixer.ts            # Auto-fix functionality
│   ├── inference.ts        # Smart field inference
│   ├── cleaner.ts          # Duplicate metadata cleaner
│   ├── reporter.ts         # Empty section reporter
│   ├── cuisine-analyzer.ts # Cuisine exploration and tracking
│   ├── gaps-analyzer.ts    # Knowledge gap analysis
│   └── types.ts            # TypeScript type definitions
├── reference-data/
│   └── cuisine-foundations.json  # Foundation recipes for 11 cuisines
├── dist/                   # Compiled JavaScript (generated)
├── .env.example           # Example environment configuration
├── package.json
├── tsconfig.json
└── README.md
```

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Run built version
npm start
```

## Acknowledgments

This project was created to improve the data quality of a digital recipe catalogue and provide insights into culinary knowledge gaps. It was also a way for me to see the power of AI. Every line of code was generated by Claude Code.

## License

MIT
