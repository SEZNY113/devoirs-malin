import { useEffect, useState } from 'react';
import type { ChildProfile, GradeLevel, SessionRecord } from '../types';

const PROFILES_KEY = 'cahier_malin_profiles_v1';
const ACTIVE_PROFILE_KEY = 'cahier_malin_active_profile_v1';
const SESSIONS_KEY = 'cahier_malin_sessions_v1';

const DEFAULT_PROFILES: ChildProfile[] = [
  {
    id: 'profile-1',
    name: 'Léo',
    grade: 'CM1',
    stars: 12,
    streak: 2,
    completedSessions: 3,
    lastActiveAt: new Date().toISOString(),
  },
  {
    id: 'profile-2',
    name: 'Camille',
    grade: '4ème',
    stars: 18,
    streak: 4,
    completedSessions: 5,
    lastActiveAt: new Date().toISOString(),
  },
];

export function useLocalProfiles() {
  const [profiles, setProfiles] = useState<ChildProfile[]>(() => {
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChildProfile[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_PROFILES;
  });

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_PROFILE_KEY) || DEFAULT_PROFILES[0].id;
    } catch {
      return DEFAULT_PROFILES[0].id;
    }
  });

  const [sessions, setSessions] = useState<SessionRecord[]>(() => {
    try {
      const raw = localStorage.getItem(SESSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SessionRecord[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore quota errors
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
    } catch {
      // Ignore
    }
  }, [activeProfileId]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 40)));
    } catch {
      // Ignore
    }
  }, [sessions]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const addProfile = (name: string, grade: GradeLevel) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newProfile: ChildProfile = {
      id: `profile-${Date.now()}`,
      name: trimmed,
      grade,
      stars: 0,
      streak: 0,
      completedSessions: 0,
      lastActiveAt: new Date().toISOString(),
    };
    setProfiles((prev) => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
  };

  const updateProfileGrade = (id: string, grade: GradeLevel) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, grade } : p))
    );
  };

  const removeProfile = (id: string) => {
    setProfiles((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((p) => p.id !== id);
      if (activeProfileId === id) {
        setActiveProfileId(next[0].id);
      }
      return next;
    });
  };

  const recordSession = (record: Omit<SessionRecord, 'id' | 'dateIso'>) => {
    const newSession: SessionRecord = {
      ...record,
      id: `session-${Date.now()}`,
      dateIso: new Date().toISOString(),
    };
    setSessions((prev) => [newSession, ...prev].slice(0, 40));
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === record.profileId
          ? {
              ...p,
              stars: p.stars + record.starsEarned,
              streak: record.score >= Math.ceil(record.total / 2) ? p.streak + 1 : 0,
              completedSessions: p.completedSessions + 1,
              lastActiveAt: new Date().toISOString(),
            }
          : p
      )
    );
  };

  return {
    profiles,
    activeProfile,
    setActiveProfileId,
    addProfile,
    updateProfileGrade,
    removeProfile,
    sessions,
    recordSession,
  };
}
