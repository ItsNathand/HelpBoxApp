import { mount } from './src/mount.tsx'
import '../../integrations/shared/client.css'
import App from './src/App.tsx'
import { config } from './src/config.ts'
import { readEmailLink } from './src/supabase-auth.ts'

// Supabase opens its Site URL, this caller site, for invitations sent from its dashboard.
// They are for staff, so pass them on. The part after # never reaches a server.
if (config.demoClient && readEmailLink(location.hash)) location.replace(new URL('/' + location.hash, import.meta.env.VITE_AGENT_URL))
else mount(App)
