# Why This Tool Was Made

> **Purpose:** Context document for AI assistants or developers to understand the problem this tool solves  
> **Author:** Dhevenddra  
> **Last Updated:** May 2026

---

## The Problem

When creating new clinical forms in the hospital information system, developers must write **repetitive SQL INSERT statements** across multiple database tables. A single form with 10 fields requires approximately **50-80 individual SQL statements**, with many values being:

1. **Copied verbatim** from field to field (e.g., `shortName`, `ES_ESTANDAR = 'S'`)
2. **Derived from the field type** (e.g., `VARCHAR2(50)` for dropdowns, `DATE` for date fields)
3. **Cross-referenced** between tables (e.g., dictionary codes must match between `DOC_ATRIBUTO` and `DOC_DICCIO`)

### Before This Tool

For a form called `FORIVE` with 8 fields, a developer would manually:

```sql
-- Create table with 8 columns (type each column definition)
-- Add primary key constraint
-- Add foreign key constraint  
-- Write 9 COMMENT statements (table + 8 columns)
-- Write 1 DOC_SUBTIPO insert (34 columns to fill)
-- Write 1 DOC_FORMULARIO insert (19 columns)
-- Write 1 DOC_PLANTILLA insert (10 columns)
-- Write 9 DOC_ATRIBUTO inserts (31 columns each, field-type-specific values)
-- For each dropdown/multiselect: 1 DOC_DICCIO + N DOC_ITEM inserts
-- For SCALE forms: Additional 5-6 table inserts per field
```

**Time spent:** 30-60 minutes per form, highly error-prone  
**Common mistakes:**
- Typos in repeated `shortName` values
- Mismatched dictionary codes
- Wrong `tipo_campo` for field type
- Forgetting to add items for dropdowns
- Copy-paste errors leaving old values

---

## What Gets Replicated Automatically

### 1. Table Creation (`CREATE TABLE DOC_FRM_{shortName}`)

| What's Generated | Source |
|------------------|--------|
| Table name | `DOC_FRM_` + shortName |
| `INFORME NUMBER(10)` column | Always added (primary key) |
| Column data types | Derived from field type (see mapping below) |
| Primary key constraint | `PK_DOC_FRM_{shortName}` |
| Foreign key constraint | References `DOC_HISTO_REG(VERSION)` |
| Table comment | User's description |
| Column comments | User's field comments |

**Field Type → SQL Data Type Mapping:**

| Field Type | SQL Data Type | Reasoning |
|------------|---------------|-----------|
| `dropdown` | `VARCHAR2(50)` | Stores selected code |
| `multiselect` | `VARCHAR2(50)` | Stores selected codes |
| `checkbox` | `VARCHAR2(2)` | Stores 'S'/'N' or similar |
| `text` | `VARCHAR2(2000)` | Free text entry |
| `date` | `DATE` | Date values |

---

### 2. DOC_SUBTIPO (Form Registration)

34 columns, most are **static defaults**:

| Column | Value | Notes |
|--------|-------|-------|
| `CODIGO` | `{shortName}` | User input |
| `TIPO` | `MEDMON` or `ESCALA` | Based on form type selection |
| `BLOQUE` | `M1` or `G1` | M1 for MONOGRAPH, G1 for SCALE |
| `DESCRIPCION` | User input | Form description |
| `PLANTILLA` | `{shortName}` | Same as CODIGO |
| `FORMULARIO` | `{shortName}` | Same as CODIGO |
| `PRIMERO` | `'S'` | Static |
| `UNICO` | `'N'` | Static |
| `BLQFORM` | `'S'` | Static |
| `LATENCIA` | `0` | Static |
| `ESPECIALIDAD` | Subquery or user value | Default: `(SELECT valor FROM parametro WHERE codigo = 'ESPECOBS')` |
| `ES_ESTANDAR` | `'S'` | Static |
| ... | ... | 20+ more static columns |

**Pain Point Solved:** Developer no longer needs to remember 34 column names and their default values.

---

### 3. DOC_FORMULARIO (Form Definition)

19 columns, almost entirely static:

| Column | Value |
|--------|-------|
| `CODIGO` | `{shortName}` |
| `TABLA` | `DOC_FRM_{shortName}` |
| `ATRIBUTOS` | `253` (static) |
| `ES_ESTANDAR` | `'S'` |
| `ES_DINAMICO` | `'N'` |
| ... | All NULLs or static values |

