# Calls, documents and staff accounts

Demo, SNCF and Via use the same Worker code, database and staff accounts. Each site only lists and closes its own calls, recognised by the start of the room name. Apply every migration before deploying a Worker that needs it.

The Demo Worker serves demo.helpbox.live, staff.demo.helpbox.live and box.demo.helpbox.live. For an original Agent-based installation apply [the baseline](migrations/20261221152927_demo_call_history.sql), then [the assignment repair](migrations/20261222234655_repair_demo_assignments.sql) to the corresponding Supabase project **before deploying that Worker**. The Worker requires the database functions to issue call tokens. If Call already has room_name and assigned_at, apply only the repair. Each migration runs in one transaction. Check existing policies and consumers of the renamed columns before running it.

## Hardening

Then apply [the access hardening](migrations/20261225221022_harden_access.sql). It keeps call data and the private buckets server-only, makes future objects in `public` private by default, and aborts if a browser role can still reach them. New tables and functions need explicit grants, including for `service_role`. Functions used by RLS policies need `execute` for the roles that call them.

File names match the versions in the project's migration history (Database, Migrations), so a missing one is easy to spot. `calls_for_every_site` must be applied before SNCF and Via are deployed.

These settings are on in the Demo project. Set them for another environment too:

- **Allow new users to sign up** and **anonymous sign-ins** are off, and so is **manual linking**. Add agents from the SuperStaff portal instead, which still works.
- Passwords have at least 8 characters, as in the app.
- The Data API exposes only the `public` schema.

## Where things live

| Place | Holds | Reached by |
| --- | --- | --- |
| `auth.users` | Staff accounts. `app_metadata` holds the role, name and status | Browser for sign-in and passwords, Worker for the rest |
| `public."Call"` | One row per call | Worker only. It reads the table and writes through three functions |
| Bucket `calls` | Passenger documents, in a folder named after the call's `room_name`. Deleted after 30 days | Worker only |
| Bucket `demo-ads` | Waiting ads: images and `list.json`. Demo uses the top level, SNCF and Via the folders `sncf` and `via` | Worker only |

The Demo, SNCF and Via apps share this project and its staff accounts. Someone added on one site can answer calls on all three, and their availability is the same everywhere. The Worker limits call creation and uploads to 30 requests per minute per IP address and endpoint.

## Staff access

In the SuperStaff portal, open **Manage Staff** and choose **Add staff member**. Enter an email address and a name: Supabase emails an invitation, and the person chooses their password on the staff site. The invitation is sent in the chosen agent language (English, French, German or Spanish). Add someone again to resend it. If the email already has a confirmed account, it gets staff access and keeps its password.

Invitations sent from the Supabase dashboard (Authentication, Users) work too, in English. They grant staff access when accepted, unless that person's access was removed before. Without [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), Supabase only emails members of the project's organization and allows about two emails an hour.

You can also create or invite agents in Supabase Auth. Confirm their email and grant access by setting the boolean `app_metadata.staff` to `true` using the Auth Admin API from a trusted environment. To revoke access, set it to `false`. A profile in the Agent table or a value in user-editable metadata does not grant access. The two original demo accounts were migrated to this role.

The demo sends the email and password directly to Supabase Auth. The staff Worker verifies the returned access token with Supabase and issues a host-only, Secure, HTTP-only, SameSite=Strict cookie. The queue and answer requests recheck the user's current approval. Sign-out clears the cookie and requests local sign-out at Supabase. The demo does not persist refresh tokens. Agents sign in again when their Supabase access token expires. Revoking staff access prevents new queue requests and answers. It does not terminate an already connected LiveKit call.

## Preferred language

Each account has one in `user_metadata.language`: `en`, `fr`, `de` or `es`. SuperStaff choose it when inviting someone and can change it with **Edit** in Manage Staff. An account without one gets the browser's language at its next sign-in. It sets the language of account emails. The staff site itself follows the browser: the first of English, French, German, Spanish or Polish in its language list, or English.

## Account emails

Supabase sends every account email through the project's custom SMTP. [emails.ts](emails.ts) holds the design and the text in English, French, German and Spanish. They follow the preferred language of the account, or English without one. To publish a change, create a [Supabase access token](https://supabase.com/dashboard/account/tokens) and run this from the cloud directory:

```sh
read -rs SUPABASE_ACCESS_TOKEN && export SUPABASE_ACCESS_TOKEN && npm run emails:push
```

This replaces email subjects, templates and security notification switches, and nothing else. The previous ones are saved in `backend/supabase/.backups`. Edits made in the dashboard are overwritten by the next push.

Agents reset their password from **Forgot password?** on the sign-in page. An expired invitation can be renewed the same way. The staff address of every site (`https://staff.demo.helpbox.live/`, `https://staff.sncf.helpbox.live/`, `https://staff-via.helpbox.live/` and `https://staff.beta.helpbox.live/`) must be in the redirect URLs (Authentication, URL Configuration).

## Relationships

- Call.agent_id references the verified Supabase Auth user directly. Deleting the user clears that reference and retains the assignment time. The Worker records assignment when issuing a token.
- Files live in the private calls bucket under the room folder.

## Timing

The first token request creates the row. Retry and refresh requests reuse it. If two attempts to save fail, the Worker returns HTTP 503 without issuing a token. Explicit hang-ups record the end time. The scheduled Worker checks LiveKit every two minutes for missing rooms after the reconnect window. For abrupt disconnects the end time is an estimate based on detection. Duration includes queue time.

After migration, deploy each integration from the cloud directory, for example with `npm run deploy --workspace demo-integration`. Start a call, refresh once, answer it with a staff session, upload a sample file and end the call. Check for one row per room and verify the corresponding file count with the query below.

```sql
select c.id, c.room_name, c.started_at, c.assigned_at, c.ended_at, c.duration_seconds,
       c.agent_id, count(f.id) as file_count
from public."Call" c
left join storage.objects f on f.bucket_id = 'calls' and split_part(f.name, '/', 1) = c.room_name
where c.room_name is not null
group by c.id
order by c.started_at desc
limit 20;
```
