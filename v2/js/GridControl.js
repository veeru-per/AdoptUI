/* =============================================
   GRID CONTROL — Reusable sortable/filterable
   data grid with per-user named configurations.
   ============================================= */

class GridControl {
  constructor(containerId, { columns, data, gridId, userId, title = '', secId = '', rowId = '' }) {
    this.containerId = containerId;
    this.allColumns  = columns;
    this.data        = data;
    this.gridId      = gridId;
    this.userId      = userId;
    this.title       = title;
    this.secId       = secId;
    this.rowId       = rowId;
    this.collapsed   = false;

    this.visibleCols = columns.map(c => c.id);
    this.colWidths   = {};    // colId -> px width (overrides definition default)
    this.sortCol     = null;
    this.sortDir     = 1;     // 1 = asc, -1 = desc
    this.filters     = {};    // colId -> { op, val1, val2 }
    this.configName  = '';
    this._dragCol    = null;  // colId being dragged

    this._activeFilterCol = null;

    this._loadConfigs();
    this._createPopups();
    this.render();
  }

  /* ═══════════════════════════════════════════
     STORAGE
  ═══════════════════════════════════════════ */

  _storageKey() { return `gridcfg:${this.userId}:${this.gridId}`; }

  _loadConfigs() {
    const raw = localStorage.getItem(this._storageKey());
    this.savedConfigs = raw ? JSON.parse(raw) : {};
    const defaults = (window.GRID_CONFIGURATIONS_DEFAULTS?.[this.userId]?.[this.gridId]) || {};
    for (const [name, cfg] of Object.entries(defaults)) {
      if (!this.savedConfigs[name]) this.savedConfigs[name] = cfg;
    }
  }

  _persistConfigs() {
    localStorage.setItem(this._storageKey(), JSON.stringify(this.savedConfigs));
  }

  saveConfig(name) {
    this.savedConfigs[name] = {
      visibleCols : [...this.visibleCols],
      colWidths   : { ...this.colWidths },
    };
    this._persistConfigs();
    this.configName = name;
    this._refreshViewDropdown();
    toast(`Grid view "${name}" saved!`, 'ok');
  }

  loadConfig(name) {
    if (name === '') {
      this.visibleCols = this.allColumns.map(c => c.id);
      this.colWidths   = {};
      this.configName  = '';
    } else {
      const cfg = this.savedConfigs[name];
      if (!cfg) return;
      this.visibleCols = cfg.visibleCols || this.allColumns.map(c => c.id);
      this.colWidths   = cfg.colWidths   || {};
      this.configName  = name;
    }
    this.render();
  }

  /* ═══════════════════════════════════════════
     DATA PROCESSING
  ═══════════════════════════════════════════ */

  _getProcessedData() {
    let rows = [...this.data];

    for (const [colId, f] of Object.entries(this.filters)) {
      if (!f || f.val1 === '') continue;
      const { op, val1, val2 } = f;
      rows = rows.filter(r => {
        const raw = String(r[colId] ?? '');
        const rv  = raw.toLowerCase();
        const v1  = val1.toLowerCase();
        const n   = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
        const n1  = parseFloat(val1.replace(/[^0-9.\-]/g, ''));
        const n2  = parseFloat((val2 || '').replace(/[^0-9.\-]/g, ''));
        switch (op) {
          case 'contains':   return rv.includes(v1);
          case 'startswith': return rv.startsWith(v1);
          case 'endswith':   return rv.endsWith(v1);
          case 'equals':     return rv === v1;
          case 'notequals':  return rv !== v1;
          case 'gt':         return !isNaN(n) && !isNaN(n1) ? n > n1 : raw > val1;
          case 'lt':         return !isNaN(n) && !isNaN(n1) ? n < n1 : raw < val1;
          case 'between':    return !isNaN(n) && !isNaN(n1) && !isNaN(n2)
                               ? n >= n1 && n <= n2
                               : raw >= val1 && raw <= (val2 || '');
          default: return true;
        }
      });
    }

    if (this.sortCol) {
      rows.sort((a, b) => {
        const av = a[this.sortCol] ?? '';
        const bv = b[this.sortCol] ?? '';
        return String(av).localeCompare(String(bv), undefined, { numeric: true }) * this.sortDir;
      });
    }

    return rows;
  }

