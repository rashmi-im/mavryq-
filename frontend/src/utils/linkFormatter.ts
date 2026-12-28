/**
 * Helper utility to detect and format deliverable proof links
 * with branded platform labels (Canva, Figma, GitHub, Google Drive, Loom, Notion).
 */

export interface FormattedLink {
  label: string
  platform: 'canva' | 'figma' | 'github' | 'gdrive' | 'loom' | 'notion' | 'general'
}

export function formatDeliverableLink(url: string | null | undefined): FormattedLink {
  if (!url) return { label: '', platform: 'general' }
  const clean = url.trim()
  const lower = clean.toLowerCase()

  if (lower.includes('canva.com') || lower.includes('canvas')) {
    return { label: '🎨 Canva Design', platform: 'canva' }
  }
  if (lower.includes('figma.com')) {
    return { label: '🎨 Figma File', platform: 'figma' }
  }
  if (lower.includes('github.com')) {
    return { label: '🐙 GitHub PR / Repo', platform: 'github' }
  }
  if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) {
    return { label: '📄 Google Drive / Doc', platform: 'gdrive' }
  }
  if (lower.includes('loom.com')) {
    return { label: '🎥 Loom Recording', platform: 'loom' }
  }
  if (lower.includes('notion.so') || lower.includes('notion.site')) {
    return { label: '📝 Notion Page', platform: 'notion' }
  }

  const display = clean.replace(/^https?:\/\//, '').replace(/^www\./, '')
  return {
    label: display.length > 34 ? `${display.slice(0, 34)}…` : display,
    platform: 'general',
  }
}
