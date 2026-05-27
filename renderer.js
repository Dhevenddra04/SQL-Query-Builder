const fs = require('fs');
const path = require('path');
const { shell } = require('electron');
const cheerio = require("cheerio");
const { ipcRenderer } = require('electron');

const reqTypeEl = document.getElementById('reqType');
const shortNameEl = document.getElementById('shortName');
const tipoEl = document.getElementById('tipo');
const descripcionEl = document.getElementById('descripcion');
const especialidadEl = document.getElementById('especialidad');
const columnsListEl = document.getElementById('columnsList');
const generateSqlBtn = document.getElementById('generateSql');
const saveSqlBtn = document.getElementById('saveSql');
const sqlPreviewEl = document.getElementById('sqlPreview');
const tituloEl = document.getElementById('titulo');
const mobxEl = document.getElementById('mobx');
const leyendaEl = document.getElementById('leyenda');
const includeGridEl = document.getElementById('includeGridAnalysis');
const scaleFields = document.getElementById('scaleFields');
const toggleDashboardBtn = document.getElementById('toggleDashboard');
const generatorSection = document.getElementById('generatorSection');
const dashboardSection = document.getElementById('dashboard');
const scriptList = document.getElementById('scriptList');
const dashboardDir = path.join(__dirname, 'scripts', 'generated');
const importJspBtn = document.getElementById('importJsp');
const IGNORED_HIDDEN_NAMES = [
    '_mode','numerohc','_tablaForm','_accion','_HAYCAMBIOS','_CERRAR',
    '_resize','INFORME','speciality','ultimas','codGrid', 'listaUltimosRegistros', 'leyenda', '<%=CONSTANTESFORMULARIO.POSINFORMEARRAY%>'
];


function parseJspContent(jspText) {
    const $ = cheerio.load(jspText, { xmlMode: false, decodeEntities: false });

    const result = {
        shortName: null,
        tableName: null,
        titulo: null,
        descripcion: null,
        leyenda: null,
        hasGridAnalysis: false,
        fields: []
    };

    const IGNORED_IDS = ['listaUltimosRegistros', 'leyenda'];

    const tablaForm = $("input[name='_tablaForm']").attr("value");
    if (tablaForm) {
        const m = tablaForm.match(/doc_frm_(.+)/i);
        if (m) result.shortName = m[1].toUpperCase();
    }

    const headerTitle = $("header.title hu\\:msg").attr("texto");
    if (headerTitle) {
        result.titulo = headerTitle;
        result.descripcion = headerTitle;
    }

    result.hasGridAnalysis = $("#btnAnalisisRejilla").length > 0;

    const leyendaSpan = $("span#leyenda");
    if (leyendaSpan.length > 0) {
        const leyendaLines = [];

        leyendaSpan.find('b').each((i, boldEl) => {
            const $bold = $(boldEl);

            const rangeText = $bold.find("hu\\:msg").attr("texto") || $bold.text();
            const range = rangeText.replace(':', '').trim();

            let description = '';
            let nextNode = boldEl.nextSibling;

            while (nextNode) {
                if (nextNode.type === 'tag' && nextNode.name === 'hu:msg') {
                    description = $(nextNode).attr("texto") || '';
                    break;
                } else if (nextNode.type === 'tag' && nextNode.name === 'br') {
                    break;
                }
                nextNode = nextNode.nextSibling;
            }

            if (range && description) {
                const isLast = (i === leyendaSpan.find('b').length - 1);
                const ending = isLast ? '.' : ';<br>';
                leyendaLines.push(`<strong>${range}</strong> : ${description.trim()}${ending}`);
            }
        });

        result.leyenda = leyendaLines.join('\n');
    }

    const labelMap = {};
    $("label").each((i, el) => {
        const forAttr = $(el).attr("for");
        if (forAttr) {
            const msg = $(el).find("hu\\:msg").attr("texto") || $(el).text().trim();
            labelMap[forAttr.toUpperCase()] = msg;
        }
    });

    function pushField(obj) {
        obj.name = obj.name.toUpperCase();
        obj.comment = obj.comment || labelMap[obj.name] || obj.name;
        result.fields.push(obj);
    }

    $("formulario\\:selectDiccionario").each((i, el) => {
        const name = $(el).attr("name");
        const dicc = $(el).attr("diccionario");
        if (name) pushField({ name, type: "dropdown", diccionario: dicc });
    });

    $("formulario\\:selectDiccionarioMultiple").each((i, el) => {
        const name = $(el).attr("name");
        const dicc = $(el).attr("diccionario");
        if (name) pushField({ name, type: "multiselect", diccionario: dicc });
    });

    $("hu-date").each((i, el) => {
        const name = $(el).attr("data-id");
        if (name && !IGNORED_IDS.includes(name)) {
            pushField({ name, type: "date" });
        }
    });

    $("input").each((i, el) => {
        const name = $(el).attr("name");
        const id = $(el).attr("id");
        if (!name) return;
        if (IGNORED_HIDDEN_NAMES.includes(name)) return;
        if (IGNORED_IDS.includes(id)) return;

        if (name && (name.includes('<%') || name.includes('%>'))) return;
        if (id && (id.includes('<%') || id.includes('%>'))) return;

        const type = ($(el).attr("type") || "").toLowerCase();
        const isReadonly = $(el).attr("readonly") !== undefined;

        if (type === "checkbox") pushField({ name, type: "checkbox" });
        else if (type === "hidden") pushField({ name, type: "text" });
        else if (type === "text" || isReadonly) pushField({ name, type: "text" });
    });

    console.log("PARSED RESULT:", JSON.stringify(result, null, 2));

    return result;
}

