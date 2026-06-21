/* =============================================
   APP — INIT, STATE, SAVE/LOAD, UTILS
   ============================================= */

const state = {
  adapt: false,
  selId:  null,
  layout: null,
  saved:  {},
};

/* ─── Init ─── */
function init() {
  const sv = localStorage.getItem('sap_v2_saved');
  if (sv) state.saved = JSON.parse(sv);

  const cur = localStorage.getItem('sap_v2_current');
  if (cur && state.saved[cur]) {
    state.layout = JSON.parse(JSON.stringify(state.saved[cur]));
  } else {
    state.layout = createDefaultLayout();
  }

  refreshLayoutSel();
  render();

  // Click outside sections to deselect
  document.getElementById('pageRows').addEventListener('click', e => {
    if (state.adapt && !e.target.closest('.sec')) {
      state.selId = null;
      render();
      wireAdaptHandlers();
    }
  });
}

/* ─── Helpers ─── */
function findSection(secId) {
  for (const row of state.layout.rows) {
    const s = row.sections.find(x => x.id === secId);
    if (s) return s;
  }
  return null;
}

/* ─── Section actions ─── */
function toggleCollapse(secId, rowId) {
  const s = findSection(secId);
  if (s) { s.collapsed = !s.collapsed; render(); if (state.adapt) wireAdaptHandlers(); }
}

/* ─── Save / Load ─── */
function openSave() {
  document.getElementById('lname').value = state.layout.name !== 'Default Layout' ? state.layout.name : '';
  document.getElementById('modal').classList.add('open');
  setTimeout(() => document.getElementById('lname').focus(), 80);
}
function closeSave() { document.getElementById('modal').classList.remove('open'); }

function saveLayout() {
  const name = document.getElementById('lname').value.trim();
  if (!name) { toast('Enter a layout name', 'err'); return; }
  const copy = JSON.parse(JSON.stringify(state.layout));
  copy.name = name;
  state.saved[name] = copy;
  state.layout.name = name;
  localStorage.setItem('sap_v2_saved', JSON.stringify(state.saved));
  localStorage.setItem('sap_v2_current', name);
  refreshLayoutSel();
  document.getElementById('layoutSel').value = name;
  closeSave();
  toast(`Layout "${name}" saved!`, 'ok');
}

function loadLayout(name) {
  if (name === '_default') {
    state.layout = createDefaultLayout();
    localStorage.removeItem('sap_v2_current');
  } else if (state.saved[name]) {
    state.layout = JSON.parse(JSON.stringify(state.saved[name]));
    localStorage.setItem('sap_v2_current', name);
  }
  state.selId = null;
  render();
  if (state.adapt) wireAdaptHandlers();
  toast(`Loaded "${name === '_default' ? 'Default' : name}"`, 'ok');
}

function resetLayout() {
  if (!confirm('Reset to default layout? Unsaved changes will be lost.')) return;
  state.layout = createDefaultLayout();
  state.selId  = null;
  document.getElementById('layoutSel').value = '_default';
  render();
  if (state.adapt) wireAdaptHandlers();
  toast('Reset to default');
}

function refreshLayoutSel() {
  const sel = document.getElementById('layoutSel');
  sel.innerHTML = '<option value="_default">Default Layout</option>';
  Object.keys(state.saved).forEach(name => {
    const o = document.createElement('option');
    o.value = name; o.textContent = name;
    sel.appendChild(o);
  });
}

/* ─── Toast ─── */
function toast(msg, type = '') {
  const c = document.getElementById('toasts');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => {
    t.style.transition = 'opacity .3s'; t.style.opacity = '0';
    setTimeout(() => t.remove(), 300);
  }, 2500);
}

/* ─── Keyboard shortcuts ─── */
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key === 'A') toggleAdapt();
  if (e.key === 'Escape' && state.adapt) toggleAdapt();
});

/* ─── Enter key in save modal ─── */
document.addEventListener('DOMContentLoaded', () => {
  const inp = document.getElementById('lname');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') saveLayout(); });
  init();
});
