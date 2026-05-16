// ============================================
// LOGIN SCREEN COMPONENT
// This is the first thing a field worker sees.
// It floats over the 3D globe as a glass card.
// The globe renders behind it in App.tsx.
// ============================================

import { useState } from 'react';

// This defines what information this component
// needs from its parent (App.tsx)
interface LoginProps {
  onLogin: (operativeId: string) => void; // Function to call when login succeeds
}

export const Login = ({ onLogin }: LoginProps) => {
  // These store what the user is typing
  const [operativeId, setOperativeId] = useState('');
  const [passkey, setPasskey] = useState('');
  const [error, setError] = useState(''); // Error message to show if login fails

  // This runs when the user taps "Authenticate"
  const handleSubmit = () => {
    // Check that operative ID is not empty
    if (!operativeId.trim()) {
      setError('Operative ID is required.');
      return;
    }
    // Check the passkey is correct
    if (passkey !== '1234') {
      setError('Invalid passkey. Access denied.');
      return;
    }
    // Success - tell App.tsx who logged in
    onLogin(operativeId.trim().toUpperCase());
  };

  return (
    // The glass card container
    <div style={{
      background: 'rgba(255,255,255,0.1)',       // Semi-transparent white
      backdropFilter: 'blur(24px)',               // Blurs the globe behind it
      WebkitBackdropFilter: 'blur(24px)',         // Same for Safari/iPad
      border: '1px solid rgba(255,255,255,0.2)', // Subtle white border
      borderRadius: 20,                           // Rounded corners
      padding: '44px 40px',
      width: 360,
      boxShadow: '0 8px 40px rgba(0,0,0,0.5)',  // Drop shadow
      display: 'flex',
      flexDirection: 'column',
      gap: 20,
    }}>

      {/* ── HEADER ── */}
      <div style={{ textAlign: 'center' }}>
        {/* Muslim Hands Logo */}
        <img
          src="https://muslimhands.org.uk/images/logos/mh-logo.png"
          alt="Muslim Hands"
          style={{
            width: 120, height: 50,
            objectFit: 'contain',
            marginBottom: 12,
            borderRadius: 8,
          }}
          // If logo fails to load, hide it gracefully
          onError={e => (e.currentTarget.style.display = 'none')}
        />
        <div style={{
          fontSize: 22, fontWeight: 700,
          color: 'white', letterSpacing: 0.5,
          marginBottom: 6,
        }}>
          Muslim Hands
        </div>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)' }}>
          Orphan Sponsorship Program
        </div>
      </div>

      {/* ── DIVIDER LINE ── */}
      <div style={{ height: 1, background: 'rgba(255,255,255,0.15)' }} />

      {/* ── OPERATIVE ID INPUT ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{
          fontSize: 11, fontWeight: 700,
          color: 'rgba(255,255,255,0.6)',
          letterSpacing: 1,
        }}>
          OPERATIVE ID
        </label>
        <input
          type="text"
          placeholder="e.g. OP-774"
          value={operativeId}
          onChange={e => {
            setOperativeId(e.target.value);
            setError(''); // Clear error when user types
          }}
          onKeyDown={e => e.key === 'Enter' && handleSubmit()}
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 10,
            padding: '11px 14px',
            fontSize: 14,
            color: 'white',
            outline: 'none',
            width: '100%',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* ── PASSKEY INPUT ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{
          fontSize: 11, fontWeight: 700,
          color: 'rgba(255,255,255,0.6)',
          letterSpacing: 1,
        }}>
          PASSKEY
        </label>
        <input
          type="password" // Hides the characters as dots
          placeholder="Enter passkey"
          value={passkey}
          onChange={e => {
            setPasskey(e.target.value);
            setError('');
          }}
          onKeyDown={e => e.key === 'Enter' && handleSubmit()}
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 10,
            padding: '11px 14px',
            fontSize: 14,
            color: 'white',
            outline: 'none',
            width: '100%',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* ── ERROR MESSAGE ── */}
      {/* Only shows if there is an error */}
      {error && (
        <div style={{
          background: 'rgba(239,68,68,0.15)',
          border: '1px solid rgba(239,68,68,0.35)',
          borderRadius: 8,
          padding: '9px 13px',
          fontSize: 13,
          color: '#fca5a5', // Light red text
        }}>
          {error}
        </div>
      )}

      {/* ── AUTHENTICATE BUTTON ── */}
      <button
        onClick={handleSubmit}
        style={{
          background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
          border: 'none',
          borderRadius: 10,
          padding: '13px',
          fontSize: 14,
          fontWeight: 700,
          color: 'white',
          cursor: 'pointer',
          letterSpacing: 0.5,
          boxShadow: '0 4px 20px rgba(37,99,235,0.4)',
        }}
      >
        AUTHENTICATE
      </button>

      {/* ── FOOTER ── */}
      <div style={{
        textAlign: 'center',
        fontSize: 11,
        color: 'rgba(255,255,255,0.25)',
      }}>
        Muslim Hands — OSP Field Command v3.0
      </div>

    </div>
  );
};