function applyParsedToUI(parsed) {
    if (parsed.shortName) {
        shortNameEl.value = parsed.shortName;
    }

    if (parsed.titulo && tituloEl) {
        tituloEl.value = parsed.titulo;
    }

    if (parsed.descripcion && descripcionEl) {
        descripcionEl.value = parsed.descripcion;
    }

    if (parsed.leyenda && leyendaEl) {
        leyendaEl.value = parsed.leyenda;
    }

    if (parsed.hasGridAnalysis && includeGridEl) {
        includeGridEl.checked = true;
    }

    columnsListEl.innerHTML = '';

    parsed.fields.forEach(field => {
        const div = document.createElement('div');
        div.className = 'column-entry border border-gray-200 rounded-md p-4 bg-gray-50';
        div.innerHTML = `
            <div class="space-y-2">
                <input type="text" class="column-name border border-gray-300 rounded-md p-2 w-full"
                    value="${field.name}" maxlength="25">
                <input type="text" class="column-comment border border-gray-300 rounded-md p-2 w-full"
                    value="${field.comment}">
                <select class="column-type border border-gray-300 rounded-md p-2 w-full">
                    <option value="dropdown">Dropdown</option>
                    <option value="multiselect">Multiselect</option>
                    <option value="checkbox">Checkbox</option>
                    <option value="text">Text (2000 chars)</option>
                    <option value="date">Date</option>
                </select>
                <div class="dropdown-values mt-2 hidden">
                    <label class="block text-sm text-gray-600 mb-1">Dropdown Values (one per line):</label>
                    <textarea class="dropdown-textarea border border-gray-300 rounded-md p-2 w-full h-24"></textarea>
                </div>
                <button class="remove-column bg-red-500 text-white px-3 py-1 rounded-md mt-2">Remove</button>
            </div>
        `;
        columnsListEl.appendChild(div);

        const typeSelect = div.querySelector(".column-type");
        typeSelect.value = field.type;

        const dropdownSection = div.querySelector(".dropdown-values");
        const dropdownTextarea = div.querySelector(".dropdown-textarea");

        if (field.type === "dropdown" || field.type === "multiselect") {
            dropdownSection.classList.remove("hidden");

            if (field.diccionario) {
                dropdownTextarea.placeholder = `Dictionary: ${field.diccionario}\nPlease enter values (one per line)`;
                dropdownTextarea.dataset.diccionario = field.diccionario;
            }
        }

        typeSelect.addEventListener("change", () => {
            const isListType = typeSelect.value === "dropdown" || typeSelect.value === "multiselect";
            dropdownSection.classList.toggle("hidden", !isListType);
        });

        div.querySelector('.remove-column').addEventListener('click', () => {
            animateFadeOutRemove(div);
            saveFormState();
        });
    });

    alert("JSP imported successfully! " + parsed.fields.length + " fields detected.");
}

