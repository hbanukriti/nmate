import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../api/client'

const HABIT_OPTIONS = {
  diet: ['veg', 'eggetarian', 'non_veg'],
  smoking: ['no', 'okay_with_it', 'yes'],
  drinking: ['no', 'socially', 'yes'],
  sleepSchedule: ['early', 'flexible', 'night_owl'],
  workType: ['wfh', 'office', 'college'],
  cleanliness: ['high', 'moderate', 'chill'],
  guests: ['never', 'rarely', 'frequently'],
}

const LABELS = {
  diet: 'Diet', smoking: 'Smoking', drinking: 'Drinking',
  sleepSchedule: 'Sleep Schedule', workType: 'Work Type',
  cleanliness: 'Cleanliness', guests: 'Guests',
}

const STATUS_COLORS = {
  active:       { bg: 'var(--sage-100)', color: 'var(--sage-800)' },
  pending_vote: { bg: '#FCEBEB', color: '#791F1F' },
  completed:    { bg: '#E8F5E9', color: '#2E7D32' },
  disbanded:    { bg: 'var(--red-bg)', color: 'var(--red-text)' },
  open:         { bg: 'var(--sage-50)', color: 'var(--sage-700)' },
}

const BHK_LABEL = { one_bhk: '1 BHK', two_bhk: '2 BHK', three_bhk: '3 BHK', room: 'Room' }

