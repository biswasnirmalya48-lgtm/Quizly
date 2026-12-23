import type { QuizSession, StudySet } from '../types';
import { INITIAL_SAMPLE_STUDY_SET } from './sampleContent';

const STUDY_SETS_KEY = 'quizly_study_sets_v1';
const SESSIONS_KEY = 'quizly_sessions_v1';

export function loadStudySets(): StudySet[] {
  try {
    const raw = window.localStorage.getItem(STUDY_SETS_KEY);
    if (!raw) {
      return [INITIAL_SAMPLE_STUDY_SET];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [INITIAL_SAMPLE_STUDY_SET];
    }
    return parsed as StudySet[];
  } catch {
    return [INITIAL_SAMPLE_STUDY_SET];
  }
}

export function saveStudySets(studySets: StudySet[]): void {
  try {
    window.localStorage.setItem(STUDY_SETS_KEY, JSON.stringify(studySets));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSessions(): QuizSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QuizSession[]) : [];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: QuizSession[]): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportStudySetAsJson(studySet: StudySet): void {
  const blob = new Blob([JSON.stringify(studySet, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = studySet.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  link.href = url;
  link.download = `${safeName || 'quizly-study-set'}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
