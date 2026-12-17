import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Clock, CheckCircle2, AlertCircle, Sparkles, Send, ArrowLeft, RefreshCw, BarChart3, HelpCircle, MonitorOff } from "lucide-react";

interface ParentViewProps {
  onBack: () => void;
}

interface SummaryData {
  student: {
    id: string;
    name: string;
    email: string;
    age: number;
    grade: string;
    parentName: string;
  };
  stats: {
    totalStudyTime: number; // in seconds
    correctCount: number;
    wrongCount: number;
    accuracy: number;
    tabSwitches: number;
    completedLessons: number;
  };
  reviewNeeded: {
    lessonId: string;
    lessonTitle: string;
    questionId: string;
    questionText: string;
    correctOption: string;
    explanation: string;
    pdfPage: number;
    videoTime: number;
  }[];
  messages: {
    id: string;
    studentId: string;
    message: string;
    createdAt: string;
  }[];
}

export default function ParentView({ onBack }: ParentViewProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>("student-1");
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);

  // Fetch Parent Summary
  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/parent/summary/${selectedStudentId}`);
      if (!response.ok) {
        throw new Error("Lỗi khi tải dữ liệu phụ huynh");
      }
      const summary = await response.json();
      setData(summary);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Không thể kết nối tới máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedStudentId]);

  // Submit new encouragement message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    setSending(true);
    try {
      const res = await fetch("/api/parent/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudentId,
          message: newMessage.trim(),
        }),
      });

      if (!res.ok) throw new Error("Gửi tin nhắn không thành công");
      
      setNewMessage("");
      fetchData(); // reload message feed
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    } finally {
      setSending(false);
    }
  };

  // Helper format seconds
  const formatTime = (secs: number) => {
    if (!secs) return "0 phút";
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins} phút`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs} giờ ${remMins} phút`;
  };

  // Helper format video seconds to mm:ss
  const formatVideoTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800" id="parent-view-root">
      {/* Top Header */}
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 shadow-sm flex items-center justify-between">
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
              <span className="p-1.5 bg-amber-100 text-amber-700 rounded-lg"><BarChart3 className="w-5 h-5" /></span>
              Bảng Điều Khiển Phụ Huynh
            </h1>
            <p className="text-xs text-slate-500">Giám sát tiến trình và đồng hành học tập cùng con</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-sm font-semibold text-slate-500">Chọn con:</label>
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1 border border-slate-200">
            <button
              onClick={() => setSelectedStudentId("student-1")}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                selectedStudentId === "student-1" ? "bg-white text-sky-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Gia Bảo
            </button>
            <button
              onClick={() => setSelectedStudentId("student-2")}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                selectedStudentId === "student-2" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Minh Thư
            </button>
          </div>
          
          <button
            onClick={fetchData}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 md:p-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-500 font-medium">Đang kết nối dữ liệu của con...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-lg mx-auto my-12">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-red-800 mb-1">Xảy ra lỗi tải thông tin</h3>
            <p className="text-sm text-red-600 mb-4">{error}</p>
            <button onClick={fetchData} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition">
              Thử lại
            </button>
          </div>
        ) : !data ? (
          <div className="text-center py-20 text-slate-500">Không tìm thấy dữ liệu học sinh.</div>
        ) : (
          <div className="space-y-8">
            {/* Kid Profile Header */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-tr from-sky-400 to-indigo-500 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-md">
                  {data.student.name.substring(0, 2)}
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-800">{data.student.name}</h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 mt-1">
                    <span>Lớp: <strong>{data.student.grade}</strong></span>
                    <span className="w-1 h-1 bg-slate-300 rounded-full hidden sm:inline"></span>
                    <span>Tuổi: <strong>{data.student.age} tuổi</strong></span>
                    <span className="w-1 h-1 bg-slate-300 rounded-full hidden sm:inline"></span>
                    <span>Phụ huynh: <strong>{data.student.parentName}</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full font-medium">
                  Email: {data.student.email}
                </span>
                <span className="text-xs bg-sky-50 text-sky-700 px-3 py-1.5 rounded-full font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" /> Trạng thái: Đang hoạt động
                </span>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Stat 1: Time */}
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tổng thời gian học</p>
                  <p className="text-xl font-bold text-slate-800 mt-0.5">{formatTime(data.stats.totalStudyTime)}</p>
                </div>
              </div>

              {/* Stat 2: Accuracy */}
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tỉ lệ trả lời đúng</p>
                  <p className="text-xl font-bold text-slate-800 mt-0.5">{data.stats.accuracy}%</p>
                </div>
              </div>

              {/* Stat 3: Completed Lessons */}
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Bài học đã xong</p>
                  <p className="text-xl font-bold text-slate-800 mt-0.5">{data.stats.completedLessons} bài</p>
                </div>
              </div>

              {/* Stat 4: Tab Switches */}
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex items-center gap-4">
                <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
                  <MonitorOff className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Lần chuyển tab (rời trang)</p>
                  <p className={`text-xl font-bold mt-0.5 ${data.stats.tabSwitches > 3 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {data.stats.tabSwitches} lần
                  </p>
                </div>
              </div>
            </div>

            {/* Main Grid: Review Needed vs Encouragement Message */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Column 1 & 2: Review needed concepts */}
              <div className="lg:col-span-2 bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm space-y-6">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                    <span className="p-1 bg-amber-50 text-amber-600 rounded-lg"><AlertCircle className="w-5 h-5" /></span>
                    Kiến Thức Con Cần Ôn Luyện Lại ({data.reviewNeeded.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Dựa vào các câu trắc nghiệm trả lời sai, phụ huynh có thể gợi ý con đọc lại các trang sách và mốc thời gian bài giảng dưới đây.
                  </p>
                </div>

                {data.reviewNeeded.length === 0 ? (
                  <div className="text-center py-12 bg-emerald-50 rounded-2xl border border-dashed border-emerald-200">
                    <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                    <h4 className="font-bold text-emerald-800 mb-1">Tuyệt vời! Con học rất tốt</h4>
                    <p className="text-sm text-emerald-600 max-w-sm mx-auto px-4">
                      {data.student.name} chưa trả lời sai câu hỏi nào hoặc đã ôn tập hoàn hảo. Thật xuất sắc!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                    {data.reviewNeeded.map((item, index) => (
                      <div
                        key={item.questionId + index}
                        className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                              {item.lessonTitle}
                            </span>
                            <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full font-bold">
                              Chưa vững
                            </span>
                          </div>
                          
                          <h4 className="font-bold text-slate-800 mb-1 text-sm md:text-base">
                            Câu hỏi: {item.questionText}
                          </h4>
                          <p className="text-xs text-slate-500">
                            <strong>Đáp án đúng:</strong> {item.correctOption}
                          </p>
                          <p className="text-xs text-slate-500 mt-1 bg-white p-2 rounded-lg border border-slate-100 italic">
                            💡 {item.explanation}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-100/60 text-xs font-semibold">
                          <div className="bg-sky-50 text-sky-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                            📖 Sách giáo khoa: <span className="font-extrabold text-sky-900">Trang {item.pdfPage}</span>
                          </div>
                          <div className="bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                            🎥 Video bài giảng: <span className="font-extrabold text-indigo-900">Mốc {formatVideoTime(item.videoTime)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Column 3: Send Encouraging Message */}
              <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                      <span className="p-1 bg-sky-50 text-sky-600 rounded-lg"><Sparkles className="w-5 h-5 animate-pulse" /></span>
                      Lời Động Viên Của Bạn
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Tin nhắn của bạn sẽ xuất hiện rực rỡ tại màn hình học của bé {data.student.name} để cổ vũ tinh thần học tập!
                    </p>
                  </div>

                  {/* Encouraging message history */}
                  <div className="space-y-3 bg-slate-50 p-4 rounded-2xl max-h-[220px] overflow-y-auto border border-slate-100">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Hộp thư động viên</p>
                    {data.messages.length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-4">Chưa có tin nhắn nào. Hãy gửi lời chúc đầu tiên!</p>
                    ) : (
                      data.messages.map((m) => (
                        <div key={m.id} className="p-3 bg-white rounded-xl border border-slate-100 text-xs space-y-1 shadow-xs">
                          <p className="text-slate-700 font-medium">{m.message}</p>
                          <p className="text-[10px] text-slate-400 text-right">
                            {new Date(m.createdAt).toLocaleDateString("vi-VN")} {new Date(m.createdAt).toLocaleTimeString("vi-VN", {hour: '2-digit', minute:'2-digit'})}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Submit Form */}
                <form onSubmit={handleSendMessage} className="space-y-3 pt-4 border-t border-slate-100">
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={`Ví dụ: Bố mẹ tin con ${data.student.name} làm được! Hãy cố gắng hoàn thành bài nhé...`}
                    rows={3}
                    maxLength={200}
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-slate-50 focus:bg-white transition"
                    required
                  ></textarea>
                  <button
                    type="submit"
                    disabled={!newMessage.trim() || sending}
                    className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-4 rounded-xl text-xs transition disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-sky-100"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sending ? "Đang gửi..." : "Gửi lời cổ vũ tinh thần"}
                  </button>
                </form>

              </div>

            </div>
          </div>
        )}
      </main>
    </div>
  );
}
