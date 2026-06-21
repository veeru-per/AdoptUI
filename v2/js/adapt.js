/* =============================================
   ADAPT MODE — DRAG/DROP & FIELD MANAGEMENT
   ============================================= */

/* ── Field picker state ── */
let fpSecId = null;

function toggleAdapt() {
  closeFieldPicker();
  state.adapt = !state.adapt;
  state.selId = null;
  const btn=document.getElementById('adaptBtn'),banner=document.getElementById('adaptBanner'),tb=document.getElementById('adaptToolbar'),body=document.body;
  if (state.adapt) {
    btn.classList.add('on'); btn.textContent='✕ Exit Adapt UI';
    banner.style.display='block'; tb.classList.add('open'); body.classList.add('adapt-on');
  } else {
    btn.classList.remove('on'); btn.textContent='✏ Adapt UI';
    banner.style.display='none'; tb.classList.remove('open'); body.classList.remove('adapt-on');
  }
  render();
  if (state.adapt) wireAdaptHandlers();
}

function selectSection(secId) {
  state.selId = (state.selId === secId) ? null : secId;
  render();
  if (state.adapt) wireAdaptHandlers();
}

function wireAdaptHandlers() {
  wireSectionDragHandles();
  wireDropZones();
  wireCpItemDrag();
  wireSectionResize();
  wireFormFieldDrag();
  wireColDropZoneClicks();
}

/* ── Section drag (mouse-based) ── */
const dragState = { active:false, secId:null, rowId:null };

function wireSectionDragHandles() {
  document.querySelectorAll('.sec-drag-handle').forEach(h => h.addEventListener('mousedown', startSectionDrag));
}

function startSectionDrag(e) {
  if (!state.adapt) return;
  e.preventDefault();
  dragState.active=true; dragState.secId=e.currentTarget.dataset.secId; dragState.rowId=e.currentTarget.dataset.rowId;
  const ghost=document.getElementById('dragGhost'), sec=findSection(dragState.secId);
  ghost.textContent='📦 '+(sec?sec.title:dragState.secId);
  ghost.style.display='block'; ghost.style.left=(e.clientX+14)+'px'; ghost.style.top=(e.clientY-14)+'px';
  const wrap=document.querySelector('.sec-wrap[data-sec-id="'+dragState.secId+'"]');
  if (wrap) wrap.classList.add('dragging-ghost');
  document.body.classList.add('dragging-cursor');
  showDropZones();
  document.addEventListener('mousemove', onSectionDragMove);
  document.addEventListener('mouseup', onSectionDrop);
}

function onSectionDragMove(e) {
  const ghost=document.getElementById('dragGhost');
  ghost.style.left=(e.clientX+14)+'px'; ghost.style.top=(e.clientY-14)+'px';
  let nearest=null, nearDist=Infinity;
  document.querySelectorAll('.row-drop-zone,.col-drop-zone').forEach(dz => {
    const r=dz.getBoundingClientRect(), d=Math.hypot(e.clientX-(r.left+r.width/2), e.clientY-(r.top+r.height/2));
    if (d<nearDist&&d<80){nearDist=d;nearest=dz;} dz.classList.remove('drag-over');
  });
  if (nearest) nearest.classList.add('drag-over');
}

function onSectionDrop(e) {
  document.removeEventListener('mousemove', onSectionDragMove);
  document.removeEventListener('mouseup', onSectionDrop);
  document.getElementById('dragGhost').style.display='none';
  document.body.classList.remove('dragging-cursor');
  const wrap=document.querySelector('.sec-wrap[data-sec-id="'+dragState.secId+'"]');
  if (wrap) wrap.classList.remove('dragging-ghost');
  const target=document.querySelector('.row-drop-zone.drag-over,.col-drop-zone.drag-over');
  if (target) performDrop(target);
  dragState.active=false; dragState.secId=null; dragState.rowId=null;
  hideDropZones(); render(); wireAdaptHandlers();
}

