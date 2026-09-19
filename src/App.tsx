// ============================================
// APP.TSX — THE MAIN CONTROLLER
// This is the brain of the entire application.
// It controls:
// 1. The 3D Mapbox globe
// 2. The login screen overlay
// 3. The floating sidebar
// 4. The status filter tabs
// 5. The online/offline indicator
// Everything connects here.
// ============================================

import { useState, useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

// Import our components (each in its correct folder)
import { Login } from './components/Login';
import { Sidebar } from './components/SidebarTemp';

// Import our data functions
import { getLocalProfiles, syncWithSupabase } from './lib/sync';

// Import our data type definition
import type { Profile } from './types/index';

// ── MAPBOX TOKEN ──────────────────────────
// This is the key that unlocks the Mapbox API
// It reads from the .env file we created
mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN as string;

export default function App() {

  // ── REFS ──────────────────────────────────
  // Refs hold values that don't cause re-renders
  const containerRef = useRef<HTMLDivElement>(null); // The div the map lives in
  const mapRef = useRef<mapboxgl.Map | null>(null);  // The map itself
  const markersRef = useRef<Record<string, mapboxgl.Marker>>({}); // All map pins

  // ── STATE ─────────────────────────────────
  // State values that control what the UI shows
  const [operativeId, setOperativeId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>(getLocalProfiles());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Secure' | 'Pending' | 'Off Mission'
  >('All');

  // Refreshes the profiles list from local storage
  const refreshProfiles = () => setProfiles(getLocalProfiles());

  // ── INITIALIZE THE MAP ────────────────────
  // Runs once when the app loads
  // Creates the 3D globe and adds atmosphere
  useEffect(() => {
    // Don't create map if container isn't ready
    // or if map already exists
    if (!containerRef.current || mapRef.current) return;

    // Create the Mapbox globe
    mapRef.current = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/satellite-streets-v12', // Satellite view
      projection: 'globe',        // 3D sphere shape
      center: [69.3451, 30.3753], // Start centered on Pakistan
      zoom: 2.5,                  // Zoomed out to see the whole globe
    });

    // After the map style loads, add 3D terrain and atmosphere
    mapRef.current.on('style.load', () => {
      const map = mapRef.current!;

      // Add elevation data for 3D mountains
      map.addSource('mapbox-dem', {
        type: 'raster-dem',
        url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
        tileSize: 512,
        maxzoom: 14,
      });

      // Enable 3D terrain with slight exaggeration
      map.setTerrain({ source: 'mapbox-dem', exaggeration: 1.5 });

      // Add atmospheric glow and stars
      map.setFog({
        color: 'rgb(186, 210, 235)',       // Light blue atmosphere
        'high-color': 'rgb(36, 92, 223)', // Deeper blue higher up
        'horizon-blend': 0.02,
        'space-color': 'rgb(11, 11, 25)', // Dark space background
        'star-intensity': 0.6,            // Visible stars
      });
    });

    // Cleanup: destroy map when component unmounts
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []); // Empty array = runs only once

  // ── ONLINE/OFFLINE DETECTION ──────────────
  // Watches for internet connection changes
  // Syncs to cloud when connection is restored
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncWithSupabase(); // Auto-sync when back online
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Try to sync on first load if online
    if (navigator.onLine) syncWithSupabase().then(refreshProfiles);

    // Cleanup event listeners
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ── UPDATE MAP MARKERS ────────────────────
  // Runs every time profiles or filter changes
  // Removes old pins and adds new ones
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove all existing markers from the map
    Object.values(markersRef.current).forEach(m => m.remove());
    markersRef.current = {};

    // Filter profiles based on status tab
    const filtered = statusFilter === 'All'
      ? profiles
      : profiles.filter(p => p.status === statusFilter);

    // Add a colored dot for each profile
    filtered.forEach(p => {
      if (!p.latitude || !p.longitude) return;

      // Color based on status
      const color =
        p.status === 'Secure' ? '#22c55e' :
        p.status === 'Pending' ? '#f59e0b' : '#ef4444';

      // Create the dot element
      const el = document.createElement('div');
      el.style.cssText = `
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: ${color};
        border: 2px solid white;
        box-shadow: 0 0 6px rgba(0,0,0,0.5);
        cursor: pointer;
      `;

      // Create the popup that appears on click
      const popup = new mapboxgl.Popup({
        offset: 12,
        closeButton: false,
      }).setHTML(`
        <div style="font-family:system-ui;padding:6px;min-width:180px;">
          <div style="font-weight:700;font-size:14px;">${p.full_name}</div>
          <div style="font-size:12px;color:#555;margin-top:2px;">
            Age ${p.age} · ${p.gender}
          </div>
          <div style="font-size:12px;color:#555;">
            Guardian: ${p.guardian_name}
          </div>
          <div style="font-size:12px;color:#555;margin-bottom:6px;">
            Needs: ${p.priority_needs}
          </div>
          <span style="background:${color};color:white;padding:2px 8px;
            border-radius:999px;font-size:11px;">
            ${p.status}
          </span>
          <button
            onclick="window.open('https://maps.apple.com/?daddr=${p.latitude},${p.longitude}&dirflg=d','_blank')"
            style="display:block;margin-top:8px;width:100%;padding:7px;
              background:#2563eb;color:white;border:none;border-radius:8px;
              font-size:12px;font-weight:600;cursor:pointer;">
            🧭 Navigate
          </button>
        </div>
      `);

      // Place the marker on the map
      markersRef.current[p.id] = new mapboxgl.Marker(el)
        .setLngLat([p.longitude, p.latitude])
        .setPopup(popup)
        .addTo(mapRef.current!);
    });
  }, [profiles, statusFilter]); // Runs when profiles or filter changes

  // ── FLY TO SELECTED PROFILE ───────────────
  // When a profile card is tapped in the sidebar,
  // the globe smoothly flies to that family's home
  useEffect(() => {
    if (!mapRef.current || !selectedProfileId) return;

    const p = profiles.find(x => x.id === selectedProfileId);
    if (!p?.latitude || !p?.longitude) return;

    // Smooth camera flight to the location
    mapRef.current.flyTo({
      center: [p.longitude, p.latitude],
      zoom: 14,        // Zoom in close enough to see streets
      duration: 2000,  // 2 second animation
      essential: true,
    });

    // Open the popup for this marker
    markersRef.current[selectedProfileId]?.togglePopup();
  }, [selectedProfileId]);

  // Count how many profiles match current filter
  const filteredCount = statusFilter === 'All'
    ? profiles.length
    : profiles.filter(p => p.status === statusFilter).length;

  // ── RENDER ────────────────────────────────
  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      position: 'relative',
      overflow: 'hidden',
    }}>

      {/* ── THE GLOBE ── */}
      {/* Always renders, even on login screen */}
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%' }}
      />

      {/* ── LOGIN OVERLAY ── */}
      {/* Shows on top of globe until user logs in */}
      {!operativeId && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(10,15,30,0.6)',   // Dark overlay
          backdropFilter: 'blur(4px)',          // Blurs the globe slightly
        }}>
          <Login onLogin={setOperativeId} />
        </div>
      )}

      {/* ── SIDEBAR ── */}
      {/* Only shows after login */}
      {operativeId && (
        <Sidebar
          operativeId={operativeId}
          profiles={profiles}
          onProfileAdded={refreshProfiles}
          onSelectProfile={setSelectedProfileId}
          selectedProfileId={selectedProfileId}
        />
      )}

      {/* ── STATUS FILTER TABS ── */}
      {/* Floating tabs at the top center */}
      {operativeId && (
        <div style={{
          position: 'absolute',
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)', // Center horizontally
          zIndex: 300,
          background: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(12px)',
          borderRadius: 12, padding: 4,
          display: 'flex', gap: 3,
          boxShadow: '0 2px 16px rgba(0,0,0,0.15)',
        }}>
          {(['All', 'Secure', 'Pending', 'Off Mission'] as const).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                padding: '6px 14px', borderRadius: 8,
                border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: 600,
                background: statusFilter === s ? '#1e293b' : 'transparent',
                color: statusFilter === s ? 'white' : '#64748b',
                transition: 'all 0.15s',
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* ── ONLINE INDICATOR ── */}
      {/* Top right corner - shows connection status */}
      {operativeId && (
        <div style={{
          position: 'absolute',
          top: 16, right: 16, zIndex: 300,
          background: 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(12px)',
          borderRadius: 999, padding: '6px 14px',
          display: 'flex', alignItems: 'center', gap: 8,
          boxShadow: '0 2px 12px rgba(0,0,0,0.15)',
        }}>
          {/* Green dot = online, Red dot = offline */}
          <div style={{
            width: 10, height: 10, borderRadius: '50%',
            background: isOnline ? '#22c55e' : '#ef4444',
          }} />
          <span style={{
            fontSize: 13, fontWeight: 600, color: '#1e293b',
          }}>
            {isOnline
              ? `Online · ${filteredCount} profiles`
              : 'Offline Mode'}
          </span>
        </div>
      )}

    </div>
  );
}