  /* ═══════════════════════════════════════════
     POPUPS — created once, reused across renders
  ═══════════════════════════════════════════ */

  _createPopups() {
    ['gc-fpop', 'gc-colcfg', 'gc-savepop'].forEach(p =>
      document.getElementById(`${p}-${this.gridId}`)?.remove()
    );

    this._fpop   = this._buildFilterPopup();
    this._ccpop  = this._buildColCfgPopup();
    this._spop   = this._buildSavePopup();

    document.body.appendChild(this._fpop);
    document.body.appendChild(this._ccpop);
    document.body.appendChild(this._spop);

    this._bindFilterPopupEvents();
    this._bindColCfgPopupEvents();
    this._bindSavePopupEvents();
    this._bindOutsideClick();
  }

  /* ── Filter popup ── */
  _buildFilterPopup() {
    const el = document.createElement('div');
    el.id = `gc-fpop-${this.gridId}`;
    el.className = 'gc-fpop';
    el.innerHTML = `
      <div class="gc-fpop-hd">
        <span class="gc-fpop-title">Filter</span>
        <button class="gc-fpop-close">×</button>
      </div>
      <div class="gc-fpop-body">
        <select class="gc-fpop-op">
          <option value="contains">Contains</option>
          <option value="startswith">Starts with</option>
          <option value="endswith">Ends with</option>
          <option value="equals">Equals</option>
          <option value="notequals">Not equals</option>
          <option value="gt">Greater than ( &gt; )</option>
          <option value="lt">Less than ( &lt; )</option>
          <option value="between">Between</option>
        </select>
        <input class="gc-fpop-val1" type="text" placeholder="Value…" autocomplete="off">
        <div class="gc-fpop-between-row">
          <span class="gc-fpop-and">and</span>
          <input class="gc-fpop-val2" type="text" placeholder="To…" autocomplete="off">
        </div>
      </div>
      <div class="gc-fpop-ft">
        <button class="gc-fpop-clear btn btn-ghost btn-sm">✕ Clear</button>
        <button class="gc-fpop-apply btn btn-primary btn-sm">Apply</button>
      </div>`;
    return el;
  }

  _bindFilterPopupEvents() {
    const fp = this._fpop;
    fp.querySelector('.gc-fpop-op').addEventListener('change', e => {
      fp.querySelector('.gc-fpop-between-row').classList.toggle('open', e.target.value === 'between');
    });
    fp.querySelector('.gc-fpop-close').addEventListener('click', () => this._closeFilterPopup());
    fp.querySelector('.gc-fpop-clear').addEventListener('click', () => {
      if (this._activeFilterCol) delete this.filters[this._activeFilterCol];
      this._closeFilterPopup();
      this.render();
    });
    fp.querySelector('.gc-fpop-apply').addEventListener('click', () => {
      const op   = fp.querySelector('.gc-fpop-op').value;
      const val1 = fp.querySelector('.gc-fpop-val1').value.trim();
      const val2 = fp.querySelector('.gc-fpop-val2').value.trim();
      if (this._activeFilterCol) {
        if (val1 === '') delete this.filters[this._activeFilterCol];
        else this.filters[this._activeFilterCol] = { op, val1, val2 };
        this._closeFilterPopup();
        this.render();
      }
    });
    ['.gc-fpop-val1', '.gc-fpop-val2'].forEach(sel =>
      fp.querySelector(sel).addEventListener('keydown', e => {
        if (e.key === 'Enter') fp.querySelector('.gc-fpop-apply').click();
      })
    );
  }