function performDrop(zone) {
  const {secId,rowId:srcRowId}=dragState;
  const srcRow=state.layout.rows.find(r=>r.id===srcRowId); if (!srcRow) return;
  const secIdx=srcRow.sections.findIndex(s=>s.id===secId); if (secIdx===-1) return;
  const [movedSec]=srcRow.sections.splice(secIdx,1);
  if (srcRow.sections.length===0) state.layout.rows=state.layout.rows.filter(r=>r.id!==srcRowId);
  if (zone.dataset.dropType==='row') {
    let ri=Math.min(parseInt(zone.dataset.rowIdx),state.layout.rows.length);
    state.layout.rows.splice(ri,0,{id:'row_'+Date.now(),sections:[movedSec]});
  } else if (zone.dataset.dropType==='col') {
    const tr=state.layout.rows.find(r=>r.id===zone.dataset.rowId);
    if (tr) tr.sections.splice(parseInt(zone.dataset.colIdx),0,movedSec);
    else state.layout.rows.push({id:'row_'+Date.now(),sections:[movedSec]});
  }
  toast('Section moved');
}

function wireDropZones() {}

/* ── Section resize ── */
let resizeHandle=null;
function wireSectionResize() {
  document.querySelectorAll('.sec-resize-handle').forEach(h=>h.addEventListener('mousedown',startSecResize));
}
function startSecResize(e) {
  e.preventDefault();
  const secId=e.currentTarget.dataset.secId, rowId=e.currentTarget.dataset.rowId;
  const row=state.layout.rows.find(r=>r.id===rowId); if (!row) return;
  const si=row.sections.findIndex(s=>s.id===secId), nextSec=row.sections[si+1]; if (!nextSec) return;
  resizeHandle={row,si,x0:e.clientX,f0:row.sections[si].flex||1,totalFlex:(row.sections[si].flex||1)+(nextSec.flex||1)};
  document.addEventListener('mousemove',onSecResize); document.addEventListener('mouseup',stopSecResize);
}
function onSecResize(e) {
  if (!resizeHandle) return;
  const {row,si,x0,f0,totalFlex}=resizeHandle;
  const rowEl=document.querySelector('.row[data-row-id="'+row.id+'"]'); if (!rowEl) return;
  const newF0=Math.max(0.2,f0+(e.clientX-x0)/rowEl.offsetWidth*totalFlex);
  const newF1=Math.max(0.2,totalFlex-newF0);
  row.sections[si].flex=parseFloat(newF0.toFixed(2)); row.sections[si+1].flex=parseFloat(newF1.toFixed(2));
  const wraps=rowEl.querySelectorAll('.sec-wrap'); let vi=0;
  row.sections.forEach(s=>{ if (!s.visible) return; if (wraps[vi]) wraps[vi].style.flex=s.flex; vi++; });
}
function stopSecResize() {
  if (resizeHandle) {
    const {row, si} = resizeHandle;
    const nextSec = row.sections[si + 1];
    // If the next section was squeezed below 25% of total flex, push it to a new row
    if (nextSec && nextSec.flex < 0.25 * ((row.sections[si].flex||1) + (nextSec.flex||1))) {
      row.sections.splice(si + 1, 1);
      const rowIdx = state.layout.rows.indexOf(row);
      nextSec.flex = 1;
      state.layout.rows.splice(rowIdx + 1, 0, { id: 'row_' + Date.now(), sections: [nextSec] });
      toast('"' + nextSec.title + '" moved to new row');
    }
  }
  resizeHandle = null;
  document.removeEventListener('mousemove', onSecResize);
  document.removeEventListener('mouseup', stopSecResize);
  render(); wireAdaptHandlers();
}

/* ── Config panel item drag ── */
function wireCpItemDrag() {
  document.querySelectorAll('[id^="cpf-"]').forEach(list => {
    const sid=list.id.replace('cpf-',''); if (!findSection(sid)) return;
    wireItemDragInList(list,'fid',(f,t)=>reorderField(sid,f,t));
  });
  document.querySelectorAll('[id^="cpc-"]').forEach(list => {
    const sid=list.id.replace('cpc-',''); if (!findSection(sid)) return;
    wireItemDragInList(list,'cid',(f,t)=>reorderCol(sid,f,t));
  });
}
function wireItemDragInList(list,attr,onDrop) {
  list.querySelectorAll('.cp-item').forEach(item => {
    item.addEventListener('dragstart',e=>{e.dataTransfer.setData(attr,item.dataset[attr]);item.classList.add('dragging');e.stopPropagation();});
    item.addEventListener('dragend',()=>{item.classList.remove('dragging');list.querySelectorAll('.cp-item').forEach(i=>i.classList.remove('dragover'));});
    item.addEventListener('dragover',e=>{e.preventDefault();item.classList.add('dragover');});
    item.addEventListener('dragleave',()=>item.classList.remove('dragover'));
    item.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();item.classList.remove('dragover');const f=e.dataTransfer.getData(attr),t=item.dataset[attr];if(f&&t&&f!==t)onDrop(f,t);});
  });
}