function animateFadeIn(el) {
    el.classList.add('transition', 'duration-300', 'ease-out', 'opacity-0', '-translate-y-2');
    requestAnimationFrame(() => {
        el.classList.remove('opacity-0', '-translate-y-2');
    });
}

function animateFadeOutRemove(el) {
    el.classList.add('transition', 'duration-300', 'ease-in', 'opacity-0', '-translate-y-2');
    setTimeout(() => el.remove(), 300);
}

if (importJspBtn) {
    importJspBtn.addEventListener("click", async () => {

        const jspPath = await ipcRenderer.invoke("open-jsp-dialog");

        if (!jspPath) {
            alert("No file selected.");
            return;
        }

        const jspText = fs.readFileSync(jspPath, "utf8");
        const parsed = parseJspContent(jspText);

        applyParsedToUI(parsed);
    });
}

reqTypeEl.addEventListener('change', (e) => {
    const isScale = e.target.value === 'SCALE';
    tipoEl.value = isScale ? 'ESCALA' : 'MEDMON';
    scaleFields.classList.toggle('hidden', !isScale);
});

function sqlValue(val) {
    if (val.startsWith("(")) return val;
    return `'${val.replace(/'/g, "''")}'`;
}


generateSqlBtn.addEventListener('click', () => {
    const shortName = shortNameEl.value.trim().toUpperCase();
    const tipo = tipoEl.value.trim();
    const descripcion = descripcionEl.value.trim();
    const especialidad = especialidadEl.value.trim() || "(SELECT valor FROM parametro WHERE codigo = 'ESPECOBS')";

    if (!shortName || shortName.length > 15) return alert('Short name is required and max 15 characters.');
    if (!descripcion) return alert('Description is required.');

    const isScale = tipo === 'ESCALA';
    const titulo = isScale ? tituloEl.value.trim() : '';
    const mobx = isScale ? mobxEl.value.trim() : '';
    const leyenda = isScale ? leyendaEl.value.trim() : '';
    const includeGrid = isScale && includeGridEl.checked;

    const columns = Array.from(document.querySelectorAll('.column-entry')).map(entry => {
        const name = entry.querySelector('.column-name').value.trim().toUpperCase();
        const comment = entry.querySelector('.column-comment').value.trim();
        const type = entry.querySelector('.column-type').value;
        const dropdownValues = (type === 'dropdown' || type === 'multiselect') ? entry.querySelector('.dropdown-textarea').value.split('\n').filter(v => v.trim()) : [];

        return { name, comment, type, dropdownValues };
    });

    for (const col of columns) {
        if (!col.name || col.name.length > 25) return alert('Each column name must be 25 characters or less.');
        if (!col.comment) return alert(`Missing comment for column ${col.name}`);
        if ((col.type === 'dropdown' || col.type === 'multiselect' ) && col.dropdownValues.length === 0) return alert(`Dropdown column ${col.name} must have at least one value.`);
    }

    let sql = [
        generateTableSQL(shortName, descripcion, columns),
        generateSubtipoSQL(shortName, tipo, descripcion, especialidad),
        generateFormularioSQL(shortName),
        generatePlantillaSQL(shortName, tipo),
        generateAtributoSQL(shortName, columns),
        generateDiccioAndItemsSQL(shortName, columns)
    ];

    if (isScale) {
        sql.push(
            generateFormEscalaSQL(shortName, titulo),
            generateFormResEscalaSQL(shortName, mobx, leyenda),
            generateEscalaEspecialidadSQL(shortName),
            generateMobxSQL(shortName, columns),
            generateAtributoObxSQL(shortName, columns)
        );
        if (includeGrid) sql.push(generateGridAnalysisSQL(shortName));
    }

    sqlPreviewEl.textContent = sql.join('\n');
});

