# School register: letting in registered students only

The app is ready to be limited to students on the university's own list. **It is off.** Until a super admin turns it on, anyone can sign up with a student number, as before.

## What happens when it is on

- A student must be on the list as **active**, and must prove the number is theirs, once, with a private detail the university supplied (for example a national ID number) or a one-time code from a campus admin.
- Accounts made before it was turned on are signed out and proved the same way at their next sign-in. An account made with someone else's number stops working. Nothing is deleted.
- A student marked **suspended** or **left** is signed out at once.
- Five wrong tries lock the check for 15 minutes.
- Lecturers, class reps and admins sign in by email and are approved by an admin. The register does not affect them.
- The timetable itself stays public, as it is on paper. The register controls who can have a student account.

## Before the university is connected

1. Run `supabase/migrations/010_school_register.sql` after 009. It adds the empty list and the switch, turned off.
2. Agree with the registrar what will be shared, who may see it and how long it is kept. Student numbers with national IDs are personal data, so get the agreement in writing and check what Eswatini's data protection law requires.
3. Add the register to `privacy.html` before any list is uploaded.

## Turning it on

1. Ask the registrar for a CSV file. Only the student number is required:

   | Column | Example | Notes |
   |---|---|---|
   | Student number | 202100123 | Required |
   | Full name | Nomvula Dlamini | Used as the account name |
   | Campus | Kwaluseni | Decides which campus admin can help |
   | Programme | B.Sc. Computer Science | For information |
   | Status | active | active, suspended or left. Empty means active |
   | Private detail | 9901016100123 | Something only the student knows. Without it they need a code from an admin |

   In Excel, format the number columns as **Text** first, or long numbers lose digits.
2. As a super admin, open **Admin → Students → School register** and upload it. Tick **whole university's list** only if it really is complete: students missing from it are marked as left, after a question showing how many.
3. Set **What students are asked for**, for example "National ID number".
4. Click **Turn on**. It first shows how many existing accounts are not on the list.
5. Test with one real student before telling everyone. **Turn off** undoes it straight away.

Upload a new list each semester. A file without the private detail column keeps the details already stored.

## Connecting the university's system directly

The university's server can send the list itself, for example every night, instead of someone uploading a file:

```sh
curl "https://<project>.supabase.co/rest/v1/rpc/import_school_register" \
  -H "apikey: $SERVICE_KEY" -H "Authorization: Bearer $SERVICE_KEY" -H "Content-Type: application/json" \
  -d '{"p_sync":"<a new UUID for this run>","p_rows":[{"student_number":"202100123","full_name":"Nomvula Dlamini","campus":"kwaluseni","status":"active","proof":"9901016100123"}]}'
```

Send about 100 students at a time with the same `p_sync`. After the last part, call `finish_school_register` with `{"p_sync":"…"}` to count the students who were missing, and again with `"p_apply":true` to mark them as left.

The service key opens the whole database. Keep it on the university's server only, never in the app, this repo or an email. This path has been tested against the database functions, not with a real university system.

## How the data is protected

- No one can read the list through the app's public key, and admins can't download it. A campus admin can look up one student of their own campus at a time.
- The private detail is stored as a bcrypt hash and can't be read back. Someone who stole the whole database could still try to guess short details, so a longer one is better than a date of birth.
- Anyone can find out whether a given number is on the list by typing it on the sign-in page. They see no name or other detail.
