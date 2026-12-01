# Lucy

A clean, spacious, Notion-inspired theme designed for clear thinking in [Obsidian](https://obsidian.md), [Typora](https://typora.io), and [Zed](https://zed.dev).

<div align="center">
  <h3>Made by <a href="https://www.gabrielbacha.com/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_header">Gabriel Bacha</a> at <a href="https://mindfulapps.xyz/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_header">Mindful Apps</a></h3>
  <p>
    <a href="https://mindfulapps.xyz/lucy/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_header"><strong>Theme page</strong></a>
    &nbsp;·&nbsp;
    <a href="https://community.obsidian.md/themes/lucy"><strong>Obsidian Community</strong></a>
    &nbsp;·&nbsp;
    <a href="https://basestudio.dev/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_header"><strong>BaseStudio</strong></a>
    &nbsp;·&nbsp;
    <a href="https://mindfulapps.xyz/obsidian/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_header"><strong>More Obsidian plugins</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/gabrielbacha/Obsidian-Lucy/issues/new?template=feature_request.yml"><strong>Request a feature</strong></a>
  </p>
</div>

![Lucy Theme Showcase](Screenshot-1.png)
![Lucy Theme Showcase](Screenshot-2.png)
![Lucy Theme Showcase](Screenshot-3.png)

---

## ✨ Features

Lucy is designed to remove visual noise, leaving you with a calm, well-structured digital canvas that feels like Notion but runs locally.

### 🧘 Distraction-Free Workspace

- **Auto-Hiding Document Titles**: The note title container fades away to `0` opacity and smoothly transitions back only when focused (`:focus-within`), giving you a clean header line.
- **Low-Contrast Markdown Formatting**: Formatting markers (such as `#`, `**`, `*`, `~~`, `==`, `` ` ``) are styled in a semi-transparent, subtle color. They fade into the background, highlighting only the parsed text.

### 📐 Elegant Document Hierarchy

- **H1 Accent Lines**: Section headers (H1) feature top and bottom border accent lines that span the readable editor width for a structured, editorial feel.
- **Bordered H2 Headers**: H2 elements include a clean underline border to clearly demarcate secondary sections.
- **Refined Heading Palette**: Headings scale proportionally from H1 down to H6 with distinct color weights customized for both dark and light modes.

### 🎨 Notion-Inspired Colors

- **Light Mode**: Features a clean base with a premium royal purple/deep indigo accent (`rgb(65, 37, 131)`). Default callouts, info callouts, and todo checkboxes adapt this deep indigo hue.
- **Dark Mode**: Employs a soft, steel-blue palette with high contrast, light-blue headers for exceptional legibility during night writing.

### 🔗 Connected Blockquotes

- Consecutive blockquote paragraphs visually connect their left borders, preventing disjointed blocks and creating a cohesive container for quoted text.

### 📝 Refined Lists & Layout Spacing

- **3-Level Bullet Cycling**: Bullets dynamically cycle their shape depending on indentation depth (Level 1: filled disc, Level 2: hollow circle, Level 3: filled square), looping every 3 levels.
- **Optimal Spacing**: Generous line spacing and compact list items (`2px` vertical padding) strike the perfect balance between readability and density.
- **Empty Line Indicators**: Blank lines retain Obsidian's native editor height and display a subtle caret guide (`¬`) to indicate line breaks without disrupting cursor placement.

---

## 🚀 Obsidian Installation

> [!NOTE]
> Lucy requires Obsidian **v1.13.0** or higher.

### Option 1: Community Themes (Recommended)

1. Open **Settings** in Obsidian.
2. Navigate to **Appearance** → **Themes** → **Manage**.
3. Search for **Lucy**.
4. Click **Install and use**.

### Option 2: Manual Installation

1. Download `theme.css` and `manifest.json` from the latest release.
2. In Obsidian, go to **Settings** → **Appearance** → **Themes** and click the **Folder** icon to open your themes directory.
3. Create a folder named `Lucy`.
4. Copy `theme.css` and `manifest.json` into the `Lucy` folder.
5. In Obsidian, select **Lucy** from the themes dropdown.

---

## ✍️ Typora Installation

Lucy includes separate light and dark themes for Typora.

1. Download `lucy-typora.zip` from the latest release and extract it.
2. In Typora, open **Settings → Appearance → Open Theme Folder**.
3. Copy `lucy-light.css`, `lucy-dark.css`, and the `lucy` directory into the theme folder.
4. Restart Typora and select **Lucy Light** or **Lucy Dark** from the **Themes** menu.

See the [Typora package documentation](typora/README.md) for appearance pairing, customization tokens, compatibility details, and the visual test fixture.

---

## 💻 Zed Installation

Lucy includes a native light/dark theme family for Zed's application chrome, editor, syntax highlighting, terminal, diagnostics, and Git states.

1. Download `lucy-zed.zip` from the latest release and extract it.
2. Copy `lucy.json` into Zed's local themes directory at `~/.config/zed/themes` on macOS or Linux, or `%USERPROFILE%\AppData\Roaming\Zed\themes\` on Windows.
3. Reload Zed.
4. Open the theme selector with `cmd-k cmd-t` on macOS or `ctrl-k ctrl-t` on Linux and Windows, then select **Lucy Light** or **Lucy Dark**.

See the [Zed package documentation](zed/README.md) for automatic light/dark pairing, optional font settings, and the exact scope of the port.

---

## 🛠️ Development & Releases

If you're modifying or contributing to the theme:

1. Clone this repository into your vault's theme folder: `.obsidian/themes/Lucy`
2. Run your developer tools or editor of choice. All styling is configured directly in `theme.css`.
3. To draft and publish a new version:
   - Run `npm run prepare-release` to prepare the next patch version locally. This updates the package, manifest, supported-version map and theme header. Review and commit those files with the release assets. After public approval, `npm run release` creates and pushes the exact prepared version tag from a clean checkout; it does not bump the version.
   - For custom version bumps (minor or major), run `npm version minor` or `npm version major`.
   - The version script validates `manifest.json`, `versions.json`, and the single `theme.css` version header before replacing files. A failed replacement restores the original bytes. A stopped transaction retains a recovery journal; a separate edit requires review before recovery.
   - The GitHub Actions workflow builds both ZIP files, then creates or reuses a draft for the exact tag. It uploads all four assets and downloads them to check their SHA-256 checksums before publication. A failed upload leaves the release as a draft. Re-run the same tag to repair its draft assets. A complete public release is checked without changes; an incomplete public release requires a separate repair decision.

Run `node --test tests/*.test.mjs` to test these failure paths with generated files and a local fake release service. This command does not create tags, push, or publish a release.

---

## 💬 Feedback & Support

If you encounter any issues, have feature requests, or want to contribute improvements, please open an issue on the [GitHub repository](https://github.com/gabrielbacha/Obsidian-Lucy/issues).

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## More Obsidian tools by Gabriel Bacha

- **[Better Search](https://mindfulapps.xyz/better-search/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — VS Code-style typo-tolerant fuzzy search with grouped matches and live preview.
- **[Bases Visuals](https://mindfulapps.xyz/bases-visuals/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Notion-style pill colors, conditional formatting, and reusable layouts for Obsidian Bases.
- **[Folder Toolkit](https://mindfulapps.xyz/folder-toolkit/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Folder and note colors, cascading subtree borders, hiding, and temporary Focus Mode.
- **[Prose Toolkit](https://mindfulapps.xyz/prose-toolkit/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Sentence-level navigation, formatting, and Markdown highlight extraction.
- **[Section Variants](https://mindfulapps.xyz/section-variants/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Switch and compare parallel versions of Markdown sections inside one note.
- **[Run in Background](https://mindfulapps.xyz/run-in-background/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Keep desktop Obsidian vaults in the background or system tray so Sync continues.
- **[Trash Explorer for Sync](https://mindfulapps.xyz/trash-explorer-for-sync/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Search, filter, preview, and restore files deleted through Obsidian Sync.
- **[BaseStudio](https://basestudio.dev/?utm_source=obsidian_community&utm_medium=referral&utm_campaign=obsidian_assets&utm_content=lucy_readme_crosslink)** — Local database app (tables, boards, calendars, timelines, CLI & MCP) built on Obsidian Bases and plain Markdown.

---

<div align="center">
  <h3>Made by <a href="https://www.gabrielbacha.com/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_footer">Gabriel Bacha</a> at <a href="https://mindfulapps.xyz/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_footer">Mindful Apps</a></h3>
  <p>
    <a href="https://mindfulapps.xyz/lucy/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_footer"><strong>Theme page</strong></a>
    &nbsp;·&nbsp;
    <a href="https://community.obsidian.md/themes/lucy"><strong>Obsidian Community</strong></a>
    &nbsp;·&nbsp;
    <a href="https://basestudio.dev/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_footer"><strong>BaseStudio</strong></a>
    &nbsp;·&nbsp;
    <a href="https://mindfulapps.xyz/obsidian/?utm_source=obsidian_community&amp;utm_medium=referral&amp;utm_campaign=obsidian_assets&amp;utm_content=lucy_theme_readme_footer"><strong>More Obsidian plugins</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/gabrielbacha/Obsidian-Lucy/issues/new?template=feature_request.yml"><strong>Request a feature</strong></a>
  </p>
</div>
