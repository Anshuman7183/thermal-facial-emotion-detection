import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { StatusLine } from './StatusLine'

const PAGES = [
  ['/', 'Home'],
  ['/class-view', 'Class view'],
  ['/thermal-close-up', 'Thermal close-up'],
  ['/lessons', 'Lessons'],
  ['/how-it-works', 'How it works'],
] as const

export function Layout() {
  const { pathname, hash } = useLocation()
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)

  // After a move to another page, start at the top and tell screen readers where they are.
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    main.current?.focus({ preventScroll: true })
    const part = hash ? document.getElementById(hash.slice(1)) : null
    if (part) part.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="absolute left-4 z-10 -translate-y-full bg-ink px-4 py-2 font-bold text-ground focus:translate-y-4"
      >
        Skip to the content
      </a>
      <header className="gutter flex print:hidden flex-wrap items-center justify-between gap-x-10 gap-y-1 border-b border-line py-3">
        <Link to="/" className="py-1 font-display text-2xl leading-none font-extrabold">
          Thermal Facial Emotion Detection
        </Link>
        <nav aria-label="Pages">
          <ul className="flex flex-wrap gap-x-5">
            {PAGES.map(([path, name]) => (
              <li key={path}>
                <NavLink
                  to={path}
                  end={path === '/'}
                  className="block border-b-3 border-transparent py-1.5 hover:border-line aria-[current=page]:border-ink"
                >
                  {name}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="gutter grow">
        <Outlet />
      </main>
      <footer className="gutter mt-20 flex print:hidden flex-wrap justify-between gap-x-10 gap-y-2 border-t border-line py-6 text-[0.95rem]">
        <p>
          A research demo by Anshuman Anand Nayak.{' '}
          <a
            className="underline underline-offset-4"
            href="https://github.com/Anshuman7183/thermal-facial-emotion-detection"
          >
            Code on GitHub
          </a>
        </p>
        <StatusLine />
      </footer>
    </div>
  )
}
