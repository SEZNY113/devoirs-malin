export type GradeLevel = 'CE2' | 'CM1' | 'CM2' | '6ème' | '5ème' | '4ème' | '3ème';

export type SubjectName =
  | 'Mathématiques'
  | 'Français'
  | 'Histoire-Géo'
  | 'Sciences'
  | 'Anglais';

export type QuestionType = 'qcm' | 'coche' | 'ecrire' | 'voix';

export interface Question {
  id: string;
  grade: GradeLevel;
  subject: SubjectName;
  topic: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctIndex: number;
  correctIndices: number[];
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
  isAiGenerated?: boolean;
}

export interface ChildProfile {
  id: string;
  name: string;
  grade: GradeLevel;
  stars: number;
  streak: number;
  completedSessions: number;
  lastActiveAt: string;
}

export interface SessionRecord {
  id: string;
  profileId: string;
  grade: GradeLevel;
  subject: SubjectName | 'Mix';
  topic: string;
  score: number;
  total: number;
  starsEarned: number;
  dateIso: string;
  source: 'integrated' | 'ai';
}

export const GRADES: GradeLevel[] = ['CE2', 'CM1', 'CM2', '6ème', '5ème', '4ème', '3ème'];

export const SUBJECTS: SubjectName[] = [
  'Mathématiques',
  'Français',
  'Histoire-Géo',
  'Sciences',
  'Anglais',
];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  qcm: 'QCM',
  coche: 'À cocher',
  ecrire: 'À écrire',
  voix: 'À la voix',
};
