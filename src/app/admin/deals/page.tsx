'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { adminFetch } from '@/lib/auth/adminFetch'
import styles from './deals.module.scss'

interface Deal {
  id: string
  categoryId: string
  categoryName: string | null
  quantity: number
  bundlePrice: string
  active: boolean
}

interface Category {
  id: string
  name: string
  slug: string
}

function formatDealLabel(quantity: number, bundlePrice: string): string {
  const price = parseFloat(bundlePrice)
  return `${quantity} for $${price % 1 === 0 ? price.toFixed(0) : price.toFixed(2)}`
}

export default function AdminDealsPage() {
  const [deals, setDeals] = useState<Deal[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editQty, setEditQty] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCategoryId, setNewCategoryId] = useState('')
  const [newQty, setNewQty] = useState('2')
  const [newPrice, setNewPrice] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function fetchDeals() {
    const res = await fetch('/api/deals')
    if (res.ok) {
      const data = await res.json()
      setDeals(data.deals)
    }
  }

  async function fetchCategories() {
    const res = await fetch('/api/categories')
    if (res.ok) {
      const data = await res.json()
      setCategories(data.categories ?? data)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    Promise.all([fetchDeals(), fetchCategories()]).finally(() => setLoading(false))
  }, [])

  async function toggleActive(deal: Deal) {
    const res = await adminFetch(`/api/deals/${deal.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !deal.active }),
    })
    if (res.ok) {
      setDeals(prev => prev.map(d => d.id === deal.id ? { ...d, active: !d.active } : d))
    }
  }

  function startEdit(deal: Deal) {
    setEditingId(deal.id)
    setEditQty(String(deal.quantity))
    setEditPrice(deal.bundlePrice)
    setError('')
  }

  async function saveEdit(dealId: string) {
    const qty = parseInt(editQty)
    const price = parseFloat(editPrice)
    if (isNaN(qty) || qty < 2) return setError('Quantity must be at least 2')
    if (isNaN(price) || price <= 0) return setError('Price must be greater than 0')

    setSaving(true)
    const res = await adminFetch(`/api/deals/${dealId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity: qty, bundlePrice: price.toFixed(2) }),
    })
    setSaving(false)
    if (res.ok) {
      const data = await res.json()
      setDeals(prev => prev.map(d => d.id === dealId ? { ...d, ...data.deal } : d))
      setEditingId(null)
      setError('')
    } else {
      setError('Failed to save changes')
    }
  }

  async function deleteDeal(id: string, categoryName: string | null) {
    if (!confirm(`Delete the deal for "${categoryName}"? This cannot be undone.`)) return
    const res = await adminFetch(`/api/deals/${id}`, { method: 'DELETE' })
    if (res.ok || res.status === 204) {
      setDeals(prev => prev.filter(d => d.id !== id))
    }
  }

  async function addDeal(e: React.FormEvent) {
    e.preventDefault()
    const qty = parseInt(newQty)
    const price = parseFloat(newPrice)
    if (!newCategoryId) return setError('Select a category')
    if (isNaN(qty) || qty < 2) return setError('Quantity must be at least 2')
    if (isNaN(price) || price <= 0) return setError('Price must be greater than 0')

    setSaving(true)
    const res = await adminFetch('/api/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryId: newCategoryId, quantity: qty, bundlePrice: price.toFixed(2), active: false }),
    })
    setSaving(false)
    if (res.ok) {
      await fetchDeals()
      setShowAddForm(false)
      setNewCategoryId('')
      setNewQty('2')
      setNewPrice('')
      setError('')
    } else {
      const data = await res.json()
      setError(data.error ?? 'Failed to create deal')
    }
  }

  const dealCategoryIds = new Set(deals.map(d => d.categoryId))
  const availableCategories = categories.filter(c => !dealCategoryIds.has(c.id))

  if (loading) {
    return (
      <div className={styles.loadingPage}>
        <div className={styles.spinner} />
        <p className={styles.loadingText}>Loading deals…</p>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.wrapper}>
        <Link href="/admin/dashboard" className={styles.backLink}>
          ← Back to Dashboard
        </Link>

        <div className={styles.header}>
          <h1 className={styles.title}>Bundle Deals</h1>
          <button
            onClick={() => { setShowAddForm(v => !v); setError('') }}
            className={styles.addButton}
          >
            {showAddForm ? 'Cancel' : '+ Add Deal'}
          </button>
        </div>

        {error && (
          <div className={styles.errorBanner}>{error}</div>
        )}

        {showAddForm && (
          <form onSubmit={addDeal} className={styles.formCard}>
            <h2 className={styles.formCardTitle}>New Deal</h2>
            <div className={styles.formGrid}>
              <div>
                <label className={styles.fieldLabel}>Category</label>
                <select
                  value={newCategoryId}
                  onChange={e => setNewCategoryId(e.target.value)}
                  className={styles.fieldSelect}
                  required
                >
                  <option value="">Select category…</option>
                  {availableCategories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={styles.fieldLabel}>Quantity</label>
                <input
                  type="number"
                  min={2}
                  value={newQty}
                  onChange={e => setNewQty(e.target.value)}
                  className={styles.fieldInput}
                  required
                />
              </div>
              <div>
                <label className={styles.fieldLabel}>Bundle Price ($)</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={newPrice}
                  onChange={e => setNewPrice(e.target.value)}
                  placeholder="1.00"
                  className={styles.fieldInput}
                  required
                />
              </div>
            </div>
            <p className={styles.formHint}>New deals start inactive — activate them from the table when ready.</p>
            <button
              type="submit"
              disabled={saving}
              className={styles.formSubmitButton}
            >
              {saving ? 'Saving…' : 'Create Deal'}
            </button>
          </form>
        )}

        {deals.length === 0 ? (
          <div className={styles.emptyState}>
            No deals yet. Click &ldquo;+ Add Deal&rdquo; to create one.
          </div>
        ) : (
          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead className={styles.tableHead}>
                <tr>
                  <th className={styles.th}>Category</th>
                  <th className={styles.th}>Deal</th>
                  <th className={styles.th}>Qty</th>
                  <th className={styles.th}>Bundle Price</th>
                  <th className={styles.th}>Active</th>
                  <th className={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {deals.map(deal => (
                  <tr key={deal.id} className={styles.tableRow}>
                    <td className={styles.td}>
                      <span className={styles.categoryName}>{deal.categoryName ?? '—'}</span>
                    </td>

                    {editingId === deal.id ? (
                      <>
                        <td className={styles.td} colSpan={2}>
                          <div className={styles.editRow}>
                            <input
                              type="number"
                              min={2}
                              value={editQty}
                              onChange={e => setEditQty(e.target.value)}
                              className={`${styles.editInput} ${styles.small}`}
                            />
                            <span className={styles.editSep}>for $</span>
                            <input
                              type="number"
                              min={0.01}
                              step={0.01}
                              value={editPrice}
                              onChange={e => setEditPrice(e.target.value)}
                              className={`${styles.editInput} ${styles.medium}`}
                            />
                          </div>
                        </td>
                        <td className={styles.td} />
                      </>
                    ) : (
                      <>
                        <td className={styles.td}>
                          <span className={styles.dealLabel}>
                            {formatDealLabel(deal.quantity, deal.bundlePrice)}
                          </span>
                        </td>
                        <td className={styles.td}>{deal.quantity}</td>
                        <td className={styles.td}>${parseFloat(deal.bundlePrice).toFixed(2)}</td>
                      </>
                    )}

                    <td className={styles.td}>
                      <button
                        onClick={() => toggleActive(deal)}
                        className={`${styles.toggle} ${deal.active ? styles.on : ''}`}
                        aria-label={deal.active ? 'Deactivate deal' : 'Activate deal'}
                        aria-pressed={deal.active}
                      >
                        <span className={styles.toggleThumb} />
                      </button>
                    </td>

                    <td className={styles.td}>
                      <div className={styles.rowActions}>
                        {editingId === deal.id ? (
                          <>
                            <button
                              onClick={() => saveEdit(deal.id)}
                              disabled={saving}
                              className={styles.saveBtn}
                            >
                              {saving ? 'Saving…' : 'Save'}
                            </button>
                            <button
                              onClick={() => { setEditingId(null); setError('') }}
                              className={styles.cancelBtn}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(deal)}
                              className={styles.editBtn}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => deleteDeal(deal.id, deal.categoryName)}
                              className={styles.deleteBtn}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