document.getElementById('addColumn').addEventListener('click', () => {
    const div = document.createElement('div');
    div.className = 'column-entry border border-gray-200 rounded-md p-4 bg-gray-50';
    div.innerHTML = `
        <div class="space-y-2">
            <input type="text" class="column-name border border-gray-300 rounded-md p-2 w-full" placeholder="Column Name (max 25)" maxlength="25">
            <input type="text" class="column-comment border border-gray-300 rounded-md p-2 w-full" placeholder="Column Comment / Description">
            <select class="column-type border border-gray-300 rounded-md p-2 w-full">
                <option value="dropdown">Dropdown</option>
                <option value="multiselect">Multiselect</option>
                <option value="checkbox">Checkbox</option>
                <option value="text">Text (2000 chars)</option>
                <option value="date">Date</option>
            </select>
            <div class="dropdown-values hidden mt-2">
                <label class="block text-sm text-gray-600 mb-1">Dropdown Values (one per line):</label>
                <textarea class="dropdown-textarea border border-gray-300 rounded-md p-2 w-full h-24" placeholder="Enter values"></textarea>
            </div>
            <button class="remove-column bg-red-500 text-white px-3 py-1 rounded-md mt-2">Remove</button>
        </div>
    `;
    columnsListEl.appendChild(div);
    animateFadeIn(div);

    const typeSelect = div.querySelector('.column-type');
    const dropdownSection = div.querySelector('.dropdown-values');
    typeSelect.addEventListener('change', () => {
        dropdownSection.classList.toggle('hidden', !(typeSelect.value === 'dropdown' || typeSelect.value === 'multiselect'));
    });

    div.querySelector('.remove-column').addEventListener('click', () => animateFadeOutRemove(div));

    typeSelect.dispatchEvent(new Event('change'));
});

document.addEventListener('click', (e) => {
    if (e.target.classList.contains('copy-btn')) {
        const content = fs.readFileSync(e.target.dataset.path, 'utf8');
        navigator.clipboard.writeText(content).then(() => alert('Copied to clipboard!'));
    } else if (e.target.classList.contains('delete-btn')) {
        fs.unlinkSync(e.target.dataset.path);
        populateDashboard();
    } else if (e.target.classList.contains('open-btn')) {
        shell.openPath(e.target.dataset.path);
    }
});

document.addEventListener('input', debounce(saveFormState));

window.addEventListener('DOMContentLoaded', loadFormState);

document.getElementById('clearForm').addEventListener('click', () => {
    localStorage.removeItem('formState');
    location.reload();
});

toggleDashboardBtn.addEventListener('click', () => {
    const isDashboardOpen = !dashboardSection.classList.contains('hidden');
    dashboardSection.classList.toggle('hidden', isDashboardOpen);
    generatorSection.classList.toggle('hidden', !isDashboardOpen);
    toggleDashboardBtn.textContent = isDashboardOpen ? 'View Dashboard' : 'Back to Generator';
    if (!isDashboardOpen) populateDashboard();
});

saveSqlBtn.addEventListener('click', () => {
    const shortName = shortNameEl.value.trim().toUpperCase();
    const sql = sqlPreviewEl.textContent;
    if (!sql || !shortName) return alert('Generate SQL first.');

    const dir = path.join(__dirname, 'scripts', 'generated');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const filePath = path.join(dir, `${shortName}.sql`);
    fs.writeFileSync(filePath, sql);
    alert(`SQL saved to ${filePath}`);
});

function debounce(func, wait = 500) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}


