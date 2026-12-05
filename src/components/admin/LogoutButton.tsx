'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface LogoutButtonProps {
  className?: string
}

export default function LogoutButton({ className }: LogoutButtonProps) {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  async function handleLogout() {
    setSigningOut(true)
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
    } finally {
      router.replace('/admin/login')
      router.refresh()
    }
  }

  return (
    <button type="button" onClick={handleLogout} className={className} disabled={signingOut}>
      {signingOut ? 'Signing out…' : 'Log out'}
    </button>
  )
}
