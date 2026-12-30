'use client'

import { useDocsMenu } from './DocsProvider'

export function MobileOverlay() {
  const { menuOpen, toggleMenu } = useDocsMenu()

  if (!menuOpen) return null

  return (
    // Click-to-dismiss backdrop for pointer users; keyboard users toggle
    // the menu with the labelled sidebar button instead.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      className="fixed inset-0 bg-black/50 z-20 lg:hidden"
      onClick={toggleMenu}
    />
  )
}