---

### 4. DOC_ATRIBUTO (Field Definitions) ⚠️ **Most Complex**

This is where **field type matters most**. Each field generates one INSERT with 31 columns, where several values change based on type:

| Column | dropdown | multiselect | checkbox | text | date |
|--------|----------|-------------|----------|------|------|
| `TIPO_CAMPO` | `'ddlb'` | `'ddlb'` | `'cbox'` | `'edit'` | `'edit'` |
| `TIPO_DATO` | `'texto'` | `'texto'` | `'texto'` | `'texto'` | `'fecha'` |
| `DICCIONARIO` | `'{code}'` | `'{code}'` | `NULL` | `NULL` | `NULL` |

**Dictionary Code Generation:**
```
DICCIONARIO = '{shortName}_{fieldName}'.substring(0, 15)
```
Example: Form `FORIVE`, field `ESTADO_CIVIL` → Dictionary code: `FORIVE_ESTADO_C`

**Static columns (same for all field types):**
- `REQUERIDO = 'N'`
- `ACTIVO = 'S'`
- `TIENE_VALOR = 'SI'`
- `CARGA_INICIAL = 'NO'`
- `ALMACENABLE = 'S'`
- `CARGARDEFECTO = 'S'`
- `ES_ESTANDAR = 'S'`

---

### 5. DOC_DICCIO + DOC_ITEM (Dictionaries)

**Only generated for `dropdown` and `multiselect` fields.**

#### DOC_DICCIO (Dictionary Header)
| Column | dropdown | multiselect |
|--------|----------|-------------|
| `CODIGO` | `{shortName}_{field}` (max 15 chars) | Same |
| `DESCRIPCION` | Field comment | Same |
| `DESPLEGABLE` | `'S'` | `'N'` |
| `TIPO` | `'ITEMS'` | `'ITEMS'` |
| `ES_ESTANDAR` | `'S'` | `'S'` |

#### DOC_ITEM (Dictionary Values)
For each value the user enters:
```sql
INSERT INTO DOC_ITEM (CODIGO, DICCIONARIO, VALOR, ORDEN, ES_ESTANDAR, ACTIVO)
VALUES ('{index}', '{dictCode}', '{value}', {order}, 'S', 'S');
```

**Example:** Field with 3 dropdown values generates 1 DOC_DICCIO + 3 DOC_ITEM inserts.

---

### 6. SCALE-Specific Tables

These are **only generated when form type is SCALE**:

#### FORM_HC_ESCALA
```sql
INSERT INTO FORM_HC_ESCALA(codigo, titulo, generica, es_estandar) 
VALUES ('{shortName}', '{titulo}', 'S', 'S');
```

#### FORM_HC_RES_ESCALA
```sql
INSERT INTO FORM_HC_RES_ESCALA(codigo, mobx, leyenda, orden) 
VALUES ('{shortName}', '{mobx}', '{leyenda}', 1);
```

#### FORM_HC_ESCALA_ESPECIALIDAD
```sql
INSERT INTO FORM_HC_ESCALA_ESPECIALIDAD(escala, especialidad, es_estandar) 
VALUES ('{shortName}', 'GEN', 'S');
```

#### DOC_MOBX (One per field)

| Column | dropdown/multiselect | Other types |
|--------|---------------------|-------------|
| `TIPODATO` | Subquery for `'DICCIONARIO'` | Subquery for `'CADENA'` |

```sql
INSERT INTO DOC_MOBX (OBX, DESCR_CORTA, DESCR_LARGA, TIPODATO, ...)
VALUES (S_DOC_MOBX.NEXTVAL, '{fieldName}', '{fieldComment}', 
        (SELECT MAX(CODIGO) FROM DOC_TIPODATO WHERE UPPER(DESCRIPCION) = 'DICCIONARIO'), ...);
```

#### DOC_ATRIBUTO_OBX (One per field)
Links form attributes to OBX codes:
```sql
INSERT INTO DOC_ATRIBUTO_OBX(FORMULARIO, ATRIBUTO, COD_EST_OBX, TIPO_OBX, OBX_OBLIGATORIA) 
VALUES ('{shortName}', '{fieldName}', '{fieldName}', 1, 'S');
```