export default function Profile() {
  const { user, login, logout } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('profile')

  // Profile & tags state
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)
  const [tags, setTags] = useState([])
  const [newTag, setNewTag] = useState('')

  // Saved listings state
  const [savedListings, setSavedListings] = useState([])
  const [savedLoading, setSavedLoading] = useState(true)

  // Pools state
  const [myPools, setMyPools] = useState([])
  const [poolsLoading, setPoolsLoading] = useState(true)

  useEffect(() => {
    if (!user) { navigate('/login'); return }

    Promise.all([
      api.get('/auth/me').then(r => setProfile(r.data)),
      api.get('/tags').then(r => setTags(r.data)),
    ]).finally(() => setLoading(false))

    api.get('/listings/saved')
      .then(r => setSavedListings(r.data))
      .catch(() => setSavedListings([]))
      .finally(() => setSavedLoading(false))

    api.get('/pools/mine')
      .then(r => setMyPools(r.data))
      .catch(() => setMyPools([]))
      .finally(() => setPoolsLoading(false))
  }, [user])

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true); setMsg(null)
    try {
      const { name, role, habitProfile } = profile
      const hp = habitProfile || {}
      const res = await api.patch('/auth/me', {
        name, role,
        habitProfile: {
          diet: hp.diet, smoking: hp.smoking, drinking: hp.drinking,
          sleepSchedule: hp.sleepSchedule, workType: hp.workType,
          cleanliness: hp.cleanliness, guests: hp.guests,
          genderPref: hp.genderPref || null,
          budgetMin: hp.budgetMin ? parseInt(hp.budgetMin) : null,
          budgetMax: hp.budgetMax ? parseInt(hp.budgetMax) : null,
          preferredArea: hp.preferredArea || null,
        },
      })
      setProfile(res.data)
      login(res.data, localStorage.getItem('token'))
      setMsg('Profile saved!')
    } catch (err) { setMsg(err.response?.data?.error || 'Save failed') }
    finally { setSaving(false) }
  }

  const updateHabit = (field, value) => {
    setProfile(prev => ({
      ...prev,
      habitProfile: { ...(prev.habitProfile || {}), [field]: value },
    }))
  }

  const addTag = async () => {
    if (!newTag.trim()) return
    try {
      const res = await api.post('/tags', { tag: newTag.trim() })
      setTags(prev => [...prev, res.data])
      setNewTag('')
    } catch { }
  }

  const deleteTag = async (tagId) => {
    try {
      await api.delete(`/tags/${tagId}`)
      setTags(prev => prev.filter(t => t.id !== tagId))
    } catch { }
  }

  const handleUnsave = async (e, listingId) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      await api.delete(`/listings/${listingId}/save`)
      setSavedListings(prev => prev.filter(l => l.id !== listingId))
    } catch { }
  }

  // ── Early returns ────────────────────────────────────────────────────────────

  if (!user) return null
  if (loading) return (
    <div className="page-container" style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-hint)' }}>
      Loading...
    </div>
  )

  const hp = profile?.habitProfile || {}
  const pendingVotePools = myPools.filter(p => p.status === 'pending_vote')

  // ── Tab styling ──────────────────────────────────────────────────────────────

  const tabBtn = (tab) => ({
    padding: '12px 4px',
    fontSize: '14px',
    fontWeight: activeTab === tab ? '500' : '400',
    color: activeTab === tab ? 'var(--sage-800)' : 'var(--text-secondary)',
    background: 'none',
    border: 'none',
    borderBottom: activeTab === tab ? '2px solid var(--sage-800)' : '2px solid transparent',
    cursor: 'pointer',
    transition: 'color 0.15s',
    position: 'relative',
  })

  return (
    <div style={{ minHeight: '100vh', background: 'var(--warm-white)' }}>
      <div className="page-container" style={{ paddingTop: '32px', paddingBottom: '48px', maxWidth: '700px' }}>

        {/* Header */}
        <div style={{ marginBottom: '8px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: '600' }}>
            {profile?.name || 'Your Profile'}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-hint)', marginTop: '4px' }}>{profile?.email}</p>
        </div>

        {/* Tabs */}
        <div style={{
          display: 'flex', gap: '24px',
          borderBottom: '1px solid #E0DED8',
          marginBottom: '28px',
        }}>
          <button style={tabBtn('profile')} onClick={() => setActiveTab('profile')}>
            Edit Profile
          </button>
          <button style={tabBtn('saved')} onClick={() => setActiveTab('saved')}>
            Saved Listings
            {savedListings.length > 0 && (
              <span style={{
                marginLeft: '7px', fontSize: '11px', fontWeight: '500',
                background: activeTab === 'saved' ? 'var(--sage-800)' : 'var(--sage-100)',
                color: activeTab === 'saved' ? '#fff' : 'var(--sage-800)',
                padding: '1px 7px', borderRadius: '20px',
              }}>
                {savedListings.length}
              </span>
            )}
          </button>
          <button style={tabBtn('pools')} onClick={() => setActiveTab('pools')}>
            My Pools
            {pendingVotePools.length > 0 && (
              <span style={{
                marginLeft: '7px', fontSize: '11px', fontWeight: '500',
                background: '#E53935',
                color: '#fff',
                padding: '1px 7px', borderRadius: '20px',
              }}>
                {pendingVotePools.length}
              </span>
            )}
          </button>
        </div>

        {/* ── Tab: Edit Profile ──────────────────────────────────────────────── */}
        {activeTab === 'profile' && (
          <>
            {msg && (
              <div style={{
                padding: '10px 14px', borderRadius: 'var(--radius-sm)', marginBottom: '16px', fontSize: '13px',
                background: msg.includes('saved') ? 'var(--sage-100)' : 'var(--red-bg)',
                color: msg.includes('saved') ? 'var(--sage-800)' : 'var(--red-text)',
              }}>{msg}</div>
            )}

            <form onSubmit={handleSaveProfile}>
              {/* Basic info */}
              <div className="card" style={{ padding: '24px', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '15px', fontWeight: '500', marginBottom: '16px' }}>Basic Info</h2>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 200px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>Name</label>
                    <input className="input" value={profile?.name || ''} onChange={e => setProfile({ ...profile, name: e.target.value })} />
                  </div>
                  <div style={{ flex: '0 1 150px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>Role</label>
                    <select className="input" value={profile?.role || 'seeker'} onChange={e => setProfile({ ...profile, role: e.target.value })}>
                      <option value="seeker">Seeker</option>
                      <option value="lister">Lister</option>
                      <option value="both">Both</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Habit Profile */}
              <div className="card" style={{ padding: '24px', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '15px', fontWeight: '500', marginBottom: '16px' }}>Habit Profile</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '14px' }}>
                  {Object.entries(HABIT_OPTIONS).map(([field, options]) => (
                    <div key={field}>
                      <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>{LABELS[field]}</label>
                      <select className="input" value={hp[field] || ''} onChange={e => updateHabit(field, e.target.value)}>
                        <option value="">Select...</option>
                        {options.map(o => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                  <div style={{ flex: '1 1 120px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>Min Budget</label>
                    <input className="input" type="number" placeholder="₹" value={hp.budgetMin || ''} onChange={e => updateHabit('budgetMin', e.target.value)} />
                  </div>
                  <div style={{ flex: '1 1 120px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>Max Budget</label>
                    <input className="input" type="number" placeholder="₹" value={hp.budgetMax || ''} onChange={e => updateHabit('budgetMax', e.target.value)} />
                  </div>
                  <div style={{ flex: '1 1 160px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-hint)', display: 'block', marginBottom: '4px' }}>Preferred Area</label>
                    <input className="input" placeholder="e.g. Koramangala" value={hp.preferredArea || ''} onChange={e => updateHabit('preferredArea', e.target.value)} />
                  </div>
                </div>
              </div>

              <button className="btn-primary" type="submit" disabled={saving} style={{ marginBottom: '24px' }}>
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </form>

            {/* Tags */}
            <div className="card" style={{ padding: '24px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: '500', marginBottom: '16px' }}>Your Tags</h2>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                {tags.map(tag => (
                  <span key={tag.id} className="badge-match"
                    style={{ padding: '5px 12px', fontSize: '13px', cursor: 'pointer' }}
                    onClick={() => deleteTag(tag.id)} title="Click to remove">
                    {tag.tag} ×
                  </span>
                ))}
                {tags.length === 0 && <span style={{ fontSize: '13px', color: 'var(--text-hint)' }}>No tags yet</span>}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className="input" placeholder="Add a tag (e.g. pet-friendly)" value={newTag}
                  onChange={e => setNewTag(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  style={{ flex: 1 }} />
                <button className="btn-secondary" type="button" onClick={addTag}>Add</button>
              </div>
            </div>
          </>
        )}

        {/* ── Tab: Saved Listings ────────────────────────────────────────────── */}
        {activeTab === 'saved' && (
          <div>
            {savedLoading ? (
              <p style={{ fontSize: '13px', color: 'var(--text-hint)' }}>Loading...</p>
            ) : savedListings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 0' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>♡</p>
                <p style={{ fontSize: '15px', fontWeight: '500', marginBottom: '8px' }}>No saved listings yet</p>
                <p style={{ fontSize: '13px', color: 'var(--text-hint)', marginBottom: '20px' }}>
                  Hit Save on any listing while browsing to bookmark it here.
                </p>
                <Link to="/listings">
                  <button className="btn-primary" style={{ padding: '9px 20px' }}>Browse Listings</button>
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {savedListings.map(listing => (
                  <Link key={listing.id} to={`/listings/${listing.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div
                      className="card"
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '14px 18px', transition: 'box-shadow 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'}
                      onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-card)'}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '14px', fontWeight: '500', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {listing.title}
                        </p>
                        <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {listing.area}, {listing.city}
                          {listing.bhkType && ` · ${BHK_LABEL[listing.bhkType] || listing.bhkType}`}
                          {listing.maxOccupants && ` · up to ${listing.maxOccupants} people`}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0, marginLeft: '16px' }}>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontSize: '15px', fontWeight: '600', color: 'var(--sage-600)' }}>
                            ₹{listing.rent?.toLocaleString()}
                          </p>
                          <p style={{
                            fontSize: '11px',
                            color: listing.status === 'open' ? 'var(--sage-600)' : 'var(--text-hint)',
                          }}>
                            {listing.status === 'open' ? 'Available' : listing.status}
                          </p>
                        </div>
                        <button
                          onClick={e => handleUnsave(e, listing.id)}
                          title="Remove from saved"
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer',
                            fontSize: '20px', color: '#E57373', lineHeight: 1, padding: '4px',
                          }}
                        >
                          ♥
                        </button>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Tab: My Pools ──────────────────────────────────────────────────── */}
        {activeTab === 'pools' && (
          <div>
            {/* Pending vote alert */}
            {pendingVotePools.length > 0 && (
              <div style={{
                padding: '12px 16px', borderRadius: 'var(--radius-sm)', marginBottom: '20px',
                background: '#FCEBEB', border: '1px solid #F09595', fontSize: '13px', color: '#791F1F',
              }}>
                ⚠ {pendingVotePools.length === 1
                  ? '1 pool needs your vote — a member has left and the pool is waiting on a decision.'
                  : `${pendingVotePools.length} pools need your vote.`}
              </div>
            )}

            {poolsLoading ? (
              <p style={{ fontSize: '13px', color: 'var(--text-hint)' }}>Loading...</p>
            ) : myPools.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 0' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>👥</p>
                <p style={{ fontSize: '15px', fontWeight: '500', marginBottom: '8px' }}>You're not in any pools yet</p>
                <p style={{ fontSize: '13px', color: 'var(--text-hint)', marginBottom: '20px' }}>
                  Join or create a pool to find flatmates for a listing.
                </p>
                <Link to="/pools">
                  <button className="btn-primary" style={{ padding: '9px 20px' }}>Browse Pools</button>
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {myPools.map(pool => {
                  const statusStyle = STATUS_COLORS[pool.status] || { bg: '#eee', color: '#333' }
                  const isLeader = pool.leaderId === user?.id
                  const needsVote = pool.status === 'pending_vote'
                  return (
                    <Link key={pool.id} to={`/pools/${pool.id}`} style={{ textDecoration: 'none' }}>
                      <div
                        className="card"
                        style={{
                          padding: '14px 18px', transition: 'box-shadow 0.15s',
                          ...(needsVote && { borderColor: '#F09595' }),
                        }}
                        onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'}
                        onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-card)'}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontSize: '14px', fontWeight: '500', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {pool.listing
                                ? pool.listing.title
                                : `Open Pool — ${pool.preferredArea || 'Any area'}`}
                              {isLeader && <span style={{ fontSize: '11px', marginLeft: '6px' }}>👑</span>}
                            </p>
                            <p style={{ fontSize: '12px', color: 'var(--text-hint)', marginBottom: '6px' }}>
                              {pool.type} · {pool.currentSize}/{pool.targetSize} members
                              {pool.listing && ` · ₹${pool.listing.rent?.toLocaleString()}/mo · ${pool.listing.area}`}
                              {!pool.listing && pool.budgetPerHead && ` · ₹${pool.budgetPerHead.toLocaleString()}/head`}
                            </p>
                            <p style={{ fontSize: '11px', color: 'var(--text-hint)' }}>
                              {pool.members?.map(m => m.user?.name).join(', ')}
                            </p>
                          </div>
                          <span style={{
                            fontSize: '11px', fontWeight: '500', padding: '3px 10px',
                            borderRadius: '20px', flexShrink: 0,
                            background: statusStyle.bg, color: statusStyle.color,
                          }}>
                            {pool.status.replace('_', ' ')}
                          </span>
                        </div>
                        {needsVote && (
                          <p style={{ fontSize: '12px', color: '#791F1F', marginTop: '10px' }}>
                            A member has left — tap to view and cast your vote.
                          </p>
                        )}
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  )
}