  _openFilterPopup(colId, anchorEl) {
    const col = this.allColumns.find(c => c.id === colId);
    const fp  = this._fpop;
    this._activeFilterCol = colId;
    const f = this.filters[colId] || { op: 'contains', val1: '', val2: '' };
    fp.querySelector('.gc-fpop-title').textContent = `Filter: ${col?.label || colId}`;
    fp.querySelector('.gc-fpop-op').value   = f.op;
    fp.querySelector('.gc-fpop-val1').value = f.val1;
    fp.querySelector('.gc-fpop-val2').value = f.val2 || '';
    fp.querySelector('.gc-fpop-between-row').classList.toggle('open', f.op === 'between');
    this._positionPopup(fp, anchorEl, false);
    fp.classList.add('open');
    setTimeout(() => fp.querySelector('.gc-fpop-val1').focus(), 50);
  }

  _closeFilterPopup() {
    this._fpop.classList.remove('open');
    this._activeFilterCol = null;
  }

  /* ── Column config popup ── */
  _buildColCfgPopup() {
    const el = document.createElement('div');
    el.id = `gc-colcfg-${this.gridId}`;
    el.className = 'gc-colcfg-popup';
    el.innerHTML = this._colCfgHTML();
    return el;
  }

  _colCfgHTML() {
    const colItems = this.allColumns.map(c => `
      <label class="gc-col-item">
        <input type="checkbox" value="${c.id}"${this.visibleCols.includes(c.id) ? ' checked' : ''}>
        <span>${c.label}</span>
      </label>`).join('');
    return `
      <div class="gc-colcfg-hd">
        <span>Show / Hide Columns</span>
        <button class="gc-colcfg-close">×</button>
      </div>
      <div class="gc-colcfg-list">${colItems}</div>`;
  }

  _syncColCfgPopup() {
    this._ccpop.querySelectorAll('input[type=checkbox]').forEach(cb => {
      cb.checked = this.visibleCols.includes(cb.value);
    });
  }

  _bindColCfgPopupEvents() {
    const cc = this._ccpop;
    cc.querySelector('.gc-colcfg-close').addEventListener('click', () => cc.classList.remove('open'));
    cc.querySelector('.gc-colcfg-list').addEventListener('change', e => {
      if (e.target.type !== 'checkbox') return;
      const checked = [...cc.querySelectorAll('input[type=checkbox]:checked')].map(x => x.value);
      // Preserve current order for still-visible cols; append newly checked ones
      this.visibleCols = this.allColumns.map(c => c.id).filter(id => checked.includes(id));
      this.render();
      this._syncColCfgPopup();
    });
  }

  _openColCfgPopup(anchorEl) {
    const cc = this._ccpop;
    if (cc.classList.contains('open')) { cc.classList.remove('open'); return; }
    this._syncColCfgPopup();
    this._positionPopup(cc, anchorEl, true);
    cc.classList.add('open');
  }

  /* ── Save popup ── */
  _buildSavePopup() {
    const el = document.createElement('div');
    el.id = `gc-savepop-${this.gridId}`;
    el.className = 'gc-savepop';
    el.innerHTML = `
      <div class="gc-savepop-hd">
        <span>Save Grid View</span>
        <button class="gc-savepop-close">×</button>
      </div>
      <div class="gc-savepop-body">
        <label class="gc-savepop-label">View name</label>
        <input class="gc-savepop-name" type="text" placeholder="e.g. My Compact View" autocomplete="off">
      </div>
      <div class="gc-savepop-ft">
        <button class="gc-savepop-cancel btn btn-ghost btn-sm">Cancel</button>
        <button class="gc-savepop-save btn btn-primary btn-sm">💾 Save</button>
      </div>`;
    return el;
  }

