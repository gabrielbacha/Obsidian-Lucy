# Contributing

Thanks for helping improve the Lucy theme for Obsidian, Typora, and Zed.

## Development setup

Requirements:

- Node.js 22 or newer (for release scripts)
- Obsidian, Typora, or Zed to preview styling changes in light and dark modes

## Making changes

- Keep typography, spacing, and contrast consistent across light and dark modes.
- Test changes across headings (H1–H6), callouts, lists, tables, code blocks, and checkboxes in Obsidian Reading View and Live Preview.
- When updating shared colors or typography, check whether the Typora and Zed editions should stay aligned.
- Run `git diff --check` before opening a pull request.

## Releases

Use `npm run prepare-release` and `npm run release` to prepare and publish versioned theme releases.