function generateTableSQL(shortName, tableComment, columns) {
    let sql = `-- Create Table\nCREATE TABLE DOC_FRM_${shortName} (\n  INFORME NUMBER(10),\n`;

    for (let col of columns) {
        const dataType = (col.type === 'dropdown' || col.type === 'multiselect') ? 'VARCHAR2(50)' :
            col.type === 'checkbox' ? 'VARCHAR2(2)' :
                col.type === 'text' ? 'VARCHAR2(2000)' : 'DATE';
        sql += `  ${col.name} ${dataType},\n`;
    }

    sql = sql.replace(/,\n$/, '\n');
    sql += `);\n\n`;

    sql += `-- Primary Key\nALTER TABLE DOC_FRM_${shortName} ADD CONSTRAINT PK_DOC_FRM_${shortName} PRIMARY KEY (INFORME);\n`;
    sql += `-- Foreign Key\nALTER TABLE DOC_FRM_${shortName} ADD CONSTRAINT FK_DOC_FRM_${shortName}_DOC_HISTO_REG FOREIGN KEY (INFORME) REFERENCES DOC_HISTO_REG(VERSION);\n\n`;

    sql += `-- Comments\nCOMMENT ON TABLE DOC_FRM_${shortName} IS '${tableComment}';\n`;
    sql += `COMMENT ON COLUMN DOC_FRM_${shortName}.INFORME IS 'Código del informe';\n`;
    columns.forEach(col => {
        sql += `COMMENT ON COLUMN DOC_FRM_${shortName}.${col.name} IS '${col.comment}';\n`;
    });

    return sql;
}


function generateSubtipoSQL(shortName, tipo, descripcion, especialidad) {
    const bloque = tipo === 'ESCALA' ? 'G1' : 'M1';
    return `-- DOC_SUBTIPO\nINSERT INTO DOC_SUBTIPO (CODIGO, TIPO, BLOQUE, DESCRIPCION, PLANTILLA, FORMULARIO, PRIMERO, UNICO, BLQFORM, CODIGOELEMENTO, LATENCIA, ESPECIALIDAD, EPI_OBLIG, NUMERO_COPIAS, CHECK_IMPRIMIR, ACTO_OBLIG, PERTENECE_HC, TDOCUMENTO, ALMACENAR_FORMULARIO, ALMACENAR_INFORME, GENERAR_DEFECTO, UNICOPACIENTE, UNICOEPISODIO, UNICOACTOIQ, TIPOFIRMA, ES_ESTANDAR, AUTOGUARDADO, FRECUENCIA, TIPOTX, UNICOPROCESO, CONSULTA_BLOQUEO, HC_ESTRUCTURADA, FIRMA_ORIGEN, FIRMA_DESTINO)\nVALUES ('${shortName}', '${tipo}', '${bloque}', '${descripcion}', '${shortName}', '${shortName}', 'S', 'N', 'S', NULL, 0, ${sqlValue(especialidad)}, 'N', 1, 'S', 'N', 'S', NULL, 'S', 'S', 'S', 'N', 'N', 'N', NULL, 'S', 'S', NULL, NULL, 'N', 'N', 'N', 'N', 'N');\n`;
}

function generateFormularioSQL(shortName) {
    return `-- DOC_FORMULARIO\nINSERT INTO DOC_FORMULARIO (CODIGO, TABLA, ATRIBUTOS, X, Y, ANCHO, ALTO, RANGO_CARGA, MODIF, MAPEOFORM, COMPROBAR_REQUERIDOS_SIEMPRE, ES_ESTANDAR, HANDLE_FORM, FECHA_HANDLE_FORM, USO_DINAMICO, FORMULARIO_DIN, FECHA_FORMULARIO_DIN, FHIR_RESPONSE_TEMPLATE, ES_DINAMICO)\nVALUES ('${shortName}', 'DOC_FRM_${shortName}', 253, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'N', 'S', NULL, NULL, 'N', NULL, NULL, NULL, 'N');\n`;
}

function generatePlantillaSQL(shortName, tipo) {
    const include = document.getElementById('includePlantilla').checked;
    if (!(tipo === 'MEDMON' || include)) return '';
    const bloque = tipo === 'ESCALA' ? 'G1' : 'M1';
    return `-- DOC_PLANTILLA\nINSERT INTO DOC_PLANTILLA (CODIGO, FEC_ALTA, FEC_MODIF, TIPO, BLOQUE, SUBTIPO, FORMATO, ACTIVA, TIPO_IMPRESION, ES_ESTANDAR)\nVALUES ('${shortName}', SYSDATE, SYSDATE, '${tipo}', '${bloque}', '${shortName}', 'HTML', 'S', 2, 'S');\n`;
}

