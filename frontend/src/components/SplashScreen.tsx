import { useState, useEffect, useCallback } from 'react'
import { ArrowRight } from 'lucide-react'
import './SplashScreen.css'

interface SplashScreenProps {
  onComplete?: () => void
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true)
  const [isClosing, setIsClosing] = useState(false)

  const handleClose = useCallback(() => {
    setIsClosing((alreadyClosing) => {
      if (alreadyClosing) return alreadyClosing
      window.setTimeout(() => {
        setIsVisible(false)
        onComplete?.()
      }, 650)
      return true
    })
  }, [onComplete])

  useEffect(() => {
    const timer = window.setTimeout(handleClose, 3800)
    return () => window.clearTimeout(timer)
  }, [handleClose])

  if (!isVisible) return null

  return (
    <div
      className={`mq-splash ${isClosing ? 'mq-splash--closing' : ''}`}
      onClick={handleClose}
      role="banner"
      aria-label="Welcome to MAVRYQ"
    >
      {/* Cinematic Midnight Background Layers */}
      <div className="mq-splash__grid" aria-hidden="true" />
      <div className="mq-splash__aurora mq-splash__aurora--left" aria-hidden="true" />
      <div className="mq-splash__aurora mq-splash__aurora--right" aria-hidden="true" />
      <div className="mq-splash__particles" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      {/* Main Centered Reveal Stage */}
      <div className="mq-splash__stage" onClick={(e) => e.stopPropagation()}>
        {/* Animated MQ Emblem with Orbital Rings & Light Slash */}
        <div className="mq-splash__emblem-stage">
          <div className="mq-splash__pulse-ring mq-splash__pulse-ring--1" aria-hidden="true" />
          <div className="mq-splash__pulse-ring mq-splash__pulse-ring--2" aria-hidden="true" />
          <div className="mq-splash__orbit mq-splash__orbit--outer" aria-hidden="true" />
          <div className="mq-splash__orbit mq-splash__orbit--inner" aria-hidden="true" />
          <div className="mq-splash__emblem-glow" aria-hidden="true" />

          <div className="mq-splash__emblem-mask">
            <img
              src="/mavryq-emblem-light.png"
              alt="MAVRYQ Emblem"
              className="mq-splash__emblem-img"
            />
            <div className="mq-splash__slash-beam" aria-hidden="true" />
          </div>
        </div>

        {/* Wordmark Left-to-Right Reveal */}
        <div className="mq-splash__wordmark-wrap">
          <img
            src="/mavryq-wordmark-light.png"
            alt="MAVRYQ"
            className="mq-splash__wordmark-img"
          />
          <div className="mq-splash__wordmark-sheen" aria-hidden="true" />
        </div>

        <p className="mq-splash__tagline">
          Employee Task &amp; Team Operations Workspace
        </p>

        {/* Cyan Progress Beam */}
        <div className="mq-splash__progress-track" aria-hidden="true">
          <div className="mq-splash__progress-fill" />
        </div>

        <button
          type="button"
          className="mq-splash__btn"
          onClick={handleClose}
        >
          <span>Enter Workspace</span>
          <ArrowRight size={16} className="mq-splash__btn-arrow" />
        </button>

        <p className="mq-splash__hint">Click anywhere to skip intro</p>
      </div>
    </div>
  )
}
