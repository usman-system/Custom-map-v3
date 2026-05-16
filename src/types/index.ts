// ============================================
// DATA TYPES FOR PROJECT ALPHA MAP
// This file defines the "shape" of our data.
// Think of it as a form template that every
// family profile must follow exactly.
// ============================================

export interface Profile {
  // A unique ID generated automatically
  // for each profile - no two are the same
  id: string;

  // ── CHILD PROFILE [C.P] ──────────────────
  // The orphan child's details
  full_name: string;        // Child's full name
  age: number;              // Child's age
  gender: 'Male' | 'Female' | 'Other'; // Only these 3 options allowed
  priority_needs: string;   // What the child urgently needs

  // ── GUARDIAN PROFILE [G.P] ───────────────
  // The guardian/caregiver's details
  guardian_name: string;    // Guardian's full name
  cnic_number: string;      // Pakistan national ID number
  contact_no: string;       // Phone number to call

  // ── LOCATION ─────────────────────────────
  // GPS coordinates of the family's home
  latitude: number;         // How far north or south
  longitude: number;        // How far east or west

  // ── OPTIONAL ─────────────────────────────
  photo_url?: string;       // Photo of the family (optional)

  // ── MISSION STATUS ───────────────────────
  // Current status of this family's case
  status: 'Secure' | 'Pending' | 'Off Mission';
  // Secure = visit complete
  // Pending = not yet visited
  // Off Mission = unreachable

  // ── SYSTEM METADATA ──────────────────────
  // Technical info used for syncing data
  operative_id: string;     // Which field worker created this
  updated_at: number;       // When it was last changed (timestamp)
  synced: boolean;          // Has this been saved to the cloud?
}
