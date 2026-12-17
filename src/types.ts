export interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'parent';
}

export interface PdfPageContent {
  pageNumber: number;
  title: string;
  content: string; // Rich HTML/text for standard reading
  summary?: string; // Preloaded or AI-generated summary
  keyConcepts?: string[]; // highlights or key points
}

export interface Lesson {
  id: string;
  title: string;
  subject: string;
  grade: string;
  description: string;
  pdfContent: string; // Plain text representing the full book for Gemini to search/analyze
  pdfPages: PdfPageContent[];
  youtubeUrl: string;
  createdBy: string;
  createdAt: string;
}

export interface Question {
  id: string;
  lessonId: string;
  videoTime: number; // in seconds when it pauses
  pdfPage: number; // associated textbook page
  questionText: string;
  options: string[]; // 4 items (A, B, C, D)
  correctAnswer: number; // index (0 = A, 1 = B, 2 = C, 3 = D)
  explanation: string;
  difficulty: 'Dễ' | 'Trung bình' | 'Khó';
}

export interface StudentProgress {
  id: string;
  studentId: string;
  lessonId: string;
  maxWatchedTime: number;
  completedPercent: number;
  totalStudyTime: number; // in seconds
  tabSwitchCount: number;
  badges: string[]; // list of badge IDs
  lastAccessedAt: string;
  isCompleted?: boolean;
}

export interface AnswerRecord {
  id: string;
  studentId: string;
  lessonId: string;
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
  answeredAt: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
}

export interface ParentMessage {
  id: string;
  studentId: string;
  message: string;
  createdAt: string;
}