  _bindSavePopupEvents() {
    const sp = this._spop;
    sp.querySelector('.gc-savepop-close').addEventListener('click', () => sp.classList.remove('open'));
    sp.querySelector('.gc-savepop-cancel').addEventListener('click', () => sp.classList.remove('open'));
    const doSave = () => {
      const name = sp.querySelector('.gc-savepop-name').value.trim();
      if (!name) { toast('Enter a view name', 'err'); return; }
      this.saveConfig(name);
      sp.classList.remove('open');
    };
    sp.querySelector('.gc-savepop-save').addEventListener('click', doSave);
    sp.querySelector('.gc-savepop-name').addEventListener('keydown', e => {
      if (e.key === 'Enter') doSave();
      if (e.key === 'Escape') sp.classList.remove('open');
    });
  }

  _openSavePopup(anchorEl) {
    const sp = this._spop;
    if (sp.classList.contains('open')) { sp.classList.remove('open'); return; }
    sp.querySelector('.gc-savepop-name').value = this.configName || '';
    this._positionPopup(sp, anchorEl, false);
    sp.classList.add('open');
    setTimeout(() => sp.querySelector('.gc-savepop-name').focus(), 50);
  }

  /* ── Shared popup utils ── */
  _positionPopup(popup, anchor, rightAlign = false) {
    const rect = anchor.getBoundingClientRect();
    popup.style.top = (rect.bottom + 6) + 'px';
    // Temporarily show to measure width
    const wasHidden = !popup.classList.contains('open');
    if (wasHidden) { popup.style.visibility = 'hidden'; popup.classList.add('open'); }
    const pw = popup.offsetWidth;
    if (wasHidden) { popup.classList.remove('open'); popup.style.visibility = ''; }

    let left = rightAlign ? rect.right - pw : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
    popup.style.left = left + 'px';
  }

  _bindOutsideClick() {
    document.addEventListener('mousedown', e => {
      if (!this._fpop.contains(e.target) && !e.target.closest('.gc-th-drag-grip'))
        this._closeFilterPopup();
      if (!this._ccpop.contains(e.target) && !e.target.closest('.gc-gear-btn'))
        this._ccpop.classList.remove('open');
      if (!this._spop.contains(e.target) && !e.target.closest('.gc-savecfg-btn'))
        this._spop.classList.remove('open');
    });
  }

  /* ═══════════════════════════════════════════
     RENDER
  ═══════════════════════════════════════════ */

  render() {
    const container = document.getElementById(this.containerId);
    if (!container) return;

    const cols = this.visibleCols.map(id => this.allColumns.find(c => c.id === id)).filter(Boolean);
    const rows = this._getProcessedData();

    container.innerHTML = `
      ${this._renderHeader(rows.length)}
      <div class="twrap${this.collapsed ? ' gc-hidden' : ''}">
        <table id="gc-table-${this.gridId}">
          <thead>
            <tr class="gc-head-row">${cols.map(c => this._renderTh(c)).join('')}</tr>
          </thead>
          <tbody>${this._renderRows(cols, rows)}</tbody>
        </table>
      </div>`;

    this._bindGridEvents();
  }

  _renderHeader(rowCount) {
    const uid = this.gridId;
    const activeFilters = Object.values(this.filters).filter(f => f?.val1 !== '').length;
    const filterBadge = activeFilters
      ? `<span class="gc-filter-badge">${activeFilters}</span>`
      : '';
    const configOptions = Object.keys(this.savedConfigs)
      .map(n => `<option value="${n}"${n === this.configName ? ' selected' : ''}>${n}</option>`)
      .join('');

    return `
      <div class="gc-hd">
        <div class="gc-hd-title">
          ${this.title}
          <span class="gc-item-count">(${rowCount})</span>
          ${filterBadge}
        </div>
        <div class="gc-sec-toolbar">
          <select class="gc-cfg-select" id="gc-cfg-sel-${uid}" title="Switch view">
            <option value=""${!this.configName ? ' selected' : ''}>— Default —</option>
            ${configOptions}
          </select>
          <button class="gc-icon-btn gc-savecfg-btn" id="gc-savecfg-${uid}" title="Save view">💾</button>
          <button class="gc-icon-btn gc-addline-btn" title="Add line">＋</button>
          <button class="gc-icon-btn gc-export-btn" title="Export">⬇</button>
          <button class="gc-icon-btn gc-gear-btn" id="gc-gear-${uid}" title="Show / hide columns">⚙</button>
        </div>
        <button class="gc-collapse-btn" id="gc-collapse-${uid}">${this.collapsed ? '▶' : '▼'}</button>
      </div>`;
  }

