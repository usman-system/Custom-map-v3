// ============================================
// SIDEBAR COMPONENT
// The floating control panel on the left.
// Contains two tabs:
// 1. Profiles - list of all saved families
// 2. Add New - form to register a new family
// It floats OVER the map, never pushes it.
// ============================================

import { useState, useEffect } from 'react';
import type { Profile } from '../types/index';
import { saveLocalProfile, syncWithSupabase, getLocalProfiles, deleteLocalProfile } from '../lib/sync';
import { Trash2 } from 'lucide-react';

// What information this component needs
// from its parent (App.tsx)
interface SidebarProps {
  operativeId: string;
  profiles: Profile[];
  onProfileAdded: () => void;
  onSelectProfile: (id: string | null) => void;
  selectedProfileId: string | null;
}

// The two possible tabs in the sidebar
type View = 'list' | 'add';

// ── HELPER: Status color ──────────────────
// Returns the right color for each status
const statusColor = (status: string) => {
  if (status === 'Secure') return '#22c55e';  // Green
  if (status === 'Pending') return '#f59e0b'; // Amber
  return '#ef4444';                            // Red for Off Mission
};
  const handleEnterToNext = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault(); 
      const inputs = Array.from(document.querySelectorAll('input, select'));
      const currentIndex = inputs.indexOf(e.target as any);
      if (currentIndex > -1 && currentIndex < inputs.length - 1) {
        (inputs[currentIndex + 1] as HTMLElement).focus();
      }
    }
  };

// ── REUSABLE STYLES ───────────────────────
// Glass card style used throughout the sidebar
const glass: React.CSSProperties = {
  background: 'rgba(255,255,255,0.92)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  borderRadius: 16,
  border: '1px solid rgba(255,255,255,0.6)',
  boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
};

// Style for all input fields in the form
const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 10,
  padding: '9px 12px',
  fontSize: 14,
  background: 'rgba(255,255,255,0.8)',
  color: '#1e293b',
  outline: 'none',
  boxSizing: 'border-box',
};

// Style for all input labels in the form
const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: 0.6,
  marginBottom: 4,
  display: 'block',
};

