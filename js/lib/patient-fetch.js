// When very many people use the app at once, the server answers "busy" (502, 503 or 504) to some of
// them. Waiting a random moment and asking again nearly always works, and spreads the crowd out.
const BUSY = new Set([502, 503, 504]);
const WAITS = [1000, 3000, 7000];
// Only requests that do no harm when sent twice: reading, and the students' own functions.
const REPEATABLE = /\/rest\/v1\/rpc\/(app_|student_(gate|get|save|sign_in|sign_out)|save_push_subscription|delete_push_subscription)/;

export const BUSY_MESSAGE = 'The timetable is very busy right now. Wait a minute and try again.';
export const isBusy = err=>/server busy/.test(err?.message || '');

export function patientFetch(fetcher, wait = ms=>new Promise(r=>setTimeout(r, ms))){
  return async (input, init)=>{
    const url = typeof input === 'string' ? input : input.url || String(input);
    const again = /^(get|head)$/i.test(init?.method || input.method || 'GET') || REPEATABLE.test(url);
    for(let i = 0; ; i++){
      const res = await fetcher(input, init);
      if(!BUSY.has(res.status) || !again) return res;
      // Counts as "could not reach the server" (isNetworkError), so a change is kept on the device and sent later.
      if(i === WAITS.length) throw new TypeError('Failed to fetch (server busy)');
      await wait(WAITS[i] * (0.5 + Math.random()));
    }
  };
}
