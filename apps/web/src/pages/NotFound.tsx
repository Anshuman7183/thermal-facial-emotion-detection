import { Link } from 'react-router'
import { usePageTitle } from '../lib/hooks'

export function NotFound() {
  usePageTitle('Page not found')
  return (
    <div className="pt-10 lg:pt-16">
      <h1>There is no page here</h1>
      <p className="mt-6">
        The address may be old or mistyped. <Link to="/">Go to the home page</Link>
      </p>
    </div>
  )
}
