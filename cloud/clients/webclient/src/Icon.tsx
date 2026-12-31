import { iconPaths } from '../../../integrations/shared/icon-paths.ts'

export type IconName = keyof typeof iconPaths

export default function Icon({ name, className }: { name: IconName; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'High contrast' && <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />}
    {name === 'Call complete' && <circle cx="12" cy="12" r="9.5" />}
    <path d={iconPaths[name]} />
  </svg>
}