  _renderTh(c) {
    const w       = this.colWidths[c.id] || c.width || 100;
    const isSort  = this.sortCol === c.id;
    const sortIcon = isSort
      ? `<span class="gc-sort-icon">${this.sortDir === 1 ? '↑' : '↓'}</span>`
      : `<span class="gc-sort-icon gc-sort-idle">↕</span>`;
    const hasFilter = this.filters[c.id]?.val1 !== '' && this.filters[c.id] !== undefined;

    return `
      <th class="gc-th${isSort ? ' gc-th-sorted' : ''}"
          style="min-width:${w}px;width:${w}px"
          data-cid="${c.id}">
        <div class="gc-th-inner">
          <span class="gc-th-drag-grip${hasFilter ? ' filter-active' : ''}"
                data-cid="${c.id}"
                title="${hasFilter ? 'Filter active: ' + this._filterSummary(c.id) : 'Click to filter · Drag to reorder'}">⠿</span>
          <span class="gc-th-sort-area" data-cid="${c.id}">
            <span class="gc-th-label">${c.label}</span>
            ${sortIcon}
          </span>
        </div>
        <div class="resizer" data-cid="${c.id}"></div>
      </th>`;
  }

  _filterSummary(colId) {
    const f = this.filters[colId];
    if (!f) return '';
    const labels = { contains:'Contains', startswith:'Starts with', endswith:'Ends with',
      equals:'=', notequals:'≠', gt:'>', lt:'<', between:'Between' };
    const op = labels[f.op] || f.op;
    return f.op === 'between' ? `${op} ${f.val1} and ${f.val2}` : `${op} "${f.val1}"`;
  }

  _renderRows(cols, rows) {
    if (!rows.length)
      return `<tr><td colspan="${cols.length}" class="gc-no-data">No matching records</td></tr>`;
    return rows.map(row =>
      `<tr>${cols.map(c => {
        const v = row[c.id] !== undefined ? row[c.id] : '';
        const align = c.align ? `text-align:${c.align};` : '';
        return `<td style="${align}">${v}</td>`;
      }).join('')}</tr>`
    ).join('');
  }

  /* ═══════════════════════════════════════════
     EVENT BINDING
  ═══════════════════════════════════════════ */

