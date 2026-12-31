import { mount } from '../shared/src/mount.tsx'
import './src/client.css'
import App from './src/App.tsx'
import { config } from '../shared/src/config.ts'
import { readEmailLink } from '../shared/src/supabase-auth.ts'

// Supabase opens its Site URL, this caller site, for invitations sent from its dashboard.
// They are for staff, so pass them on. The part after # never reaches a server.
if (config.demoClient && readEmailLink(location.hash)) location.replace(new URL('/' + location.hash, import.meta.env.VITE_AGENT_URL))
else mount(App)