function generateAtributoSQL(shortName, columns) {
    let sql = `-- DOC_ATRIBUTO\n`;
    sql += `INSERT INTO DOC_ATRIBUTO (CODIGO, COLUMNA, FORMULARIO, DESCRIPCION, REQUERIDO, ACTIVO, TIPO_CAMPO, TIPO_DATO, LONGITUD, MASCARA, DICCIONARIO, FILTRO_DICC, MAXIMO, MINIMO, VALIDACION, MENSAJE, DEFECTO, X, Y, ANCHO, ALTO, TIENE_VALOR, ORDEN, CARGA_INICIAL, T_CAMPO, PUNTERO, GRUPO, ALMACENABLE, CARGARDEFECTO, ES_ESTANDAR, TIPO_ANOTACION)\nVALUES ('INFORME', 'INFORME', '${shortName}', 'Código del informe', 'S', 'S', 'text', 'texto', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'SI', NULL, 'NO', NULL, NULL, NULL, 'S', 'S', 'S', NULL);\n`;
    columns.forEach(col => {
        const tipoCampo = (col.type === 'dropdown' || col.type === 'multiselect') ? 'ddlb' : col.type === 'checkbox' ? 'cbox' : 'edit';
        const tipoDato = col.type === 'date' ? 'fecha' : 'texto';
        const diccionario = (col.type === 'dropdown' || col.type === 'multiselect') ? `'${(shortName + '_' + col.name).substring(0, 15)}'` : 'NULL';
        sql += `INSERT INTO DOC_ATRIBUTO (CODIGO, COLUMNA, FORMULARIO, DESCRIPCION, REQUERIDO, ACTIVO, TIPO_CAMPO, TIPO_DATO, LONGITUD, MASCARA, DICCIONARIO, FILTRO_DICC, MAXIMO, MINIMO, VALIDACION, MENSAJE, DEFECTO, X, Y, ANCHO, ALTO, TIENE_VALOR, ORDEN, CARGA_INICIAL, T_CAMPO, PUNTERO, GRUPO, ALMACENABLE, CARGARDEFECTO, ES_ESTANDAR, TIPO_ANOTACION)\nVALUES ('${col.name}', '${col.name}', '${shortName}', '${col.comment}', 'N', 'S', '${tipoCampo}', '${tipoDato}', NULL, NULL, ${diccionario}, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'SI', NULL, 'NO', NULL, NULL, NULL, 'S', 'S', 'S', NULL);\n`;
    });
    return sql;
}

function generateDiccioAndItemsSQL(shortName, columns) {
    let sql = '';
    columns.forEach((col) => {
        if (col.type !== 'dropdown' && col.type !== 'multiselect') return;
        const code = (shortName + '_' + col.name).substring(0, 15);
        sql += `-- DOC_DICCIO\nINSERT INTO DOC_DICCIO (CODIGO, DESCRIPCION, ESPECIALIDAD, TIPOCONEXION, DESPLEGABLE, ORDEN, ACTIVO, TIPO, ES_ESTANDAR)\nVALUES ('${code}', '${col.comment}', (SELECT CODIGO FROM DOC_ESPECIALIDAD WHERE CODIGO_ESTANDAR='GEN'), 'L', '${col.type === 'dropdown' ? 'S' : 'N'}', 'C', 'S', 'ITEMS', 'S');\n`;
        col.dropdownValues.forEach((val, i) => {
            sql += `INSERT INTO DOC_ITEM (CODIGO, DICCIONARIO, VALOR, CODDICCIO, ORDEN, ES_ESTANDAR, ACTIVO, CODIGO_INTERNO)\nVALUES ('${i}', '${code}', '${val.replace(/'/g, "''")}', NULL, ${i + 1}, 'S', 'S', NULL);\n`;
        });
    });
    return sql;
}