/* ── Field management ── */
function reorderField(secId,fromId,toId) {
  const sec=findSection(secId); if (!sec) return;
  const fi=sec.fields.indexOf(fromId),ti=sec.fields.indexOf(toId); if (fi<0||ti<0) return;
  sec.fields.splice(fi,1); sec.fields.splice(ti,0,fromId);
  render(); wireAdaptHandlers(); toast('Field reordered');
}
function addField(secId,fid) {
  const sec=findSection(secId); if (!sec||sec.fields.includes(fid)) return;
  sec.fields.push(fid); render(); wireAdaptHandlers(); toast('Field added');
}
function removeField(secId,fid) {
  const sec=findSection(secId); if (!sec) return;
  sec.fields=sec.fields.filter(x=>x!==fid); render(); wireAdaptHandlers(); toast('Field removed');
}

/* ── Column management ── */
function reorderCol(secId,fromId,toId) {
  const sec=findSection(secId); if (!sec) return;
  const fi=sec.columns.indexOf(fromId),ti=sec.columns.indexOf(toId); if (fi<0||ti<0) return;
  sec.columns.splice(fi,1); sec.columns.splice(ti,0,fromId);
  render(); wireAdaptHandlers(); toast('Column reordered');
}
function addCol(secId,cid) {
  const sec=findSection(secId); if (!sec||sec.columns.includes(cid)) return;
  sec.columns.push(cid); render(); wireAdaptHandlers(); toast('Column added');
}
function removeCol(secId,cid) {
  const sec=findSection(secId); if (!sec) return;
  sec.columns=sec.columns.filter(x=>x!==cid); render(); wireAdaptHandlers(); toast('Column hidden');
}
function setColWidth(cid,val) {
  if (!state.layout.colWidths) state.layout.colWidths={};
  state.layout.colWidths[cid]=Math.max(50,parseInt(val)||100);
  render(); wireAdaptHandlers();
}

/* ── Add section / row (toolbar) ── */
function addSectionToExistingRow() {
  const name=prompt('Section name:'); if (!name) return;
  if (state.layout.rows.length===0){addNewRowSection(name);return;}
  const row=state.layout.rows[state.layout.rows.length-1];
  row.sections.push({id:'sec_'+Date.now(),title:name,type:'form',visible:true,collapsed:false,flex:1,fields:[]});
  render(); wireAdaptHandlers(); toast('"'+name+'" added to last row');
}
function addNewRowSection(name) {
  const n=name||prompt('Section name:'); if (!n) return;
  state.layout.rows.push({id:'row_'+Date.now(),sections:[{id:'sec_'+Date.now(),title:n,type:'form',visible:true,collapsed:false,flex:1,fields:[]}]});
  render(); wireAdaptHandlers(); toast('New row with "'+n+'" added');
}

/* ── Column resize (view mode) ── */
let colResize=null;
function startResize(e,cid) {
  e.preventDefault(); const th=e.target.closest('th');
  colResize={cid,x0:e.clientX,w0:th.offsetWidth};
  document.addEventListener('mousemove',onColResize); document.addEventListener('mouseup',stopColResize);
  e.target.classList.add('active');
}
function onColResize(e) {
  if (!colResize) return;
  const nw=Math.max(50,colResize.w0+(e.clientX-colResize.x0));
  if (!state.layout.colWidths) state.layout.colWidths={};
  state.layout.colWidths[colResize.cid]=nw;
  const table=document.getElementById('linesTable'); if (!table) return;
  const th=table.querySelector('th[data-cid="'+colResize.cid+'"]');
  if (th){th.style.minWidth=nw+'px';th.style.width=nw+'px';}
  const ci=th?Array.from(table.querySelectorAll('th')).indexOf(th):-1;
  if (ci>=0) table.querySelectorAll('td:nth-child('+(ci+1)+')').forEach(td=>{td.style.minWidth=nw+'px';td.style.maxWidth=nw+'px';});
}
function stopColResize() {
  colResize=null; document.removeEventListener('mousemove',onColResize); document.removeEventListener('mouseup',stopColResize);
  document.querySelectorAll('.resizer').forEach(r=>r.classList.remove('active'));
}

