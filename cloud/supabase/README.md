# Demo call history

The Demo Worker serves demo.helpbox.live, staff.demo.helpbox.live and box.demo.helpbox.live. For an original Agent-based installation apply [the baseline](migrations/202612210001_demo_calls.sql), then [the assignment repair](migrations/202612230001_repair_demo_assignments.sql) to the corresponding Supabase project **before deploying that Worker**. The Worker requires the database functions to issue call tokens. If Call already has room_name and assigned_at, apply only the repair. Each migration runs in one transaction. Check existing policies and consumers of the renamed columns before running it.

## Hardening

Then apply [the access hardening](migrations/202612230002_harden_access.sql). It keeps call data and the private buckets server-only, makes future objects in `public` private by default, and aborts if a browser role can still reach them. New tables and functions need explicit grants, including for `service_role`. Functions used by RLS policies need `execute` for the roles that call them.

In the Supabase dashboard, turn off **Allow new users to sign up** (Authentication). Add agents from the SuperStaff portal instead. This setting does not block it. The Worker limits call creation and uploads to 30 requests per minute per IP address and endpoint.

## Staff access

In the SuperStaff portal, open **Manage Staff** and choose **Add staff member**. Enter an email address and a name: Supabase emails an invitation, and the person chooses their password on the staff site. The invitation is sent in the chosen agent language (English, French, German or Spanish). Add someone again to resend it. If the email already has a confirmed account, it gets staff access and keeps its password.

Invitations sent from the Supabase dashboard (Authentication, Users) work too, in English. They grant staff access when accepted, unless that person's access was removed before. Without [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), Supabase only emails members of the project's organization and allows about two emails an hour.

You can also create or invite agents in Supabase Auth. Confirm their email and grant access by setting the boolean `app_metadata.staff` to `true` using the Auth Admin API from a trusted environment. To revoke access, set it to `false`. A profile in the Agent table or a value in user-editable metadata does not grant access. The two original demo accounts were migrated to this role.

The demo sends the email and password directly to Supabase Auth. The staff Worker verifies the returned access token with Supabase and issues a host-only, Secure, HTTP-only, SameSite=Strict cookie. The queue and answer requests recheck the user's current approval. Sign-out clears the cookie and requests local sign-out at Supabase. The demo does not persist refresh tokens. Agents sign in again when their Supabase access token expires. Revoking staff access prevents new queue requests and answers. It does not terminate an already connected LiveKit call.

## Account emails

Supabase sends every account email through the project's custom SMTP. [emails.ts](emails.ts) holds the design and the text in English, French, German and Spanish. An account without a chosen language gets English. To publish a change, create a [Supabase access token](https://supabase.com/dashboard/account/tokens) and run this from the cloud directory:

```sh
read -rs SUPABASE_ACCESS_TOKEN && export SUPABASE_ACCESS_TOKEN && npm run emails:push
```

This replaces email subjects, templates and security notification switches, and nothing else. The previous ones are saved in `supabase/.backups`. Edits made in the dashboard are overwritten by the next push.

Agents reset their password from **Forgot password?** on the sign-in page. An expired invitation can be renewed the same way. `https://staff.demo.helpbox.live/` must be in the redirect URLs (Authentication, URL Configuration).

## Relationships

- Call.agent_id references the verified Supabase Auth user directly. Deleting the user clears that reference and retains the assignment time. The Worker records assignment when issuing a token.
- Call.agent_profile_id preserves old profile IDs. Where the Agent table still exists, the repair copies verified Auth links. Never infer ownership from a display name.
- Files live in the private calls bucket under the room folder.

## Timing

The first token request creates the row. Retry and refresh requests reuse it. If two attempts to save fail, the Worker returns HTTP 503 without issuing a token. Explicit hang-ups record the end time. The scheduled Worker checks LiveKit every two minutes for missing rooms after the reconnect window. For abrupt disconnects the end time is an estimate based on detection. Duration includes queue time.

After migration, deploy the Demo integration from the cloud directory with `npm run deploy --workspace demo-integration`. Start a demo call, refresh once, answer it with a staff session, upload a sample file and end the call. Check for one row per room and verify the corresponding file count with the query below.

```sql
select c.id, c.room_name, c.started_at, c.assigned_at, c.ended_at, c.duration_seconds,
       c.agent_id, c.agent_profile_id, count(f.id) as file_count
from public."Call" c
left join storage.objects f on f.bucket_id = 'calls' and split_part(f.name, '/', 1) = c.room_name
where c.room_name is not null
group by c.id
order by c.started_at desc
limit 20;
```
