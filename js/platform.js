/* Platform adapter: the only place that knows whether we run in a browser or in the
   Capacitor shell on Android/iOS. Feature code calls these functions and never
   checks the platform itself. Native plugins are reached through registerPlugin()
   from the vendored @capacitor/core; on the web they are never called. */
import { state } from './state.js';
import { Capacitor, registerPlugin } from '../vendor/capacitor-core.js';

export const isNative = Capacitor.isNativePlatform();
export const platformName = Capacitor.getPlatform(); // 'web' | 'android' | 'ios'

const LocalNotifications = registerPlugin('LocalNotifications');
const Filesystem = registerPlugin('Filesystem');
const Share = registerPlugin('Share');
const App = registerPlugin('App');
const StatusBar = registerPlugin('StatusBar');
const SplashScreen = registerPlugin('SplashScreen');

const CHANNEL_ID = 'class-reminders';

/** Status bar colour, Android back button, splash screen, resume refresh. */
export async function initShell({ onBack, onResume } = {}){
  if(!isNative) return;
  document.documentElement.classList.add('native', `native-${platformName}`);
  try{
    await StatusBar.setStyle({ style: 'DARK' }); // light text on the dark green bar
    if(platformName === 'android') await StatusBar.setBackgroundColor({ color: '#1F3D2E' });
  }catch(err){ console.warn('StatusBar', err); }
  App.addListener('backButton', ({ canGoBack })=>{
    const sheet = document.querySelector('dialog[open]');
    if(sheet){ sheet.close(); return; }     // a sheet such as directions or settings closes first
    if(onBack && onBack()) return;          // the app handled it (e.g. left a sub-tab)
    if(canGoBack) window.history.back(); else App.minimizeApp();
  });
  App.addListener('resume', ()=>onResume && onResume());
  if(platformName === 'android'){
    try{
      await LocalNotifications.createChannel({ id: CHANNEL_ID, name: 'Class reminders',
        description: 'Reminders before your classes and tests', importance: 4, visibility: 1, vibration: true });
    }catch(err){ console.warn('createChannel', err); }
  }
}

/** Web only: registers the service worker (offline + install) and wires the
    "Install app" button, which shows once the browser offers to install. */
export function initWebApp(){
  if(isNative || !('serviceWorker' in navigator)) return;
  keepOffline();
  const btn = document.getElementById('installBtn');
  if(!btn) return;
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e=>{
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  window.addEventListener('appinstalled', ()=>{ deferred = null; btn.hidden = true; });
  btn.onclick = async ()=>{
    if(!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(()=>null);
    deferred = null; btn.hidden = true;
  };
}

/** Keeps the app's files on the device (sw.js) and moves to a new version when that disturbs nobody:
    as the app opens, or once it is out of sight. */
function keepOffline(){
  const sw = navigator.serviceWorker, returning = !!sw.controller;
  const busy = ()=>!!document.querySelector('dialog[open]') || [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea')].some(el=>el === document.activeElement || el.value !== el.defaultValue);
  const start = async ()=>{
    const reg = await sw.register('sw.js', { updateViaCache:'none' });
    const swap = ()=>{ if(sw.controller) reg.waiting?.postMessage('use-new-version'); };
    // The new version can take a while to get in (the browser waits for downloads under way). Start again with it
    // only while the app is still opening or out of sight, never under someone's hands.
    const opened = Date.now();
    let changed = false;
    const restart = ()=>{ if(changed && (document.hidden || (Date.now() - opened < 3000 && !busy()))){ changed = false; location.reload(); } };
    sw.addEventListener('controllerchange', ()=>{ if(returning){ changed = true; restart(); } });
    swap();
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden && !busy()){ swap(); restart(); } });
    setInterval(()=>reg.update().catch(()=>{}), 60 * 60000); // for a page that stays open all day
    await sw.ready;
    setTimeout(()=>sw.controller?.postMessage('fetch-the-rest'), 10000);
  };
  const go = ()=>start().catch(err=>console.warn('Service worker not registered', err));
  if(returning){ go(); return; }
  // On a first visit the copy for offline use waits until they are signed in, or have been here a little while.
  const opened = Date.now();
  const wait = setInterval(()=>{
    const settled = document.readyState === 'complete' && (state.loaded && (state.currentStudent || state.staff) || Date.now() - opened > 10000);
    if(settled){ clearInterval(wait); setTimeout(go, 1500); }
  }, 500);
}

export async function hideSplash(){
  if(isNative){ try{ await SplashScreen.hide(); }catch{} }
}

/** Saves a jsPDF document: a download on the web, the share sheet on a phone. */
export async function savePdf(doc, filename){
  if(!isNative){ doc.save(filename); return 'downloaded'; }
  const data = doc.output('datauristring').split(',')[1];
  const { uri } = await Filesystem.writeFile({ path: filename, data, directory: 'CACHE' });
  await Share.share({ title: filename, files: [uri], dialogTitle: 'Save or share your timetable' });
  return 'shared';
}

/** Saves a text file such as a CSV: a download on the web, the share sheet on a phone. */
export async function saveText(text, filename, mime = 'text/csv'){
  if(!isNative){
    const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }
  const { uri } = await Filesystem.writeFile({ path: filename, data: text, directory: 'CACHE', encoding: 'utf8' });
  await Share.share({ title: filename, files: [uri], dialogTitle: 'Save or share' });
  return 'shared';
}

/** Native only: hands a downloaded file (a Blob) to the share sheet, so the student can open or keep it. */
export async function shareBlob(blob, filename, dialogTitle = 'Open or save'){
  const data = await new Promise((resolve, reject)=>{
    const r = new FileReader();
    r.onload = ()=>resolve(String(r.result).split(',')[1]);
    r.onerror = ()=>reject(r.error);
    r.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({ path: filename, data, directory: 'CACHE' });
  await Share.share({ title: filename, files: [uri], dialogTitle });
}

/* Notifications */
export async function requestNotificationPermission(){
  if(!isNative){
    if(!('Notification' in window)) return false;
    return (await Notification.requestPermission()) === 'granted';
  }
  let { display } = await LocalNotifications.checkPermissions();
  if(display !== 'granted') ({ display } = await LocalNotifications.requestPermissions());
  return display === 'granted';
}

/** Shows a notification now. `tag` stops the same alert showing twice (for example
    from the open page and from a push message). */
export async function showNow({ id, title, body, tag }){
  if(isNative){
    await LocalNotifications.schedule({ notifications:[{ id, title, body, channelId: CHANNEL_ID }] });
    return;
  }
  if(!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  // Chrome on Android only allows notifications through the service worker.
  if(reg) await reg.showNotification(title, { body, tag, icon:'icons/icon-192.png', badge:'icons/favicon-32.png' });
  else new Notification(title, { body, tag, icon:'icons/icon-192.png' });
}

/** Replaces every pending reminder with `plan` (from lib/reminders.js planReminders). */
export async function replaceScheduledReminders(plan){
  if(!isNative) return false;
  const { notifications: pending } = await LocalNotifications.getPending();
  if(pending.length) await LocalNotifications.cancel({ notifications: pending.map(n=>({ id: n.id })) });
  if(!plan.length) return true;
  await LocalNotifications.schedule({
    notifications: plan.map(r=>({
      id: r.id, title: r.title, body: r.body, channelId: CHANNEL_ID,
      schedule: r.at
        ? { at: r.at, allowWhileIdle: true }
        : { on: { weekday: r.weekday, hour: r.hour, minute: r.minute }, allowWhileIdle: true },
    })),
  });
  return true;
}