  _bindGridEvents() {
    const c   = document.getElementById(this.containerId);
    const uid = this.gridId;

    /* ── Sort ── */
    c.querySelectorAll('.gc-th-sort-area').forEach(area => {
      area.addEventListener('click', e => {
        if (e.target.closest('.gc-th-drag-grip')) return;
        e.stopPropagation();
        const cid = area.dataset.cid;
        if (this.sortCol === cid) this.sortDir *= -1;
        else { this.sortCol = cid; this.sortDir = 1; }
        this.render();
      });
    });

    /* ── Grip: click-to-filter + mousedown-drag-to-reorder ── */
    c.querySelectorAll('.gc-th-drag-grip').forEach(grip => {
      grip.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        e.preventDefault(); // prevent text selection during drag

        const cid    = grip.dataset.cid;
        const startX = e.clientX;
        const startY = e.clientY;
        let dragging = false;
        let dropCid  = null;
        let dropBefore = false;

        const clearIndicators = () =>
          c.querySelectorAll('.gc-th').forEach(x =>
            x.classList.remove('gc-th-drag-left', 'gc-th-drag-right')
          );

        const onMove = e => {
          if (!dragging) {
            if (Math.abs(e.clientX - startX) < 6 && Math.abs(e.clientY - startY) < 6) return;
            dragging = true;
            grip.closest('.gc-th')?.classList.add('gc-th-dragging');
            document.body.style.cursor = 'grabbing';
          }

          clearIndicators();
          dropCid = null;

          // Find the th under the cursor (skip the one being dragged)
          const dragTh = grip.closest('.gc-th');
          for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
            if (el.classList.contains('gc-th') && el !== dragTh) {
              const rect = el.getBoundingClientRect();
              dropBefore = e.clientX < rect.left + rect.width / 2;
              el.classList.add(dropBefore ? 'gc-th-drag-left' : 'gc-th-drag-right');
              dropCid = el.dataset.cid;
              break;
            }
          }
        };

        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          document.body.style.cursor = '';

          grip.closest('.gc-th')?.classList.remove('gc-th-dragging');
          clearIndicators();

          if (!dragging) {
            // Treat as click → open/close filter popup
            if (this._activeFilterCol === cid && this._fpop.classList.contains('open'))
              this._closeFilterPopup();
            else
              this._openFilterPopup(cid, grip);
          } else if (dropCid && dropCid !== cid) {
            // Drop → reorder columns
            const arr = [...this.visibleCols];
            const fi  = arr.indexOf(cid);
            arr.splice(fi, 1);
            let ti = arr.indexOf(dropCid);
            if (!dropBefore) ti += 1;
            arr.splice(ti, 0, cid);
            this.visibleCols = arr;
            this.render();
          }
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });

    /* ── Gear ── */
    document.getElementById(`gc-gear-${uid}`)?.addEventListener('click', e => {
      e.stopPropagation();
      this._openColCfgPopup(e.currentTarget);
    });

    /* ── Save View button ── */
    document.getElementById(`gc-savecfg-${uid}`)?.addEventListener('click', e => {
      e.stopPropagation();
      this._openSavePopup(e.currentTarget);
    });

    /* ── View dropdown ── */
    document.getElementById(`gc-cfg-sel-${uid}`)?.addEventListener('change', e => {
      this.loadConfig(e.target.value);
    });

    /* ── Collapse toggle ── */
    document.getElementById(`gc-collapse-${uid}`)?.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.render();
    });

    /* ── Column resize ── */
    this._bindResizers();
  }

  _refreshViewDropdown() {
    const sel = document.getElementById(`gc-cfg-sel-${this.gridId}`);
    if (!sel) return;
    const opts = Object.keys(this.savedConfigs)
      .map(n => `<option value="${n}"${n === this.configName ? ' selected' : ''}>${n}</option>`)
      .join('');
    sel.innerHTML = `<option value=""${!this.configName ? ' selected' : ''}>— Default —</option>${opts}`;
    sel.value = this.configName || '';
  }

  _bindResizers() {
    const c = document.getElementById(this.containerId);
    c.querySelectorAll('.resizer').forEach(resizer => {
      let startX, startW, th;

      resizer.addEventListener('mousedown', e => {
        th     = resizer.closest('th');
        startX = e.pageX;
        startW = th.offsetWidth;
        resizer.classList.add('active');
        document.body.style.cursor = 'col-resize';
        e.preventDefault();
        e.stopPropagation();

        const onMove = e => {
          const w = Math.max(50, startW + e.pageX - startX);
          th.style.width    = w + 'px';
          th.style.minWidth = w + 'px';
        };

        const onUp = () => {
          resizer.classList.remove('active');
          document.body.style.cursor = '';
          // Persist the new width into state
          const cid = th.dataset.cid;
          if (cid) this.colWidths[cid] = parseInt(th.style.width);
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });
  }
}