function generateFormEscalaSQL(shortName, titulo) {
    return `-- FORM_HC_ESCALA\nINSERT INTO FORM_HC_ESCALA(codigo, titulo, generica, es_estandar) VALUES ('${shortName}', '${titulo}', 'S', 'S');`;
}

function generateFormResEscalaSQL(shortName, mobx, leyenda) {
    return `-- FORM_HC_RES_ESCALA\nINSERT INTO FORM_HC_RES_ESCALA(codigo, mobx, leyenda, orden) VALUES ('${shortName}', '${mobx}', '${leyenda.replace(/'/g, "''")}', 1);`;
}


function generateEscalaEspecialidadSQL(shortName) {
    return `-- FORM_HC_ESCALA_ESPECIALIDAD\nINSERT INTO FORM_HC_ESCALA_ESPECIALIDAD(escala, especialidad, es_estandar) VALUES ('${shortName}', 'GEN', 'S');`;
}

function generateMobxSQL(shortName, columns) {
    let sql = '-- DOC_MOBX\n';
    columns.forEach(col => {
        sql += `INSERT INTO DOC_MOBX (OBX, DESCR_CORTA, DESCR_LARGA, TIPODATO, GRAFICA, CONTEXTO, REPRESENTA_VALOR, PERMITE_COMENT, NORM_EXT, DICC_EXT, FORM_VAL_EDIT, CODIGO_ESTANDAR)\n` +
            `VALUES (S_DOC_MOBX.NEXTVAL, '${col.name}', '${col.comment}', (SELECT MAX(CODIGO) FROM DOC_TIPODATO WHERE UPPER(DESCRIPCION) = '${(col.type === 'dropdown' || col.type === 'multiselect') ? 'DICCIONARIO' : 'CADENA'}'), 'N', 'N', 'DESC_LARGA_VALOR', 'N', 'N', 'N', 'N', '${col.name}');\n`;
    });
    return sql;
}

function generateAtributoObxSQL(shortName, columns) {
    let sql = '-- DOC_ATRIBUTO_OBX\n';
    columns.forEach(col => {
        sql += `INSERT INTO DOC_ATRIBUTO_OBX(FORMULARIO, ATRIBUTO, COD_EST_OBX, TIPO_OBX, OBX_OBLIGATORIA) VALUES ('${shortName}', '${col.name}', '${col.name}', 1, 'S');\n`;
    });
    return sql;
}

function generateGridAnalysisSQL(shortName) {
    const descripcion = `Rejilla Escala Valoracion ${shortName}`;
    return `-- DOC_GRID_ANAL\nINSERT INTO DOC_GRID_ANAL (GRID_ANAL, DESCRIPCION, OPC_RANGO, OPC_UDS, OPC_HORA, CODIGO_ESTANDAR, TIPOTX_ANAL)\nVALUES (S_DOC_GRID_ANAL.NEXTVAL, '${descripcion}', 'S', 'S', 'S', '${shortName}', NULL);\n\n` +
        `-- DOC_GRID_ESP\nINSERT INTO DOC_GRID_ESP (GRID_ANAL, ESPECIALIDAD)\nSELECT GRID_ANAL, 'GEN' FROM DOC_GRID_ANAL WHERE DESCRIPCION = '${descripcion}';\n\n` +
        `-- DOC_GRID_OBX\nINSERT INTO DOC_GRID_OBX (GRID_ANAL, OBX, ORDEN)\nSELECT (SELECT GRID_ANAL FROM DOC_GRID_ANAL WHERE CODIGO_ESTANDAR = '${shortName}'), A.OBX, '0'\nFROM DOC_MOBX A, DOC_ATRIBUTO_OBX B\nWHERE A.CODIGO_ESTANDAR = B.COD_EST_OBX AND B.FORMULARIO = '${shortName}';`;
}


