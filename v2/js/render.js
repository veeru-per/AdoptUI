/* =============================================
   RENDER ENGINE
   ============================================= */

function render() {
  const container = document.getElementById('pageRows');
  container.innerHTML = '';

  state.layout.rows.forEach((row, ri) => {
    // Row drop zone above each row
    container.appendChild(makeRowDropZone(ri));

    const rowEl = document.createElement('div');
    rowEl.className = 'row';
    rowEl.dataset.rowId = row.id;

    row.sections.forEach((sec, si) => {
      if (!sec.visible) return;

      // Column drop zone before each section
      rowEl.appendChild(makeColDropZone(row.id, si));

      const wrap = buildSectionWrap(sec, row.id);
      rowEl.appendChild(wrap);
    });

    // Column drop zone at end of row (append to end of row)
    rowEl.appendChild(makeColDropZone(row.id, row.sections.length));

    container.appendChild(rowEl);
  });

  // Final row drop zone (after all rows)
  container.appendChild(makeRowDropZone(state.layout.rows.length));

  // Hide all drop zones unless dragging
  if (!dragState.active) hideDropZones();
}

function makeRowDropZone(idx) {
  const dz = document.createElement('div');
  dz.className = 'row-drop-zone';
  dz.dataset.dropType = 'row';
  dz.dataset.rowIdx = idx;
  dz.textContent = '';
  return dz;
}

function makeColDropZone(rowId, colIdx) {
  const dz = document.createElement('div');
  dz.className = 'col-drop-zone';
  dz.dataset.dropType = 'col';
  dz.dataset.rowId = rowId;
  dz.dataset.colIdx = colIdx;
  return dz;
}

function hideDropZones() {
  document.querySelectorAll('.row-drop-zone, .col-drop-zone').forEach(z => {
    z.style.pointerEvents = 'none';
  });
}

function showDropZones() {
  document.querySelectorAll('.row-drop-zone, .col-drop-zone').forEach(z => {
    z.style.pointerEvents = 'auto';
  });
}

/* ── Section wrapper ── */
function buildSectionWrap(sec, rowId) {
  const wrap = document.createElement('div');
  wrap.className = 'sec-wrap';
  wrap.dataset.secId = sec.id;
  wrap.dataset.rowId = rowId;
  wrap.style.flex = sec.flex || 1;

  const isGrid = sec.type === 'grid';

  wrap.innerHTML = `
    <div class="sec${state.selId === sec.id ? ' selected' : ''}">
      <div class="sec-hd${isGrid ? ' sec-hd-adapt-only' : ''}">
        <span class="sec-drag-handle" data-sec-id="${sec.id}" data-row-id="${rowId}" title="Drag to move section">⠿</span>
        <div class="sec-title">${sec.title}</div>
        <button class="sec-tog" onclick="toggleCollapse('${sec.id}','${rowId}')">${sec.collapsed ? '▶' : '▼'}</button>
      </div>
      <div class="config-panel${state.selId === sec.id ? ' open' : ''}" id="cp-${sec.id}">
        ${buildConfigPanel(sec)}
      </div>
      <div class="sec-body${sec.collapsed ? ' collapsed' : ''}${isGrid ? ' sec-body-grid' : ''}">
        ${isGrid ? buildGrid(sec, rowId) : buildForm(sec)}
      </div>
    </div>
    <div class="sec-resize-handle" data-sec-id="${sec.id}" data-row-id="${rowId}"></div>
  `;

  // Click section header to select (adapt mode)
  const secEl = wrap.querySelector('.sec');
  const hd = wrap.querySelector('.sec-hd');
  hd.addEventListener('click', e => {
    if (!state.adapt) return;
    if (e.target.classList.contains('sec-drag-handle') || e.target.classList.contains('sec-tog')) return;
    e.stopPropagation();
    selectSection(sec.id);
  });

  return wrap;
}

/* ── Config panel (inline, shown when section selected) ── */
function buildConfigPanel(sec) {
  if (sec.type === 'grid') return buildGridConfigPanel(sec);
  return buildFieldConfigPanel(sec);
}

function buildFieldConfigPanel(sec) {
  const used = new Set(sec.fields);
  const avail = ALL_FIELDS.filter(f => !used.has(f.id));

  let items = sec.fields.map(fid => {
    const f = ALL_FIELDS.find(x => x.id === fid);
    if (!f) return '';
    return `<div class="cp-item" draggable="true" data-fid="${fid}">
      <span class="dh">⠿</span>
      <span class="il">${f.label}</span>
      <span class="itag">${f.type}</span>
      <button class="xbtn" onclick="removeField('${sec.id}','${fid}');event.stopPropagation()">×</button>
    </div>`;
  }).join('');

  let availHtml = avail.map(f =>
    `<span class="cp-avail" onclick="addField('${sec.id}','${f.id}')">＋ ${f.label}</span>`
  ).join('');

  return `
    <div style="font-size:11px;font-weight:700;color:var(--adapt);text-transform:uppercase;letter-spacing:.4px;margin-bottom:8px;">
      Fields — drag to reorder · × to hide
    </div>
    <div class="cp-items" id="cpf-${sec.id}">${items}</div>
    ${avail.length ? `<div class="cp-avail-label">Add Field</div><div class="cp-avail-wrap">${availHtml}</div>` : ''}
  `;
}

