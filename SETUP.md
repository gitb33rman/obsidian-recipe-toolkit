# Setup Guide for Obsidian Recipe Toolkit

This guide will help you set up the Obsidian Recipe Toolkit for your vault.

## Step 1: Prepare Your Obsidian Vault

Create the following folder structure in your Obsidian vault:

```
YourVault/
└── Cooking/                    (or any name you prefer)
    ├── Recipes/               (your recipe markdown files)
    ├── Course/                (course type reference files)
    ├── Cuisine/               (cuisine reference files)
    ├── Ingredient/            (ingredient reference files)
    └── Equipment/             (equipment reference files)
```

### Creating Reference Files

The tool validates that links in your recipes point to actual files. Create markdown files for each:

**Course/** - One file per course type:
- `Mains.md`
- `Desserts.md`
- `Appetizers.md`
- `Salads.md`
- `Soups.md`
- etc.

**Cuisine/** - One file per cuisine:
- `Italian.md`
- `Thai.md`
- `Indian.md`
- `Japanese.md`
- `Mexican.md`
- etc.

**Ingredient/** - One file per ingredient you use:
- `Chicken.md`
- `Pasta.md`
- `Tomato.md`
- etc.

**Equipment/** - One file per equipment type:
- `Oven.md`
- `Pressure cooker.md`
- `Blender.md`
- etc.

These files can be empty or contain notes about each item. The tool only checks that they exist.

## Step 2: Configure the Toolkit

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` and set your vault path:
```bash
# Replace with your actual path
OBSIDIAN_VAULT_PATH=/Users/yourname/Documents/MyVault/Cooking
```

**Windows users:** Use forward slashes or escaped backslashes:
```bash
OBSIDIAN_VAULT_PATH=C:/Users/yourname/Documents/MyVault/Cooking
# OR
OBSIDIAN_VAULT_PATH=C:\\Users\\yourname\\Documents\\MyVault\\Cooking
```

## Step 3: Test the Setup

Run the linter to see if it can find your vault:

```bash
npm run dev
```

If the paths are correct, you should see:
```
🍳 Obsidian Recipe Linter

Loading reference data...
  - X courses
  - X cuisines
  - X ingredients
  - X equipment

Scanning recipe files...
Found X recipe files
```

If you see an error like "Error: Recipes path not found", double-check your `.env` file.

## Step 4: Create Your First Recipe

Create a recipe file in your `Recipes/` folder following this format:

```markdown
---
creation_date: "[[2024-01-15]]"
tags:
  - Cooking
life_area:
  - "[[Cooking]]"
url: https://example.com/recipe
course:
  - "[[Mains]]"
cuisine:
  - "[[Italian]]"
equipment:
  - "[[Oven]]"
ingredients:
  - "[[Pasta]]"
  - "[[Tomato]]"
prep_time: 15
cook_time: 30
servings: 4
vegetarian: false
favorite: true
tried: true
---

# Pasta with Tomato Sauce

## Shopping List
- 400g pasta
- 800g canned tomatoes
- 2 cloves garlic
- Fresh basil
- Olive oil
- Salt and pepper

## Instructions
1. Bring a large pot of salted water to boil
2. Cook pasta according to package directions
3. Meanwhile, sauté garlic in olive oil
4. Add tomatoes and simmer for 15 minutes
5. Season with salt, pepper, and basil
6. Toss pasta with sauce and serve
```

## Step 5: Explore Features

Once you have some recipes, try these features:

### Validate Your Recipes
```bash
npm run dev
```

### Auto-fix Common Issues
```bash
npm run dev -- --fix
```

### Explore Your Cuisine Journey
```bash
npm run dev -- --explore-cuisines
```

### Deep Dive into a Cuisine
```bash
npm run dev -- --explore-cuisine Italian
```

### Analyze Your Knowledge Gaps
```bash
npm run dev -- --analyze-gaps
```

## Troubleshooting

### "Recipes path not found"
- Check that your `.env` file exists
- Verify the path in `.env` is correct
- Make sure the path uses forward slashes or escaped backslashes on Windows

### "No recipe files found"
- Make sure your recipes are in the `Recipes/` folder
- Verify recipe files have `.md` extension

### Invalid link errors
- Create the missing reference files in Course/, Cuisine/, Ingredient/, or Equipment/
- Make sure the link names match the file names exactly (case-sensitive)

## Tips

1. **Start small**: Begin with a few recipes and expand gradually
2. **Use the --fix flag**: It will automatically fix many common issues
3. **Create reference files as you go**: When you add a new ingredient/cuisine/equipment, create the corresponding file
4. **Backups**: The tool creates `.backup` files before making changes - you can restore from these if needed
5. **Regular validation**: Run the linter periodically to catch issues early

## Need Help?

If you encounter issues:
1. Check this setup guide
2. Review the main [README.md](README.md)
