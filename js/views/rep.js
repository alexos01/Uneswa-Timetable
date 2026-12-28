import { sb } from '../db.js';
import { render } from '../render.js';
import { progName, state, yearLabel } from '../state.js';
import { afterInsert, esc, toast } from '../util.js';
import { repCourses } from '../lib/announcements.js';
import { announcementCard, sortAnnouncements } from './announcements.js';
import { renderTeachingSpace } from './lecturer.js';

/* Class rep
   A class rep is assigned module codes like a lecturer (lecturer_modules). They post
   class notices and move sessions for those codes, and post announcements to the
   courses those codes are taught on, optionally to one year. */
export const renderRep = ()=>renderTeachingSpace({ bodyId:'repBody', noticesTitle:'Upcoming notices for your modules',
  extraLeft:codes=>[renderCourseAnnouncementForm(codes)], extraRight:()=>[renderMyAnnouncements()] });

function renderCourseAnnouncementForm(codes){
  const card = document.createElement('div'); card.className = 'card';
  const courses = repCourses(state.modules, codes);
  card.innerHTML = `<h2><span class="htitle">Announce to your class</span></h2>
    ${courses.length ? '' : '<div class="warnbox">Your modules aren\'t on any course yet, so there is no class to announce to.</div>'}
    <div class="field"><label for="caCourse">Course</label><select id="caCourse">${courses.map(c=>`<option value="${esc(c.programme_id)}">${esc(progName(c.programme_id))}</option>`).join('')}</select></div>
    <div class="field"><label for="caYear">Year</label><select id="caYear"></select></div>
    <div class="field"><label for="caTitle">Title</label><input id="caTitle" maxlength="140" placeholder="e.g. Class meeting on Friday"></div>
    <div class="field"><label for="caBody">Message</label><textarea id="caBody" maxlength="4000" style="min-height:90px;font-family:inherit;font-size:14px;"></textarea></div>
    <button class="btn terracotta" id="caPost" ${courses.length?'':'disabled'}>Post to class</button>`;
  afterInsert(()=>{
    const q = id=>card.querySelector(id);
    const fillYears = ()=>{
      const c = courses.find(x=>x.programme_id===q('#caCourse').value);
      const years = c ? c.years : [];
      q('#caYear').innerHTML = `<option value="">All years</option>` + years.map(y=>`<option value="${y}" ${years.length===1?'selected':''}>${yearLabel(y)}</option>`).join('');
    };
    q('#caCourse').onchange = fillYears;
    fillYears();
    q('#caPost').onclick = async ()=>{
      const title = q('#caTitle').value.trim();
      if(!title){ toast('Give the announcement a title'); return; }
      const row = {
        campus_id: state.campusId, programme_id: q('#caCourse').value,
        year: q('#caYear').value ? Number(q('#caYear').value) : null,
        title, body: q('#caBody').value.trim(),
        author_name: state.staff?.display_name || null, created_by: state.session.user.id,
      };
      const btn = q('#caPost'); btn.disabled = true;
      const { data, error } = await sb.from('announcements').insert(row).select().single();
      btn.disabled = false;
      if(error){ toast('Could not post: '+error.message); return; }
      state.announcements.unshift(data);
      toast('Posted to your class');
      render();
    };
  });
  return card;
}

function renderMyAnnouncements(){
  const card = document.createElement('div'); card.className = 'card';
  const mine = sortAnnouncements(state.announcements.filter(a=>a.created_by===state.session.user.id));
  card.innerHTML = `<h2><span class="htitle">Your announcements</span>${mine.length ? ` <span class="tag">${mine.length}</span>` : ''}</h2>` +
    (mine.length ? mine.map(a=>announcementCard(a, `<div class="row" style="margin-top:8px;"><button class="btn small danger" data-delann="${esc(a.id)}">Delete</button></div>`)).join('')
      : '<div class="muted">Nothing posted yet.</div>');
  card.querySelectorAll('[data-delann]').forEach(b=>{
    b.onclick = async ()=>{
      if(!confirm('Delete this announcement?')) return;
      const id = b.getAttribute('data-delann');
      const { error } = await sb.from('announcements').delete().eq('id', id);
      if(error){ toast(error.message); return; }
      state.announcements = state.announcements.filter(x=>x.id!==id);
      toast('Announcement deleted'); render();
    };
  });
  return card;
}
