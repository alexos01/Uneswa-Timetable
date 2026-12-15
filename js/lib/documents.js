// Official released PDF timetables. Pure helpers, unit tested.
export const DOC_KINDS = [
  { id:'composite', label:'Composite timetable' },
  { id:'class',     label:'Class timetable' },
  { id:'room',      label:'Room timetable' },
  { id:'exam',      label:'Exam timetable' },
];
export const DOC_LABEL = Object.fromEntries(DOC_KINDS.map(k=>[k.id, k.label]));
export const MAX_PDF_BYTES = 25 * 1024 * 1024; // matches the bucket limit in migration 005

/** Error message for a file picked for upload, or ''. */
export function validatePdf(file){
  if(!file) return 'Choose a PDF file';
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if(!isPdf) return 'Only PDF files can be uploaded';
  if(file.size > MAX_PDF_BYTES) return 'The PDF is over 25 MB';
  return '';
}

/** Storage path inside the bucket: the campus folder first, which the storage policy checks. */
export function storagePath(campusId, fileName, now = Date.now()){
  const safe = (fileName || 'timetable.pdf').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-120) || 'timetable.pdf';
  return `${campusId}/${now}-${safe}`;
}

/** Documents grouped by kind in display order, newest first; empty kinds left out. */
export function groupDocuments(docs){
  return DOC_KINDS.map(k=>({ ...k, docs:(docs || []).filter(d=>d.kind === k.id).sort((a, b)=>(b.created_at || '').localeCompare(a.created_at || '')) }))
    .filter(g=>g.docs.length);
}
export function fileSize(bytes){
  if(bytes == null) return '';
  return bytes < 1024*1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
