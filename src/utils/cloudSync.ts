import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AnswerRecord, Flashcard, QuizQuestion, QuizSession, StudySet } from '../types';

function clampString(value: string | undefined | null, maxLen: number): string {
  if (!value) return '';
  return String(value).slice(0, maxLen);
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    const existing = await getDoc(ref);

    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: clampString(user.displayName, 120),
        email: clampString(user.email, 254),
        photoURL: clampString(user.photoURL, 1000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName: clampString(user.displayName, 120),
        email: clampString(user.email, 254),
        photoURL: clampString(user.photoURL, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizeStudySetForCloud(uid: string, set: StudySet) {
  const safeId = sanitizeFirestoreId(set.id);
  const questions = (set.questions ?? []).slice(0, 30);
  const flashcards = (set.flashcards ?? []).slice(0, 40);
  const bookmarkedQuestionIds = (set.bookmarkedQuestionIds ?? [])
    .slice(0, 30)
    .map((id) => clampString(id, 128));
  const revisionFlashcardIds = (set.revisionFlashcardIds ?? [])
    .slice(0, 40)
    .map((id) => clampString(id, 128));

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    title: clampString(set.title || 'Untitled study set', 200),
    subject: clampString(set.subject, 120),
    sourceType: set.sourceType,
    sourceName: clampString(set.sourceName, 200),
    sourceExcerpt: clampString(set.sourceExcerpt, 4000),
    difficulty: set.difficulty,
    format: set.format,
    questions,
    flashcards,
    bookmarkedQuestionIds,
    revisionFlashcardIds,
    isSample: Boolean(set.isSample),
    createdAtIso: clampString(set.createdAt, 40),
    updatedAtIso: clampString(set.updatedAt, 40),
    updatedAt: serverTimestamp(),
  };

  if (set.lastAttempt) {
    payload.lastAttempt = {
      accuracy: Math.max(0, Math.min(100, Number(set.lastAttempt.accuracy) || 0)),
      correct: Math.max(0, Math.min(100, Number(set.lastAttempt.correct) || 0)),
      total: Math.max(0, Math.min(100, Number(set.lastAttempt.total) || 0)),
      completedAt: clampString(set.lastAttempt.completedAt, 40),
      durationSeconds: Math.max(0, Math.min(86400, Number(set.lastAttempt.durationSeconds) || 0)),
    };
  }

  return { safeId, payload };
}

export async function fetchUserStudySets(uid: string): Promise<StudySet[]> {
  const path = `users/${uid}/studySets`;
  try {
    const q = query(collection(db, 'users', uid, 'studySets'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const sets: StudySet[] = [];
    snap.forEach((d) => {
      const data = d.data();
      sets.push({
        id: String(data.id ?? d.id),
        title: String(data.title ?? 'Untitled study set'),
        subject: String(data.subject ?? ''),
        createdAt: String(data.createdAtIso ?? new Date().toISOString()),
        updatedAt: String(data.updatedAtIso ?? new Date().toISOString()),
        sourceType: (data.sourceType as StudySet['sourceType']) ?? 'text',
        sourceName: data.sourceName ? String(data.sourceName) : undefined,
        sourceExcerpt: String(data.sourceExcerpt ?? ''),
        difficulty: (data.difficulty as StudySet['difficulty']) ?? 'mixed',
        format: (data.format as StudySet['format']) ?? 'multiple_choice',
        questions: Array.isArray(data.questions) ? (data.questions as QuizQuestion[]) : [],
        flashcards: Array.isArray(data.flashcards) ? (data.flashcards as Flashcard[]) : [],
        bookmarkedQuestionIds: Array.isArray(data.bookmarkedQuestionIds)
          ? (data.bookmarkedQuestionIds as string[])
          : [],
        revisionFlashcardIds: Array.isArray(data.revisionFlashcardIds)
          ? (data.revisionFlashcardIds as string[])
          : [],
        isSample: Boolean(data.isSample),
        lastAttempt: data.lastAttempt ? (data.lastAttempt as StudySet['lastAttempt']) : undefined,
      });
    });

    sets.sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
    return sets;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserSessions(uid: string): Promise<QuizSession[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(collection(db, 'users', uid, 'sessions'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const sessions: QuizSession[] = [];
    snap.forEach((d) => {
      const data = d.data();
      sessions.push({
        id: String(data.id ?? d.id),
        studySetId: String(data.studySetId ?? ''),
        studySetTitle: String(data.studySetTitle ?? ''),
        subject: String(data.subject ?? ''),
        mode: (data.mode as QuizSession['mode']) ?? 'full',
        questionIds: Array.isArray(data.questionIds) ? (data.questionIds as string[]) : [],
        answers: Array.isArray(data.answers) ? (data.answers as AnswerRecord[]) : [],
        totalQuestions: Number(data.totalQuestions ?? 0),
        correctCount: Number(data.correctCount ?? 0),
        incorrectCount: Number(data.incorrectCount ?? 0),
        accuracy: Number(data.accuracy ?? 0),
        durationSeconds: Number(data.durationSeconds ?? 0),
        completedAt: String(data.completedAtIso ?? new Date().toISOString()),
      });
    });

    sessions.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    return sessions;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudySetToCloud(uid: string, set: StudySet): Promise<void> {
  const { safeId, payload } = normalizeStudySetForCloud(uid, set);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'studySets', safeId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const { id: _id, ownerId: _ownerId, createdAtIso: _createdIso, ...updateFields } = payload;
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateStudySetTitleInCloud(
  uid: string,
  setId: string,
  title: string,
  updatedAtIso: string,
): Promise<void> {
  const safeId = sanitizeFirestoreId(setId);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studySets', safeId), {
      title: clampString(title, 200),
      updatedAtIso: clampString(updatedAtIso, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStudySetFlagsInCloud(
  uid: string,
  setId: string,
  bookmarkedQuestionIds: string[],
  revisionFlashcardIds: string[],
  updatedAtIso: string,
): Promise<void> {
  const safeId = sanitizeFirestoreId(setId);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studySets', safeId), {
      bookmarkedQuestionIds: bookmarkedQuestionIds.slice(0, 30).map((id) => clampString(id, 128)),
      revisionFlashcardIds: revisionFlashcardIds.slice(0, 40).map((id) => clampString(id, 128)),
      updatedAtIso: clampString(updatedAtIso, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStudySetAttemptInCloud(
  uid: string,
  setId: string,
  lastAttempt: NonNullable<StudySet['lastAttempt']>,
  updatedAtIso: string,
): Promise<void> {
  const safeId = sanitizeFirestoreId(setId);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studySets', safeId), {
      lastAttempt: {
        accuracy: Math.max(0, Math.min(100, Number(lastAttempt.accuracy) || 0)),
        correct: Math.max(0, Math.min(100, Number(lastAttempt.correct) || 0)),
        total: Math.max(0, Math.min(100, Number(lastAttempt.total) || 0)),
        completedAt: clampString(lastAttempt.completedAt, 40),
        durationSeconds: Math.max(0, Math.min(86400, Number(lastAttempt.durationSeconds) || 0)),
      },
      updatedAtIso: clampString(updatedAtIso, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudySetFromCloud(
  uid: string,
  setId: string,
  relatedSessionIds: string[],
): Promise<void> {
  const safeId = sanitizeFirestoreId(setId);
  const path = `users/${uid}/studySets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studySets', safeId));
    for (const sessionId of relatedSessionIds.slice(0, 50)) {
      const safeSessionId = sanitizeFirestoreId(sessionId);
      await deleteDoc(doc(db, 'users', uid, 'sessions', safeSessionId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSessionToCloud(uid: string, session: QuizSession): Promise<void> {
  const safeId = sanitizeFirestoreId(session.id);
  const path = `users/${uid}/sessions/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sessions', safeId), {
      id: safeId,
      ownerId: uid,
      studySetId: sanitizeFirestoreId(session.studySetId),
      studySetTitle: clampString(session.studySetTitle, 200),
      subject: clampString(session.subject, 120),
      mode: session.mode,
      questionIds: (session.questionIds ?? []).slice(0, 30).map((id) => clampString(id, 128)),
      answers: (session.answers ?? []).slice(0, 30),
      totalQuestions: Math.max(0, Math.min(100, Number(session.totalQuestions) || 0)),
      correctCount: Math.max(0, Math.min(100, Number(session.correctCount) || 0)),
      incorrectCount: Math.max(0, Math.min(100, Number(session.incorrectCount) || 0)),
      accuracy: Math.max(0, Math.min(100, Number(session.accuracy) || 0)),
      durationSeconds: Math.max(0, Math.min(86400, Number(session.durationSeconds) || 0)),
      completedAtIso: clampString(session.completedAt, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