export const Sidebar = ({
  operativeId,
  profiles,
  onProfileAdded,
  onSelectProfile,
  selectedProfileId,
}: SidebarProps) => {

  // ── STATE ─────────────────────────────────
  const [collapsed, setCollapsed] = useState(false); // Is sidebar minimized?
  const [view, setView] = useState<View>('list');     // Which tab is active?
  const [saving, setSaving] = useState(false);        // Is save in progress?
  const [saved, setSaved] = useState(false);          // Was save successful?
  const [searchQuery, setSearchQuery] = useState('');

  // The field worker's current GPS location
  // Used to calculate distances to families
  const [currentLocation, setCurrentLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  // The form data for adding a new profile
  const [formData, setFormData] = useState<Partial<Profile>>({
    full_name: '',
    age: 0,
    gender: 'Male',
    priority_needs: '',
    guardian_name: '',
    cnic_number: '',
    contact_no: '',
    latitude: 0,
    longitude: 0,
    photo_url: '',
    status: 'Pending',
  });

  // ── GET FIELD WORKER'S LOCATION ───────────
  // Runs once when sidebar loads
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(pos => {
      setCurrentLocation({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      });
    });
  }, []);

  // ── CALCULATE DISTANCE ────────────────────
  // Uses the Haversine formula to calculate
  // straight-line distance between two GPS points
  const getDistance = (lat: number, lng: number): number => {
    if (!currentLocation) return 99999;
    const R = 6371; // Earth's radius in km
    const dLat = (lat - currentLocation.lat) * Math.PI / 180;
    const dLng = (lng - currentLocation.lng) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(currentLocation.lat * Math.PI / 180) *
      Math.cos(lat * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  // Sort profiles by distance (closest first)
  const sorted = [...profiles].sort((a, b) =>
    getDistance(a.latitude, a.longitude) -
    getDistance(b.latitude, b.longitude)
  );

  // ── FORM HANDLERS ─────────────────────────
  // Updates form data when user types
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      // Convert number fields from string to number
      [name]: ['age', 'latitude', 'longitude'].includes(name)
        ? Number(value)
        : value,
    }));
  };

  // Captures the GPS location into the form
  const handleGPS = () => {
    navigator.geolocation?.getCurrentPosition(
      pos => setFormData(prev => ({
        ...prev,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      })),
      () => alert('Could not get location. Please enter manually.')
    );
  };

  // Saves the new profile when form is submitted
  const handleSubmit = async () => {
    // Validate required fields
    if (!formData.full_name?.trim()) {
      return alert('Full name is required.');
    }
    if (!formData.guardian_name?.trim()) {
      return alert('Guardian name is required.');
    }
        const lat = Number(formData.latitude);
    const lng = Number(formData.longitude);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return alert('Please enter valid GPS coordinates. Latitude must be a number between -90 and 90, and Longitude between -180 and 180.');
    }

    setSaving(true);

    // Build the complete profile object
    const newProfile: Profile = {
      ...(formData as Profile),
      id: crypto.randomUUID(), // Generate unique ID (no uuid package needed)
      operative_id: operativeId,
      updated_at: Date.now(),  // Current timestamp
      synced: false,           // Not yet uploaded to cloud
    };

    // Save locally first (works offline)
    saveLocalProfile(newProfile);
    onProfileAdded(); // Tell App.tsx to refresh the list

    // Try to sync to cloud if online
    if (navigator.onLine) await syncWithSupabase();

    // Reset the form back to empty
    setFormData({
      full_name: '', age: 0, gender: 'Male',
      priority_needs: '', guardian_name: '',
      cnic_number: '', contact_no: '',
      latitude: 0, longitude: 0,
      photo_url: '', status: 'Pending',
    });

    setSaving(false);
    setSaved(true);

    // Show success state for 1.5s then go back to list
    setTimeout(() => {
      setSaved(false);
      setView('list');
    }, 1500);
  };

  // Exports all profiles as a JSON file
  const handleExport = () => {
    const data = 'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(getLocalProfiles(), null, 2));
    const a = document.createElement('a');
    a.setAttribute('href', data);
    a.setAttribute('download', `osp_export_${operativeId}_${Date.now()}.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  // ── COLLAPSED STATE ───────────────────────
  // Shows a small pill when sidebar is minimized
  if (collapsed) {
    return (
      <div style={{
        position: 'absolute', top: 16, left: 16, zIndex: 200,
        ...glass,
        padding: '12px 16px',
        display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <img
          src="/mh-logo.jpeg"
          alt="MH"
          style={{ width: 60, height: 26, objectFit: 'contain' }}
          onError={e => (e.currentTarget.style.display = 'none')}
        />
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
            OSP Command
          </div>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {profiles.length} profiles loaded
          </div>
        </div>
        <button
          onClick={() => setCollapsed(false)}
          style={{
            marginLeft: 8, background: '#1e293b',
            border: 'none', borderRadius: 8,
            padding: '6px 12px', color: 'white',
            fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}
        >
          Open
        </button>
      </div>
    );
  }

  // ── FULL SIDEBAR ──────────────────────────
  return (
    <div style={{
      position: 'absolute', // Floats over the map
      top: 16, left: 16, bottom: 16,
      width: 300,
      zIndex: 200,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
    }}>

      {/* ── HEADER CARD ── */}
      <div style={{ ...glass, padding: '14px 16px' }}>

        {/* Logo and operative info */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src="/mh-logo.jpeg"
              alt="Muslim Hands"
              style={{ width: 80, height: 34, objectFit: 'contain' }}
              onError={e => (e.currentTarget.style.display = 'none')}
            />
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>
                OSP Command v1.1
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                Op: {operativeId}
              </div>
            </div>
          </div>

          {/* Export and collapse buttons */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleExport}
              title="Export all profiles as JSON"
              style={{
                background: 'rgba(59,130,246,0.1)',
                border: '1px solid rgba(59,130,246,0.3)',
                borderRadius: 8, padding: '6px 8px',
                cursor: 'pointer', fontSize: 14,
              }}
            >📥</button>
            <button
              onClick={() => setCollapsed(true)}
              title="Minimize sidebar"
              style={{
                background: 'rgba(0,0,0,0.06)',
                border: '1px solid rgba(0,0,0,0.1)',
                borderRadius: 8, padding: '6px 8px',
                cursor: 'pointer', fontSize: 14,
              }}
            >✕</button>
          </div>
        </div>

        {/* ── TAB SWITCHER ── */}
        <div style={{
          display: 'flex', marginTop: 12,
          background: 'rgba(0,0,0,0.06)',
          borderRadius: 10, padding: 3, gap: 3,
        }}>
          {(['list', 'add'] as View[]).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              style={{
                flex: 1, padding: '7px 0',
                borderRadius: 8, border: 'none',
                cursor: 'pointer', fontSize: 13, fontWeight: 600,
                background: view === v ? 'white' : 'transparent',
                color: view === v ? '#1e293b' : '#94a3b8',
                boxShadow: view === v ? '0 1px 4px rgba(0,0,0,0.1)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {v === 'list' ? '📋 Profiles' : '➕ Add New'}
            </button>
          ))}
        </div>
      </div>

      {/* ── SCROLLABLE CONTENT AREA ── */}
      <div style={{
        flex: 1,
        overflowY: 'auto', // Scrolls if content is too tall
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}>

        {/* ════════════════════════════
            LIST VIEW
            Shows all saved profiles
            sorted by distance
            ════════════════════════════ */}
        {view === 'list' && (
          <>
            {/* Search bar - type a name to filter profiles */}
            <input
              type="text"
              placeholder="🔍 Search by name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                border: '1px solid rgba(0,0,0,0.12)',
                borderRadius: 10,
                padding: '9px 12px',
                fontSize: 14,
                background: 'rgba(255,255,255,0.92)',
                color: '#1e293b',
                outline: 'none',
                boxSizing: 'border-box',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              }}
            />
            
            {/* Empty state message */}
            {sorted.length === 0 ? (
              <div style={{ ...glass, padding: 24, textAlign: 'center' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📍</div>
                <div style={{ fontSize: 14, color: '#64748b' }}>
                  No profiles yet.
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  Tap "Add New" to register a family.
                </div>
              </div>
            ) : (
              // Map through each profile and show a card
              sorted.filter(p =>
                p.full_name.toLowerCase().includes(searchQuery.toLowerCase())
              ).map(p => {
                const dist = getDistance(p.latitude, p.longitude);
                return (
                  <div
                    key={p.id}
                    onClick={() =>
                      // Toggle selection - click again to deselect
                      onSelectProfile(selectedProfileId === p.id ? null : p.id)
                    }
                    style={{
                      ...glass,
                      padding: '12px 14px',
                      cursor: 'pointer',
                      // Highlight selected profile with blue border
                      border: selectedProfileId === p.id
                        ? '2px solid rgba(59,130,246,0.6)'
                        : '1px solid rgba(255,255,255,0.6)',
                      transition: 'all 0.15s',
                    }}
                  >
                    {/* Profile info row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: 14, fontWeight: 700, color: '#1e293b',
                        }}>
                          {p.full_name}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          Age {p.age} · {p.gender}
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                          Guardian: {p.guardian_name}
                        </div>
                        {/* Distance badge - only shows if we know location */}
                        {dist < 99999 && (
                          <div style={{
                            fontSize: 11, color: '#3b82f6',
                            marginTop: 4, fontWeight: 600,
                          }}>
                            📍 {dist < 1 ? '< 1' : Math.round(dist)} km away
                          </div>
                        )}
                      </div>

                      {/* Status and sync badges */}
                      <div style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'flex-end', gap: 6,
                      }}>
                        <span style={{
                          background: statusColor(p.status),
                          color: 'white', fontSize: 10, fontWeight: 700,
                          padding: '3px 8px', borderRadius: 999,
                        }}>
                          {p.status}
                        </span>
                        <span style={{
                          fontSize: 10, fontWeight: 600,
                          color: p.synced ? '#22c55e' : '#f59e0b',
                        }}>
                          {p.synced ? '✓ Synced' : '⏳ Local'}
                        </span>
                      </div>
                    </div>

                    {/* Action buttons row */}
                    <div style={{ marginTop: 10, display: 'flex', gap: 6 }}>

                      {/* Apple Maps button */}
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          window.open(
                            `https://maps.apple.com/?daddr=${p.latitude},${p.longitude}&dirflg=d`,
                            '_blank'
                          );
                        }}
                        style={{
                          flex: 1,
                          background: 'rgba(59,130,246,0.1)',
                          border: '1px solid rgba(59,130,246,0.3)',
                          borderRadius: 8, padding: '7px 0',
                          fontSize: 12, fontWeight: 600,
                          color: '#2563eb', cursor: 'pointer',
                        }}
                      >
                        🍎 Apple Maps
                      </button>

                      {/* Google Maps button */}
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          window.open(
                            `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`,
                            '_blank'
                          );
                        }}
                        style={{
                          flex: 1,
                          background: 'rgba(234,67,53,0.1)',
                          border: '1px solid rgba(234,67,53,0.3)',
                          borderRadius: 8, padding: '7px 0',
                          fontSize: 12, fontWeight: 600,
                          color: '#ea4335', cursor: 'pointer',
                        }}
                      >
                        🗺️ Google Maps
                      </button>

                      {/* Mark as Visited button */}
                      {p.status !== 'Secure' && (
                        <button
                          onClick={e => {
                            e.stopPropagation(); 
                            const updated = {
                              ...p,
                              status: 'Secure' as const,
                              updated_at: Date.now(),
                              synced: false,
                            };
                            saveLocalProfile(updated);
                            onProfileAdded();
                          }}
                          style={{
                            flex: 1,
                            background: 'rgba(34,197,94,0.1)',
                            border: '1px solid rgba(34,197,94,0.3)',
                            borderRadius: 8, padding: '7px 0',
                            fontSize: 13, fontWeight: 600,
                            color: '#16a34a', cursor: 'pointer',
                          }}
                        >
                          ✓ Mark Visited
                        </button>
                      )}

                      {/* Visited badge */}
                      {p.status === 'Secure' && (
                        <div style={{
                          flex: 1,
                          background: 'rgba(34,197,94,0.08)',
                          border: '1px solid rgba(34,197,94,0.2)',
                          borderRadius: 8, padding: '7px 0',
                          fontSize: 13, fontWeight: 600,
                          color: '#16a34a',
                          textAlign: 'center',
                        }}>
                          ✓ Visited
                        </div>
                      )}

                      {/* Delete profile button */}
                      {/* Delete Profile Icon Button */}
                      <button type="button"
  onClick={async (e) => {
    e.preventDefault();
    e.stopPropagation();
          const confirmed = window.confirm(`Remove ${p.full_name} from mission profiles?`);
      if (confirmed) {
        deleteLocalProfile(p.id || p.full_name);
        onProfileAdded();
      }
    }}
    style={{
      background: 'rgba(239,68,68,0.1)',
    border: '1px solid rgba(239,68,68,0.3)',
    borderRadius: 8,
    padding: '6px',
    color: '#dc2626',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  }}
  title="Remove Profile"
