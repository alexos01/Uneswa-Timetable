/* In-memory stand-in for supabase-js used by the UI tests.
   The test runner serves this file in place of vendor/supabase.js, so the app runs
   its real code paths without touching the live project. Seed data comes from
   window.__FAKE_DB__ (set with page.addInitScript); a table missing from the seed
   behaves like a table that does not exist yet (PostgREST PGRST205), which lets the
   tests cover both the pre-migration and post-migration database. */
(function(){
  const seed = window.__FAKE_DB__ || {};
  const tables = seed.tables || {};
  const users = seed.users || [];            // [{id, email, password}]
  // RPCs implemented in the browser (seed data arrives as JSON, so it cannot carry functions).
  const rpcs = {
    app_schema_version(){
      return seed.schemaVersion ? { data: seed.schemaVersion, error:null } : { data:null, error:{ code:'PGRST202', message:'Could not find the function public.app_schema_version' } };
    },
    app_start(args, ctx){ // migration 013
      if((seed.schemaVersion||0) < 13) return notFound('app_start');
      const t = ctx.tables, at = c=>(t[c]||[]).filter(r=>r.campus_id===args.p_campus), yesterday = new Date(Date.now()-86400000).toISOString().slice(0,10);
      const core = { settings:at('campus_settings')[0]||null, faculties:at('faculties'), programmes:at('programmes').filter(p=>(p.status||'approved')==='approved'),
        modules:at('modules').sort((a,b)=>a.code<b.code?-1:1), exams:at('exams'), documents:at('official_documents'), scale:at('grading_scales')[0]||null, grading:at('module_grading') };
      const news = { announcements:(t.announcements||[]).filter(a=>!a.campus_id || a.campus_id===args.p_campus), notices:at('class_notices').filter(n=>n.notice_date>=yesterday) };
      const num = o=>[...JSON.stringify(o)].reduce((h,c)=>(h*33 ^ c.charCodeAt(0))>>>0, 7);
      const s = core.settings, j = { schema:seed.schemaVersion, campuses:t.campuses, semester:s && { semester:s.semester, semester_version:s.semester_version, updated_at:s.updated_at },
        core_version:num(core), news_version:num(news), core:null, news:null };
      if(!args.p_light && args.p_core !== j.core_version) j.core = core;
      if(!args.p_light && args.p_news !== j.news_version) j.news = news;
      return { data:clone(j), error:null };
    },
    save_push_subscription(args, ctx){
      if(!ctx.tables.push_subscriptions) return { data:null, error:{ code:'PGRST202', message:'Could not find the function public.save_push_subscription' } };
      const codes = [...new Set(ctx.tables.modules.filter(m=>(args.p_module_ids||[]).includes(m.id)).map(m=>m.code))].sort();
      const row = { endpoint:args.p_endpoint, p256dh:args.p_p256dh, auth:args.p_auth, campus_id:args.p_campus, student_id:args.p_student,
        module_ids:args.p_module_ids, codes, minutes_before:args.p_minutes_before, reminders:args.p_reminders };
      ctx.tables.push_subscriptions = ctx.tables.push_subscriptions.filter(x=>x.endpoint!==row.endpoint).concat([row]);
      return { data:null, error:null };
    },
    delete_push_subscription(args, ctx){
      ctx.tables.push_subscriptions = (ctx.tables.push_subscriptions||[]).filter(x=>x.endpoint!==args.p_endpoint);
      return { data:null, error:null };
    },
    // Student passwords (migration 004), mirroring the SQL functions. Passwords are kept
    // as plain text here: this is test data in the browser, not a database.
    student_account_status(args, ctx){
      if(!v4()) return notFound('student_account_status');
      const id = String(args.p_id).trim();
      if(!ctx.tables.students.some(r=>r.id===id)) return { data:'new', error:null };
      return { data: creds().some(c=>c.student_id===id) ? 'password' : 'no_password', error:null };
    },
    student_sign_in(args, ctx){
      if(!v4()) return notFound('student_sign_in');
      const id = String(args.p_id||'').trim(), pw = args.p_password || '', name = (args.p_name||'').trim() || null;
      if(!/^[0-9A-Za-z]{4,20}$/.test(id)) return { data:{ error:'bad_id' }, error:null };
      if(pw.length < 6 || pw.length > 72) return { data:{ error:'short_password' }, error:null };
      const listed = v10() && access().enforced ? onList(id) : null;
      if(v10() && access().enforced && !listed) return { data:{ error:'not_registered' }, error:null };
      const cred = creds().find(c=>c.student_id===id);
      if(cred){
        if(cred.locked_until && new Date(cred.locked_until) > new Date()) return { data:{ error:'locked', until:cred.locked_until }, error:null };
        if(cred.password !== pw){
          if(cred.failed_attempts + 1 >= 5){ cred.failed_attempts = 0; cred.locked_until = new Date(Date.now()+15*60000).toISOString(); return { data:{ error:'locked', until:cred.locked_until }, error:null }; }
          cred.failed_attempts++;
          return { data:{ error:'wrong_password', attempts_left: 5 - cred.failed_attempts }, error:null };
        }
        cred.failed_attempts = 0; cred.locked_until = null;
        if(listed && !cred.verified_at){ const bad = proofProblem(listed, args.p_proof); if(bad) return { data:bad, error:null }; cred.verified_at = 'now'; }
      }else{
        if(v9() && ctx.tables.students.some(r=>r.id===id)){ // migration 009: an existing record needs its one-time code
          const given = String(args.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if(!given) return { data:{ error:'code_required' }, error:null };
          const c = codes().find(x=>x.student_id===id);
          if(!c) return { data:{ error:'code_expired' }, error:null };
          if(c.code !== given){ c.failed_attempts++; return { data:{ error:'wrong_code', attempts_left: 5 - c.failed_attempts }, error:null }; }
          tables.student_codes = codes().filter(x=>x!==c);
        }
        else if(listed){ const bad = proofProblem(listed, args.p_proof); if(bad) return { data:bad, error:null }; }
        if(!ctx.tables.students.some(r=>r.id===id)) ctx.tables.students.push({ id, name, campus_id: args.p_campus || 'kwaluseni', programme_id:null, module_ids:[], semester_version:1, updated_at:new Date().toISOString(), history:[] });
        creds().push({ student_id:id, password:pw, failed_attempts:0, locked_until:null, verified_at: listed ? 'now' : null });
      }
      const row = ctx.tables.students.find(r=>r.id===id);
      if(listed?.full_name || name) row.name = listed?.full_name || name;
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b=>b.toString(16).padStart(2,'0')).join('');
      sessions().push({ token, student_id:id });
      return { data:{ token, student: clone(row) }, error:null };
    },
    change_student_password(args){ // migration 012
      if(!v12()) return notFound('change_student_password');
      const sess = sessions().find(x=>x.token===args.p_token); if(!sess) return { data:{ error:'signed_out' }, error:null };
      const cred = creds().find(c=>c.student_id===sess.student_id);
      if(cred.password !== args.p_old){ cred.failed_attempts++; return { data:{ error:'wrong_password', attempts_left:5 - cred.failed_attempts }, error:null }; }
      if(args.p_new.length < 8) return { data:{ error:'short_password' }, error:null };
      cred.password = args.p_new; cred.failed_attempts = 0;
      tables.student_sessions = sessions().filter(x=>x.student_id!==sess.student_id || x===sess);
      return { data:{}, error:null };
    },
    student_sign_out_all(args){
      if(!v12()) return notFound('student_sign_out_all');
      const sess = sessions().find(x=>x.token===args.p_token);
      if(sess) tables.student_sessions = sessions().filter(x=>x.student_id!==sess.student_id);
      return { data:null, error:null };
    },
    student_get(args, ctx){
      if(!v4()) return notFound('student_get');
      const sess = sessions().find(x=>x.token===args.p_token && (!v10() || !access().enforced || (onList(x.student_id) && creds().some(c=>c.student_id===x.student_id && c.verified_at))));
      return { data: sess ? { student: clone(ctx.tables.students.find(r=>r.id===sess.student_id)) } : { error:'signed_out' }, error:null };
    },
    student_save(args, ctx){
      if(!v4()) return notFound('student_save');
      const sess = sessions().find(x=>x.token===args.p_token);
      if(!sess || sess.student_id !== args.p_student.id) return { data:{ error:'signed_out' }, error:null };
      const row = ctx.tables.students.find(r=>r.id===sess.student_id);
      for(const k of ['name','campus_id','module_ids','semester_version','history','study_plan','tasks','extras','updated_at']) if(k in args.p_student) row[k] = clone(args.p_student[k]);
      emit('students', 'UPDATE', row);
      return { data:{ student: clone(row) }, error:null };
    },
    student_sign_out(args){
      if(!v4()) return notFound('student_sign_out');
      tables.student_sessions = sessions().filter(x=>x.token!==args.p_token);
      return { data:null, error:null };
    },
    reset_student_password(args, ctx){
      if(!v4()) return notFound('reset_student_password');
      const row = ctx.tables.students.find(r=>r.id===args.p_id);
      const me = (ctx.tables.staff||[]).find(x=>x.user_id===ctx.uid);
      if(!row || !me || !(me.role==='super_admin' || (me.role==='campus_admin' && me.campus_id===row.campus_id)))
        return { data:null, error:{ code:'42501', message:"Only an admin of this student's campus can reset their password" } };
      tables.student_credentials = creds().filter(c=>c.student_id!==args.p_id);
      tables.student_sessions = sessions().filter(x=>x.student_id!==args.p_id);
      return { data:null, error:null };
    },
    issue_student_code(args, ctx){
      if(!v9()) return notFound('issue_student_code');
      if(v10() && onList(args.p_id) && !ctx.tables.students.some(r=>r.id===args.p_id)) ctx.tables.students.push({ id:args.p_id, name:onList(args.p_id).full_name, campus_id:'kwaluseni', module_ids:[], semester_version:1, history:[] });
      const r = rpcs.reset_student_password(args, ctx);
      if(r.error) return r;
      tables.student_codes = codes().filter(c=>c.student_id!==args.p_id).concat([{ student_id:args.p_id, code:'ABCD2345', failed_attempts:0 }]);
      return { data:'ABCD-2345', error:null };
    },
    student_gate(args, ctx){
      if(!v10()) return notFound('student_gate');
      if(tables.too_many_lookups) return { data:null, error:{ code:'PT429', message:'Too many tries from this internet connection. Wait 15 minutes, or use another connection.' } };
      const status = rpcs.student_account_status(args, ctx).data, on = access().enforced;
      return { data:{ status: on && !onList(args.p_id) ? 'not_registered' : status, proof: on && status==='new' ? access().proof_label : null }, error:null };
    },
    school_register_summary(args, ctx){
      const active = reg().filter(r=>r.status==='active');
      return { data:{ ...access(), active:active.length, inactive:reg().length - active.length, no_proof:active.filter(r=>!r.proof).length, updated_at:reg().length ? new Date().toISOString() : null,
        accounts:ctx.tables.students.length, not_on_list:ctx.tables.students.filter(s=>!onList(s.id)).length }, error:null };
    },
    import_school_register(args, ctx){
      const no = superOnly(ctx); if(no) return no;
      (tables.import_sizes = tables.import_sizes || []).push(args.p_rows.length);
      for(const r of args.p_rows){ const old = reg().find(x=>x.student_number===r.student_number); const row = { ...old, ...r, proof: cleanProof(r.proof) || old?.proof || null, sync:args.p_sync }; if(old) Object.assign(old, row); else reg().push(row); }
      return { data:{ saved:args.p_rows.length, skipped:[] }, error:null };
    },
    finish_school_register(args, ctx){
      const no = superOnly(ctx); if(no) return no;
      const gone = reg().filter(r=>r.status!=='left' && r.sync!==args.p_sync);
      if(args.p_apply) gone.forEach(r=>{ r.status = 'left'; });
      return { data:gone.length, error:null };
    },
    school_register_lookup(args, ctx){
      const r = reg().find(x=>x.student_number===args.p_number);
      return { data: r ? { student_number:r.student_number, full_name:r.full_name, programme:r.programme, status:r.status, has_proof:!!r.proof, account:rpcs.student_account_status({ p_id:r.student_number }, ctx).data } : null, error:null };
    },
    set_school_access(args, ctx){
      const no = superOnly(ctx); if(no) return no;
      access(); tables.school_access = { enforced:args.p_enforced, proof_label:args.p_proof_label || access().proof_label };
      return { data:null, error:null };
    },
    publish_timetable(args, ctx){ // migration 011
      const plan = (ctx.tables.timetable_plans||[]).find(p=>p.id===args.p_plan), mods = ctx.tables.modules, cs = ctx.tables.campus_settings.find(c=>c.campus_id===plan.campus_id);
      const gone = new Set(args.p_remove);
      if([...gone, ...args.p_update.map(u=>u.id)].some(id=>!mods.some(m=>m.id===id))) return { data:null, error:{ code:'40001', message:'The timetable changed in the meantime. Check the changes again, then publish.' } };
      ctx.tables.timetable_plans.push({ id:uuid(), campus_id:plan.campus_id, name:cs.semester+', until today', kind:'saved', rev:1, updated_at:new Date().toISOString(), data:{ rows:clone(mods.filter(m=>m.campus_id===plan.campus_id)) } });
      ctx.tables.modules = mods.filter(m=>!gone.has(m.id));
      for(const u of args.p_update) Object.assign(ctx.tables.modules.find(m=>m.id===u.id), clone(u));
      for(const i of args.p_insert) ctx.tables.modules.push({ id:uuid(), campus_id:plan.campus_id, ...clone(i) });
      if(args.p_semester) Object.assign(cs, { semester:args.p_semester, semester_version:cs.semester_version + 1 });
      plan.published_at = new Date().toISOString();
      emit('modules', 'UPDATE', {});
      return { data:{ added:args.p_insert.length, changed:args.p_update.length, removed:gone.size }, error:null };
    },
    request_role(args, ctx){
      if(!ctx.uid) return { data:null, error:{ code:'42501', message:'Sign in first' } };
      if((ctx.tables.staff||[]).some(x=>x.user_id===ctx.uid)) return { data:null, error:{ message:'This account already has a role' } };
      const u = ctx.users.find(x=>x.id===ctx.uid);
      const reqs = tables.role_requests = (tables.role_requests||[]).filter(r=>!(r.user_id===ctx.uid && r.status==='pending'));
      const row = { id:uuid(), user_id:ctx.uid, email:u?.email, display_name:args.p_name||null, role:args.p_role, campus_id:args.p_campus, student_id:args.p_student_id||null, note:args.p_note||null, status:'pending', created_at:new Date().toISOString() };
      reqs.push(row);
      return { data:clone(row), error:null };
    },
    decide_role_request(args, ctx){
      const row = (tables.role_requests||[]).find(r=>r.id===args.p_id);
      const me = (ctx.tables.staff||[]).find(x=>x.user_id===ctx.uid);
      if(!row || row.status!=='pending') return { data:null, error:{ message:'That request was already decided' } };
      const ok = me && (me.role==='super_admin' || (row.role!=='campus_admin' && me.role==='campus_admin' && me.campus_id===row.campus_id));
      if(!ok) return { data:null, error:{ code:'42501', message:'Only an admin of this campus can decide this request' } };
      row.status = args.p_approve ? 'approved' : 'rejected';
      if(args.p_approve){
        ctx.tables.staff = ctx.tables.staff.filter(x=>x.user_id!==row.user_id);
        ctx.tables.staff.push({ user_id:row.user_id, role:row.role, campus_id:row.campus_id, email:row.email, display_name:row.display_name });
      }
      return { data:clone(row), error:null };
    },
    grant_staff_role(args, ctx){
      const u = ctx.users.find(x=>x.email===args.p_email);
      if(!u) return { data:null, error:{ message:`No account uses ${args.p_email}. Ask them to create one under Staff sign in first.` } };
      const row = { user_id:u.id, role:args.p_role, campus_id: args.p_role==='super_admin' ? null : args.p_campus, email:args.p_email, display_name:args.p_name };
      ctx.tables.staff = ctx.tables.staff.filter(x=>x.user_id!==u.id); ctx.tables.staff.push(row);
      return { data:row, error:null };
    },
  };
  // School register (migration 010). Rows: { student_number, full_name, status, proof, tries }.
  function v10(){ return (seed.schemaVersion||0) >= 10; }
  function v12(){ return (seed.schemaVersion||0) >= 12; }
  function reg(){ return tables.school_register = tables.school_register || []; }
  function access(){ return tables.school_access = tables.school_access || { enforced:false, proof_label:'National ID number' }; }
  function onList(id){ return reg().find(r=>r.student_number===String(id).trim().toUpperCase() && r.status==='active'); }
  const cleanProof = p=>String(p||'').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function proofProblem(r, proof){
    if(!r.proof) return { error:'ask_admin' };
    if(!cleanProof(proof)) return { error:'proof_required', label:access().proof_label };
    if(cleanProof(proof) !== r.proof){ r.tries = (r.tries||0) + 1; return { error:'wrong_proof', attempts_left:5 - r.tries }; }
    return null;
  }
  function superOnly(ctx){ return (ctx.tables.staff||[]).some(x=>x.user_id===ctx.uid && x.role==='super_admin') ? null : { data:null, error:{ code:'42501', message:'Only a super admin can change the school register' } }; }
  function v9(){ return (seed.schemaVersion||0) >= 9; }
  function codes(){ return tables.student_codes = tables.student_codes || []; }
  function v4(){ return (seed.schemaVersion||0) >= 4; }
  function notFound(name){ return { data:null, error:{ code:'PGRST202', message:`Could not find the function public.${name}` } }; }
  function creds(){ return tables.student_credentials = tables.student_credentials || []; }
  function sessions(){ return tables.student_sessions = tables.student_sessions || []; }
  const listeners = [];
  const authListeners = [];
  let session = null;
  // Like migration 008's trigger: stamp who set a marking scheme, and stop a class rep overruling a lecturer or admin.
  const RANKS = { class_rep:1, lecturer:2, campus_admin:3, super_admin:3 };
  const stamp = ()=>{ const me = (tables.staff||[]).find(x=>x.user_id===session?.user?.id) || {}; return { role:me.role || null, name:me.display_name || me.email || null }; };
  const GRADING_TABLES = {
    module_grading(p, rows, keys){
      const { role, name } = stamp();
      const old = rows.find(r=>keys.every(k=>String(r[k])===String(p[k])));
      if(old && (RANKS[role]||0) < Math.min(2, RANKS[old.set_by_role]||0)) return { code:'42501', message:'This scheme was set by a lecturer or admin. Ask them to change it.' };
      Object.assign(p, { set_by_role:role, set_by_name:name, updated_at:new Date().toISOString() });
      window.__FAKE_LOG__.push({ grading:'module_grading', role, code:p.code });
    },
    grading_scales(p){ const { name } = stamp(); Object.assign(p, { updated_by_name:name, updated_at:new Date().toISOString() }); },
  };
  window.__FAKE_LOG__ = [];

  function uuid(){ return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, ()=>(Math.random()*16|0).toString(16)); }
  function clone(v){ return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function missing(t){ return { code:'PGRST205', message:`Could not find the table 'public.${t}' in the schema cache` }; }
  function emit(table, eventType, row){
    for(const l of listeners){
      if(l.table && l.table !== table) continue;
      if(l.event && l.event !== '*' && l.event !== eventType) continue;
      setTimeout(()=>l.cb({ table, eventType, new: row, old: row }), 0);
    }
  }

  class Query {
    constructor(table){ this.table=table; this.filters=[]; this.op='select'; this._order=[]; this._range=null; this._limit=null; this._single=null; this._returning=false; this._count=null; this._head=false; }
    select(cols, opts){ if(this.op==='select'){ this._count = opts && opts.count; this._head = !!(opts && opts.head); } else this._returning = true; return this; }
    insert(rows){ this.op='insert'; this.payload = Array.isArray(rows)? rows : [rows]; return this; }
    upsert(rows, opts){ this.op='upsert'; this.payload = Array.isArray(rows)? rows : [rows]; this.onConflict = (opts && opts.onConflict) || 'id'; return this; }
    update(obj){ this.op='update'; this.payload = obj; return this; }
    delete(){ this.op='delete'; return this; }
    eq(c,v){ this.filters.push(r=>String(r[c])===String(v)); return this; }
    neq(c,v){ this.filters.push(r=>String(r[c])!==String(v)); return this; }
    in(c,arr){ const s=new Set(arr.map(String)); this.filters.push(r=>s.has(String(r[c]))); return this; }
    is(c,v){ this.filters.push(r=>(r[c]??null)===v); return this; }
    or(expr){
      // supports "a.is.null,a.eq.x" style used by the app
      const parts = expr.split(',').map(p=>p.split('.'));
      this.filters.push(r=>parts.some(([c,op,...rest])=>{ const v=rest.join('.'); return op==='is' ? (r[c]??null)===null : String(r[c])===v; }));
      return this;
    }
    gte(c,v){ this.filters.push(r=>r[c]!=null && r[c]>=v); return this; }
    lte(c,v){ this.filters.push(r=>r[c]!=null && r[c]<=v); return this; }
    order(c,opts){ this._order.push([c, !(opts && opts.ascending===false)]); return this; }
    range(a,b){ this._range=[a,b]; return this; }
    limit(n){ this._limit=n; return this; }
    single(){ this._single='single'; return this; }
    maybeSingle(){ this._single='maybe'; return this; }
    then(res, rej){ return slow().then(()=>this.exec()).then(res, rej); }
    exec(){
      window.__FAKE_LOG__.push({ table:this.table, op:this.op, payload: clone(this.payload) });
      if(seed.failNetwork) return { data:null, error:{ message:'Failed to fetch' } };
      if(!(this.table in tables)) return { data:null, error: missing(this.table) };
      const rows = tables[this.table];
      const match = r=>this.filters.every(f=>f(r));
      let out;
      if(this.op==='select'){
        out = rows.filter(match);
        // Like Postgres, rows that tie in the requested order may come back differently on each page.
        if(this._range && (this._range[0] / (this._range[1] - this._range[0] + 1)) % 2) out.reverse();
        for(const [c,asc] of this._order.slice().reverse()) out.sort((a,b)=>{ const x=a[c]??'', y=b[c]??''; return (x<y?-1:x>y?1:0)*(asc?1:-1); });
        const count = out.length;
        if(this._range) out = out.slice(this._range[0], this._range[1]+1);
        if(this._limit!=null) out = out.slice(0, this._limit);
        if(this._head) return { data:null, count, error:null };
        return this.finish(clone(out), count);
      }
      if(this.op==='insert' || this.op==='upsert'){
        const written = [];
        for(const p of this.payload){
          const keys = (this.onConflict || 'id').split(',').map(k=>k.trim());
          if(GRADING_TABLES[this.table]){ const err = GRADING_TABLES[this.table](p, rows, keys); if(err) return { data:null, error:err }; }
          const existing = this.op==='upsert' && keys.every(k=>p[k]!=null) ? rows.find(r=>keys.every(k=>String(r[k])===String(p[k]))) : null;
          if(existing){ Object.assign(existing, clone(p)); written.push(existing); emit(this.table,'UPDATE',existing); }
          else { const row = Object.assign({ id: uuid() }, (seed.defaults||{})[this.table]||{}, clone(p)); if(row.created_at===undefined) row.created_at = new Date().toISOString(); rows.push(row); written.push(row); emit(this.table,'INSERT',row); }
        }
        return this.finish(this._returning ? clone(written) : null);
      }
      if(this.op==='update'){
        const hit = rows.filter(match);
        hit.forEach(r=>{ Object.assign(r, clone(this.payload)); emit(this.table,'UPDATE',r); });
        return this.finish(this._returning ? clone(hit) : null);
      }
      if(this.op==='delete'){
        const keep = [], gone = [];
        rows.forEach(r=>(match(r)?gone:keep).push(r));
        tables[this.table] = keep;
        gone.forEach(r=>emit(this.table,'DELETE',r));
        return this.finish(this._returning ? clone(gone) : null);
      }
    }
    finish(data, count){
      if(this._single){
        const arr = Array.isArray(data) ? data : [];
        if(arr.length===0) return this._single==='maybe' ? { data:null, error:null } : { data:null, error:{ code:'PGRST116', message:'no rows' } };
        return { data: arr[0], error:null };
      }
      return { data, count, error:null };
    }
  }

  // seed.latencyMs: every request waits this long, like a slow phone connection.
  function slow(){ return seed.latencyMs ? new Promise(r=>setTimeout(r, seed.latencyMs)) : Promise.resolve(); }

  function setSession(user){
    session = user ? { access_token:'fake', user:{ id:user.id, email:user.email, user_metadata:user.user_metadata || {} } } : null;
    authListeners.forEach(cb=>setTimeout(()=>cb(session?'SIGNED_IN':'SIGNED_OUT', session),0));
  }
  if(seed.signedInAs){ const u = users.find(x=>x.email===seed.signedInAs); if(u) session = { access_token:'fake', user:{ id:u.id, email:u.email, user_metadata:u.user_metadata || {} } }; }

  // Storage: files kept in memory under "bucket/path"; seed.storage holds text files.
  // Public URLs point at /__storage__/ on the app's own origin and fetch() is answered here.
  const files = window.__FAKE_STORAGE__ = {};
  for(const [k, text] of Object.entries(seed.storage || {})) files[k] = new Blob([text], { type:'application/pdf' });
  const storageBase = `${location.origin}/__storage__/`;
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init)=>{
    const url = typeof input === 'string' ? input : input.url;
    if(!url.startsWith(storageBase)) return realFetch(input, init);
    await slow();
    if(seed.failNetwork) throw new TypeError('Failed to fetch');
    const blob = files[decodeURIComponent(url.slice(storageBase.length))];
    return blob ? new Response(blob, { status:200, headers:{ 'Content-Type': blob.type } }) : new Response('Not found', { status:404 });
  };
  const storage = {
    from(bucket){
      return {
        async upload(path, file){
          await slow();
          if(seed.failNetwork) return { data:null, error:{ message:'Failed to fetch' } };
          if(files[`${bucket}/${path}`]) return { data:null, error:{ message:'The resource already exists' } };
          files[`${bucket}/${path}`] = file;
          return { data:{ path }, error:null };
        },
        async remove(paths){
          await slow();
          for(const p of paths) delete files[`${bucket}/${p}`];
          return { data:[], error:null };
        },
        getPublicUrl(path){ return { data:{ publicUrl: storageBase + encodeURIComponent(`${bucket}/${path}`) } }; },
      };
    },
  };

  const client = {
    storage,
    from: t=>new Query(t),
    rpc: async (name, args)=>{
      window.__FAKE_LOG__.push({ rpc:name, args });
      await slow();
      if(seed.failNetwork) return { data:null, error:{ message:'Failed to fetch' } };
      if(!rpcs[name]) return { data:null, error:{ code:'PGRST202', message:`Could not find the function public.${name}` } };
      return rpcs[name](args, { tables, users, uid: session && session.user.id });
    },
    channel(name){
      const ch = {
        on(type, filter, cb){
          if(type === 'broadcast') (window.__FAKE_BROADCASTS__ ||= []).push({ name, event:filter.event, cb });
          else listeners.push({ table: filter.table, event: filter.event, cb });
          return ch;
        },
        subscribe(cb){ if(cb) setTimeout(()=>cb(seed.noLive ? 'CHANNEL_ERROR' : 'SUBSCRIBED'), 0); return ch; },
        unsubscribe(){},
        async send(msg){ window.__FAKE_LOG__.push({ broadcast:name, event:msg.event, payload:msg.payload }); return 'ok'; },
      };
      return ch;
    },
    removeChannel(){},

    functions: {
      async invoke(name, { body } = {}){
        window.__FAKE_LOG__.push({ fn:name, body });
        if(name === 'moodle-calendar'){
          if(seed.moodleError) return { data:null, error:{ message:seed.moodleError } };
          return { data:{ ics: seed.moodleIcs }, error:null };
        }
        if(name === 'moodle-sync'){
          if(body.action === 'login'){
            if(seed.moodleLoginError) return { data:null, error:{ message:'x', context:{ json:async()=>({ error:seed.moodleLoginError }) } } };
            return { data:{ token:'0123456789abcdef0123456789abcdef' }, error:null };
          }
          if(seed.moodleExpired) return { data:null, error:{ message:'x', context:{ json:async()=>({ error:'expired' }) } } };
          const d = JSON.parse(JSON.stringify(seed.moodleApi || {}));
          if(body.grades !== true) d.grades = [];
          return { data:d, error:null };
        }
        return { data:null, error:{ message:'Function not found (404)' } };
      },
    },

    auth: {
      async getSession(){ return { data:{ session }, error:null }; },
      async getUser(){ return { data:{ user: session && session.user }, error:null }; },
      async signInWithPassword({ email, password }){
        const u = users.find(x=>x.email===email && x.password===password);
        if(!u) return { data:{}, error:{ message:'Invalid login credentials' } };
        setSession(u); return { data:{ session, user: session.user }, error:null };
      },
      async signUp({ email, password }){
        if(users.find(x=>x.email===email)) return { data:{}, error:{ message:'User already registered' } };
        const u = { id: uuid(), email, password }; users.push(u);
        if(seed.confirmEmail) return { data:{ user:{ id:u.id, email }, session:null }, error:null }; // the project asks for the email to be confirmed first
        setSession(u);
        return { data:{ user:{ id:u.id, email }, session }, error:null };
      },
      async resend({ email }){ window.__FAKE_LOG__.push({ resend:email }); return { data:{}, error:null }; },
      async resetPasswordForEmail(email){ window.__FAKE_LOG__.push({ reset:email }); return { data:{}, error:null }; },
      async updateUser({ data, password }){ window.__FAKE_LOG__.push({ updateUser:{ data, password } }); if(session && data) session.user.user_metadata = { ...(session.user.user_metadata || {}), ...data }; return { data:{ user:session?.user }, error:null }; },
      async signOut(opts){ window.__FAKE_LOG__.push({ signOut:opts?.scope || 'local' }); setSession(null); return { error:null }; },
      onAuthStateChange(cb){ authListeners.push(cb); return { data:{ subscription:{ unsubscribe(){} } } }; },
    },
  };
  window.__FAKE_TABLES__ = tables;
  window.supabase = { createClient: ()=>client };
})();
