import { decideRoleRequest, loadRoleRequests } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { ago } from '../lib/feed.js';
import { roleLabel } from '../lib/workspaces.js';

/* Admin: people asking for a lecturer, class rep or admin role. */
export async function loadRequestCount(){
  if(!state.caps.v6) return 0;
  try{ state.pendingRequests = (await loadRoleRequests()).length; }catch{ state.pendingRequests = 0; }
  return state.pendingRequests;
}

export async function renderAdminRequests(){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'requestsCard';
  let list = [];
  try{ list = await loadRoleRequests(); }catch(err){ card.innerHTML = `<div class="warnbox">Could not load requests: ${esc(err.message)}</div>`; return card; }
  state.pendingRequests = list.length;
  const campus = id=>state.campuses.find(c=>c.id === id)?.name || id;
  card.innerHTML = `<h2><span class="htitle">Role requests</span>${list.length ? ` <span class="tag">${list.length}</span>` : ''}</h2>
    <p class="muted" style="margin-top:0;">People who signed up and asked for a role. Approving gives them access straight away.</p>
    ${list.length ? list.map(r=>`<div class="reqrow" data-req="${esc(r.id)}">
        <div class="reqwho"><b>${esc(r.display_name || r.email)}</b> <span class="muted">${esc(r.email)}</span>
          <div class="muted">${esc(roleLabel(r.role))} · ${esc(campus(r.campus_id))} · ${esc(ago(r.created_at))}</div>
          ${r.note ? `<div class="reqnote">${esc(r.note)}</div>` : ''}</div>
        <div class="row"><button class="btn small" data-ok="${esc(r.id)}">Approve</button><button class="btn small secondary" data-no="${esc(r.id)}">Reject</button></div>
      </div>`).join('') : '<div class="empty-state">No one is waiting for a role.</div>'}`;
  const decide = async (id, ok)=>{
    try{ await decideRoleRequest(id, ok); toast(ok ? 'Approved. They can now use that role.' : 'Rejected'); render(); }
    catch(err){ toast(err.message); }
  };
  card.querySelectorAll('[data-ok]').forEach(b=>{ b.onclick = ()=>decide(b.dataset.ok, true); });
  card.querySelectorAll('[data-no]').forEach(b=>{ b.onclick = ()=>decide(b.dataset.no, false); });
  return card;
}
