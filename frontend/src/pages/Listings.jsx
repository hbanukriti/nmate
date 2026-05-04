import { useState, useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'

// ── Fuzzy match helpers ────────────────────────────────────────────────────────

function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i-1] === b[j-1]
        ? dp[i-1][j-1]
        : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
  return dp[m][n]
}

function didYouMean(typed, knownValues) {
  if (!typed || knownValues.length === 0) return null
  const t = typed.toLowerCase().trim()
  let best = null, bestDist = Infinity
  for (const val of knownValues) {
    const v = val.toLowerCase()
    if (v === t) return null
    const dist = levenshtein(t, v)
    if (dist < bestDist) { bestDist = dist; best = val }
  }
  const threshold = Math.max(2, Math.floor(t.length * 0.35))
  return bestDist <= threshold ? best : null
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function Listings() {
  const { user } = useAuth()
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState({
    q: searchParams.get('q') || searchParams.get('city') || '',
    budget_min: '',
    budget_max: '',
    bhk_type: '',
  })
  const [budgetError, setBudgetError] = useState(null)
  const [suggestion, setSuggestion] = useState(null)
  const [savedIds, setSavedIds] = useState(new Set())
  const corpusRef = useRef([])

  const fetchListings = async (params = {}) => {
    setLoading(true)
    setSuggestion(null)
    try {
      const query = new URLSearchParams()
      Object.entries(params).forEach(([k, v]) => { if (v) query.set(k, v) })
      const res = await api.get(`/listings?${query}`)
      setListings(res.data)

      if (res.data.length === 0 && params.q) {
        if (corpusRef.current.length === 0) {
          const all = await api.get('/listings')
          corpusRef.current = all.data
        }
        const corpus = corpusRef.current
        const candidates = [
          ...new Set([
            ...corpus.map(l => l.city),
            ...corpus.map(l => l.area),
          ])
        ]
        const guess = didYouMean(params.q, candidates)
        if (guess) setSuggestion(guess)
      }
    } catch (err) {
      console.error('Failed to fetch listings', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchListings(filters)

    if (user) {
      api.get('/listings/saved')
        .then(r => setSavedIds(new Set(r.data.map(l => l.id))))
        .catch(() => {})
    }
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    if (filters.budget_min && filters.budget_max &&
        parseInt(filters.budget_min) > parseInt(filters.budget_max)) {
      setBudgetError('Min budget cannot be greater than max budget')
      return
    }
    setBudgetError(null)
    fetchListings(filters)
  }

  const applySuggestion = () => {
    const newFilters = { ...filters, q: suggestion }
    setFilters(newFilters)
    fetchListings(newFilters)
  }

  const toggleSave = async (e, listingId) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) return

    const isSaved = savedIds.has(listingId)
    setSavedIds(prev => {
      const next = new Set(prev)
      isSaved ? next.delete(listingId) : next.add(listingId)
      return next
    })
    try {
      isSaved
        ? await api.delete(`/listings/${listingId}/save`)
        : await api.post(`/listings/${listingId}/save`)
    } catch {
      setSavedIds(prev => {
        const next = new Set(prev)
        isSaved ? next.add(listingId) : next.delete(listingId)
        return next
      })
    }
  }

  const bhkLabel = { one_bhk: '1 BHK', two_bhk: '2 BHK', three_bhk: '3 BHK', room: 'Room' }

  const FraudMeter = ({ score }) => {
    const pct = Math.round(score * 100)
    const trustPct = 100 - pct
    const color = pct <= 20 ? 'var(--sage-600)' : pct <= 50 ? 'var(--amber-text)' : 'var(--red-text)'
    const bg = pct <= 20 ? 'var(--sage-100)' : pct <= 50 ? 'var(--amber-bg)' : 'var(--red-bg)'
    const label = pct <= 20 ? 'Trusted' : pct <= 50 ? 'Moderate' : 'Risky'
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div style={{ width: '40px', height: '6px', borderRadius: '3px', background: '#eee', overflow: 'hidden' }}>
          <div style={{ width: `${trustPct}%`, height: '100%', borderRadius: '3px', background: color, transition: 'width 0.3s' }} />
        </div>
        <span style={{ fontSize: '10px', fontWeight: '500', color, background: bg, padding: '2px 6px', borderRadius: '4px' }}>
          {label}
        </span>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--warm-white)' }}>
      <div className="page-container" style={{ paddingTop: '32px', paddingBottom: '48px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '600', marginBottom: '24px' }}>Browse Listings</h1>

        <form onSubmit={handleSearch} style={{
          display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: budgetError ? '8px' : '16px',
          padding: '16px', background: '#fff', borderRadius: 'var(--radius-md)',
          border: '0.5px solid #E0DED8',
        }}>
          <input className="input" placeholder="Search city, area, locality or keywords..."
            value={filters.q}
            onChange={e => setFilters({ ...filters, q: e.target.value })}
            style={{ flex: '2 1 220px' }} />

          <input className="input" placeholder="Min ₹" type="number" min="0"
            value={filters.budget_min}
            onChange={e => setFilters({ ...filters, budget_min: e.target.value })}
            style={{ flex: '0 1 100px' }} />

          <input className="input" placeholder="Max ₹" type="number" min="0"
            value={filters.budget_max}
            onChange={e => {
              setFilters({ ...filters, budget_max: e.target.value })
              setBudgetError(null)
            }}
            style={{ flex: '0 1 100px' }} />

          <select className="input" value={filters.bhk_type}
            onChange={e => setFilters({ ...filters, bhk_type: e.target.value })}
            style={{ flex: '0 1 120px' }}>
            <option value="">All types</option>
            <option value="room">Room</option>
            <option value="one_bhk">1 BHK</option>
            <option value="two_bhk">2 BHK</option>
            <option value="three_bhk">3 BHK</option>
          </select>

          <button className="btn-primary" type="submit">Search</button>
        </form>

        {budgetError && (
          <p style={{ fontSize: '12px', color: 'var(--red-text)', marginBottom: '16px', paddingLeft: '4px' }}>
            ⚠ {budgetError}
          </p>
        )}

        {suggestion && (
          <div style={{
            marginBottom: '20px', padding: '12px 16px',
            background: 'var(--sage-100)', border: '0.5px solid var(--sage-300)',
            borderRadius: 'var(--radius-md)', fontSize: '14px',
            color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px',
          }}>
            <span>🔍 No results for "{filters.q}". Did you mean</span>
            <button onClick={applySuggestion} style={{
              background: 'none', border: 'none', padding: 0, cursor: 'pointer',
              color: 'var(--sage-700)', fontWeight: '600', fontSize: '14px',
              textDecoration: 'underline', textUnderlineOffset: '2px',
            }}>
              "{suggestion}"
            </button>
            <span>?</span>
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--text-hint)', textAlign: 'center', padding: '48px 0' }}>Loading listings...</p>
        ) : listings.length === 0 && !suggestion ? (
          <p style={{ color: 'var(--text-hint)', textAlign: 'center', padding: '48px 0' }}>No listings found. Try different filters.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
            {listings.map(listing => {
              const isSaved = savedIds.has(listing.id)
              const thumbnail = listing.photos?.[0]
              return (
                <Link to={`/listings/${listing.id}`} key={listing.id} style={{ textDecoration: 'none' }}>
                  <div className="card" style={{ padding: '0', overflow: 'hidden', transition: 'box-shadow 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.1)'}
                    onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-card)'}>

                    {/* Thumbnail */}
                    {thumbnail && (
                      <div style={{ position: 'relative' }}>
                        <img
                          src={thumbnail}
                          alt={listing.title}
                          style={{ width: '100%', height: '180px', objectFit: 'cover', display: 'block' }}
                        />
                        {user && (
                          <button
                            onClick={e => toggleSave(e, listing.id)}
                            title={isSaved ? 'Remove from saved' : 'Save listing'}
                            style={{
                              position: 'absolute', top: '10px', right: '10px',
                              background: 'rgba(255,255,255,0.9)', border: 'none',
                              borderRadius: '50%', width: '32px', height: '32px',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              cursor: 'pointer', fontSize: '16px',
                              color: isSaved ? '#E57373' : 'var(--text-secondary)',
                              boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
                              transition: 'transform 0.1s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.15)'}
                            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                          >
                            {isSaved ? '♥' : '♡'}
                          </button>
                        )}
                      </div>
                    )}

                    <div style={{ padding: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                        <div style={{ flex: 1, minWidth: 0, paddingRight: '8px' }}>
                          <h3 style={{ fontSize: '16px', fontWeight: '500', marginBottom: '4px', color: 'var(--text-primary)' }}>
                            {listing.title}
                          </h3>
                          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                            {listing.area}, {listing.city}
                          </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          {listing.isFlagged ? (
                            <span className="badge-suspicious">⚠ Flagged</span>
                          ) : listing.fraudScore != null ? (
                            <FraudMeter score={listing.fraudScore} />
                          ) : null}
                          {/* Heart shown inline for listings without a photo */}
                          {user && !thumbnail && (
                            <button
                              onClick={e => toggleSave(e, listing.id)}
                              title={isSaved ? 'Remove from saved' : 'Save listing'}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                fontSize: '18px', lineHeight: 1, padding: '2px',
                                color: isSaved ? '#E57373' : 'var(--text-hint)',
                                transition: 'color 0.15s, transform 0.1s',
                              }}
                              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.2)'}
                              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                            >
                              {isSaved ? '♥' : '♡'}
                            </button>
                          )}
                        </div>
                      </div>

                      <p style={{
                        fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px',
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                      }}>
                        {listing.description}
                      </p>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '20px', fontWeight: '600', color: 'var(--sage-800)' }}>
                          ₹{listing.rent.toLocaleString()}<span style={{ fontSize: '13px', fontWeight: '400', color: 'var(--text-hint)' }}>/mo</span>
                        </span>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <span className="badge-neutral">{bhkLabel[listing.bhkType] || listing.bhkType}</span>
                          <span className="badge-neutral">{listing.maxOccupants} people</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', paddingTop: '12px', borderTop: '0.5px solid #eee', fontSize: '12px', color: 'var(--text-hint)' }}>
                        <span>By {listing.owner?.name}</span>
                        <span>{listing._count?.reviews || 0} reviews · {listing._count?.savedBy || 0} saved</span>
                      </div>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