function buildGridConfigPanel(sec) {
  const cw = state.layout.colWidths || {};
  const used = new Set(sec.columns);
  const avail = ALL_COLS.filter(c => !used.has(c.id));

  let items = sec.columns.map(cid => {
    const c = ALL_COLS.find(x => x.id === cid);
    if (!c) return '';
    const w = cw[cid] || c.width;
    return `<div class="cp-item" draggable="true" data-cid="${cid}">
      <span class="dh">⠿</span>
      <span class="il">${c.label}</span>
      <input class="win" type="number" value="${w}" min="50" max="500"
        onchange="setColWidth('${cid}',this.value)" onclick="event.stopPropagation()">
      <button class="xbtn" onclick="removeCol('${sec.id}','${cid}');event.stopPropagation()">×</button>
    </div>`;
  }).join('');

  let availHtml = avail.map(c =>
    `<span class="cp-avail" onclick="addCol('${sec.id}','${c.id}')">＋ ${c.label}</span>`
  ).join('');

  return `
    <div style="font-size:11px;font-weight:700;color:var(--adapt);text-transform:uppercase;letter-spacing:.4px;margin-bottom:8px;">
      Columns — drag to reorder · width · × to hide
    </div>
    <div class="cp-items" id="cpc-${sec.id}">${items}</div>
    ${avail.length ? `<div class="cp-avail-label">Add Column</div><div class="cp-avail-wrap">${availHtml}</div>` : ''}
  `;
}

/* ── Form ── */
function buildForm(sec) {
  const fields = sec.fields.map(fid => {
    const f = ALL_FIELDS.find(x => x.id === fid);
    return f ? buildField(f, sec.id) : '';
  }).join('');

  // Empty drop-target cells shown in adapt mode so user can drop into blank space
  const emptySlots = state.adapt
    ? `<div class="ff field-slot-empty" data-sid="${sec.id}"></div>
       <div class="ff field-slot-empty" data-sid="${sec.id}"></div>
       <div class="ff field-slot-empty" data-sid="${sec.id}"></div>`
    : '';

  return `<div class="fgrid" data-sid="${sec.id}">${fields}${emptySlots}</div>`;
}

function buildField(f, secId) {
  const dis = state.adapt ? 'disabled' : '';
  const draggable = state.adapt ? 'draggable="true"' : '';
  const adaptControls = state.adapt ? `
    <div class="ff-adapt-bar">
      <span class="field-drag-handle" title="Drag to reorder">⠿</span>
      <button class="field-hide-btn" onclick="removeField('${secId}','${f.id}');event.stopPropagation()" title="Hide field">×</button>
    </div>` : '';

  let ctrl = '';
  if (f.type === 'select') {
    const opts = (f.opts || []).map(o => `<option${o === f.value ? ' selected' : ''}>${o}</option>`).join('');
    ctrl = `<select class="fi" ${dis}>${opts}</select>`;
  } else if (f.type === 'textarea') {
    ctrl = `<textarea class="fi" rows="2" ${f.ro ? 'readonly' : ''} ${dis}>${f.value}</textarea>`;
  } else {
    ctrl = `<input type="${f.type === 'currency' ? 'text' : f.type}" class="fi" value="${f.value}" ${f.ro ? 'readonly' : ''} ${dis}>`;
  }

  const spanClass = f.type === 'textarea' ? ' span-full' : '';
  const adaptClass = state.adapt ? ' ff-adapt' : '';
  const sidAttr = secId ? `data-sid="${secId}"` : '';
  return `<div class="ff${spanClass}${adaptClass}" data-fid="${f.id}" ${sidAttr} ${draggable}>${adaptControls}<label class="fl">${f.label}</label>${ctrl}</div>`;
}

/* ── Grid ── */
function buildGrid(sec, rowId) {
  const gcId = `gc-${sec.id}`;

  setTimeout(() => {
    if (!window.activeGridControls) window.activeGridControls = {};
    window.activeGridControls[gcId] = new GridControl(gcId, {
      columns : ALL_COLS,
      data    : LINES,
      gridId  : sec.id,
      userId  : CURRENT_USER_ID,
      title   : sec.title,
      secId   : sec.id,
      rowId   : rowId,
    });
  }, 0);

  return `<div id="${gcId}"></div>`;
}
