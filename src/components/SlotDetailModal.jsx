import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const DAYS_FULL = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle']

function getDayName(dateStr) {
  const day = new Date(dateStr).getDay()
  return DAYS_FULL[day === 0 ? 6 : day - 1]
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric' })
}

function getHue(str = '') {
  let h = 0
  for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

const s = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(44,26,34,0.55)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  box: { background: '#FFFFFF', border: '1px solid #EBCFD8', borderRadius: 20, padding: 'clamp(16px, 4vw, 36px)', width: 480, maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(200,81,107,0.15)' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  tag: (color) => ({ fontSize: 11, color, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 4 }),
  title: { fontSize: 22, fontWeight: 800, letterSpacing: '-0.5px', color: '#2C1A22' },
  closeBtn: { background: 'none', border: 'none', color: '#BFA0AD', cursor: 'pointer', fontSize: 20, flexShrink: 0 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 24 },
  stat: { background: '#FBF6F8', border: '1px solid #EBCFD8', borderRadius: 10, padding: '10px 14px' },
  statLabel: { fontSize: 10, color: '#BFA0AD', textTransform: 'uppercase', letterSpacing: '0.8px' },
  statVal: { fontSize: 18, fontWeight: 800, marginTop: 4, color: '#2C1A22' },
  sectionLabel: { fontSize: 11, fontWeight: 700, color: '#BFA0AD', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 12 },
  clientCard: (paid) => ({ background: paid ? 'rgba(39,174,96,0.08)' : '#FBF6F8', border: `1px solid ${paid ? 'rgba(39,174,96,0.35)' : '#EBCFD8'}`, borderRadius: 12, padding: '14px 16px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12, transition: 'all 0.2s' }),
  avatar: (hue) => ({ width: 36, height: 36, borderRadius: '50%', background: `hsl(${hue}, 60%, 88%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: `hsl(${hue}, 50%, 40%)`, flexShrink: 0 }),
  clientName: { fontWeight: 600, fontSize: 14, color: '#2C1A22' },
  clientMeta: { fontSize: 12, color: '#9B7E8A', marginTop: 2 },
  badge: (type) => ({ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, background: type === 'duo' ? 'rgba(155,114,207,0.12)' : 'rgba(91,158,152,0.1)', color: type === 'duo' ? '#9B72CF' : '#5B9E98', border: `1px solid ${type === 'duo' ? 'rgba(155,114,207,0.25)' : 'rgba(91,158,152,0.2)'}`, marginLeft: 6 }),
  empty: { textAlign: 'center', color: '#BFA0AD', padding: '24px 0', fontSize: 14 },
  cancelledBadge: { display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, background: 'rgba(200,81,107,0.1)', color: '#C8516B', border: '1px solid rgba(200,81,107,0.2)', marginLeft: 6 },
  bar: { height: 6, background: '#F0D9DF', borderRadius: 4, marginBottom: 24, overflow: 'hidden' },
  barFill: (color, ratio) => ({ height: '100%', width: `${Math.min(ratio, 1) * 100}%`, background: ratio >= 1 ? '#C8516B' : color, borderRadius: 4, transition: 'width 0.3s' }),
  paidBtn: (paid) => ({ background: paid ? '#27AE60' : '#fff', border: `1px solid ${paid ? '#27AE60' : '#EBCFD8'}`, borderRadius: 8, padding: '5px 10px', color: paid ? '#fff' : '#9B7E8A', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit', whiteSpace: 'nowrap', fontWeight: paid ? 700 : 400, transition: 'all 0.15s' }),
  cancelBtn: { background: 'none', border: '1px solid #EBCFD8', borderRadius: 8, padding: '5px 10px', color: '#9B7E8A', cursor: 'pointer', fontSize: 11, fontFamily: 'inherit', whiteSpace: 'nowrap' },
  textarea: { width: '100%', background: '#FBF6F8', border: '1px solid #EBCFD8', borderRadius: 10, padding: '10px 14px', color: '#2C1A22', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', resize: 'vertical', minHeight: 80 },
  saveBtn: { marginTop: 8, padding: '8px 16px', borderRadius: 8, border: 'none', background: '#C8516B', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' },
  manualInput: { width: '100%', background: '#FBF6F8', border: '1px solid #EBCFD8', borderRadius: 10, padding: '10px 14px', color: '#2C1A22', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' },
  manualLabel: { fontSize: 10, color: '#BFA0AD', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 4, display: 'block' },
}

// Nýřany (XXL, Tabata): rezervace a platba běží přes externí web, odměna = 70 Kč za osobu
const isNyranyReward = (name) => (name || '').includes('Nýřany') && name !== 'Hubneme společně! - Nýřany'

function CopyLinkBtn({ slotId, slotName, slotDate }) {
  const [copied, setCopied] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const url = `${window.location.origin}/book?slot=${slotId}`

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: slotName, text: `Rezervuj si místo: ${slotName} (${slotDate})`, url })
    } else {
      navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <button onClick={() => setShowQR(v => !v)} style={{ padding: '5px 12px', borderRadius: 8, border: `1px solid ${showQR ? '#C8516B' : '#EBCFD8'}`, background: showQR ? 'rgba(200,81,107,0.08)' : '#FBF6F8', color: showQR ? '#C8516B' : '#9B7E8A', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.2s' }}>
          QR kód
        </button>
        <button onClick={handleShare} style={{ padding: '5px 12px', borderRadius: 8, border: '1px solid #EBCFD8', background: copied ? 'rgba(91,158,152,0.1)' : '#FBF6F8', color: copied ? '#5B9E98' : '#9B7E8A', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.2s' }}>
          {copied ? '✓ Zkopírováno' : '🔗 Sdílet'}
        </button>
      </div>
      {showQR && (
        <div style={{ background: '#fff', border: '1px solid #EBCFD8', borderRadius: 12, padding: 16, textAlign: 'center', boxShadow: '0 4px 16px rgba(200,81,107,0.08)' }}>
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&bgcolor=FFFFFF&color=C8516B&margin=10`}
            alt="QR kód"
            style={{ width: 180, height: 180, display: 'block', borderRadius: 8 }}
          />
          <div style={{ fontSize: 11, color: '#BFA0AD', marginTop: 8, wordBreak: 'break-all', maxWidth: 180 }}>{url}</div>
          <button
            onClick={() => { const a = document.createElement('a'); a.href = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(url)}&bgcolor=FFFFFF&color=C8516B&margin=20`; a.download = `qr-${slotName.replace(/\s+/g, '-').toLowerCase()}.png`; a.target = '_blank'; a.click() }}
            style={{ marginTop: 8, padding: '6px 14px', borderRadius: 8, border: 'none', background: '#C8516B', color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Stáhnout QR
          </button>
        </div>
      )}
    </div>
  )
}

export default function SlotDetailModal({ slot, onClose }) {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [notes, setNotes] = useState(slot.notes || '')
  const [notesSaved, setNotesSaved] = useState(false)
  const [manualRevenue, setManualRevenue] = useState(slot.manual_revenue != null ? String(slot.manual_revenue) : '')
  const [manualCosts, setManualCosts] = useState(slot.manual_costs != null ? String(slot.manual_costs) : '')
  const [manualSaved, setManualSaved] = useState(false)
  const [manualError, setManualError] = useState('')
  const [showAddBooking, setShowAddBooking] = useState(false)
  const [allClients, setAllClients] = useState([])
  const [clientSearch, setClientSearch] = useState('')
  const [addError, setAddError] = useState('')
  const [addLoading, setAddLoading] = useState(false)
  const [bookingType, setBookingType] = useState('solo')
  const [editingPriceId, setEditingPriceId] = useState(null)
  const [editingPriceValue, setEditingPriceValue] = useState('')
  const [paymentPickerId, setPaymentPickerId] = useState(null)
  const [movingBookingId, setMovingBookingId] = useState(null)
  const [availableSlots, setAvailableSlots] = useState([])
  const [clientCredits, setClientCredits] = useState({})
  const [duoPartnerForId, setDuoPartnerForId] = useState(null)
  const [duoPartnerSearch, setDuoPartnerSearch] = useState('')
  const [duoPartnerError, setDuoPartnerError] = useState('')
  const [duoPartnerLoading, setDuoPartnerLoading] = useState(false)
  const isMobile = window.innerWidth < 768

  useEffect(() => { loadBookings() }, [slot.id])

  async function loadBookings() {
    setLoading(true)
    const { data } = await supabase.from('bookings').select('*').eq('slot_id', slot.id).order('created_at')
    if (data) {
      setBookings(data)
      loadClientCredits(data)
    }
    setLoading(false)
  }

  async function loadClientCredits(bookingsList) {
    const active = bookingsList.filter(b => b.status === 'confirmed')
    const emails = active.filter(b => b.client_email).map(b => b.client_email)
    const names = active.filter(b => !b.client_email).map(b => b.client_name)
    const promises = []
    if (emails.length > 0) promises.push(supabase.from('manual_clients').select('id, email, credit').in('email', emails))
    if (names.length > 0) promises.push(supabase.from('manual_clients').select('id, name, credit').in('name', names).is('email', null))
    const results = await Promise.all(promises)
    const map = {}
    results.forEach(({ data }) => {
      data?.forEach(mc => {
        const key = mc.email || `__name__${mc.name}`
        map[key] = { credit: mc.credit || 0, manualId: mc.id }
      })
    })
    setClientCredits(map)
  }

  async function payFromCredit(bookingId, clientKey, price) {
    const cc = clientCredits[clientKey]
    if (!cc?.manualId) return
    if (cc.credit < price) {
      alert(`Nedostatečný kredit. Klient má ${cc.credit} Kč, trénink stojí ${price} Kč.`)
      return
    }
    await supabase.from('bookings').update({ paid: true, payment_method: 'credit' }).eq('id', bookingId)
    await supabase.from('manual_clients').update({ credit: cc.credit - price }).eq('id', cc.manualId)
    setPaymentPickerId(null)
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, paid: true, payment_method: 'credit' } : b))
    setClientCredits(prev => ({ ...prev, [clientKey]: { ...prev[clientKey], credit: prev[clientKey].credit - price } }))
  }

  async function cancelBooking(bookingId) {
    const booking = bookings.find(b => b.id === bookingId)

    // Pokud byla zaplacena kreditem, vrátit kredit klientovi
    if (booking?.paid && booking?.payment_method === 'credit' && booking?.price) {
      let manualClient = null
      if (booking.client_email) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('email', booking.client_email).single()
        manualClient = data
      } else if (booking.client_name) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('name', booking.client_name).is('email', null).single()
        manualClient = data
      }
      if (manualClient) {
        await supabase.from('manual_clients').update({ credit: (manualClient.credit || 0) + booking.price }).eq('id', manualClient.id)
      }
    }

    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', bookingId)
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'cancelled' } : b))
  }

  async function deleteBooking(bookingId, clientName) {
    if (!window.confirm(`Opravdu smazat rezervaci klienta "${clientName}"? Tato akce je nevratná.`)) return

    const booking = bookings.find(b => b.id === bookingId)

    // Pokud byla zaplacena kreditem, vrátit kredit klientovi
    if (booking?.paid && booking?.payment_method === 'credit' && booking?.price) {
      let manualClient = null
      if (booking.client_email) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('email', booking.client_email).single()
        manualClient = data
      } else if (booking.client_name) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('name', booking.client_name).is('email', null).single()
        manualClient = data
      }
      if (manualClient) {
        const { error: creditError } = await supabase.from('manual_clients').update({ credit: (manualClient.credit || 0) + booking.price }).eq('id', manualClient.id)
        if (creditError) { alert('Chyba při vracení kreditu: ' + creditError.message); return }
      }
    }

    const { error } = await supabase.from('bookings').delete().eq('id', bookingId)
    if (error) { alert('Chyba při mazání: ' + error.message); return }
    setBookings(prev => prev.filter(b => b.id !== bookingId))
  }

  async function setPaid(bookingId, method) {
    await supabase.from('bookings').update({ paid: true, payment_method: method }).eq('id', bookingId)
    setPaymentPickerId(null)
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, paid: true, payment_method: method } : b))
  }

  async function unsetPaid(bookingId) {
    const booking = bookings.find(b => b.id === bookingId)
    // Pokud bylo zaplaceno kreditem, vrátit kredit zpět
    if (booking?.payment_method === 'credit' && booking?.price) {
      let manualClient = null
      if (booking.client_email) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('email', booking.client_email).single()
        manualClient = data
      } else if (booking.client_name) {
        const { data } = await supabase.from('manual_clients').select('id, credit').eq('name', booking.client_name).is('email', null).single()
        manualClient = data
      }
      if (manualClient) {
        await supabase.from('manual_clients').update({ credit: (manualClient.credit || 0) + booking.price }).eq('id', manualClient.id)
        setClientCredits(prev => {
          const key = booking.client_email || booking.client_name
          return { ...prev, [key]: { ...prev[key], credit: (prev[key]?.credit || 0) + booking.price } }
        })
      }
    }
    await supabase.from('bookings').update({ paid: false, payment_method: null }).eq('id', bookingId)
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, paid: false, payment_method: null } : b))
  }

  async function openMoveBooking(bookingId) {
    if (movingBookingId === bookingId) { setMovingBookingId(null); return }
    // Načti všechny budoucí termíny stejného typu kromě aktuálního
    const today = new Date().toISOString().slice(0, 10)
    const { data: slots } = await supabase
      .from('training_slots')
      .select('*, bookings(id, status)')
      .eq('name', slot.name)
      .neq('id', slot.id)
      .gte('slot_date', today)
      .order('slot_date')
      .order('start_time')
    // Filtruj termíny s volnou kapacitou
    const withCapacity = (slots || []).filter(s => {
      const confirmed = (s.bookings || []).filter(b => b.status === 'confirmed').length
      return confirmed < s.capacity
    })
    setAvailableSlots(withCapacity)
    setMovingBookingId(bookingId)
  }

  async function moveBooking(bookingId, targetSlotId) {
    await supabase.from('bookings').update({ slot_id: targetSlotId }).eq('id', bookingId)
    setMovingBookingId(null)
    loadBookings()
  }

  async function toggleBookingType(bookingId, currentType) {
    const newType = currentType === 'duo' ? 'solo' : 'duo'
    const newPrice = newType === 'duo' ? ((slot.slot_date || '') >= '2026-09-01' ? 400 : 300) : resolveSlotPrice()
    await supabase.from('bookings').update({ booking_type: newType, price: newPrice }).eq('id', bookingId)
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, booking_type: newType, price: newPrice } : b))
  }

  async function savePrice(bookingId) {
    const val = parseInt(editingPriceValue, 10)
    if (!isNaN(val) && val >= 0) {
      await supabase.from('bookings').update({ price: val }).eq('id', bookingId)
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, price: val } : b))
    }
    setEditingPriceId(null)
  }

  async function saveNotes() {
    await supabase.from('training_slots').update({ notes }).eq('id', slot.id)
    setNotesSaved(true)
    setTimeout(() => setNotesSaved(false), 2000)
  }

  // Ruční výdělek a náklady – prázdné pole = nepoužito (statistiky počítají z rezervací)
  async function saveManual() {
    setManualError('')
    const rev = manualRevenue.trim() === '' ? null : parseInt(manualRevenue, 10)
    const costs = manualCosts.trim() === '' ? null : parseInt(manualCosts, 10)
    if ((rev !== null && (isNaN(rev) || rev < 0)) || (costs !== null && (isNaN(costs) || costs < 0))) {
      setManualError('Zadej prosím nezáporná čísla.')
      return
    }
    const { error } = await supabase.from('training_slots').update({ manual_revenue: rev, manual_costs: costs }).eq('id', slot.id)
    if (error) { setManualError('Chyba při ukládání: ' + error.message); return }
    setManualSaved(true)
    setTimeout(() => setManualSaved(false), 2000)
  }

  async function clearManual() {
    setManualError('')
    const { error } = await supabase.from('training_slots').update({ manual_revenue: null, manual_costs: null }).eq('id', slot.id)
    if (error) { setManualError('Chyba při ukládání: ' + error.message); return }
    setManualRevenue('')
    setManualCosts('')
  }

  async function openAddBooking() {
    setShowAddBooking(true)
    setClientSearch('')
    setAddError('')
    setBookingType('solo')
    const { data: bk } = await supabase.from('bookings').select('client_name, client_email, client_phone').eq('status', 'confirmed')
    const { data: mc } = await supabase.from('manual_clients').select('*').order('name')
    const map = {}
    bk?.forEach(b => {
      const email = b.client_email?.toLowerCase() || null
      const key = email || `__name__${b.client_name}`
      if (!map[key]) map[key] = { name: b.client_name, email, phone: b.client_phone }
    })
    mc?.forEach(c => {
      const email = c.email?.toLowerCase() || null
      const key = email || `__name__${c.name}`
      if (!map[key]) map[key] = { name: c.name, email, phone: c.phone }
    })
    // Deduplicate by name: prefer entries with email over those without
    const nameMap = {}
    Object.values(map).forEach(c => {
      if (!nameMap[c.name] || (!nameMap[c.name].email && c.email)) {
        nameMap[c.name] = c
      }
    })
    setAllClients(Object.values(nameMap).sort((a, b) => a.name.localeCompare(b.name, 'cs')))
  }

  async function addManualBooking(client) {
    setAddLoading(true); setAddError('')
    const clientEmail = client.email?.trim().toLowerCase() || null
    // Kontrola duplicity na tento termín (skupinové tréninky povolují více míst)
    const isGroup = n => !n?.includes('Osobní trénink')
    if (!isGroup(slot.name)) {
      if (clientEmail) {
        const { data: existing } = await supabase.from('bookings').select('id').eq('slot_id', slot.id).eq('client_email', clientEmail).eq('status', 'confirmed')
        if (existing?.length > 0) { setAddError(`${client.name} má na tento termín již rezervaci.`); setAddLoading(false); return }
      } else {
        const { data: existing } = await supabase.from('bookings').select('id').eq('slot_id', slot.id).eq('client_name', client.name).eq('status', 'confirmed')
        if (existing?.length > 0) { setAddError(`${client.name} má na tento termín již rezervaci.`); setAddLoading(false); return }
      }
    }
    const confirmed = bookings.filter(b => b.status === 'confirmed')
    if (confirmed.length >= slot.capacity) { setAddError('Termín je plný.'); setAddLoading(false); return }
    const { error } = await supabase.from('bookings').insert({
      slot_id: slot.id,
      client_name: client.name,
      client_email: clientEmail,
      client_phone: client.phone || null,
      booking_type: bookingType,
      price: bookingType === 'duo' ? ((slot.slot_date || '') >= '2026-09-01' ? 400 : 300) : resolveSlotPrice(),
      status: 'confirmed',
    })
    if (error) { setAddError('Chyba při ukládání: ' + error.message); setAddLoading(false); return }
    setShowAddBooking(false)
    loadBookings()
    setAddLoading(false)
  }

  async function openDuoPartnerPicker(bookingId) {
    if (duoPartnerForId === bookingId) { setDuoPartnerForId(null); return }
    setDuoPartnerForId(bookingId)
    setDuoPartnerSearch('')
    setDuoPartnerError('')
    if (allClients.length === 0) {
      const { data: bk } = await supabase.from('bookings').select('client_name, client_email, client_phone').eq('status', 'confirmed')
      const { data: mc } = await supabase.from('manual_clients').select('*').order('name')
      const map = {}
      bk?.forEach(b => {
        const email = b.client_email?.toLowerCase() || null
        const key = email || `__name__${b.client_name}`
        if (!map[key]) map[key] = { name: b.client_name, email, phone: b.client_phone }
      })
      mc?.forEach(c => {
        const email = c.email?.toLowerCase() || null
        const key = email || `__name__${c.name}`
        if (!map[key]) map[key] = { name: c.name, email, phone: c.phone }
      })
      const nameMap = {}
      Object.values(map).forEach(c => {
        if (!nameMap[c.name] || (!nameMap[c.name].email && c.email)) nameMap[c.name] = c
      })
      setAllClients(Object.values(nameMap).sort((a, b) => a.name.localeCompare(b.name, 'cs')))
    }
  }

  async function addDuoPartner(client) {
    setDuoPartnerLoading(true); setDuoPartnerError('')
    const originalBooking = bookings.find(b => b.id === duoPartnerForId)
    if (!originalBooking) { setDuoPartnerLoading(false); return }
    const clientEmail = client.email?.trim().toLowerCase() || null
    if (clientEmail) {
      const { data: existing } = await supabase.from('bookings').select('id').eq('slot_id', slot.id).eq('client_email', clientEmail).eq('status', 'confirmed')
      if (existing?.length > 0) { setDuoPartnerError(`${client.name} má na tento termín již rezervaci.`); setDuoPartnerLoading(false); return }
    } else {
      const { data: existing } = await supabase.from('bookings').select('id').eq('slot_id', slot.id).eq('client_name', client.name).eq('status', 'confirmed')
      if (existing?.length > 0) { setDuoPartnerError(`${client.name} má na tento termín již rezervaci.`); setDuoPartnerLoading(false); return }
    }
    const splitPrice = Math.round((originalBooking.price || 0) / 2)
    const { error } = await supabase.from('bookings').insert({
      slot_id: slot.id,
      client_name: client.name,
      client_email: clientEmail,
      client_phone: client.phone || null,
      booking_type: 'duo',
      price: splitPrice,
      status: 'confirmed',
    })
    if (error) { setDuoPartnerError('Chyba: ' + error.message); setDuoPartnerLoading(false); return }
    await supabase.from('bookings').update({ price: splitPrice }).eq('id', duoPartnerForId)
    setDuoPartnerForId(null)
    loadBookings()
    setDuoPartnerLoading(false)
  }

  function resolveSlotPrice() {
    if (slot.name === 'Osobní trénink') return (slot.slot_date || '') >= '2026-09-01' ? 300 : 200
    if (slot.price != null) return slot.price
    if (slot.name === 'Fit dopoledne - Holýšov') return 500
    if (slot.name?.includes('Holýšov')) return 150
    if (slot.name?.includes('Nýřany')) return 135
    if (slot.name === 'Tabata - Březín') return 150
    if (slot.name?.includes('Zbůch') || slot.name?.includes('Březín')) return 130
    if (slot.name?.includes('Stod')) return (slot.slot_date || '') >= '2026-09-01' ? 150 : 120
    return 0
  }

  const confirmed = bookings.filter(b => b.status === 'confirmed')
  const cancelled = bookings.filter(b => b.status === 'cancelled')
  const ratio = confirmed.length / slot.capacity
  const dayName = getDayName(slot.slot_date || '')
  const isZbuch = slot.name?.includes('Zbůch')
  const isNyranyCash = isNyranyReward(slot.name)
  function zbuchProfit(count) {
    const yearMonth = (slot.slot_date || '').slice(0, 7)
    if (yearMonth >= '2026-09') {
      if (count >= 10) return 350
      if (count >= 6) return 300
      if (count >= 4) return 250
      return 200
    }
    if (count >= 9) return 300
    if (count >= 5) return 250
    return 200
  }

  const manualActive = manualRevenue.trim() !== '' || manualCosts.trim() !== ''
  const manualProfitPreview = (parseInt(manualRevenue, 10) || 0) - (parseInt(manualCosts, 10) || 0)

  return (
    <div style={s.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={s.box}>
        <div style={s.header}>
          <div>
            <div style={s.tag(slot.color)}>{dayName}, {formatDate(slot.slot_date)} • {slot.start_time}</div>
            <div style={s.title}>{slot.name}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CopyLinkBtn slotId={slot.id} slotName={slot.name} slotDate={formatDate(slot.slot_date)} />
            <button style={s.closeBtn} onClick={onClose}>✕</button>
          </div>
        </div>

        <div style={s.statsRow}>
          <div style={s.stat}>
            <div style={s.statLabel}>Kapacita</div>
            <div style={s.statVal}>{slot.capacity >= 999 ? '∞' : slot.capacity}</div>
          </div>
          <div style={s.stat}>
            <div style={s.statLabel}>Rezervováno</div>
            <div style={{ ...s.statVal, color: ratio >= 1 ? '#C8516B' : '#2C1A22' }}>{confirmed.length}</div>
          </div>
          {isNyranyCash ? (
            <div style={s.stat}>
              <div style={s.statLabel}>Odměna za lekci</div>
              <div style={{ ...s.statVal, color: '#5B9E98' }}>{confirmed.length > 0 ? `${confirmed.length * 70} Kč` : '–'}</div>
            </div>
          ) : isZbuch ? (
            <div style={s.stat}>
              <div style={s.statLabel}>Odměna za lekci</div>
              <div style={{ ...s.statVal, color: '#5B9E98' }}>{confirmed.length > 0 ? `${zbuchProfit(confirmed.length)} Kč` : '–'}</div>
            </div>
          ) : (
            <div style={s.stat}>
              <div style={s.statLabel}>Volná místa</div>
              <div style={{ ...s.statVal, color: '#5B9E98' }}>{slot.capacity >= 999 ? '∞' : Math.max(0, slot.capacity - confirmed.length)}</div>
            </div>
          )}
        </div>

        <div style={s.bar}>
          <div style={s.barFill(slot.color, ratio)} />
        </div>

        <div style={{ marginBottom: 24 }}>
          <div style={s.sectionLabel}>Poznámka k tréninku</div>
          <textarea
            style={s.textarea}
            placeholder="Co se cvičilo, poznámky k hodině..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
          <button style={s.saveBtn} onClick={saveNotes}>
            {notesSaved ? '✓ Uloženo' : 'Uložit poznámku'}
          </button>
        </div>

        <div style={{ marginBottom: 24 }}>
          <div style={s.sectionLabel}>Ruční výdělek a náklady</div>
          <div style={{ fontSize: 12, color: '#9B7E8A', marginBottom: 10, lineHeight: 1.5 }}>
            Pokud vyplníš, statistiky použijí tyto hodnoty místo plateb z rezervací. Prázdná pole = počítá se automaticky.
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={s.manualLabel}>Výdělek (Kč)</label>
              <input
                style={s.manualInput}
                type="number"
                min="0"
                placeholder="např. 1500"
                value={manualRevenue}
                onChange={e => setManualRevenue(e.target.value)}
              />
            </div>
            <div>
              <label style={s.manualLabel}>Náklady (Kč)</label>
              <input
                style={s.manualInput}
                type="number"
                min="0"
                placeholder="např. 400"
                value={manualCosts}
                onChange={e => setManualCosts(e.target.value)}
              />
            </div>
          </div>
          {manualActive && (
            <div style={{ fontSize: 13, color: '#2C1A22', marginTop: 10 }}>
              Čistý zisk z termínu: <strong style={{ color: manualProfitPreview >= 0 ? '#5B9E98' : '#C8516B' }}>{manualProfitPreview} Kč</strong>
            </div>
          )}
          {manualError && <div style={{ fontSize: 12, color: '#C8516B', marginTop: 8, fontWeight: 600 }}>⚠️ {manualError}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={s.saveBtn} onClick={saveManual}>
              {manualSaved ? '✓ Uloženo' : 'Uložit'}
            </button>
            {manualActive && (
              <button style={{ ...s.saveBtn, background: 'none', border: '1px solid #EBCFD8', color: '#9B7E8A' }} onClick={clearManual}>
                Zrušit ruční hodnoty
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={s.sectionLabel}>Rezervace ({confirmed.length})</div>
          <button onClick={openAddBooking} style={{ background: '#C8516B', border: 'none', borderRadius: 8, padding: '6px 12px', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>+ Přidat ručně</button>
        </div>

        {showAddBooking && (
          <div style={{ background: '#FBF6F8', border: '1px solid #EBCFD8', borderRadius: 12, padding: '16px', marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#2C1A22', marginBottom: 10 }}>Vybrat klienta</div>
            {slot.name === 'Osobní trénink' && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                {['solo', 'duo'].map(type => (
                  <button
                    key={type}
                    onClick={() => setBookingType(type)}
                    style={{ flex: 1, padding: '7px', borderRadius: 8, border: `1px solid ${bookingType === type ? (type === 'duo' ? '#9B72CF' : '#5B9E98') : '#EBCFD8'}`, background: bookingType === type ? (type === 'duo' ? 'rgba(155,114,207,0.1)' : 'rgba(91,158,152,0.1)') : '#fff', color: bookingType === type ? (type === 'duo' ? '#9B72CF' : '#5B9E98') : '#9B7E8A', fontWeight: bookingType === type ? 700 : 400, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}
                  >
                    {type === 'duo' ? '👯 Duo' : '🧘 Sólo'}
                  </button>
                ))}
              </div>
            )}
            <input
              style={{ width: '100%', background: '#fff', border: '1px solid #EBCFD8', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', marginBottom: 8 }}
              placeholder="🔍 Hledat klienta..."
              value={clientSearch}
              onChange={e => setClientSearch(e.target.value)}
            />
            <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid #EBCFD8', borderRadius: 8, background: '#fff' }}>
              {(() => {
                const q = clientSearch.toLowerCase()
                const filtered = allClients.filter(c =>
                  (c.name || '').toLowerCase().includes(q) ||
                  (c.email || '').toLowerCase().includes(q)
                )
                return filtered.length === 0
                  ? <div style={{ padding: '16px', textAlign: 'center', color: '#BFA0AD', fontSize: 13 }}>Žádný klient nenalezen</div>
                  : filtered.slice(0, 20).map(c => (
                    <div
                      key={c.email || c.name}
                      onClick={() => addManualBooking(c)}
                      style={{ padding: '10px 12px', borderBottom: '1px solid #FAF0F3', cursor: 'pointer', fontSize: 13 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(200,81,107,0.05)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <div style={{ fontWeight: 600, color: '#2C1A22' }}>{c.name}</div>
                      <div style={{ fontSize: 11, color: '#9B7E8A' }}>{c.email}{c.phone ? ` · ${c.phone}` : ''}</div>
                    </div>
                  ))
              })()}
            </div>
            {addError && <div style={{ fontSize: 12, color: '#C8516B', marginTop: 8, fontWeight: 600 }}>⚠️ {addError}</div>}
            {addLoading && <div style={{ fontSize: 12, color: '#9B7E8A', marginTop: 8 }}>Ukládám...</div>}
            <button onClick={() => setShowAddBooking(false)} style={{ marginTop: 10, background: 'none', border: '1px solid #EBCFD8', borderRadius: 8, padding: '6px 12px', color: '#9B7E8A', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit' }}>Zrušit</button>
          </div>
        )}

        {loading && <div style={s.empty}>Načítám...</div>}

        {!loading && confirmed.length === 0 && (
          <div style={s.empty}>Žádné rezervace na tomto termínu.</div>
        )}

        {confirmed.map(b => {
          const hue = getHue(b.client_email || b.client_name)
          const initials = (b.client_name || '?').split(' ').filter(n => n.length > 0).map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?'
          const isPersonal = slot.name === 'Osobní trénink'
          const paymentLabel = b.payment_method === 'cash' ? '💵 Hotově' : b.payment_method === 'transfer' ? '🏦 Na účet' : b.payment_method === 'credit' ? '💳 Kredit' : ''
          const clientKey = b.client_email || `__name__${b.client_name}`
          const cc = clientCredits[clientKey]
          return (
            <div key={b.id} style={{ ...s.clientCard(b.paid), flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              {/* Řádek 1: avatar + jméno + zaplaceno */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={s.avatar(hue)}>{initials}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={s.clientName}>{b.client_name}</span>
                    {isPersonal && <span title="Klikni pro změnu" style={{ ...s.badge(b.booking_type), cursor: 'pointer' }} onClick={() => toggleBookingType(b.id, b.booking_type)}>{b.booking_type === 'duo' ? 'Duo' : 'Sólo'}</span>}
                    {cc?.credit > 0 && <span style={{ fontSize: 10, color: '#5B9E98', fontWeight: 700, background: 'rgba(91,158,152,0.1)', border: '1px solid rgba(91,158,152,0.25)', borderRadius: 12, padding: '2px 7px' }}>💳 {cc.credit} Kč</span>}
                    {!isNyranyCash && (editingPriceId === b.id ? (
                      <input autoFocus type="number" value={editingPriceValue}
                        onChange={e => setEditingPriceValue(e.target.value)}
                        onBlur={() => savePrice(b.id)}
                        onKeyDown={e => { if (e.key === 'Enter') savePrice(b.id); if (e.key === 'Escape') setEditingPriceId(null) }}
                        style={{ width: 64, fontSize: 11, padding: '2px 6px', borderRadius: 6, border: '1px solid #C8516B', fontFamily: 'inherit', outline: 'none' }}
                      />
                    ) : (
                      <span title="Klikni pro úpravu ceny" onClick={() => { setEditingPriceId(b.id); setEditingPriceValue(String(b.price ?? 0)) }}
                        style={{ fontSize: 11, color: '#C8516B', fontWeight: 600, cursor: 'pointer', borderBottom: '1px dashed #C8516B' }}>
                        {b.price ?? 0} Kč
                      </span>
                    ))}
                  </div>
                  <div style={{ ...s.clientMeta, marginTop: 2 }}>
                    📧 {b.client_email}{b.client_phone && <span> · 📱 {b.client_phone}</span>}
                  </div>
                </div>
                {!isNyranyCash && (b.paid ? (
                  <button style={s.paidBtn(true)} onClick={() => unsetPaid(b.id)}>✓ {paymentLabel || 'Zaplaceno'}</button>
                ) : (
                  <button style={s.paidBtn(false)} onClick={() => setPaymentPickerId(paymentPickerId === b.id ? null : b.id)}>Zaplaceno?</button>
                ))}
              </div>
              {/* Řádek 2: akční tlačítka + dropdowny */}
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', position: 'relative' }}>
                {b.booking_type === 'duo' && (
                  <button style={{ ...s.cancelBtn, color: '#9B72CF', borderColor: 'rgba(155,114,207,0.3)' }} onClick={() => openDuoPartnerPicker(b.id)}>
                    {duoPartnerForId === b.id ? 'Zavřít' : '👯 Přidat partnera'}
                  </button>
                )}
                <button style={s.cancelBtn} onClick={() => openMoveBooking(b.id)}>Přesunout</button>
                <button style={s.cancelBtn} onClick={() => cancelBooking(b.id)}>Zrušit</button>
                <button style={{ ...s.cancelBtn, color: '#C8516B', borderColor: 'rgba(200,81,107,0.3)' }} onClick={() => deleteBooking(b.id, b.client_name)}>Smazat</button>
                {movingBookingId === b.id && (
                  <div style={{ position: 'absolute', top: '100%', right: 0, zIndex: 10, background: '#fff', border: '1px solid #EBCFD8', borderRadius: 10, padding: 8, boxShadow: '0 4px 16px rgba(200,81,107,0.12)', minWidth: 220, maxHeight: 240, overflowY: 'auto' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#BFA0AD', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 6, padding: '0 4px' }}>Přesunout na termín</div>
                    {availableSlots.length === 0 && <div style={{ fontSize: 12, color: '#9B7E8A', padding: '4px 4px 8px' }}>Žádný volný termín</div>}
                    {availableSlots.map(ts => (
                      <div
                        key={ts.id}
                        onClick={() => moveBooking(b.id, ts.id)}
                        style={{ padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(200,81,107,0.06)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <span style={{ fontWeight: 600, color: '#2C1A22' }}>{ts.start_time?.slice(0, 5) || '–'}</span>
                        <span style={{ color: '#9B7E8A', fontSize: 12 }}> · {formatDate(ts.slot_date)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {paymentPickerId === b.id && (
                  <div style={{ display: 'flex', gap: 6, position: 'absolute', top: '100%', right: 0, zIndex: 10, background: '#fff', border: '1px solid #EBCFD8', borderRadius: 10, padding: 8, boxShadow: '0 4px 16px rgba(200,81,107,0.12)', whiteSpace: 'nowrap', flexWrap: 'wrap' }}>
                    <button onClick={() => setPaid(b.id, 'cash')} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #EBCFD8', background: '#FBF6F8', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', fontWeight: 600 }}>💵 Hotově</button>
                    <button onClick={() => setPaid(b.id, 'transfer')} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #EBCFD8', background: '#FBF6F8', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', fontWeight: 600 }}>🏦 Na účet</button>
                    {cc?.credit > 0 && (
                      <button onClick={() => payFromCredit(b.id, clientKey, b.price || 0)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(91,158,152,0.4)', background: 'rgba(91,158,152,0.08)', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', fontWeight: 600, color: '#5B9E98' }}>
                        💳 Z kreditu ({cc.credit} Kč)
                      </button>
                    )}
                  </div>
                )}
              </div>
              {duoPartnerForId === b.id && (
                <div style={{ background: '#F8F3FF', border: '1px solid rgba(155,114,207,0.25)', borderRadius: 10, padding: '12px', marginTop: 4 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#9B72CF', marginBottom: 8 }}>Vybrat duo partnera</div>
                  <input
                    style={{ width: '100%', background: '#fff', border: '1px solid rgba(155,114,207,0.3)', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', marginBottom: 8 }}
                    placeholder="🔍 Hledat klienta..."
                    value={duoPartnerSearch}
                    onChange={e => setDuoPartnerSearch(e.target.value)}
                    autoFocus
                  />
                  <div style={{ maxHeight: 180, overflowY: 'auto', border: '1px solid rgba(155,114,207,0.2)', borderRadius: 8, background: '#fff' }}>
                    {(() => {
                      const q = duoPartnerSearch.toLowerCase()
                      const filtered = allClients.filter(c =>
                        (c.name || '').toLowerCase().includes(q) ||
                        (c.email || '').toLowerCase().includes(q)
                      )
                      return filtered.length === 0
                        ? <div style={{ padding: '12px', textAlign: 'center', color: '#BFA0AD', fontSize: 13 }}>Žádný klient nenalezen</div>
                        : filtered.slice(0, 20).map(c => (
                          <div
                            key={c.email || c.name}
                            onClick={() => addDuoPartner(c)}
                            style={{ padding: '10px 12px', borderBottom: '1px solid #FAF0F3', cursor: 'pointer', fontSize: 13 }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(155,114,207,0.06)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <div style={{ fontWeight: 600, color: '#2C1A22' }}>{c.name}</div>
                            <div style={{ fontSize: 11, color: '#9B7E8A' }}>{c.email}{c.phone ? ` · ${c.phone}` : ''}</div>
                          </div>
                        ))
                    })()}
                  </div>
                  {duoPartnerError && <div style={{ fontSize: 12, color: '#C8516B', marginTop: 8, fontWeight: 600 }}>⚠️ {duoPartnerError}</div>}
                  {duoPartnerLoading && <div style={{ fontSize: 12, color: '#9B7E8A', marginTop: 8 }}>Ukládám...</div>}
                  <div style={{ fontSize: 12, color: '#9B7E8A', marginTop: 8 }}>
                    Cena se rozdělí na {Math.round((b.price || 0) / 2)} Kč pro každou klientku.
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {cancelled.length > 0 && (
          <>
            <div style={{ ...s.sectionLabel, marginTop: 20 }}>Zrušené rezervace ({cancelled.length})</div>
            {cancelled.map(b => {
              const hue = getHue(b.client_email || b.client_name)
              const initials = (b.client_name || '?').split(' ').filter(n => n.length > 0).map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?'
              return (
                <div key={b.id} style={{ ...s.clientCard(false), opacity: 0.4 }}>
                  <div style={s.avatar(hue)}>{initials}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={s.clientName}>{b.client_name}</span>
                      <span style={s.cancelledBadge}>Zrušeno</span>
                    </div>
                    <div style={s.clientMeta}>📧 {b.client_email}</div>
                  </div>
                  <button style={{ ...s.cancelBtn, color: '#C8516B', borderColor: 'rgba(200,81,107,0.3)', opacity: 1 }} onClick={() => deleteBooking(b.id, b.client_name)}>Smazat</button>
                </div>
              )
            })}
          </>
        )}

      </div>
    </div>
  )
}
