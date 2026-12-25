import { sb, withCampus } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { DOC_KINDS, fileSize, groupDocuments, storagePath, validatePdf } from '../lib/documents.js';

const BUCKET = 'official-timetables';
const urlFor = path=>sb ? sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : '#';

/* Student side: the official PDFs the university released, newest first. */
export function renderOfficialDocuments(){
  const groups = groupDocuments(state.documents);
  if(!state.caps.v5 || !groups.length) return null;
  const card = document.createElement('div'); card.className = 'card'; card.id = 'officialDocs';
  card.innerHTML = `<h2><span class="htitle">Official timetables</span></h2>
    <div class="muted" style="margin-bottom:8px;">The PDFs released by the university. Needs a connection to open.</div>` +
    groups.map(g=>`<div class="coursegroup"><div class="cgtitle">${esc(g.label)}</div>${g.docs.map(d=>`
      <div class="row" style="justify-content:space-between;margin:6px 0;"><div><b>${esc(d.title)}</b>
        <div class="muted">${esc([d.semester, fileSize(d.size_bytes)].filter(Boolean).join(' · '))}</div></div>
        <a class="btn small secondary" href="${esc(urlFor(d.file_path))}" target="_blank" rel="noopener">Open PDF</a></div>`).join('')}</div>`).join('');
  return card;
}

/* Admin side: upload, list and remove the PDFs of the campus. */
export function renderAdminDocuments(){
  const card = document.createElement('div'); card.className = 'card';
  if(!state.caps.v5){
    card.innerHTML = `<div class="infobox">Official PDFs switch on once <code>supabase/migrations/005_levels_groups_study_documents.sql</code> has been run in the Supabase SQL editor.</div>`;
    return card;
  }
  card.innerHTML = `<h2><span class="htitle">More official PDFs</span> <span class="pill">${state.documents.length}</span></h2>
    <p class="muted" style="margin:0 0 10px;">Exam, room and faculty timetables, listed for students under Official PDFs.</p>
    <div class="field"><label for="docKind">Type</label><select id="docKind">${DOC_KINDS.map(k=>`<option value="${k.id}">${esc(k.label)}</option>`).join('')}</select></div>
    <div class="field"><label for="docTitle">Title</label><input id="docTitle" maxlength="140" placeholder="e.g. Semester 1 class timetable, Faculty of Science"></div>
    <div class="field"><label for="docSem">Semester (optional)</label><input id="docSem" maxlength="80" value="${esc(state.meta.semester && state.meta.semester !== 'Not set yet' ? state.meta.semester : '')}"></div>
    <div class="field"><label for="docFile">PDF file (up to 25 MB)</label><input id="docFile" type="file" accept="application/pdf,.pdf"></div>
    <button class="btn" id="docUpload">Upload</button>
    <div class="tablewrap" style="margin-top:14px;"><table class="admintbl"><thead><tr><th>Title</th><th>Type</th><th></th></tr></thead><tbody>
      ${state.documents.map(d=>`<tr><td><a href="${esc(urlFor(d.file_path))}" target="_blank" rel="noopener">${esc(d.title)}</a></td>
        <td>${esc(DOC_KINDS.find(k=>k.id===d.kind)?.label || d.kind)}</td>
        <td><button class="btn small danger" data-deldoc="${esc(d.id)}">Delete</button></td></tr>`).join('')
        || `<tr><td colspan="3" class="muted" style="padding:14px;">No PDFs uploaded yet.</td></tr>`}</tbody></table></div>`;
  const q = s=>card.querySelector(s);
  q('#docUpload').onclick = async ()=>{
    const file = q('#docFile').files[0];
    const title = q('#docTitle').value.trim();
    const err = validatePdf(file) || (title ? '' : 'Give the PDF a title');
    if(err){ toast(err); return; }
    const btn = q('#docUpload'); btn.disabled = true;
    const path = storagePath(state.campusId, file.name);
    const up = await sb.storage.from(BUCKET).upload(path, file, { contentType:'application/pdf' });
    if(up.error){ btn.disabled = false; toast('Upload failed: ' + up.error.message); return; }
    const { data, error } = await sb.from('official_documents').insert(withCampus({
      kind:q('#docKind').value, title, semester:q('#docSem').value.trim() || null, file_path:path, file_name:file.name, size_bytes:file.size,
    })).select().single();
    btn.disabled = false;
    if(error){ await sb.storage.from(BUCKET).remove([path]); toast('Could not save: ' + error.message); return; }
    state.documents.unshift(data); toast('PDF uploaded'); render();
  };
  card.querySelectorAll('[data-deldoc]').forEach(b=>{
    b.onclick = async ()=>{
      if(!confirm('Delete this PDF? Students will no longer see it.')) return;
      const id = b.getAttribute('data-deldoc');
      const doc = state.documents.find(d=>d.id === id);
      const { error } = await sb.from('official_documents').delete().eq('id', id);
      if(error){ toast(error.message); return; }
      if(doc) await sb.storage.from(BUCKET).remove([doc.file_path]);
      state.documents = state.documents.filter(d=>d.id !== id); toast('PDF deleted'); render();
    };
  });
  return card;
}
