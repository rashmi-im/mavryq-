import { useEffect } from 'react'
import { X, ExternalLink, Download } from 'lucide-react'
import { getAttachmentUrl } from '@/utils/constants'
import './ImageModal.css'

interface ImageModalProps {
  imageUrl: string | null
  title?: string
  onClose: () => void
}

export function ImageModal({ imageUrl, title = 'Attached Deliverable', onClose }: ImageModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    if (imageUrl) {
      window.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'unset'
    }
  }, [imageUrl, onClose])

  if (!imageUrl) return null

  // Ensure leading base URL or direct path
  const fullUrl = getAttachmentUrl(imageUrl)

  return (
    <div className="img-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="img-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="img-modal-header">
          <span className="img-modal-title">{title}</span>
          <div className="img-modal-actions">
            <a
              href={fullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="img-modal-btn"
              title="Open full resolution in new tab"
            >
              <ExternalLink size={15} />
              <span>Full View</span>
            </a>
            <a
              href={fullUrl}
              download
              className="img-modal-btn"
              title="Download file"
            >
              <Download size={15} />
            </a>
            <button
              type="button"
              className="img-modal-btn img-modal-btn--close"
              onClick={onClose}
              aria-label="Close image preview"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="img-modal-viewport">
          <img src={fullUrl} alt={title} className="img-modal-image" />
        </div>
      </div>
    </div>
  )
}
