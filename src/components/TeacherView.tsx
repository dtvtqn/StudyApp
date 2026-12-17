import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Plus, Trash2, GraduationCap, Video, FileText, BarChart3, Users, Clock, AlertCircle, CheckCircle2, ChevronRight, RefreshCw, ArrowLeft, Sparkles, Wand2, Download, Printer } from "lucide-react";

interface TeacherViewProps {
  onBack: () => void;
}

interface QuestionInput {
  questionText: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty: 'Dễ' | 'Trung bình' | 'Khó';
  videoTime: number; // seconds
  pdfPage: number;
}

interface StudentStat {
  id: string;
  name: string;
  email: string;
  age: number;
  grade: string;
  parentName: string;
  accuracy: number;
  correctCount: number;
  totalAnswered: number;
  totalTimeSpent: number;
  totalTabSwitches: number;
  lessonCompletionCount: number;
  weakConcepts: {
    lessonTitle: string;
    questionText: string;
    difficulty: string;
    pdfPage: number;
    videoTime: number;
    explanation: string;
  }[];
}

interface Lesson {
  id: string;
  title: string;
  subject: string;
  grade: string;
  description: string;
  createdAt: string;
  pdfPages: any[];
}

export default function TeacherView({ onBack }: TeacherViewProps) {
  const [activeTab, setActiveTab] = useState<"lessons" | "create" | "stats">("lessons");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [students, setStudents] = useState<StudentStat[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Form states for new lesson
  const [title, setTitle] = useState<string>("");
  const [subject, setSubject] = useState<string>("Khoa học");
  const [grade, setGrade] = useState<string>("Lớp 4");
  const [description, setDescription] = useState<string>("");
  const [youtubeUrl, setYoutubeUrl] = useState<string>("");
  const [pdfContent, setPdfContent] = useState<string>("");
  const [questions, setQuestions] = useState<QuestionInput[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);

  // Form states for manual question builder
  const [tempQText, setTempQText] = useState<string>("");
  const [tempOptions, setTempOptions] = useState<string[]>(["", "", "", ""]);
  const [tempCorrect, setTempCorrect] = useState<number>(0);
  const [tempExpl, setTempExpl] = useState<string>("");
  const [tempDiff, setTempDiff] = useState<'Dễ' | 'Trung bình' | 'Khó'>("Trung bình");
  const [tempVTime, setTempVTime] = useState<number>(30);
  const [tempPage, setTempPage] = useState<number>(1);

  const fetchLessonsAndStats = async () => {
    setLoading(true);
    try {
      const lessonsRes = await fetch("/api/lessons");
      const studentsRes = await fetch("/api/students");
      
      if (!lessonsRes.ok || !studentsRes.ok) {
        throw new Error("Lỗi tải thông tin giáo viên");
      }
      
      const lessonsData = await lessonsRes.json();
      const studentsData = await studentsRes.json();
      
      setLessons(lessonsData);
      setStudents(studentsData);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLessonsAndStats();
  }, []);

  // AI Quiz generation using server-side Gemini API
  const handleAiGenerateQuestions = async () => {
    if (!pdfContent.trim()) {
      alert("Hãy nhập nội dung văn bản PDF của bài học để AI đọc trước nhé!");
      return;
    }
    setAiGenerating(true);
    try {
      const res = await fetch("/api/gemini/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          pdfContent: pdfContent.trim()
        })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Không thể tạo câu hỏi tự động");
      }

      const data = await res.json();
      if (data.questions && Array.isArray(data.questions)) {
        // Append AI questions
        const aiQuestions: QuestionInput[] = data.questions.map((q: any) => ({
          questionText: q.questionText,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          difficulty: q.difficulty,
          videoTime: q.videoTime,
          pdfPage: q.pdfPage
        }));
        setQuestions([...questions, ...aiQuestions]);
        alert(`Thành công! AI đã tạo và thêm ${aiQuestions.length} câu hỏi trắc nghiệm chất lượng cao vào danh sách.`);
      } else {
        alert("Lỗi: Không nhận được danh sách câu hỏi phù hợp từ AI.");
      }
    } catch (err: any) {
      alert("Lỗi AI: " + err.message);
    } finally {
      setAiGenerating(false);
    }
  };

  // Add a manual question
  const handleAddManualQuestion = () => {
    if (!tempQText.trim()) {
      alert("Nội dung câu hỏi không được để trống!");
      return;
    }
    if (tempOptions.some(opt => !opt.trim())) {
      alert("Vui lòng điền đầy đủ cả 4 lựa chọn đáp án A, B, C, D!");
      return;
    }

    const newQ: QuestionInput = {
      questionText: tempQText.trim(),
      options: tempOptions.map(o => o.trim()),
      correctAnswer: tempCorrect,
      explanation: tempExpl.trim() || "Không có giải thích.",
      difficulty: tempDiff,
      videoTime: Number(tempVTime) || 10,
      pdfPage: Number(tempPage) || 1
    };

    setQuestions([...questions, newQ]);
    
    // Reset manual form
    setTempQText("");
    setTempOptions(["", "", "", ""]);
    setTempCorrect(0);
    setTempExpl("");
    setTempDiff("Trung bình");
    setTempVTime(30);
    setTempPage(1);
  };

  // Remove question from checklist
  const handleRemoveQuestion = (idx: number) => {
    const updated = [...questions];
    updated.splice(idx, 1);
    setQuestions(updated);
  };

  // Delete Lesson
  const handleDeleteLesson = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bài học này không? Tất cả câu hỏi và tiến độ liên quan sẽ bị xóa sạch.")) {
      return;
    }

    try {
      const res = await fetch(`/api/lessons/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Lỗi khi xóa bài học");
      
      alert("Xóa thành công!");
      fetchLessonsAndStats();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Submit complete lesson
  const handleSubmitLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !youtubeUrl.trim()) {
      alert("Tiêu đề và đường dẫn video YouTube là bắt buộc!");
      return;
    }
    if (questions.length === 0) {
      alert("Hãy tạo ít nhất 1 câu hỏi trắc nghiệm cho bài học này nhé!");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          subject,
          grade,
          description: description.trim(),
          pdfContent: pdfContent.trim(),
          youtubeUrl: youtubeUrl.trim(),
          createdBy: "teacher-1",
          questions
        })
      });

      if (!res.ok) throw new Error("Gửi dữ liệu bài học lỗi");
      
      alert("Đã lưu và giao bài học mới cho học sinh thành công! 🎉");
      
      // Reset form fields
      setTitle("");
      setDescription("");
      setYoutubeUrl("");
      setPdfContent("");
      setQuestions([]);
      
      // Swap back
      setActiveTab("lessons");
      fetchLessonsAndStats();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (secs: number) => {
    if (!secs) return "0p";
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins} phút`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}g ${remMins}p`;
  };

  // Export report to print/mock download
  const handleExportCSV = (student: StudentStat) => {
    const headers = "Tên Học Sinh,Lớp,Tỉ Lệ Đúng %,Tổng Thời Gian (Giây),Số Lần Chuyển Tab,Bài Đã Hoàn Thành\n";
    const row = `"${student.name}","${student.grade}",${student.accuracy},${student.totalTimeSpent},${student.totalTabSwitches},${student.lessonCompletionCount}\n`;
    const blob = new Blob([headers + row], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bao_cao_${student.name.toLowerCase().replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800" id="teacher-view-root">
      {/* Top Header */}
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-slate-100 rounded-full text-slate-600 transition"
            title="Quay lại"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <span className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg"><GraduationCap className="w-5 h-5" /></span>
              Không Gian Sư Phạm Giáo Viên
            </h1>
            <p className="text-xs text-slate-500">Soạn bài giảng trực quan, phân tích học tập và chấm bài thông minh</p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="bg-slate-100 p-1 rounded-xl flex gap-1 border border-slate-200 self-start sm:self-center">
          <button
            onClick={() => setActiveTab("lessons")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "lessons" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
            }`}
          >
            <Video className="w-3.5 h-3.5" /> Bài Giảng ({lessons.length})
          </button>
          <button
            onClick={() => setActiveTab("create")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "create" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Soạn Bài Mới
          </button>
          <button
            onClick={() => setActiveTab("stats")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "stats" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Thống Kê Học Sinh
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-500 font-medium">Đang chuẩn bị học liệu sư phạm...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-lg mx-auto">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-red-800 mb-1">Xảy ra lỗi kết nối</h3>
            <p className="text-sm text-red-600 mb-4">{error}</p>
            <button onClick={fetchLessonsAndStats} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition">
              Tải lại
            </button>
          </div>
        ) : (
          <div>
            
            {/* TAB 1: LESSONS LIST */}
            {activeTab === "lessons" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-black text-slate-800">Sách Bài Giảng Hiện Có</h2>
                    <p className="text-xs text-slate-500">Danh sách các bài học hiện tại đang giao và hỗ trợ học tập.</p>
                  </div>
                  <button
                    onClick={() => setActiveTab("create")}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-100 transition"
                  >
                    <Plus className="w-4 h-4" /> Thêm bài giảng
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden hover:shadow-md transition duration-200 flex flex-col justify-between"
                    >
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold bg-sky-50 text-sky-700 px-2.5 py-1 rounded-full">
                            {lesson.subject}
                          </span>
                          <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full">
                            {lesson.grade}
                          </span>
                        </div>
                        
                        <div>
                          <h3 className="text-lg font-extrabold text-slate-800 line-clamp-1">{lesson.title}</h3>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {lesson.description || "Không có mô tả dài."}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-2 text-xs text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Tạo lúc: {new Date(lesson.createdAt).toLocaleDateString("vi-VN")}</span>
                        </div>
                      </div>

                      <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-slate-500">
                          Số trang sách: <strong className="text-slate-800">{lesson.pdfPages?.length || 1} trang</strong>
                        </span>
                        
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDeleteLesson(lesson.id)}
                            className="p-2 hover:bg-rose-50 text-rose-600 rounded-xl transition"
                            title="Xóa bài học"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: CREATE NEW LESSON */}
            {activeTab === "create" && (
              <form onSubmit={handleSubmitLesson} className="space-y-8 bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm max-w-4xl mx-auto">
                <div>
                  <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-amber-500 animate-pulse" />
                    Thiết Kế Bài Giảng Tương Tác
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Nhập học liệu bài giảng, liên kết video YouTube và dán nội dung văn bản để kích hoạt Trợ lý AI tạo câu hỏi thông minh.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Title */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Tên Bài Học *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ví dụ: Vòng tuần hoàn của nước, Hệ Mặt Trời..."
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                      required
                    />
                  </div>

                  {/* Subject and Grade */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Môn Học *</label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                      >
                        <option value="Khoa học">Khoa học</option>
                        <option value="Địa lý">Địa lý</option>
                        <option value="Lịch sử">Lịch sử</option>
                        <option value="Toán học">Toán học</option>
                        <option value="Tiếng Việt">Tiếng Việt</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Khối Lớp *</label>
                      <select
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                      >
                        <option value="Lớp 3">Lớp 3</option>
                        <option value="Lớp 4">Lớp 4</option>
                        <option value="Lớp 5">Lớp 5</option>
                      </select>
                    </div>
                  </div>

                  {/* YouTube URL */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Đường Link Video YouTube *</label>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                      required
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Mô Tả Ngắn Bài Giảng</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Giới thiệu sơ qua nội dung cốt lõi của bài học."
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                </div>

                {/* PDF Text Content Paste */}
                <div className="space-y-3 p-5 bg-slate-50 rounded-2xl border border-slate-150">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-800">Văn Bản Sách Học (Thay thế tài liệu PDF)</h4>
                      <p className="text-[11px] text-slate-500">Dán nội dung tài liệu để làm tư liệu đọc và kích hoạt Trợ lý AI.</p>
                    </div>
                    
                    <button
                      type="button"
                      disabled={!pdfContent.trim() || aiGenerating}
                      onClick={handleAiGenerateQuestions}
                      className="bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white font-bold py-2 px-3.5 rounded-lg text-xs flex items-center gap-1.5 transition shadow-sm"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      {aiGenerating ? "Đang tạo trắc nghiệm..." : "Tự động tạo câu hỏi bằng AI"}
                    </button>
                  </div>

                  <textarea
                    rows={6}
                    value={pdfContent}
                    onChange={(e) => setPdfContent(e.target.value)}
                    placeholder="Dán văn bản sách giáo khoa vào đây. AI sẽ phân tích văn bản này để tự soạn 3 câu hỏi trắc nghiệm rải đều theo các mốc giây video và các trang tài liệu cho bé học."
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white font-sans"
                  ></textarea>
                </div>

                {/* Question Section */}
                <div className="space-y-6 pt-4 border-t border-slate-100">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-800">Bộ Câu Hỏi Trắc Nghiệm ({questions.length})</h3>
                    <p className="text-xs text-slate-500">Mỗi câu hỏi sẽ tự động làm dừng video tại mốc thời gian chỉ định để học sinh trả lời mới được học tiếp.</p>
                  </div>

                  {/* Manual Question Form */}
                  <div className="p-5 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">Thêm câu hỏi thủ công</h4>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Nội dung câu hỏi</label>
                        <input
                          type="text"
                          value={tempQText}
                          onChange={(e) => setTempQText(e.target.value)}
                          placeholder="Nhập câu hỏi... (Ví dụ: Sự ngưng tụ là gì?)"
                          className="w-full text-xs p-2.5 rounded-lg border border-slate-200 outline-none bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Mức độ khó</label>
                        <select
                          value={tempDiff}
                          onChange={(e: any) => setTempDiff(e.target.value)}
                          className="w-full text-xs p-2.5 rounded-lg border border-slate-200 outline-none bg-white"
                        >
                          <option value="Dễ">Dễ</option>
                          <option value="Trung bình">Trung bình</option>
                          <option value="Khó">Khó</option>
                        </select>
                      </div>
                    </div>

                    {/* Options */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {tempOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="text-xs font-black text-slate-400">{String.fromCharCode(65 + idx)}.</span>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const updated = [...tempOptions];
                              updated[idx] = e.target.value;
                              setTempOptions(updated);
                            }}
                            placeholder={`Đáp án lựa chọn ${String.fromCharCode(65 + idx)}`}
                            className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none bg-white"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Meta info & correctness */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Lựa chọn đúng</label>
                        <select
                          value={tempCorrect}
                          onChange={(e) => setTempCorrect(Number(e.target.value))}
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none bg-white font-bold text-emerald-800"
                        >
                          <option value={0}>Đáp án A</option>
                          <option value={1}>Đáp án B</option>
                          <option value={2}>Đáp án C</option>
                          <option value={3}>Đáp án D</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Xuất hiện ở giây thứ</label>
                        <input
                          type="number"
                          value={tempVTime}
                          onChange={(e) => setTempVTime(Number(e.target.value))}
                          min={1}
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500">Tại trang sách PDF số</label>
                        <input
                          type="number"
                          value={tempPage}
                          onChange={(e) => setTempPage(Number(e.target.value))}
                          min={1}
                          max={4}
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none bg-white"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-1 flex items-end">
                        <button
                          type="button"
                          onClick={handleAddManualQuestion}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-3 rounded-lg text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <Plus className="w-4 h-4" /> Thêm câu
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500">Giải thích chi tiết (giải nghĩa cho bé hiểu sâu)</label>
                      <input
                        type="text"
                        value={tempExpl}
                        onChange={(e) => setTempExpl(e.target.value)}
                        placeholder="Giải thích tại sao đáp án này đúng..."
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none bg-white"
                      />
                    </div>
                  </div>

                  {/* List of current questions drafted */}
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Danh sách câu hỏi bài giảng hiện tại</p>
                    {questions.length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-6 border border-dashed border-slate-200 rounded-xl">
                        Chưa có câu hỏi nào được cấu hình. Nhấp "Tự động tạo bằng AI" hoặc tự soạn câu hỏi thủ công bên trên.
                      </p>
                    ) : (
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                        {questions.map((q, idx) => (
                          <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-150 flex items-start justify-between gap-4 text-xs">
                            <div className="space-y-1.5 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">Câu {idx + 1}</span>
                                <span className="bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded font-bold">Giây {q.videoTime}</span>
                                <span className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold">SGK Trang {q.pdfPage}</span>
                                <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">Độ khó: {q.difficulty}</span>
                              </div>
                              <p className="font-extrabold text-slate-800">{q.questionText}</p>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-slate-500">
                                <span>A. {q.options[0]}</span>
                                <span>B. {q.options[1]}</span>
                                <span>C. {q.options[2]}</span>
                                <span>D. {q.options[3]}</span>
                              </div>
                              <p className="text-emerald-700 font-semibold bg-emerald-50/50 p-1.5 rounded border border-emerald-100/30">
                                ✓ Đúng: <strong>{String.fromCharCode(65 + q.correctAnswer)}</strong> - Giải thích: {q.explanation}
                              </p>
                            </div>
                            
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(idx)}
                              className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition self-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Form submit */}
                <div className="pt-6 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("lessons")}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 px-6 rounded-xl text-xs transition"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || questions.length === 0}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold py-3 px-8 rounded-xl text-xs transition flex items-center gap-1.5 shadow-md shadow-emerald-100"
                  >
                    {submitting ? "Đang lưu bài giảng..." : "Lưu & Giao bài giảng"}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: STUDENTS REPORT & STATS */}
            {activeTab === "stats" && (
              <div className="space-y-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-800">Thống Kê Tiến Độ Học Sinh</h2>
                  <p className="text-xs text-slate-500">Báo cáo trực quan về mức độ học tập trung, tỷ lệ trả lời đúng và các phần kiến thức các con cần cải thiện.</p>
                </div>

                <div className="space-y-8">
                  {students.map((student) => (
                    <div
                      key={student.id}
                      className="bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm space-y-6"
                    >
                      {/* Student Profile Row */}
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-150">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-emerald-50 text-emerald-700 font-bold rounded-2xl flex items-center justify-center text-xl shadow-xs">
                            {student.name.substring(0, 2)}
                          </div>
                          <div>
                            <h3 className="text-xl font-extrabold text-slate-800">{student.name}</h3>
                            <p className="text-xs text-slate-500">Lớp: {student.grade} • Email: {student.email} • Phụ huynh liên kết: {student.parentName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleExportCSV(student)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-3.5 rounded-lg text-xs flex items-center gap-1 transition"
                            title="Tải báo cáo CSV"
                          >
                            <Download className="w-3.5 h-3.5" /> Xuất báo cáo CSV
                          </button>
                        </div>
                      </div>

                      {/* Performance Indicators Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tỉ lệ chính xác</p>
                          <p className="text-2xl font-black text-slate-800 mt-1">{student.accuracy}%</p>
                          <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Đúng {student.correctCount}/{student.totalAnswered} câu</p>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Thời gian học tập</p>
                          <p className="text-2xl font-black text-slate-800 mt-1">{formatTime(student.totalTimeSpent)}</p>
                          <p className="text-[10px] text-slate-500 font-medium mt-0.5">Thời lượng tích lũy</p>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bài học hoàn thành</p>
                          <p className="text-2xl font-black text-slate-800 mt-1">{student.lessonCompletionCount} bài</p>
                          <p className="text-[10px] text-slate-500 font-medium mt-0.5">Theo đúng giáo án</p>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chuyển tab / Mất tập trung</p>
                          <p className={`text-2xl font-black mt-1 ${student.totalTabSwitches > 3 ? "text-rose-600" : "text-slate-800"}`}>
                            {student.totalTabSwitches} lần
                          </p>
                          <p className="text-[10px] text-slate-500 font-medium mt-0.5">Cảnh báo ghi nhận</p>
                        </div>
                      </div>

                      {/* Weak concepts logs */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Kiến thức phản hồi sai lầm của học sinh:</h4>
                        {student.weakConcepts.length === 0 ? (
                          <p className="text-xs text-emerald-600 bg-emerald-50 p-3 rounded-xl border border-emerald-100 font-medium">
                            ✓ Học sinh học bài rất tập trung, chưa có khái niệm nào bị hổng hoặc đã sửa sai hoàn tất!
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {student.weakConcepts.map((weak, index) => (
                              <div
                                key={index}
                                className="p-4 bg-rose-50/50 rounded-xl border border-rose-100 flex flex-col justify-between space-y-2 text-xs"
                              >
                                <div>
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="font-extrabold text-rose-800">{weak?.lessonTitle}</span>
                                    <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold text-[10px]">
                                      Trang {weak?.pdfPage}
                                    </span>
                                  </div>
                                  <p className="font-bold text-slate-700">Câu sai: {weak?.questionText}</p>
                                  <p className="text-slate-500 italic mt-1 font-sans">💡 Giải thích hướng dẫn: {weak?.explanation}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </main>
    </div>
  );
}