#### DOC_GRID_ANAL (Optional - Grid Analysis)
Only when checkbox is selected:
```sql
INSERT INTO DOC_GRID_ANAL (GRID_ANAL, DESCRIPCION, OPC_RANGO, OPC_UDS, OPC_HORA, CODIGO_ESTANDAR)
VALUES (S_DOC_GRID_ANAL.NEXTVAL, 'Rejilla Escala Valoracion {shortName}', 'S', 'S', 'S', '{shortName}');

INSERT INTO DOC_GRID_ESP (GRID_ANAL, ESPECIALIDAD)
SELECT GRID_ANAL, 'GEN' FROM DOC_GRID_ANAL WHERE DESCRIPCION = '...';

INSERT INTO DOC_GRID_OBX (GRID_ANAL, OBX, ORDEN)
SELECT (...), A.OBX, '0' FROM DOC_MOBX A, DOC_ATRIBUTO_OBX B WHERE ...;
```

---

## Field Type Impact Summary

| Table | dropdown | multiselect | checkbox | text | date |
|-------|----------|-------------|----------|------|------|
| CREATE TABLE | VARCHAR2(50) | VARCHAR2(50) | VARCHAR2(2) | VARCHAR2(2000) | DATE |
| DOC_ATRIBUTO.TIPO_CAMPO | ddlb | ddlb | cbox | edit | edit |
| DOC_ATRIBUTO.TIPO_DATO | texto | texto | texto | texto | fecha |
| DOC_ATRIBUTO.DICCIONARIO | ✅ Code | ✅ Code | ❌ NULL | ❌ NULL | ❌ NULL |
| DOC_DICCIO | ✅ Generated | ✅ Generated | ❌ Skip | ❌ Skip | ❌ Skip |
| DOC_DICCIO.DESPLEGABLE | S | N | - | - | - |
| DOC_ITEM | ✅ Per value | ✅ Per value | ❌ Skip | ❌ Skip | ❌ Skip |
| DOC_MOBX.TIPODATO | DICCIONARIO | DICCIONARIO | CADENA | CADENA | CADENA |

---

## What Still Requires Manual Intervention

> **Note:** Many of these attributes depend on the PRD (Product Requirements Document) provided at the time of RFC (Request for Change). When in doubt, consult the Spain team — particularly **Fuen and team** who have always been helpful with DB-side clarifications.

### 1. **Especialidad Values**
The tool defaults to a subquery, but specific specialty codes may be needed per PRD requirements.

### 2. **Dictionary Values**
When importing JSP, dictionary values are not extracted (they come from the database). User must manually enter dropdown options as specified in the PRD.

### 3. **Field Order (`ORDEN`)**
The tool doesn't generate `ORDEN` values for `DOC_ATRIBUTO`. Adjust based on PRD field ordering requirements.

### 4. **Validation Rules**
`VALIDACION`, `MENSAJE`, `MAXIMO`, `MINIMO` columns in `DOC_ATRIBUTO` are left NULL. These must be configured per PRD validation specifications — consult Spain team if validation logic is unclear.

### 5. **Required Fields (`REQUERIDO`)**
All fields default to `REQUERIDO = 'N'`. Must be changed to `'S'` for mandatory fields as defined in the PRD.

### 6. **Sequence Values**
`S_DOC_MOBX.NEXTVAL` and `S_DOC_GRID_ANAL.NEXTVAL` assume sequences exist. Verify with Spain team if sequences are environment-specific.

### 7. **Cross-Environment Differences**
DBIncremental rules may vary between environments. Generated scripts matched rules at time of development (mid-2025). Validate against current DBIncremental standards before deployment.

### 8. **Other DOC_ATRIBUTO Fields**
The following columns are set to defaults and may need PRD-based adjustments:
- `LONGITUD` — Field length restrictions
- `MASCARA` — Input masks
- `DEFECTO` — Default values
- `FILTRO_DICC` — Dictionary filters
- `GRUPO` — Field grouping
- `T_CAMPO` — Field template
- `PUNTERO` — Pointer references
- `TIPO_ANOTACION` — Annotation types

### 9. **Edge Cases**
- Field names > 25 characters (truncated)
- Special characters in values (single quotes are escaped, but others may cause issues)
- Unicode/Spanish characters in leyenda — verify encoding with Spain team

---

## Time Savings Estimate

| Form Complexity | Manual Time | With Tool | Savings |
|-----------------|-------------|-----------|---------|
| 5 fields, MONOGRAPH | 15-20 min | 2-3 min | ~85% |
| 10 fields, MONOGRAPH | 30-40 min | 3-5 min | ~88% |
| 10 fields, SCALE | 45-60 min | 5-7 min | ~88% |
| 15 fields, SCALE + Grid | 60-90 min | 7-10 min | ~88% |

