'use client'

import { useState, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { safeNextPath } from '@/lib/auth/adminRoutes'
import styles from './login.module.scss'

export default function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = safeNextPath(searchParams.get('next'))
  const expired = searchParams.get('expired') === '1'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, remember }),
      })

      if (response.ok) {
        router.replace(nextPath)
        router.refresh()
        return
      }

      const data = await response.json().catch(() => ({}))
      setError(data.error ?? 'Something went wrong. Please try again.')
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    }
    setSubmitting(false)
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Image
            src="/huberduberkid-logo.png"
            alt="Huberduberkid Resin Creations"
            width={1650}
            height={1275}
            priority
            className={styles.logo}
          />
          <h1 className={styles.title}>Janet&apos;s Studio</h1>
          <p className={styles.subtitle}>Sign in to manage your resin creations</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {expired && (
            <div className={styles.expiredBanner} role="alert">
              Your session expired. Please sign in again — your last change wasn&apos;t saved.
            </div>
          )}

          {error && (
            <div className={styles.error} role="alert">
              {error}
            </div>
          )}

          <div className={styles.formGroup}>
            <label htmlFor="username" className={styles.label}>
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              className={styles.input}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <div className={styles.passwordField}>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                className={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
              <button
                type="button"
                className={styles.togglePassword}
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <label className={styles.remember}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              disabled={submitting}
            />
            <span>Keep me signed in on this device for 30 days</span>
          </label>

          <button type="submit" className={styles.submitButton} disabled={submitting || !username || !password}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <Link href="/" className={styles.backLink}>
          ← Back to the shop
        </Link>
      </div>
    </main>
  )
}
