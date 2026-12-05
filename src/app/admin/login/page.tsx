import type { Metadata } from 'next'
import { Suspense } from 'react'
import LoginForm from './LoginForm'

export const metadata: Metadata = {
  title: 'Admin Sign In | Huberduberkid Resin Creations',
  robots: { index: false, follow: false },
}

export default function AdminLoginPage() {
  // LoginForm reads ?next= from the URL, which needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}
