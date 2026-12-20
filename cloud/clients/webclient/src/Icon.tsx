import { iconPaths } from '../../../shared/icon-paths.ts'

export default function Icon({ name, className }: { name: keyof typeof iconPaths; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'Call complete' && <circle cx="12" cy="12" r="9.5" />}
    <path d={iconPaths[name]} />
  </svg>
}
