import { useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'

// Below 700px the navigation collapses behind the menu button (react.css).
export function SiteHeader({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    event.currentTarget.querySelector<HTMLElement>('.menu-toggle')?.focus()
  }
  function closeOnNavigate(event: MouseEvent<HTMLElement>) {
    if ((event.target as Element).closest('a')) setOpen(false)
  }
  return (
    <header className="site-header has-menu" onKeyDown={closeOnEscape}>
      <a className="logo" href="/#productos">
        <span className="logo-mark">C</span>
        <span>
          CHUYX<small>RIFAS</small>
        </span>
      </a>
      <button
        type="button"
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen(!open)}
      >
        <span className="menu-icon" aria-hidden="true" />
        Menú
      </button>
      <nav id="site-nav" data-open={open} onClick={closeOnNavigate}>
        <a href="#productos">Rifas</a>
        <a href="#como-funciona">Cómo funciona</a>
        <a href="#faq">FAQ</a>
        {children}
      </nav>
    </header>
  )
}
