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

const API_URL = import.meta.env.VITE_API_URL as string | undefined

export function Layout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)

  // After a move to another page, start at the top and tell screen readers where they are.
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="absolute left-4 z-10 -translate-y-full bg-ink px-4 py-2 font-bold text-ground focus:translate-y-4"
      >
        Skip to the content
      </a>
      <header className="gutter flex flex-wrap items-center justify-between gap-x-10 gap-y-1 border-b border-line py-3">
        <Link to="/" className="py-1 font-display text-2xl leading-none font-extrabold">
          Thermal Facial Emotion Detection
        </Link>
        <nav aria-label="Pages">
          <ul className="flex flex-wrap gap-x-5">
            {PAGES.map(([path, name]) => (
              <li key={path}>
                <NavLink
                  to={path}
                  end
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
      <footer className="gutter mt-20 flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-line py-6 text-[0.95rem]">
        <p>
          A research demo by Anshuman Anand Nayak.{' '}
          <a
            className="underline underline-offset-4"
            href="https://github.com/Anshuman7183/thermal-facial-emotion-detection"
          >
            Code on GitHub
          </a>
        </p>
        <StatusLine apiUrl={API_URL} />
      </footer>
    </div>
  )
}