/* =============================================
   DIRECT FIELD DRAG — cross-section + new section
   ============================================= */

function activateFieldDragUI(sourceSid) {
  document.querySelectorAll('.sec-wrap').forEach(wrap => {
    const sid=wrap.dataset.secId, sec=findSection(sid);
    if (!sec||sec.type!=='form'||sid===sourceSid) return;
    const hd=wrap.querySelector('.sec-hd'); if (hd) hd.classList.add('sec-hd-target');
  });
  const nz=document.getElementById('newSecZone'); if (nz) nz.classList.add('visible');
}

function deactivateFieldDragUI() {
  document.querySelectorAll('.sec-hd-target,.sec-hd-hover').forEach(el=>el.classList.remove('sec-hd-target','sec-hd-hover'));
  const nz=document.getElementById('newSecZone'); if (nz) nz.classList.remove('visible','nz-hover');
}

function clearFieldDropIndicators() {
  document.querySelectorAll('.ff-drop-before,.ff-drop-after').forEach(el=>el.classList.remove('ff-drop-before','ff-drop-after'));
}

function placeField(fromSid,fromFid,toSid,toFid,insertBefore) {
  const fromSec=findSection(fromSid), toSec=findSection(toSid);
  if (!fromSec||!toSec) return;
  fromSec.fields=fromSec.fields.filter(x=>x!==fromFid);
  if (toFid) {
    const ti=toSec.fields.indexOf(toFid);
    if (ti===-1) toSec.fields.push(fromFid);
    else toSec.fields.splice(insertBefore?ti:ti+1,0,fromFid);
  } else {
    toSec.fields.push(fromFid);
  }
  render(); wireAdaptHandlers();
}