>
  <Trash2 size={16} />
</button>

                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {/* ════════════════════════════
            ADD NEW VIEW
            Form to register a new
            orphan family
            ════════════════════════════ */}
        {view === 'add' && (
          <>
            {/* ── CHILD PROFILE SECTION ── */}
            <div style={{ ...glass, padding: '14px 16px' }}>
              <div style={{
                fontSize: 13, fontWeight: 700,
                color: '#1e293b', marginBottom: 12,
              }}>
                👦 Child Profile [C.P]
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>FULL NAME</label>
                  <input
                    style={inputStyle}
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleChange}
                    placeholder="Child's full name"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>AGE</label>
                    <input
                      style={inputStyle}
                      type="number"
                      name="age"
                      value={formData.age || ''}
                      onChange={handleChange}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>GENDER</label>
                    <select
                      style={inputStyle}
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                    >
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>PRIORITY NEEDS</label>
                  <textarea
                    style={{ ...inputStyle, resize: 'none' }}
                    name="priority_needs"
                    value={formData.priority_needs}
                    onChange={handleChange}
                    rows={2}
                    placeholder="Food, shelter, medical..."
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
              </div>
            </div>

            {/* ── GUARDIAN PROFILE SECTION ── */}
            <div style={{ ...glass, padding: '14px 16px' }}>
              <div style={{
                fontSize: 13, fontWeight: 700,
                color: '#1e293b', marginBottom: 12,
              }}>
                👤 Guardian Profile [G.P]
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label style={labelStyle}>GUARDIAN NAME</label>
                  <input
                    style={inputStyle}
                    name="guardian_name"
                    value={formData.guardian_name}
                    onChange={handleChange}
                    placeholder="Guardian's full name"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
                <div>
                  <label style={labelStyle}>CNIC NUMBER</label>
                  <input
                    style={inputStyle}
                    name="cnic_number"
                    value={formData.cnic_number}
                    onChange={handleChange}
                    placeholder="XXXXX-XXXXXXX-X"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
                <div>
                  <label style={labelStyle}>CONTACT NO</label>
                  <input
                    style={inputStyle}
                    name="contact_no"
                    value={formData.contact_no}
                    onChange={handleChange}
                    placeholder="+92 XXX XXXXXXX"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
              </div>
            </div>

            {/* ── LOCATION SECTION ── */}
            <div style={{ ...glass, padding: '14px 16px' }}>
              <div style={{
                fontSize: 13, fontWeight: 700,
                color: '#1e293b', marginBottom: 12,
              }}>
                📍 Location
              </div>

              {/* Big GPS button - most important button for field use */}
              <button
                onClick={handleGPS}
                style={{
                  width: '100%', padding: '12px 0', marginBottom: 10,
                  background: 'linear-gradient(135deg, #1e293b, #334155)',
                  border: 'none', borderRadius: 10,
                  color: 'white', fontSize: 14, fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                📡 Capture GPS Location
              </button>

              {/* Manual coordinate entry as fallback */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>LATITUDE</label>
                  <input
                    style={inputStyle}
                    type="number" step="any"
                    name="latitude"
                    value={formData.latitude || ''}
                    onChange={handleChange}
                    placeholder="0.000000"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={labelStyle}>LONGITUDE</label>
                  <input
                    style={inputStyle}
                    type="number" step="any"
                    name="longitude"
                    value={formData.longitude || ''}
                    onChange={handleChange}
                    placeholder="0.000000"
                    onKeyDown={handleEnterToNext}
                    enterKeyHint="next"
                  />
                </div>
              </div>

              {/* Status dropdown */}
              <div style={{ marginTop: 10 }}>
                <label style={labelStyle}>STATUS</label>
                <select
                  style={inputStyle}
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                >
                  <option value="Pending">Pending — Not yet visited</option>
                  <option value="Secure">Secure — Visit complete</option>
                  <option value="Off Mission">Off Mission — Unreachable</option>
                </select>
              </div>

              {/* Optional photo URL */}
              <div style={{ marginTop: 10 }}>
                <label style={labelStyle}>PHOTO URL (OPTIONAL)</label>
                <input
                  style={inputStyle}
                  name="photo_url"
                  value={formData.photo_url || ''}
                  onChange={handleChange}
                  placeholder="https://..."
                  onKeyDown={handleEnterToNext}
                  enterKeyHint="next"
                />
              </div>
            </div>

            {/* ── SAVE BUTTON ── */}
            <button
              onClick={handleSubmit}
              disabled={saving || saved}
              style={{
                width: '100%', padding: '14px 0',
                background: saved
                  ? 'linear-gradient(135deg, #22c55e, #16a34a)' 
                  : 'linear-gradient(135deg, #1e293b, #334155)', 
                border: 'none', borderRadius: 12,
                color: 'white', fontSize: 15, fontWeight: 700,
                cursor: saving || saved ? 'default' : 'pointer',
                boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
                transition: 'all 0.2s',
              }}
            >
              {saved ? '✓ Profile Saved' : saving ? 'Saving...' : '💾 Save Mission Profile'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
