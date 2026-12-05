'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { adminFetch } from '@/lib/auth/adminFetch'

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
      <div className="min-h-screen bg-[#FEFBFD] py-8">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#68B8C6] mx-auto"></div>
          <p className="mt-4 text-[#6B5B73]">Loading deals...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FEFBFD] py-8">
      <div className="max-w-4xl mx-auto px-4">
        <Link href="/admin/dashboard" className="inline-flex items-center text-sm text-[#68B8C6] hover:text-[#5aa6b4] mb-6">
          ← Back to Dashboard
        </Link>

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-[#6B5B73]">Bundle Deals</h1>
          <button
            onClick={() => { setShowAddForm(v => !v); setError('') }}
            className="bg-[#68B8C6] text-white px-5 py-2 rounded-lg font-semibold hover:bg-[#5aa6b4] transition-colors"
          >
            {showAddForm ? 'Cancel' : '+ Add Deal'}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Add Deal Form */}
        {showAddForm && (
          <form onSubmit={addDeal} className="bg-white border border-[#E0D0E3] rounded-lg p-6 mb-6">
            <h2 className="font-semibold text-[#6B5B73] mb-4">New Deal</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#6B5B73] mb-1">Category</label>
                <select
                  value={newCategoryId}
                  onChange={e => setNewCategoryId(e.target.value)}
                  className="w-full border border-[#E0D0E3] rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-[#68B8C6] focus:border-transparent"
                  required
                >
                  <option value="">Select category…</option>
                  {availableCategories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#6B5B73] mb-1">Quantity</label>
                <input
                  type="number"
                  min={2}
                  value={newQty}
                  onChange={e => setNewQty(e.target.value)}
                  className="w-full border border-[#E0D0E3] rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-[#68B8C6] focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#6B5B73] mb-1">Bundle Price ($)</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={newPrice}
                  onChange={e => setNewPrice(e.target.value)}
                  placeholder="1.00"
                  className="w-full border border-[#E0D0E3] rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-[#68B8C6] focus:border-transparent"
                  required
                />
              </div>
            </div>
            <p className="text-xs text-[#A090A3] mt-2">New deals start inactive — activate them from the table when ready.</p>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 bg-[#68B8C6] text-white px-5 py-2 rounded-lg font-semibold hover:bg-[#5aa6b4] transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Create Deal'}
            </button>
          </form>
        )}

        {/* Deals Table */}
        {deals.length === 0 ? (
          <div className="text-center py-12 text-[#A090A3]">
            No deals yet. Click "+ Add Deal" to create one.
          </div>
        ) : (
          <div className="bg-white border border-[#E0D0E3] rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-[#E0D0E3]">
              <thead className="bg-[#F7F1F8]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Deal</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Qty</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Bundle Price</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Active</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B5B73] uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0D0E3]">
                {deals.map(deal => (
                  <tr key={deal.id} className="hover:bg-[#FEFBFD] transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-[#6B5B73]">
                      {deal.categoryName ?? '—'}
                    </td>

                    {editingId === deal.id ? (
                      <>
                        <td className="px-6 py-4" colSpan={2}>
                          <div className="flex gap-2 items-center">
                            <input
                              type="number"
                              min={2}
                              value={editQty}
                              onChange={e => setEditQty(e.target.value)}
                              className="w-20 border border-[#E0D0E3] rounded px-2 py-1 text-sm"
                            />
                            <span className="text-[#A090A3] text-sm">for $</span>
                            <input
                              type="number"
                              min={0.01}
                              step={0.01}
                              value={editPrice}
                              onChange={e => setEditPrice(e.target.value)}
                              className="w-24 border border-[#E0D0E3] rounded px-2 py-1 text-sm"
                            />
                          </div>
                        </td>
                        <td className="px-6 py-4" />
                      </>
                    ) : (
                      <>
                        <td className="px-6 py-4 text-sm font-semibold text-[#68B8C6]">
                          {formatDealLabel(deal.quantity, deal.bundlePrice)}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#6B5B73]">{deal.quantity}</td>
                        <td className="px-6 py-4 text-sm text-[#6B5B73]">${parseFloat(deal.bundlePrice).toFixed(2)}</td>
                      </>
                    )}

                    <td className="px-6 py-4">
                      <button
                        onClick={() => toggleActive(deal)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          deal.active ? 'bg-green-400' : 'bg-gray-200'
                        }`}
                        aria-label={deal.active ? 'Deactivate deal' : 'Activate deal'}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          deal.active ? 'translate-x-6' : 'translate-x-1'
                        }`} />
                      </button>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex gap-3 text-sm">
                        {editingId === deal.id ? (
                          <>
                            <button
                              onClick={() => saveEdit(deal.id)}
                              disabled={saving}
                              className="text-green-600 hover:text-green-800 font-medium disabled:opacity-50"
                            >
                              {saving ? 'Saving…' : 'Save'}
                            </button>
                            <button
                              onClick={() => { setEditingId(null); setError('') }}
                              className="text-[#A090A3] hover:text-[#6B5B73] font-medium"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(deal)}
                              className="text-[#68B8C6] hover:text-[#5aa6b4] font-medium"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => deleteDeal(deal.id, deal.categoryName)}
                              className="text-red-500 hover:text-red-700 font-medium"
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