**Additional benefits:**
- Consistent formatting
- No typos in repeated values
- Correct type mappings guaranteed
- Cross-table references always match

---

## Example: What 1 Dropdown Field Generates

For a SCALE form `FORIVE` with one dropdown field `NIVEL_DOLOR` (Pain Level) with values "Leve", "Moderado", "Severo":

```sql
-- In CREATE TABLE
NIVEL_DOLOR VARCHAR2(50),

-- COMMENT
COMMENT ON COLUMN DOC_FRM_FORIVE.NIVEL_DOLOR IS 'Pain Level';

-- DOC_ATRIBUTO
INSERT INTO DOC_ATRIBUTO (CODIGO, COLUMNA, FORMULARIO, DESCRIPCION, REQUERIDO, ACTIVO, 
    TIPO_CAMPO, TIPO_DATO, DICCIONARIO, ..., ES_ESTANDAR)
VALUES ('NIVEL_DOLOR', 'NIVEL_DOLOR', 'FORIVE', 'Pain Level', 'N', 'S', 
    'ddlb', 'texto', 'FORIVE_NIVEL_D', ..., 'S');

-- DOC_DICCIO
INSERT INTO DOC_DICCIO (CODIGO, DESCRIPCION, ESPECIALIDAD, TIPOCONEXION, DESPLEGABLE, 
    ORDEN, ACTIVO, TIPO, ES_ESTANDAR)
VALUES ('FORIVE_NIVEL_D', 'Pain Level', (SELECT CODIGO FROM DOC_ESPECIALIDAD 
    WHERE CODIGO_ESTANDAR='GEN'), 'L', 'S', 'C', 'S', 'ITEMS', 'S');

-- DOC_ITEM (3 inserts)
INSERT INTO DOC_ITEM (CODIGO, DICCIONARIO, VALOR, ORDEN, ES_ESTANDAR, ACTIVO)
VALUES ('0', 'FORIVE_NIVEL_D', 'Leve', 1, 'S', 'S');
INSERT INTO DOC_ITEM (CODIGO, DICCIONARIO, VALOR, ORDEN, ES_ESTANDAR, ACTIVO)
VALUES ('1', 'FORIVE_NIVEL_D', 'Moderado', 2, 'S', 'S');
INSERT INTO DOC_ITEM (CODIGO, DICCIONARIO, VALOR, ORDEN, ES_ESTANDAR, ACTIVO)
VALUES ('2', 'FORIVE_NIVEL_D', 'Severo', 3, 'S', 'S');

-- DOC_MOBX (SCALE only)
INSERT INTO DOC_MOBX (OBX, DESCR_CORTA, DESCR_LARGA, TIPODATO, GRAFICA, CONTEXTO, 
    REPRESENTA_VALOR, PERMITE_COMENT, NORM_EXT, DICC_EXT, FORM_VAL_EDIT, CODIGO_ESTANDAR)
VALUES (S_DOC_MOBX.NEXTVAL, 'NIVEL_DOLOR', 'Pain Level', 
    (SELECT MAX(CODIGO) FROM DOC_TIPODATO WHERE UPPER(DESCRIPCION) = 'DICCIONARIO'), 
    'N', 'N', 'DESC_LARGA_VALOR', 'N', 'N', 'N', 'N', 'NIVEL_DOLOR');

-- DOC_ATRIBUTO_OBX (SCALE only)
INSERT INTO DOC_ATRIBUTO_OBX(FORMULARIO, ATRIBUTO, COD_EST_OBX, TIPO_OBX, OBX_OBLIGATORIA) 
VALUES ('FORIVE', 'NIVEL_DOLOR', 'NIVEL_DOLOR', 1, 'S');
```

**That's 9 SQL statements for ONE dropdown field.** For 10 fields, that's potentially 90+ statements generated automatically.

---

## Conclusion

This tool exists because:
1. **Repetition is error-prone** - Same values typed dozens of times
2. **Type mappings are complex** - Different values for `ddlb` vs `cbox` vs `edit`
3. **Cross-table consistency is critical** - Dictionary codes must match exactly
4. **Time is valuable** - 30-60 minutes reduced to 5-10 minutes

The tool is a **starting point**, not a complete solution. Generated scripts should always be reviewed and tested before execution.