function wireFormFieldDrag() {

  /* 1. Field → Field (same or different section) */
  document.querySelectorAll('.ff-adapt[data-fid]').forEach(ff => {
    const mySecId = (ff.closest('.fgrid')||{}).dataset && ff.closest('.fgrid').dataset.sid || null;

    ff.addEventListener('dragstart', e => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('ff-fid', ff.dataset.fid);
      e.dataTransfer.setData('ff-sid', mySecId||'');
      setTimeout(()=>{ ff.classList.add('ff-dragging'); if(mySecId) activateFieldDragUI(mySecId); },0);
    });

    ff.addEventListener('dragend', () => {
      ff.classList.remove('ff-dragging');
      clearFieldDropIndicators(); deactivateFieldDragUI();
    });

    ff.addEventListener('dragover', e => {
      e.preventDefault(); e.stopPropagation();
      clearFieldDropIndicators();
      const r=ff.getBoundingClientRect();
      ff.classList.add(e.clientX < r.left+r.width/2 ? 'ff-drop-before' : 'ff-drop-after');
      e.dataTransfer.dropEffect='move';
    });

    ff.addEventListener('dragleave', e => {
      if (!ff.contains(e.relatedTarget)) ff.classList.remove('ff-drop-before','ff-drop-after');
    });

    ff.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation();
      const draggedFid=e.dataTransfer.getData('ff-fid');
      const draggedSid=e.dataTransfer.getData('ff-sid');
      const targetFid=ff.dataset.fid;
      const tg=ff.closest('.fgrid'); const targetSid=tg?tg.dataset.sid:null;
      clearFieldDropIndicators(); deactivateFieldDragUI();
      if (!draggedFid||!targetSid||draggedFid===targetFid) return;
      const r=ff.getBoundingClientRect();
      placeField(draggedSid,draggedFid,targetSid,targetFid, e.clientX<r.left+r.width/2);
      toast(draggedSid===targetSid?'Field reordered':'Field moved to section');
    });
  });

  /* 2. Empty slots → drag-drop appends, click opens field picker */
  document.querySelectorAll('.field-slot-empty').forEach(slot => {
    const targetSid=slot.dataset.sid;
    slot.addEventListener('dragover', e=>{ e.preventDefault(); e.stopPropagation(); slot.classList.add('field-slot-active'); e.dataTransfer.dropEffect='move'; });
    slot.addEventListener('dragleave', ()=>slot.classList.remove('field-slot-active'));
    slot.addEventListener('drop', e=>{
      e.preventDefault(); e.stopPropagation();
      slot.classList.remove('field-slot-active');
      const draggedFid=e.dataTransfer.getData('ff-fid'), draggedSid=e.dataTransfer.getData('ff-sid');
      clearFieldDropIndicators(); deactivateFieldDragUI();
      if (!draggedFid||!targetSid) return;
      placeField(draggedSid,draggedFid,targetSid,null,false);
      toast(draggedSid===targetSid?'Field moved to end':'Field moved to section');
    });
    slot.addEventListener('click', e=>{
      e.stopPropagation();
      openFieldPicker(targetSid, slot);
    });
  });

  /* 3. Section headers (highlighted during drag) → append field there */
  document.querySelectorAll('.sec-hd.sec-hd-target').forEach(hd => {
    const wrap=hd.closest('.sec-wrap'); const targetSid=wrap?wrap.dataset.secId:null; if (!targetSid) return;
    hd.addEventListener('dragover', e=>{ e.preventDefault(); e.stopPropagation(); hd.classList.add('sec-hd-hover'); e.dataTransfer.dropEffect='move'; });
    hd.addEventListener('dragleave', e=>{ if (!hd.contains(e.relatedTarget)) hd.classList.remove('sec-hd-hover'); });
    hd.addEventListener('drop', e=>{
      e.preventDefault(); e.stopPropagation();
      const draggedFid=e.dataTransfer.getData('ff-fid'), draggedSid=e.dataTransfer.getData('ff-sid');
      clearFieldDropIndicators(); deactivateFieldDragUI();
      if (!draggedFid) return;
      placeField(draggedSid,draggedFid,targetSid,null,false);
      const sec=findSection(targetSid);
      toast('Field moved to "'+(sec?sec.title:targetSid)+'"');
    });
  });

  /* 4. New section drop zone */
  const nz=document.getElementById('newSecZone');
  if (!nz) return;
  nz.addEventListener('dragover', e=>{ e.preventDefault(); nz.classList.add('nz-hover'); e.dataTransfer.dropEffect='copy'; });
  nz.addEventListener('dragleave', e=>{ if (!nz.contains(e.relatedTarget)) nz.classList.remove('nz-hover'); });
  nz.addEventListener('drop', e=>{
    e.preventDefault();
    nz.classList.remove('nz-hover','visible');
    const draggedFid=e.dataTransfer.getData('ff-fid'), draggedSid=e.dataTransfer.getData('ff-sid');
    deactivateFieldDragUI();
    if (!draggedFid) return;
    const name=prompt('Name for the new section:'); if (!name) return;
    const newSec={id:'sec_'+Date.now(),title:name,type:'form',visible:true,collapsed:false,flex:1,fields:[]};
    state.layout.rows.push({id:'row_'+Date.now(),sections:[newSec]});
    const fromSec=findSection(draggedSid); if (fromSec) fromSec.fields=fromSec.fields.filter(x=>x!==draggedFid);
    newSec.fields.push(draggedFid);
    render(); wireAdaptHandlers(); toast('"'+name+'" created with field');
  });
}

/* =============================================
   FIELD PICKER POPUP
   ============================================= */

function openFieldPicker(secId, nearEl) {
  fpSecId = secId;
  const overlay = document.getElementById('fpOverlay');
  const popup   = document.getElementById('fpPopup');
  const search  = document.getElementById('fpSearch');
  if (!overlay || !popup) return;

  // Position near the clicked element
  const rect = nearEl ? nearEl.getBoundingClientRect() : null;
  if (rect) {
    let top  = rect.bottom + 6;
    let left = rect.left;
    // Keep popup within viewport
    const vpW = window.innerWidth, vpH = window.innerHeight;
    if (left + 320 > vpW) left = vpW - 328;
    if (top + 420 > vpH) top = Math.max(8, rect.top - 426);
    popup.style.top  = top + 'px';
    popup.style.left = left + 'px';
  } else {
    popup.style.top  = '50%';
    popup.style.left = '50%';
    popup.style.transform = 'translate(-50%,-50%)';
  }

  if (search) search.value = '';
  overlay.classList.add('open');
  popup.classList.add('open');
  renderFieldPicker();
  if (search) setTimeout(() => search.focus(), 60);
}

