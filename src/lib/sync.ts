// ============================================
// OFFLINE-FIRST SYNC LOGIC
// This is one of the most important files.
// It handles saving profiles locally first
// (so it works without internet), then
// syncing to the cloud when online.
// Think of it like a field notebook that
// automatically uploads when you get signal.
// ============================================

import type { Profile } from '../types/index';
import { supabase } from './supabase';

// The key used to store profiles in the
// browser's local storage (like a cookie)
const STORAGE_KEY = 'osp_alpha_profiles_v3';

// ── READ from local storage ───────────────
// Returns all profiles saved on this device
export const getLocalProfiles = (): Profile[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.removeItem(STORAGE_KEY);
      return [];
    }

    // Filter out corrupted entries: require a valid object, a name, and coordinate data
    return parsed.filter((p: any) => {
      const hasName = typeof p?.full_name === 'string' && p.full_name.trim().length > 0;
      const hasValidLat = p?.latitude !== undefined && !isNaN(Number(p.latitude));
      const hasValidLng = p?.longitude !== undefined && !isNaN(Number(p.longitude));
      return Boolean(p && hasName && hasValidLat && hasValidLng);
    });
  } catch (error) {
    console.error('Storage corrupted, resetting local profile cache:', error);
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
};

// ── SAVE to local storage ─────────────────
// Saves a single profile to this device.
// If it already exists, only updates it
// if the new version is more recent.
export const saveLocalProfile = (profile: Profile): void => {
  const profiles = getLocalProfiles();
  const existingIndex = profiles.findIndex(p => p.id === profile.id);

  if (existingIndex > -1) {
    // Profile exists - only update if newer
    if (profile.updated_at > profiles[existingIndex].updated_at) {
      profiles[existingIndex] = profile;
    }
  } else {
    // New profile - add it to the list
    profiles.push(profile);
  }

  // Save the updated list back to storage
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
};

// ── UPDATE a profile's status ─────────────
// Changes just the status of one profile
// e.g. from Pending to Secure after a visit
export const updateProfileStatus = (
  id: string,
  status: Profile['status']
): void => {
  const profiles = getLocalProfiles();
  const index = profiles.findIndex(p => p.id === id);

  if (index > -1) {
    profiles[index].status = status;
    profiles[index].updated_at = Date.now();
    profiles[index].synced = false; // Needs to sync again
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  }
};

// ── SYNC with Supabase cloud ──────────────
// Uploads any unsynced profiles to the cloud.
// Only runs when the device is online.
// If the cloud has newer data, it downloads
// that instead (conflict resolution).
export const syncWithSupabase = async (): Promise<void> => {
  // Don't try if we're offline
  if (!navigator.onLine) return;

  const profiles = getLocalProfiles();
  const unsynced = profiles.filter(p => !p.synced);

  // Nothing to sync - exit early
  if (unsynced.length === 0) return;

  for (const profile of unsynced) {
    try {
      // Check if this profile already exists in the cloud
      const { data: existing, error: fetchError } = await supabase
        .from('profiles')
        .select('updated_at')
        .eq('id', profile.id)
        .single();

      // Ignore "not found" errors - that just means it's new
      if (fetchError && fetchError.code !== 'PGRST116') continue;

      const remoteTime = existing ? existing.updated_at : 0;

      if (profile.updated_at > remoteTime) {
        // Our local version is newer - upload it
        const { synced, ...payload } = profile;
        void synced; // Unused variable - we don't send this to cloud

        const { error } = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' });

        if (!error) {
          // Mark as successfully synced
          profile.synced = true;
          saveLocalProfile(profile);
        }
      } else {
        // Cloud version is newer - download it
        const { data: remote } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', profile.id)
          .single();

        if (remote) saveLocalProfile({ ...remote, synced: true });
      }
    } catch (e) {
      // Log errors but don't crash the app
      console.error('Sync error for profile:', profile.id, e);
    }
  }
};
// ── DELETE a profile locally and remotely ──────────────
export const deleteProfile = async (id: string): Promise<void> => {
  // 1. Remove immediately from local storage
  const profiles = getLocalProfiles().filter(p => p.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));

  // 2. Remove from Supabase if online
  if (navigator.onLine) {
    try {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', id);

      if (error) console.error('Cloud deletion error:', error);
    } catch (e) {
      console.error('Failed to sync deletion to cloud:', e);
    }
  }
};
export const deleteLocalProfile = (identifier: string) => {
  const existing = getLocalProfiles();
  const filtered = existing.filter((p: any) => p.id !== identifier && p.full_name !== identifier);
  // FIX: Using the correct STORAGE_KEY instead of the hardcoded 'osp_profiles'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
};
