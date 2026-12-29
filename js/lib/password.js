/** Rules for choosing a new password. Migration 012 checks the same rules in the database. */
export const MIN_PASSWORD = 8;
const COMMON = ['password', 'passw0rd', 'qwerty', 'asdfgh', 'zxcvbn', 'iloveyou', 'welcome', 'letmein', 'football', 'uneswa', 'eswatini', 'swaziland', 'kwaluseni', 'luyengo', 'mbabane', 'student', 'university', 'timetable', 'secret', 'admin', 'jesus', 'abc', 'abcd', 'abcdefgh', 'abcdefghi'];

/** What is wrong with a new password, in words for the person choosing it, or '' when it is fine. */
export function passwordProblem(password, studentId = ''){
  const p = String(password || '').toLowerCase(), id = String(studentId || '').toLowerCase();
  if(p.length < MIN_PASSWORD) return `Passwords need at least ${MIN_PASSWORD} characters.`;
  if(id && p.includes(id)) return 'Leave your student number out of your password. Other people know it.';
  const word = p.replace(/[^a-z]+$/, ''); // "Password123!" is still "password"
  if(/^(.)\1*$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p) || COMMON.includes(p) || COMMON.includes(word))
    return 'That password is easy to guess. Try three words you will remember.';
  return '';
}