function closeFieldPicker() {
  fpSecId = null;
  const overlay = document.getElementById('fpOverlay');
  const popup   = document.getElementById('fpPopup');
  if (overlay) overlay.classList.remove('open');
  if (popup)   popup.classList.remove('open');
  render();
  if (state.adapt) wireAdaptHandlers();
}

function renderFieldPicker() {
  const list = document.getElementById('fpList');
  const search = document.getElementById('fpSearch');
  if (!list || !fpSecId) return;
  const sec = findSection(fpSecId);
  if (!sec) return;

  const q = (search ? search.value.trim().toLowerCase() : '');
  const currentIds = new Set(sec.fields);
  const filtered = ALL_FIELDS.filter(f => !q || f.label.toLowerCase().includes(q) || f.id.toLowerCase().includes(q));

  const inSec   = filtered.filter(f => currentIds.has(f.id));
  const notInSec = filtered.filter(f => !currentIds.has(f.id));

  let html = '';

  if (inSec.length) {
    html += `<div class="fp-section-label">In this section</div>`;
    inSec.forEach(f => {
      html += `<div class="fp-item fp-added">
        <span class="fp-item-label">${f.label}</span>
        <span class="fp-item-type">${f.type}</span>
        <button class="fp-item-remove" onclick="fpRemoveField('${f.id}')">− Remove</button>
      </div>`;
    });
  }

  if (notInSec.length) {
    html += `<div class="fp-section-label">Available to add</div>`;
    notInSec.forEach(f => {
      html += `<div class="fp-item">
        <span class="fp-item-label">${f.label}</span>
        <span class="fp-item-type">${f.type}</span>
        <button class="fp-item-add" onclick="fpAddField('${f.id}')">＋ Add</button>
      </div>`;
    });
  }

  if (!inSec.length && !notInSec.length) {
    html = `<div class="fp-empty">No fields match "${q}"</div>`;
  }

  list.innerHTML = html;
}

function fpAddField(fid) {
  const sec = findSection(fpSecId);
  if (!sec || sec.fields.includes(fid)) return;
  sec.fields.push(fid);
  renderFieldPicker();
  toast('Field added');
}

function fpRemoveField(fid) {
  const sec = findSection(fpSecId);
  if (!sec) return;
  sec.fields = sec.fields.filter(x => x !== fid);
  renderFieldPicker();
  toast('Field removed');
}

/* ── Click col-drop-zones to insert a section between two existing ones ── */
function wireColDropZoneClicks() {
  document.querySelectorAll('.col-drop-zone').forEach(dz => {
    // Skip zones that are at the very edges of a row with only 1 section
    dz.addEventListener('click', e => {
      if (dragState.active) return;
      e.stopPropagation();
      const rowId  = dz.dataset.rowId;
      const colIdx = parseInt(dz.dataset.colIdx);
      const row    = state.layout.rows.find(r => r.id === rowId);
      if (!row) return;
      const name = prompt('New section name:');
      if (!name) return;
      row.sections.splice(colIdx, 0, {
        id: 'sec_' + Date.now(), title: name, type: 'form',
        visible: true, collapsed: false, flex: 1, fields: []
      });
      render(); wireAdaptHandlers();
      toast('"' + name + '" inserted');
    });
  });

  /* Click row-drop-zones to insert a new empty row */
  document.querySelectorAll('.row-drop-zone').forEach(dz => {
    dz.addEventListener('click', e => {
      if (dragState.active) return;
      e.stopPropagation();
      const rowIdx = parseInt(dz.dataset.rowIdx);
      const name   = prompt('New section name for the new row:');
      if (!name) return;
      state.layout.rows.splice(rowIdx, 0, {
        id: 'row_' + Date.now(),
        sections: [{ id: 'sec_' + Date.now(), title: name, type: 'form', visible: true, collapsed: false, flex: 1, fields: [] }]
      });
      render(); wireAdaptHandlers();
      toast('New row with "' + name + '" added');
    });
  });
}
