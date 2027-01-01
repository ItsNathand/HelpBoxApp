# Calls, documents and staff accounts

Demo, SNCF and Via use the same Worker code, database and staff accounts. Each site only lists and closes its own calls, recognised by the start of the room name. Apply every migration before deploying a Worker that needs it.

## Setting up a project

One command prepares the Supabase project of a site. It reads the project from the site's `wrangler.jsonc`, or takes the ID of a new one. From the repository root:

```sh
read -rs SUPABASE_ACCESS_TOKEN && export SUPABASE_ACCESS_TOKEN
npm --prefix cloud run supabase:setup -- via <project ID>
```

Create the [access token](https://supabase.com/dashboard/account/tokens) with the account that owns the project. The command can be repeated: it skips what is already done. It never prints a key. It:

1. Runs the [migrations](migrations) the project does not have yet. It refuses a project that already holds other tables.
2. Turns off public sign-up, anonymous sign-in and manual linking, asks for passwords of at least 8 characters, turns on IP address forwarding so sign-in attempts are limited per visitor, exposes only the `public` schema, and allows the staff address in email links.
3. Publishes the [account emails](#account-emails), once the project has its own email sender (custom SMTP).
4. Creates the SuperStaff account if it is missing and `SUPERSTAFF_PASSWORD` is set (`read -rs SUPERSTAFF_PASSWORD && export SUPERSTAFF_PASSWORD`).
5. Saves a test call, checks browsers cannot read it, and removes it.

Settings it replaces are saved in `.backups`. Add the email sender yourself in the Supabase dashboard, then run the command again.

### Moving a live site

Nothing above changes the live site. When the project is ready, switch from the site's own up-to-date branch (`via` here) while nobody is in a call:

```sh
npm --prefix cloud run supabase:setup -- via <project ID> --live
```

It stops if a call is in progress, then publishes the site with the new address and key together. This publishes the code you have checked out. Commit and push the changed `wrangler.jsonc` to that branch right away, then bring it to `beta` and `main`: a later deployment without it would point the site back at the old project with the wrong key.

Staff, past calls, documents and ads are not copied. Invite staff again from the SuperStaff portal and add the ads there.

### Changing the database

Add a file to `migrations`, named like the others and without `begin` or `commit`, and run the command for a site of each project before deploying a Worker that needs it. New tables and functions are private: grant access explicitly, including for `service_role`. A new site also needs its room prefix in `save_demo_call` and `reconcile_demo_calls`.

## Where things live

| Place | Holds | Reached by |
| --- | --- | --- |
| `auth.users` | Staff accounts. `app_metadata` holds the role, name and status | Worker only |
| `public."Call"` | One row per call | Worker only. It reads the table and writes through three functions |
| Bucket `calls` | Passenger documents, in a folder named after the call's `room_name`. Deleted after 30 days | Worker only |
| Bucket `demo-ads` | Waiting ads: images and `list.json`. Demo uses the top level, SNCF and Via the folders `sncf` and `via` | Worker only |

Sites that use the same project share its staff accounts. Someone added on one site can answer calls on all of them, and their availability is the same everywhere. The Worker limits call creation and uploads to 30 requests per minute per IP address and endpoint.

## Staff access

In the SuperStaff portal, open **Manage Staff** and choose **Add staff member**. Enter an email address and a name: Supabase emails an invitation, and the person chooses their password on the staff site. The invitation is sent in the chosen agent language (English, French, German or Spanish). Add someone again to resend it. If the email already has a confirmed account, it gets staff access and keeps its password.

Invitations sent from the Supabase dashboard (Authentication, Users) work too, in English. They grant staff access when accepted, unless that person's access was removed before. Without [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), Supabase only emails members of the project's organization and allows about two emails an hour.

You can also create or invite agents in Supabase Auth. Confirm their email and grant access by setting the boolean `app_metadata.staff` to `true` using the Auth Admin API from a trusted environment. To revoke access, set it to `false`. A profile in the Agent table or a value in user-editable metadata does not grant access. The two original demo accounts were migrated to this role.

The staff app sends the email and password to its own Worker, which signs in to Supabase Auth, verifies the returned access token and issues a host-only, Secure, HTTP-only, SameSite=Strict cookie. The queue and answer requests recheck the user's current approval. Sign-out clears the cookie and requests local sign-out at Supabase. The demo does not persist refresh tokens. Agents sign in again when their Supabase access token expires. Revoking staff access prevents new queue requests and answers. It does not terminate an already connected LiveKit call.

## Preferred language

Each account has one in `user_metadata.language`: `en`, `fr`, `de` or `es`. SuperStaff choose it when inviting someone and can change it with **Edit** in Manage Staff. An account without one gets the browser's language at its next sign-in. It sets the language of account emails. The staff site itself follows the browser: the first of English, French, German, Spanish or Polish in its language list, or English.

## Account emails

Supabase sends every account email through the project's custom SMTP. [emails.ts](emails.ts) holds the design and the text in English, French, German and Spanish. They follow the preferred language of the account, or English without one. To publish a change, run the [setup command](#setting-up-a-project) for a site of each project. Edits to these emails in the dashboard are overwritten by the next run. Sites that share a project share its emails, which link to the site in its Site URL.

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
