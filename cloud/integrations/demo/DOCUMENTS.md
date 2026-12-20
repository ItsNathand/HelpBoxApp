# Demo call documents

The passenger file picker posts a PDF, PNG, JPEG or WebP to the Demo Worker at `/documents`. The Worker uses the signed participant token to identify the active room and writes to the private Supabase Storage bucket `helpbox-demo-documents`. No staff connection is needed to upload. Keep `SUPABASE_SECRET_KEY` in the Worker secret store and set `SUPABASE_URL` to the project containing the bucket.

For another environment, create the bucket with public access disabled, a 10 MiB file limit and the four allowed MIME types. Do not grant direct browser access. The Worker checks the five-file limit before uploading. The staff panel checks for files every five seconds and only downloads new objects for the agent present in that room. Staff-to-passenger transfers and physical kiosk transfers still use LiveKit.

Ending a call disables access through this endpoint. Stored objects remain in Supabase until deleted. No retention period or automatic cleanup is configured.
