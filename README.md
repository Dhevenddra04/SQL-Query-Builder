# SQL Generator

A desktop tool for generating SQL scripts for MONOGRAPH and SCALE form requirements.

## ⚠️ Project Status: Archived

This tool was developed as a **personal productivity initiative** to reduce time spent on repetitive SQL script creation. Development is currently paused and the project is being archived for future reference.

### Background

- **Origin**: Built independently during an internal AI initiative, before the current wave of AI tooling became mainstream
- **Evolution**: The tool was enhanced once over time based on feedback from international team collaborations
- **Current state**: Archived and available for anyone who wishes to continue development or use as reference

### Important Notice

While this tool generates functional SQL scripts for form automation, **the output requires manual review and adjustment**. This was always intended as a **starting point** rather than a complete end-to-end automation solution. Users should expect to:
- Verify generated scripts against their specific requirements
- Make necessary modifications for edge cases
- Test thoroughly before production use

**Note:** Generated scripts were designed to match DBIncremental rules at the time of development (approximately mid-2025). As it has been close to a year since active development, the tool requires further development and validation if chosen to be continued.

---

## Quick Start

```bash
# Install dependencies
npm install

# Run the application
npm run start
```

## Features

- Generate SQL scripts for **MONOGRAPH** and **SCALE** forms
- Support for table creation with:
  - `DOC_SUBTIPO`, `DOC_FORMULARIO`, `DOC_ATRIBUTO`, `DOC_DICCIO`, `DOC_ITEM`
  - `FORM_HC_ESCALA`, `FORM_HC_RES_ESCALA`, `DOC_MOBX`, `DOC_GRID_ANAL` (SCALE only)
- **Import JSP**: Parse existing JSP files to auto-populate form fields
- Dashboard for managing saved scripts
- Auto-save form state to prevent data loss

## JSP Import

The tool can parse JSP files with the following structure:

```jsp
<input type="hidden" name="_tablaForm" value="doc_frm_SHORTNAME">

<header class="title">
    <hu:msg texto="Form Title"/>
</header>

<formulario:selectDiccionario name="FIELD_NAME" diccionario="DICT_CODE"/>
<formulario:selectDiccionarioMultiple name="FIELD_NAME" diccionario="DICT_CODE"/>
<hu-date data-id="DATE_FIELD"/>
<input type="text" name="TEXT_FIELD"/>
<input type="checkbox" name="CHECK_FIELD"/>
```

An example JSP file is available at `examples/sample_form.jsp`.

## Tech Stack

- Electron.js
- TailwindCSS
- Cheerio (JSP parsing)

## Documentation

- [Why This Was Made](docs/WHY_THIS_WAS_MADE.md) - Deep dive into the problem this tool solves, field type mappings, and what gets auto-generated
- [Technical Flow Documentation](docs/TECHNICAL_FLOW.md) - Detailed Mermaid diagrams showing architecture, data flow, and all SQL generation functions

## Scripts

| Command | Description |
|---------|-------------|
| `npm run start` | Run the application |
| `npm run dev` | Run with CSS watch mode |
| `npm run build` | Package as .exe installer |

## License

MIT