function populateDashboard() {
    scriptList.innerHTML = '';
    if (!fs.existsSync(dashboardDir)) return;
    const files = fs.readdirSync(dashboardDir).filter(file => file.endsWith('.sql'));

    if (files.length === 0) {
        scriptList.innerHTML = '<p class="text-gray-600">No saved scripts found.</p>';
        return;
    }

    files.forEach(file => {
        const filePath = path.join(dashboardDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const card = document.createElement('div');
        card.className = 'bg-gray-50 border border-gray-300 rounded-lg p-4';
        card.innerHTML = `
      <h3 class="font-semibold text-gray-800 mb-2">${file}</h3>
      <pre class="text-xs bg-white p-2 border rounded max-h-48 overflow-auto mb-3">${content.slice(0, 1000)}</pre>
      <div class="flex gap-3">
        <button class="copy-btn bg-blue-500 text-white px-3 py-1 rounded" data-path="${filePath}">Copy</button>
        <button class="open-btn bg-green-600 text-white px-3 py-1 rounded" data-path="${filePath}">Open</button>
        <button class="delete-btn bg-red-500 text-white px-3 py-1 rounded" data-path="${filePath}">Delete</button>
      </div>
    `;
        scriptList.appendChild(card);
    });
}

function saveFormState() {
    const state = {
        shortName: shortNameEl.value,
        tipo: tipoEl.value,
        descripcion: descripcionEl.value,
        especialidad: especialidadEl.value,
        includePlantilla: document.getElementById('includePlantilla').checked,
        columns: Array.from(document.querySelectorAll('.column-entry')).map(entry => {
            const type = entry.querySelector('.column-type').value;
            const isListType = type === 'dropdown' || type === 'multiselect';
            return {
                name: entry.querySelector('.column-name').value.trim(),
                comment: entry.querySelector('.column-comment').value.trim(),
                type,
                dropdownValues: isListType
                    ? entry.querySelector('.dropdown-textarea').value.split('\n').filter(v => v.trim())
                    : []
            };
        })
    };
    localStorage.setItem('formState', JSON.stringify(state));
}


function loadFormState() {
    const saved = localStorage.getItem('formState');
    if (!saved) return;
    const state = JSON.parse(saved);

    shortNameEl.value = state.shortName || '';
    tipoEl.value = state.tipo || '';
    descripcionEl.value = state.descripcion || '';
    especialidadEl.value = state.especialidad || '';
    document.getElementById('includePlantilla').checked = !!state.includePlantilla;

    columnsListEl.innerHTML = '';

    state.columns.forEach(col => {
        const div = document.createElement('div');
        div.className = 'column-entry border border-gray-200 rounded-md p-4 bg-gray-50';
        div.innerHTML = `
            <div class="space-y-2">
                <input type="text" class="column-name border border-gray-300 rounded-md p-2 w-full" placeholder="Column Name" maxlength="25" value="${col.name}">
                <input type="text" class="column-comment border border-gray-300 rounded-md p-2 w-full" placeholder="Comment" value="${col.comment}">
                <select class="column-type border border-gray-300 rounded-md p-2 w-full">
                    <option value="dropdown">Dropdown</option>
                    <option value="multiselect">Multiselect</option>
                    <option value="checkbox">Checkbox</option>
                    <option value="text">Text (2000 chars)</option>
                    <option value="date">Date</option>
                </select>
                <div class="dropdown-values mt-2 hidden">
                    <label class="block text-sm text-gray-600 mb-1">Dropdown Values (one per line):</label>
                    <textarea class="dropdown-textarea border border-gray-300 rounded-md p-2 w-full h-24">${col.dropdownValues?.join('\n') || ''}</textarea>
                </div>
                <button class="remove-column bg-red-500 text-white px-3 py-1 rounded-md mt-2">Remove</button>
            </div>
        `;
        columnsListEl.appendChild(div);

        const typeSelect = div.querySelector('.column-type');
        typeSelect.value = col.type;

        const dropdownSection = div.querySelector('.dropdown-values');
        if (col.type === 'dropdown' || col.type === 'multiselect') dropdownSection.classList.remove('hidden');

        typeSelect.addEventListener('change', () => {
            dropdownSection.classList.toggle('hidden', !(typeSelect.value === 'dropdown' || typeSelect.value === 'multiselect'));
        });

        div.querySelector('.remove-column').addEventListener('click', () => {
            div.remove();
            saveFormState();
        });
    });
}
