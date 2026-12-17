import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  BookOpen, Video, HelpCircle, Check, X, Award, Clock, ArrowRight, RotateCcw, 
  Search, ZoomIn, ZoomOut, Highlighter, Edit3, MessageSquare, Sparkles, 
  Volume2, ShieldAlert, Zap, Compass, Minimize2, Maximize2, AlertCircle, Play, 
  Pause, Star, CheckCircle, RefreshCw, Send, Lock 
} from "lucide-react";
import { Lesson, Question, StudentProgress, AnswerRecord } from "../types";

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: (() => void) | undefined;
  }
}

interface StudentViewProps {
  studentId: string;
  onBack: () => void;
}

export default function StudentView({ studentId, onBack }: StudentViewProps) {
  // State 
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [parentMessage, setParentMessage] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  
  // PDF Viewer State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [searchKeyword, setSearchKeyword] = useState<string>("");
  const [pdfNotes, setPdfNotes] = useState<{ [key: number]: string }>({});
  const [currentNoteText, setCurrentNoteText] = useState<string>("");
  const [highlightConcepts, setHighlightConcepts] = useState<boolean>(false);
  const [aiSummary, setAiSummary] = useState<string>("");
  const [aiSummaryLoading, setAiSummaryLoading] = useState<boolean>(false);
  
  // AI Q&A Sidebar State
  const [showAiChat, setShowAiChat] = useState<boolean>(false);
  const [aiChatQuery, setAiChatQuery] = useState<string>("");
  const [aiChatHistory, setAiChatHistory] = useState<{ role: "user" | "model"; text: string }[]>([]);
  const [aiChatLoading, setAiChatLoading] = useState<boolean>(false);

  // Focus & Mode States
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [customFullscreen, setCustomFullscreen] = useState<boolean>(false);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState<boolean>(false);
  const [tabSwitchWarningCount, setTabSwitchWarningCount] = useState<number>(0);
  
  // Rest Break State
  const [continuousStudySeconds, setContinuousStudySeconds] = useState<number>(0);
  const [showRestBreak, setShowRestBreak] = useState<boolean>(false);
  const [restBreakSecondsRemaining, setRestBreakSecondsRemaining] = useState<number>(180); // 3 minutes

  // Idle Warning State
  const [idleSeconds, setIdleSeconds] = useState<number>(0);
  const [showIdleWarning, setShowIdleWarning] = useState<boolean>(false);

  // Active Quiz State (triggered by video time)
  const [activeQuestion, setActiveQuestion] = useState<Question | null>(null);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizAnswerSubmitted, setQuizAnswerSubmitted] = useState<boolean>(false);
  const [quizIsCorrect, setQuizIsCorrect] = useState<boolean>(false);
  const [quizFeedbackShow, setQuizFeedbackShow] = useState<boolean>(false);

  // Completed State Banners
  const [showStageSuccessBanner, setShowStageSuccessBanner] = useState<string | null>(null);
  const [unlockedBadge, setUnlockedBadge] = useState<string | null>(null);

  // References
  const ytPlayerRef = useRef<any>(null);
  const ytPlayerContainerId = "yt-iframe-player";
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const trackingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const maxWatchedTimeRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  // Fetch lessons list initially
  useEffect(() => {
    const fetchLessons = async () => {
      try {
        const res = await fetch("/api/lessons");
        if (res.ok) {
          const data = await res.json();
          setLessons(data);
        }
      } catch (err) {
        console.error("Lỗi tải danh sách bài học:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchLessons();
  }, []);

  // Fetch progress, answers, messages on lesson selection
  useEffect(() => {
    if (!selectedLesson) return;

    const fetchLessonData = async () => {
      try {
        // Fetch progress
        const progRes = await fetch(`/api/student-progress/${studentId}/${selectedLesson.id}`);
        if (progRes.ok) {
          const progData = await progRes.json();
          setProgress(progData);
          maxWatchedTimeRef.current = progData.maxWatchedTime || 0;
        }

        // Fetch answers
        const ansRes = await fetch(`/api/answer-records/${studentId}/${selectedLesson.id}`);
        if (ansRes.ok) {
          const ansData = await ansRes.json();
          setAnswers(ansData);
        }

        // Fetch parent encouragement
        const msgRes = await fetch(`/api/parent/message/${studentId}`);
        if (msgRes.ok) {
          const msgData = await msgRes.json();
          if (msgData.length > 0) {
            // Get latest message
            setParentMessage(msgData[msgData.length - 1].message);
          } else {
            setParentMessage("");
          }
        }
      } catch (err) {
        console.error("Lỗi tải dữ liệu bài học:", err);
      }
    };

    fetchLessonData();
    setCurrentPage(1);
    setAiSummary("");
    setAiChatHistory([]);
    setActiveQuestion(null);
    setQuizAnswerSubmitted(false);
    setQuizFeedbackShow(false);
    setContinuousStudySeconds(0);
    setIdleSeconds(0);
  }, [selectedLesson, studentId]);

  // Load YouTube Player API and instantiate
  useEffect(() => {
    if (!selectedLesson) return;

    // Check if YT script already exists
    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    // Set callback
    const setupPlayer = () => {
      // Extract video ID
      const videoId = extractYoutubeId(selectedLesson.youtubeUrl);
      if (!videoId) return;

      ytPlayerRef.current = new window.YT.Player(ytPlayerContainerId, {
        height: "100%",
        width: "100%",
        videoId: videoId,
        playerVars: {
          controls: 0, // Disable native player controls to prevent forward skip!
          disablekb: 1, // Disable keyboard controls
          modestbranding: 1,
          rel: 0,
          fs: 0, // Disable fullscreen natively so they stay in our styled sandbox
        },
        events: {
          onReady: onPlayerReady,
          onStateChange: onPlayerStateChange,
        },
      });
    };

    if (window.YT && window.YT.Player) {
      setupPlayer();
    } else {
      window.onYouTubeIframeAPIReady = setupPlayer;
    }

    return () => {
      if (ytPlayerRef.current && ytPlayerRef.current.destroy) {
        ytPlayerRef.current.destroy();
      }
      ytPlayerRef.current = null;
    };
  }, [selectedLesson]);

  // Player callbacks
  const onPlayerReady = (event: any) => {
    console.log("YouTube Player is ready");
    // Start polling playback time
    startTrackingInterval();
  };

  const onPlayerStateChange = (event: any) => {
    // 1 = playing, 2 = paused
    if (event.data === 1) {
      setIdleSeconds(0);
    }
  };

  // Tracking loop: runs every 400ms to enforce skip-prevention and trigger quizzes
  const startTrackingInterval = () => {
    if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);

    trackingIntervalRef.current = setInterval(async () => {
      if (!ytPlayerRef.current || typeof ytPlayerRef.current.getCurrentTime !== "function") return;
      
      const playerState = ytPlayerRef.current.getPlayerState();
      const isPlaying = playerState === 1;

      const currentTime = ytPlayerRef.current.getCurrentTime();
      
      // Idle Warning tracker
      if (playerState === 2) { // Paused
        setIdleSeconds(prev => {
          const updated = prev + 0.4;
          if (updated >= 120 && !showIdleWarning) { // 2 minutes idle
            setShowIdleWarning(true);
            return 0;
          }
          return updated;
        });
      } else if (isPlaying) {
        setIdleSeconds(0);
      }

      // Continuous study timer
      if (isPlaying) {
        setContinuousStudySeconds(prev => {
          const updated = prev + 0.4;
          // Check rest break trigger at 20 minutes (1200 seconds)
          if (updated >= 1200 && !showRestBreak) {
            triggerRestBreak();
          }
          return updated;
        });
      }

      // Enforce PDF page sync on video timestamps if defined
      // Let's assume a default sync:
      // Page 1: 0 - 45s, Page 2: 45s - 90s, Page 3: 90s - 150s, Page 4: 150s+
      if (selectedLesson && isPlaying) {
        let targetPage = 1;
        if (currentTime >= 150) targetPage = 4;
        else if (currentTime >= 90) targetPage = 3;
        else if (currentTime >= 45) targetPage = 2;

        if (targetPage !== currentPage && targetPage <= (selectedLesson.pdfPages?.length || 4)) {
          setCurrentPage(targetPage);
        }
      }

      // STAGE STRICTURE 1: SKIP PREVENTION
      // Allow backwards seek, but prevent forward seeking past maxWatchedTime + 3 seconds
      const maxAllowed = maxWatchedTimeRef.current + 3;
      if (currentTime > maxAllowed) {
        // Enforce rewind
        ytPlayerRef.current.pauseVideo();
        ytPlayerRef.current.seekTo(maxWatchedTimeRef.current, true);
        alert("Này bé ơi, hãy xem video từ từ không được tua nhanh nhé! 😉");
        return;
      }

      // Update maxWatchedTime as student watches normally
      if (currentTime > maxWatchedTimeRef.current) {
        maxWatchedTimeRef.current = currentTime;
        // Periodically save progress to backend
        if (Math.round(currentTime) % 10 === 0 && Math.round(currentTime) !== Math.round(lastTimeRef.current)) {
          lastTimeRef.current = currentTime;
          saveStudentProgress(currentTime);
        }
      }

      // STAGE STRICTURE 2: TRIGGER QUIZ QUESTIONS AT TIMESTAMPS
      if (selectedLesson && selectedLesson.questions) {
        // Find if there is an unanswered question at or before the current timestamp
        const pendingQuestion = selectedLesson.questions.find(q => {
          const wasAnswered = answers.some(a => a.questionId === q.id);
          // Trigger when we reach/surpass the timestamp
          return !wasAnswered && currentTime >= q.videoTime;
        });

        if (pendingQuestion) {
          // Pause the video immediately!
          ytPlayerRef.current.pauseVideo();
          // Lock current page to associated PDF page of this question
          setCurrentPage(pendingQuestion.pdfPage);
          // Set active question
          setActiveQuestion(pendingQuestion);
          setSelectedQuizOption(null);
          setQuizAnswerSubmitted(false);
          setQuizFeedbackShow(false);
        }
      }

    }, 400);
  };

  const saveStudentProgress = async (watchedSecs: number) => {
    if (!selectedLesson || !progress) return;
    try {
      // Calculate completed percentage
      // For YouTube, we can query duration, or map completed questions
      const duration = ytPlayerRef.current ? ytPlayerRef.current.getDuration() : 240;
      const watchRatio = duration > 0 ? (watchedSecs / duration) : 0;
      
      const totalQs = selectedLesson.questions?.length || 5;
      const solvedCount = answers.length;
      const quizRatio = solvedCount / totalQs;
      
      const completedPercent = Math.min(100, Math.round(((watchRatio * 0.4) + (quizRatio * 0.6)) * 100));
      const isCompleted = completedPercent >= 95 && solvedCount === totalQs;

      const res = await fetch("/api/student-progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          lessonId: selectedLesson.id,
          maxWatchedTime: Math.round(watchedSecs),
          completedPercent,
          totalStudyTime: 10, // increments 10 seconds of active study
          tabSwitchCount: progress.tabSwitchCount,
          isCompleted
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setProgress(updated);
      }
    } catch (err) {
      console.error("Lỗi cập nhật tiến độ:", err);
    }
  };

  // Tab switching detector (Strict Focus metric)
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden && selectedLesson && progress) {
        // increment count
        const newCount = progress.tabSwitchCount + 1;
        setTabSwitchWarningCount(newCount);
        setShowTabSwitchWarning(true);

        // pause player
        if (ytPlayerRef.current && ytPlayerRef.current.pauseVideo) {
          ytPlayerRef.current.pauseVideo();
        }

        // POST to backend immediately
        try {
          const res = await fetch("/api/student-progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentId,
              lessonId: selectedLesson.id,
              tabSwitchCount: newCount,
            })
          });
          if (res.ok) {
            const updated = await res.json();
            setProgress(updated);
          }
        } catch (err) {
          console.error(err);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [selectedLesson, progress, studentId]);

  // Rest Break Controller
  const triggerRestBreak = () => {
    // Pause video
    if (ytPlayerRef.current && ytPlayerRef.current.pauseVideo) {
      ytPlayerRef.current.pauseVideo();
    }
    setRestBreakSecondsRemaining(180); // 3 mins
    setShowRestBreak(true);

    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = setInterval(() => {
      setRestBreakSecondsRemaining(prev => {
        if (prev <= 1) {
          clearInterval(timerIntervalRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleEndRestBreak = () => {
    setShowRestBreak(false);
    setContinuousStudySeconds(0); // reset clock
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
  };

  // Quiz submission & recording
  const handleQuizSubmit = async () => {
    if (selectedQuizOption === null || !activeQuestion || !selectedLesson) return;

    try {
      const res = await fetch("/api/answer-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          lessonId: selectedLesson.id,
          questionId: activeQuestion.id,
          selectedAnswer: selectedQuizOption
        })
      });

      if (res.ok) {
        const data = await res.json();
        
        // Update answers list
        const updatedAnswers = [...answers.filter(a => a.questionId !== activeQuestion.id), data.record];
        setAnswers(updatedAnswers);

        // Setup local feedback states
        setQuizIsCorrect(data.record.isCorrect);
        setQuizAnswerSubmitted(true);
        setQuizFeedbackShow(true);

        // Unlocked Badge notification simulation
        if (updatedAnswers.filter(a => a.isCorrect).length === (selectedLesson.questions?.length || 5) && data.record.isCorrect) {
          // Claim perfect quiz badge
          setUnlockedBadge("QUIZ_MASTER");
          setTimeout(() => setUnlockedBadge(null), 6000);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuizContinue = () => {
    // Close active question and resume video
    setActiveQuestion(null);
    setQuizFeedbackShow(false);
    setQuizAnswerSubmitted(false);
    setSelectedQuizOption(null);

    // Resume video
    if (ytPlayerRef.current && ytPlayerRef.current.playVideo) {
      ytPlayerRef.current.playVideo();
    }
  };

  // Review Segment Button handler ("Xem lại đoạn vừa học")
  const handleReviewLastSegment = () => {
    if (!ytPlayerRef.current || typeof ytPlayerRef.current.getCurrentTime !== "function") return;
    const currentTime = ytPlayerRef.current.getCurrentTime();
    // Seek back 15 seconds safely
    const targetTime = Math.max(0, currentTime - 15);
    ytPlayerRef.current.seekTo(targetTime, true);
    ytPlayerRef.current.playVideo();
  };

  // AI Summarize current PDF page via proxy endpoint
  const handleAiSummarizePage = async () => {
    if (!selectedLesson) return;
    const page = selectedLesson.pdfPages.find(p => p.pageNumber === currentPage);
    if (!page) return;

    setAiSummaryLoading(true);
    try {
      const res = await fetch("/api/gemini/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: page.title,
          content: stripHtml(page.content)
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiSummary(data.summary);
      } else {
        throw new Error("Lỗi gọi tóm tắt AI");
      }
    } catch (err: any) {
      setAiSummary("Lỗi AI: " + err.message);
    } finally {
      setAiSummaryLoading(false);
    }
  };

  // AI Q&A with the textbook
  const handleAiQaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiChatQuery.trim() || !selectedLesson || aiChatLoading) return;

    const userMsg = aiChatQuery.trim();
    setAiChatQuery("");
    
    const newHistory = [...aiChatHistory, { role: "user" as const, text: userMsg }];
    setAiChatHistory(newHistory);
    setAiChatLoading(true);

    try {
      const res = await fetch("/api/gemini/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: userMsg,
          pdfContent: selectedLesson.pdfContent,
          chatHistory: newHistory.slice(-6) // include last few messages for context
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiChatHistory([...newHistory, { role: "model", text: data.answer }]);
      } else {
        throw new Error("Không thể kết nối Trợ lý AI.");
      }
    } catch (err: any) {
      setAiChatHistory([...newHistory, { role: "model", text: "Hì hì, hệ thống bận một tí rồi. Bé có thể thử hỏi lại nhé! (" + err.message + ")" }]);
    } finally {
      setAiChatLoading(false);
    }
  };

  // Helper helpers
  const extractYoutubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const stripHtml = (html: string) => {
    const tmp = document.createElement("DIV");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  const formatRestTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatVideoTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Check if entire lesson is completed
  const totalQuestions = selectedLesson?.questions?.length || 5;
  const isLessonFinished = answers.length === totalQuestions && progress?.completedPercent === 100;

  // Render search-highlighted content
  const highlightSearchText = (htmlContent: string) => {
    if (!searchKeyword.trim()) return htmlContent;
    const escapedKeyword = searchKeyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
    const regex = new RegExp(`(${escapedKeyword})`, "gi");
    return htmlContent.replace(regex, "<mark class='bg-yellow-200 text-slate-900 rounded px-1 font-bold'>$1</mark>");
  };

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-800 ${customFullscreen ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-900 text-white' : ''}`} id="student-view-root">
      
      {/* 1. LESSON SELECTOR SCREEN */}
      {!selectedLesson ? (
        <div className="max-w-6xl mx-auto p-6 md:p-12 space-y-8" id="lesson-selector-screen">
          <div>
            <h1 className="text-3xl font-black text-slate-800 flex items-center gap-2">
              <Compass className="w-8 h-8 text-sky-600 animate-bounce" />
              Lớp Học Tương Tác Của Em
            </h1>
            <p className="text-slate-500 text-sm mt-1">Chọn một bài học dưới đây để bắt đầu nghiên cứu và khám phá những điều kỳ thú nhé!</p>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-slate-500 font-bold text-sm">Đang tải sách bài học của em...</p>
            </div>
          ) : lessons.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200 p-8">
              <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-700">Chưa có bài học nào được giao</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">Giáo viên chưa đăng tải bài giảng nào. Vui lòng chuyển vai trò sang Giáo viên để tạo bài giảng đầu tiên.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {lessons.map((lesson) => (
                <div 
                  key={lesson.id} 
                  className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100 overflow-hidden flex flex-col justify-between hover:scale-102 hover:shadow-2xl transition duration-300"
                >
                  <div className="p-6 md:p-8 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black bg-sky-50 text-sky-700 px-3 py-1 rounded-full uppercase tracking-wider">{lesson.subject}</span>
                      <span className="text-xs font-black bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full uppercase tracking-wider">{lesson.grade}</span>
                    </div>

                    <div>
                      <h3 className="text-xl font-extrabold text-slate-800 line-clamp-1">{lesson.title}</h3>
                      <p className="text-xs text-slate-500 mt-2 line-clamp-3 leading-relaxed">{lesson.description || "Hãy cùng học bài thật chăm chỉ và rinh thật nhiều huy hiệu quý giá nào!"}</p>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-6 md:p-8 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      {lesson.pdfPages?.length || 1} Trang Sách
                    </span>
                    
                    <button
                      onClick={() => setSelectedLesson(lesson)}
                      className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-sky-100 hover:shadow-xl hover:shadow-sky-200"
                    >
                      Bắt đầu học <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-center pt-8">
            <button
              onClick={onBack}
              className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-8 rounded-2xl text-xs flex items-center gap-2 transition"
            >
              Quay lại Chọn Vai Trò
            </button>
          </div>
        </div>
      ) : (
        
        // 2. ACTIVE STUDY CLASSROOM VIEW
        <div className={`flex flex-col min-h-screen ${customFullscreen ? 'bg-slate-900 text-white p-4' : 'p-4 md:p-6 bg-slate-50/50'}`} id="active-study-classroom">
          
          {/* Header Bar */}
          <header className={`p-4 md:p-5 rounded-3xl mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border ${
            customFullscreen ? 'bg-slate-800/80 border-slate-700 text-white' : 'bg-white border-slate-100 shadow-xl shadow-slate-100/50'
          }`}>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSelectedLesson(null)}
                className={`p-2.5 rounded-xl transition ${customFullscreen ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-slate-100 text-slate-600'}`}
                title="Quay lại danh sách"
              >
                <ArrowRight className="w-5 h-5 rotate-180" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className={`text-lg md:text-xl font-extrabold ${customFullscreen ? 'text-white' : 'text-slate-900'}`}>{selectedLesson.title}</h1>
                  <span className="text-[10px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">{selectedLesson.subject}</span>
                </div>
                
                {parentMessage && (
                  <p className="text-xs text-amber-600 font-bold mt-1 animate-pulse flex items-center gap-1 bg-amber-50 p-1 px-2.5 rounded-lg border border-amber-100">
                    💝 Lời cổ vũ từ bố mẹ: <span className="font-normal text-amber-800">"{parentMessage}"</span>
                  </p>
                )}
              </div>
            </div>

            {/* Progress indicators & Toggles */}
            <div className="flex flex-wrap items-center gap-4 w-full md:w-auto justify-between md:justify-end">
              <div className="flex items-center gap-4 text-xs font-bold">
                {/* Stats */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">Đúng:</span>
                  <span className="text-emerald-500 bg-emerald-50 p-1 px-2 rounded-lg border border-emerald-100">
                    {answers.filter(a => a.isCorrect).length} câu
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">Đã giải:</span>
                  <span className="text-indigo-500 bg-indigo-50 p-1 px-2 rounded-lg border border-indigo-100">
                    {answers.length}/{totalQuestions}
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="flex items-center gap-2 w-full sm:w-48">
                <div className="h-2 bg-slate-100 rounded-full flex-1 overflow-hidden">
                  <div 
                    className="h-full bg-sky-500 transition-all duration-300" 
                    style={{ width: `${progress?.completedPercent || 0}%` }}
                  ></div>
                </div>
                <span className="text-xs font-black text-sky-600">{progress?.completedPercent || 0}%</span>
              </div>

              {/* Focus Toggle & Custom Fullscreen toggle */}
              <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/50">
                <button
                  onClick={() => setFocusMode(!focusMode)}
                  className={`p-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    focusMode ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/50'
                  }`}
                  title="Chế độ tập trung giúp bé tránh xao nhãng"
                >
                  <Zap className="w-3.5 h-3.5" /> {focusMode ? "Tắt Tập trung" : "Bật Tập trung"}
                </button>
                <button
                  onClick={() => setCustomFullscreen(!customFullscreen)}
                  className={`p-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    customFullscreen ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-200/50'
                  }`}
                  title="Xem toàn màn hình học"
                >
                  {customFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </header>

          {/* 3. CORE TWO COLUMN CLASSROOM STUDY GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1" id="two-column-classroom">
            
            {/* COLUMN LEFT (6/12): RICH PDF TEXTBOOK VIEW */}
            <div className={`lg:col-span-6 rounded-3xl p-5 md:p-6 border flex flex-col justify-between min-h-[580px] ${
              customFullscreen ? 'bg-slate-800/60 border-slate-700 text-white' : 'bg-white border-slate-100 shadow-xl shadow-slate-100/40'
            }`}>
              
              {/* PDF Header Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-150">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-sky-500" />
                  <span className="text-sm font-black uppercase tracking-wider">Sách Học Điện Tử</span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Zoom Controls */}
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                    <button onClick={() => setPdfZoom(Math.max(50, pdfZoom - 10))} className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-white transition">
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-bold text-slate-500 px-1 font-mono">{pdfZoom}%</span>
                    <button onClick={() => setPdfZoom(Math.min(150, pdfZoom + 10))} className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-white transition">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Highlight core words toggle */}
                  <button 
                    onClick={() => setHighlightConcepts(!highlightConcepts)}
                    className={`p-1.5 text-xs font-bold rounded-lg border transition ${
                      highlightConcepts ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-slate-100 text-slate-600 border-transparent"
                    }`}
                  >
                    Bút dạ quang
                  </button>
                </div>
              </div>

              {/* Text Search Bar */}
              <div className="mt-3 flex items-center gap-2 bg-slate-100/50 p-2 rounded-xl border border-slate-200/40">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Tìm kiếm từ khóa trong trang sách..."
                  className="w-full text-xs bg-transparent focus:outline-none placeholder-slate-400"
                />
                {searchKeyword && (
                  <button onClick={() => setSearchKeyword("")} className="text-xs text-slate-400 hover:text-slate-600">Xóa</button>
                )}
              </div>

              {/* Textbook Pages Scroll */}
              <div className="flex-1 py-6 overflow-y-auto max-h-[420px] scrollbar-thin">
                {selectedLesson.pdfPages && selectedLesson.pdfPages[currentPage - 1] ? (
                  <div 
                    className="space-y-4 font-sans leading-relaxed text-sm md:text-base select-text" 
                    style={{ fontSize: `${pdfZoom}%` }}
                  >
                    <h2 className="text-xl font-extrabold text-sky-600 tracking-tight border-b border-sky-100 pb-2">
                      {selectedLesson.pdfPages[currentPage - 1].title}
                    </h2>
                    
                    {/* Content area */}
                    <div 
                      className={`text-slate-700 break-words ${customFullscreen ? 'text-slate-200' : ''}`}
                      dangerouslySetInnerHTML={{
                        __html: highlightSearchText(
                          highlightConcepts && selectedLesson.pdfPages[currentPage - 1].keyConcepts
                            ? selectedLesson.pdfPages[currentPage - 1].keyConcepts.reduce(
                                (acc: string, curr: string) => acc.replace(new RegExp(`(${curr})`, "gi"), "<span class='bg-amber-100 text-amber-900 border-b-2 border-amber-400 px-1 font-semibold'>$1</span>"),
                                selectedLesson.pdfPages[currentPage - 1].content
                              )
                            : selectedLesson.pdfPages[currentPage - 1].content
                        )
                      }}
                    />

                    {/* Pre-cached or AI-generated Summary display */}
                    {(selectedLesson.pdfPages[currentPage - 1].summary || aiSummary) && (
                      <div className="bg-sky-50/50 border border-sky-100 p-4 rounded-2xl text-xs space-y-1.5 mt-4">
                        <p className="font-extrabold text-sky-800 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-sky-500 animate-pulse" />
                          Tóm tắt bài học:
                        </p>
                        <p className="text-slate-600 leading-relaxed italic">
                          "{aiSummary || selectedLesson.pdfPages[currentPage - 1].summary}"
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-slate-400 italic py-10">Lỗi tải trang tài liệu.</div>
                )}
              </div>

              {/* PDF Footer Controls (Next / Prev Page & Note sidebars) */}
              <div className="pt-4 border-t border-slate-150 space-y-3">
                <div className="flex items-center justify-between">
                  {/* Prev button */}
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 disabled:opacity-30 p-2 px-3 hover:bg-slate-100 rounded-xl transition"
                  >
                    ← Trang trước
                  </button>

                  <span className="text-xs font-extrabold text-slate-500">
                    Trang {currentPage} / {selectedLesson.pdfPages?.length || 4}
                  </span>

                  {/* Next button */}
                  <button
                    disabled={currentPage >= (selectedLesson.pdfPages?.length || 4)}
                    onClick={() => setCurrentPage(prev => Math.min(selectedLesson.pdfPages.length, prev + 1))}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 disabled:opacity-30 p-2 px-3 hover:bg-slate-100 rounded-xl transition"
                  >
                    Trang tiếp →
                  </button>
                </div>

                {/* PDF Extra utilities (AI Summarize button, Notes textarea toggle, Chat with AI toggle) */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    onClick={handleAiSummarizePage}
                    disabled={aiSummaryLoading}
                    className="bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${aiSummaryLoading ? 'animate-spin' : ''}`} />
                    AI tóm tắt trang này
                  </button>

                  <button
                    onClick={() => setShowAiChat(!showAiChat)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border ${
                      showAiChat 
                        ? 'bg-purple-600 border-purple-700 text-white' 
                        : 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Hỏi đáp AI về bài học
                  </button>
                </div>

                {/* Rich AI Q&A Chat widget inline */}
                {showAiChat && (
                  <div className="bg-purple-50/50 rounded-2xl p-4 border border-purple-100 space-y-3 mt-2">
                    <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                      <span className="text-xs font-black text-purple-800 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                        Trò Chuyện Cùng Trợ Lý AI
                      </span>
                      <button onClick={() => setShowAiChat(false)} className="text-[10px] text-purple-600 hover:text-purple-800 font-bold">Ẩn</button>
                    </div>

                    {/* Chat log */}
                    <div className="space-y-2.5 max-h-[160px] overflow-y-auto text-xs p-1">
                      {aiChatHistory.length === 0 ? (
                        <p className="text-purple-500 italic text-center py-2">Bé có điều gì thắc mắc trong trang sách này không? Hãy đặt câu hỏi để tớ giải đáp nhé! 🧸</p>
                      ) : (
                        aiChatHistory.map((chat, idx) => (
                          <div key={idx} className={`flex ${chat.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`p-2.5 rounded-xl max-w-[85%] leading-relaxed ${
                              chat.role === 'user' 
                                ? 'bg-purple-600 text-white rounded-tr-none' 
                                : 'bg-white border border-purple-100 text-purple-950 rounded-tl-none shadow-xs'
                            }`}>
                              {chat.text}
                            </div>
                          </div>
                        ))
                      )}
                      {aiChatLoading && (
                        <div className="flex justify-start">
                          <div className="p-2.5 bg-white border border-purple-100 text-purple-400 rounded-xl rounded-tl-none italic flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-ping"></span>
                            Đang suy nghĩ câu trả lời...
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Send input */}
                    <form onSubmit={handleAiQaSubmit} className="flex gap-2 border-t border-purple-100 pt-2">
                      <input
                        type="text"
                        value={aiChatQuery}
                        onChange={(e) => setAiChatQuery(e.target.value)}
                        placeholder="Hỏi AI: 'Sự bốc hơi là gì?'..."
                        className="w-full text-xs p-2 rounded-xl border border-purple-200 outline-none bg-white"
                        required
                      />
                      <button type="submit" disabled={aiChatLoading} className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-xl">
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </div>

            </div>

            {/* COLUMN RIGHT (6/12): YOUTUBE PLAYER WITH STRICT CONTROL */}
            <div className="lg:col-span-6 space-y-6">
              
              {/* Player card */}
              <div className={`rounded-3xl overflow-hidden border flex flex-col justify-between ${
                customFullscreen ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-100 shadow-xl shadow-slate-100/40'
              }`}>
                {/* Visual Video Container */}
                <div className="aspect-video w-full bg-black relative" id="video-wrapper">
                  <div id={ytPlayerContainerId} className="w-full h-full"></div>

                  {/* Strictly Controlled Quiz Overlay Cover */}
                  {activeQuestion && (
                    <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center text-white z-20">
                      
                      {/* Feedback overlays */}
                      {quizFeedbackShow ? (
                        <div className="space-y-4 max-w-md">
                          {quizIsCorrect ? (
                            <div className="space-y-2">
                              <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center mx-auto text-white animate-bounce">
                                <Check className="w-7 h-7" />
                              </div>
                              <h3 className="text-xl font-extrabold text-emerald-400">Đáp án chính xác! Bé giỏi quá! 🎉</h3>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="w-12 h-12 bg-rose-500 rounded-full flex items-center justify-center mx-auto text-white animate-pulse">
                                <X className="w-7 h-7" />
                              </div>
                              <h3 className="text-xl font-extrabold text-rose-400">Chưa chính xác rồi bé ơi! 🥺</h3>
                            </div>
                          )}

                          <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl text-xs space-y-1 text-left leading-relaxed">
                            <p className="font-extrabold text-slate-300">Gợi ý kiến thức:</p>
                            <p className="text-slate-400 italic">"{activeQuestion.explanation}"</p>
                            
                            {!quizIsCorrect && (
                              <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] space-y-1.5 font-bold text-sky-400">
                                <p className="flex items-center gap-1">📖 Bé hãy đọc kỹ lại: <span className="text-white bg-slate-800 p-0.5 px-2 rounded">Trang {activeQuestion.pdfPage}</span></p>
                                <p className="flex items-center gap-1">🎥 Xem lại đoạn video: <span className="text-white bg-slate-800 p-0.5 px-2 rounded">Mốc {formatVideoTime(activeQuestion.videoTime)}</span></p>
                              </div>
                            )}
                          </div>

                          <button
                            onClick={handleQuizContinue}
                            className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-8 rounded-xl text-xs transition"
                          >
                            Tiếp tục bài giảng
                          </button>
                        </div>
                      ) : (
                        
                        // Active Quiz form options
                        <div className="space-y-4 w-full max-w-lg text-left">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] bg-sky-500 text-white font-black px-2.5 py-1 rounded-full uppercase tracking-wider">Đến mốc kiểm tra</span>
                            <span className="text-[10px] bg-slate-800 text-slate-300 font-bold px-2 py-1 rounded-full">Độ khó: {activeQuestion.difficulty}</span>
                          </div>

                          <h3 className="text-base md:text-lg font-black leading-snug">
                            {activeQuestion.questionText}
                          </h3>

                          <div className="space-y-2 pt-2">
                            {activeQuestion.options.map((option, idx) => (
                              <button
                                key={idx}
                                onClick={() => setSelectedQuizOption(idx)}
                                className={`w-full text-xs text-left p-3.5 rounded-xl border font-bold transition flex items-center justify-between gap-3 ${
                                  selectedQuizOption === idx 
                                    ? 'bg-sky-600 border-sky-500 text-white' 
                                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800/50'
                                }`}
                              >
                                <span>{String.fromCharCode(65 + idx)}. {option}</span>
                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${selectedQuizOption === idx ? 'border-white bg-white text-sky-600' : 'border-slate-600'}`}>
                                  {selectedQuizOption === idx && <Check className="w-3 h-3" />}
                                </div>
                              </button>
                            ))}
                          </div>

                          <div className="pt-3 flex justify-end">
                            <button
                              disabled={selectedQuizOption === null}
                              onClick={handleQuizSubmit}
                              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 text-white font-black py-3 px-8 rounded-xl text-xs transition flex items-center gap-1.5"
                            >
                              Nộp Câu Trả Lời <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Player Controller Area */}
                <div className="p-4 md:p-5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleReviewLastSegment}
                      className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold py-2 px-3.5 rounded-xl text-xs flex items-center gap-1 transition shadow-xs"
                      title="Quay lùi video lại 15 giây để ôn lại"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Xem lại đoạn vừa học
                    </button>
                  </div>

                  <span className="text-[11px] font-bold text-slate-400">
                    * Bé chỉ được phép tua ngược để xem lại bài, không được tua nhanh đâu nhé!
                  </span>
                </div>
              </div>

              {/* 4. CHẶNG HỌC MAP & BADGES IN FOCUS */}
              <div className={`p-5 md:p-6 rounded-3xl border ${
                customFullscreen ? 'bg-slate-800/60 border-slate-700 text-white' : 'bg-white border-slate-100 shadow-xl shadow-slate-100/40'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-slate-150">
                  <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-indigo-500 animate-spin" /> Bản đồ chặng học của em
                  </h3>
                  
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                    Đã hoàn thành {answers.length}/{totalQuestions} câu trắc nghiệm
                  </span>
                </div>

                <div className="pt-4 grid grid-cols-3 gap-2 relative">
                  {/* Visual Connector Line */}
                  <div className="absolute top-8 left-[16.66%] right-[16.66%] h-1 bg-slate-200">
                    <div 
                      className="h-full bg-indigo-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, (answers.length / totalQuestions) * 100)}%` }}
                    ></div>
                  </div>

                  {/* Step 1 */}
                  <div className="text-center space-y-1.5 z-10">
                    <div className={`w-9 h-9 rounded-full mx-auto flex items-center justify-center font-bold text-sm border transition ${
                      answers.length >= 1 ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-white border-slate-300 text-slate-400'
                    }`}>
                      1
                    </div>
                    <p className="text-[10px] font-bold text-slate-500">Khởi động tìm hiểu</p>
                  </div>

                  {/* Step 2 */}
                  <div className="text-center space-y-1.5 z-10">
                    <div className={`w-9 h-9 rounded-full mx-auto flex items-center justify-center font-bold text-sm border transition ${
                      answers.length >= Math.ceil(totalQuestions / 2) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-white border-slate-300 text-slate-400'
                    }`}>
                      2
                    </div>
                    <p className="text-[10px] font-bold text-slate-500">Đọc sách thấu hiểu</p>
                  </div>

                  {/* Step 3 */}
                  <div className="text-center space-y-1.5 z-10">
                    <div className={`w-9 h-9 rounded-full mx-auto flex items-center justify-center font-bold text-sm border transition ${
                      answers.length === totalQuestions ? 'bg-indigo-600 border-indigo-500 text-white animate-pulse' : 'bg-white border-slate-300 text-slate-400'
                    }`}>
                      ★
                    </div>
                    <p className="text-[10px] font-bold text-slate-500">Chinh phục đỉnh cao</p>
                  </div>
                </div>
              </div>

            </div>

          </div>

          {/* 5. STUDY END SUMMARY RESULT BENTO CONTAINER */}
          {isLessonFinished && (
            <div className="fixed inset-0 z-50 bg-slate-900/90 flex items-center justify-center p-4 overflow-y-auto" id="lesson-finished-summary">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-3xl p-6 md:p-10 max-w-2xl w-full border border-slate-150 text-center space-y-6 text-slate-800"
              >
                {/* Header crown */}
                <div className="space-y-2">
                  <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-500 animate-bounce">
                    <Award className="w-12 h-12" />
                  </div>
                  <h2 className="text-3xl font-extrabold text-slate-800">Cực Kỳ Xuất Sắc! 🎉</h2>
                  <p className="text-sm text-slate-500">Bé đã hoàn hảo chinh phục toàn bộ bài học và các câu đố trắc nghiệm rồi!</p>
                </div>

                {/* Scorecards */}
                <div className="grid grid-cols-3 gap-4 py-2 border-y border-slate-100">
                  <div className="p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tỉ lệ đúng</p>
                    <p className="text-2xl font-black text-sky-600 mt-1">
                      {Math.round((answers.filter(a => a.isCorrect).length / totalQuestions) * 100)}%
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Đúng / Tổng</p>
                    <p className="text-2xl font-black text-emerald-600 mt-1">
                      {answers.filter(a => a.isCorrect).length}/{totalQuestions}
                    </p>
                  </div>
                  <div className="p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Huy hiệu</p>
                    <p className="text-sm font-bold text-indigo-600 mt-2 flex items-center justify-center gap-1">
                      <Star className="w-4 h-4 fill-amber-400 stroke-amber-400" /> Nhà KH Nhí
                    </p>
                  </div>
                </div>

                {/* Wrong review concepts */}
                {answers.some(a => !a.isCorrect) && (
                  <div className="text-left bg-rose-50 border border-rose-100 p-4 rounded-2xl space-y-3">
                    <p className="text-xs font-black text-rose-800 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4 text-rose-600" />
                      Gợi ý phần bé cần đọc kỹ lại một chút:
                    </p>
                    <div className="space-y-2 text-xs text-slate-600">
                      {answers.filter(a => !a.isCorrect).map((record, index) => {
                        const question = selectedLesson.questions?.find(q => q.id === record.questionId);
                        return question ? (
                          <div key={index} className="bg-white p-2.5 rounded-xl border border-rose-100/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-medium">
                            <span>"{question.questionText}"</span>
                            <div className="flex gap-2 text-[10px] font-bold shrink-0">
                              <span className="bg-sky-50 text-sky-700 px-2 py-0.5 rounded">📖 Trang {question.pdfPage}</span>
                              <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">🎥 Mốc {formatVideoTime(question.videoTime)}</span>
                            </div>
                          </div>
                        ) : null;
                      })}
                    </div>
                  </div>
                )}

                {/* Controls */}
                <div className="flex items-center justify-center gap-4 pt-2">
                  <button
                    onClick={async () => {
                      // Reset Answers and Reload Progress
                      setAnswers([]);
                      setProgress(null);
                      maxWatchedTimeRef.current = 0;
                      if (ytPlayerRef.current && ytPlayerRef.current.seekTo) {
                        ytPlayerRef.current.seekTo(0);
                        ytPlayerRef.current.playVideo();
                      }
                      setSelectedLesson(null);
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3.5 px-8 rounded-xl text-xs transition flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" /> Quay lại lớp học
                  </button>

                  <button
                    onClick={() => setSelectedLesson(null)}
                    className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3.5 px-8 rounded-xl text-xs transition"
                  >
                    Hoàn thành & Quay lại
                  </button>
                </div>
              </motion.div>
            </div>
          )}

          {/* 6. MODALS OVERLAYS (Tab Switching Warns & Idle warnings & Rest Breaks) */}
          <AnimatePresence>
            {/* Tab switch warning overlay */}
            {showTabSwitchWarning && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4 text-center text-white"
              >
                <div className="space-y-6 max-w-md">
                  <div className="w-16 h-16 bg-rose-500 rounded-full flex items-center justify-center mx-auto text-white animate-pulse">
                    <ShieldAlert className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-black text-rose-400">Học tập trung bé ơi! 😉</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Bé đã rời trang học để chuyển tab <span className="text-rose-400 font-extrabold text-lg">{tabSwitchWarningCount} lần</span> rồi đấy nhé!
                    <br />
                    Mỗi lần chuyển tab đều được hệ thống ghi nhận gửi cho thầy cô giáo và phụ huynh theo dõi. Hãy kiên nhẫn tích lũy kiến thức nhé bé ngoan!
                  </p>
                  <button
                    onClick={() => {
                      setShowTabSwitchWarning(false);
                      if (ytPlayerRef.current && ytPlayerRef.current.playVideo) {
                        ytPlayerRef.current.playVideo();
                      }
                    }}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-3.5 px-8 rounded-xl text-xs transition shadow-lg shadow-rose-900/30"
                  >
                    Em hứa sẽ tập trung học tiếp
                  </button>
                </div>
              </motion.div>
            )}

            {/* Rest break overlay */}
            {showRestBreak && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4 text-center text-white"
              >
                <div className="space-y-6 max-w-md">
                  <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center mx-auto text-white animate-bounce">
                    <Clock className="w-9 h-9" />
                  </div>
                  <h3 className="text-2xl font-black text-emerald-400">Đã đến lúc nghỉ giải lao! 🧘‍♀️</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Bé đã học tập cực kỳ chăm chỉ suốt 20 phút qua. Hãy nhắm mắt thư giãn, đứng dậy vươn vai và uống một cốc nước mát nhé!
                  </p>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 max-w-xs mx-auto">
                    <p className="text-xs text-slate-500 uppercase font-black">Thời gian giải lao còn lại</p>
                    <p className="text-3xl font-mono font-black mt-1 text-emerald-400 animate-pulse">{formatRestTime(restBreakSecondsRemaining)}</p>
                  </div>

                  <div className="pt-2 flex justify-center gap-3">
                    <button
                      disabled={restBreakSecondsRemaining > 0}
                      onClick={handleEndRestBreak}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 text-white font-bold py-3.5 px-8 rounded-xl text-xs transition flex items-center gap-2"
                    >
                      <Play className="w-4 h-4" /> Quay lại học tiếp
                    </button>
                    
                    {restBreakSecondsRemaining > 0 && (
                      <button
                        onClick={handleEndRestBreak}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold py-3.5 px-4 rounded-xl text-xs transition"
                      >
                        Bỏ qua nghỉ ngơi (Chăm học quá!)
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Idle Warning bubble overlay */}
            {showIdleWarning && (
              <motion.div 
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="fixed bottom-6 right-6 z-40 bg-amber-500 text-white p-5 rounded-2xl max-w-sm shadow-2xl flex items-start gap-3 border border-amber-400"
              >
                <div className="p-1 bg-white/20 rounded-lg text-white">
                  <AlertCircle className="w-5 h-5 animate-bounce" />
                </div>
                <div className="space-y-1.5 flex-1 text-left">
                  <p className="text-xs font-black">Này bé ơi, chúng mình tiếp tục học nhé! 🧸</p>
                  <p className="text-[11px] text-amber-100">Bé đã tạm dừng video hơi lâu rồi đấy. Hãy tập trung học tiếp để tích lũy thêm kiến thức nha!</p>
                  <button 
                    onClick={() => {
                      setShowIdleWarning(false);
                      if (ytPlayerRef.current && ytPlayerRef.current.playVideo) {
                        ytPlayerRef.current.playVideo();
                      }
                    }} 
                    className="bg-white text-amber-950 font-bold px-3 py-1.5 rounded-lg text-[10px] transition mt-1.5 hover:bg-amber-100"
                  >
                    Bấm tiếp tục học
                  </button>
                </div>
                <button onClick={() => setShowIdleWarning(false)} className="text-xs text-amber-100 hover:text-white font-bold">×</button>
              </motion.div>
            )}

            {/* Badge unlocked visual banner */}
            {unlockedBadge && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8, y: -50 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, y: -50 }}
                className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-500 to-yellow-500 text-white p-5 px-8 rounded-2xl shadow-2xl flex items-center gap-4 border border-amber-400"
              >
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-white text-2xl animate-spin">
                  ★
                </div>
                <div className="text-left space-y-0.5">
                  <p className="text-xs font-black tracking-widest uppercase text-yellow-100">Đã Nhận Huy Hiệu Quý Giá</p>
                  <h4 className="text-lg font-black">Siêu Sao Trắc Nghiệm 🌟</h4>
                  <p className="text-[11px] text-white/90">Hoàn thành đúng liên tiếp toàn bộ các câu hỏi trắc nghiệm của bài!</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      )}
    </div>
  );
}
