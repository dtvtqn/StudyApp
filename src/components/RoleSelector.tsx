import React from "react";
import { motion } from "motion/react";
import { GraduationCap, ShieldAlert, Sparkles, User, Users } from "lucide-react";

interface RoleSelectorProps {
  onSelectRole: (role: "student" | "teacher" | "parent", studentId?: string) => void;
}

export default function RoleSelector({ onSelectRole }: RoleSelectorProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6" id="role-selector-root">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-4xl w-full text-center mb-12"
      >
        <div className="inline-flex items-center gap-2 bg-sky-100 text-sky-800 px-4 py-1.5 rounded-full text-sm font-semibold mb-4 shadow-sm">
          <Sparkles className="w-4 h-4 text-amber-500 animate-spin" />
          Nền tảng Học tập Thông minh AI
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-800 mb-4 font-sans leading-tight">
          Chào mừng đến với <span className="text-sky-600 bg-gradient-to-r from-sky-600 to-indigo-600 bg-clip-text text-transparent">SmartStudy AI</span>
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
          Học tập thông minh hơn qua video bài giảng, sách điện tử tương tác và trợ lý học tập AI siêu thân thiện.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl w-full px-4">
        {/* HỌC SINH */}
        <motion.div
          whileHover={{ y: -8, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-100 border border-slate-100 cursor-pointer flex flex-col justify-between"
          onClick={() => onSelectRole("student", "student-1")}
          id="role-card-student"
        >
          <div>
            <div className="w-16 h-16 bg-sky-100 rounded-2xl flex items-center justify-center mb-6 text-sky-600">
              <GraduationCap className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-3">Học Sinh</h2>
            <p className="text-slate-500 mb-6 text-sm leading-relaxed">
              Vào học bài, đọc sách lý thú, trả lời câu hỏi trắc nghiệm rinh huy hiệu và chat với Trợ lý AI dễ thương!
            </p>
          </div>
          
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelectRole("student", "student-1");
              }}
              className="w-full bg-sky-600 hover:bg-sky-700 text-white font-medium py-3 px-4 rounded-xl transition duration-150 flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4" />
              Gia Bảo (Lớp 4)
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelectRole("student", "student-2");
              }}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 px-4 rounded-xl transition duration-150 flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4" />
              Minh Thư (Lớp 5)
            </button>
          </div>
        </motion.div>

        {/* GIÁO VIÊN */}
        <motion.div
          whileHover={{ y: -8, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-100 border border-slate-100 cursor-pointer flex flex-col justify-between"
          onClick={() => onSelectRole("teacher")}
          id="role-card-teacher"
        >
          <div>
            <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mb-6 text-emerald-600">
              <Users className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-3">Giáo Viên</h2>
            <p className="text-slate-500 mb-6 text-sm leading-relaxed">
              Tạo bài học mới, nhập link YouTube, dán văn bản sách PDF và dùng AI tự động tạo bộ trắc nghiệm sinh động chỉ trong 5 giây!
            </p>
          </div>
          
          <div className="pt-4 border-t border-slate-100">
            <button
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3.5 px-4 rounded-xl transition duration-150 flex items-center justify-center gap-2"
            >
              <GraduationCap className="w-4 h-4" />
              Đăng nhập Giáo viên
            </button>
          </div>
        </motion.div>

        {/* PHỤ HUYNH */}
        <motion.div
          whileHover={{ y: -8, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-100 border border-slate-100 cursor-pointer flex flex-col justify-between"
          onClick={() => onSelectRole("parent")}
          id="role-card-parent"
        >
          <div>
            <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mb-6 text-amber-600">
              <ShieldAlert className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-3">Phụ Huynh</h2>
            <p className="text-slate-500 mb-6 text-sm leading-relaxed">
              Theo dõi thời gian tự học của con, xem báo cáo số câu đúng/sai, biết chính xác con cần ôn luyện lại phần nào và viết lời chúc động viên con.
            </p>
          </div>
          
          <div className="pt-4 border-t border-slate-100">
            <button
              className="w-full bg-amber-500 hover:bg-amber-600 text-white font-medium py-3.5 px-4 rounded-xl transition duration-150 flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4" />
              Góc Phụ Huynh
            </button>
          </div>
        </motion.div>
      </div>

      <div className="mt-16 text-xs text-slate-400 font-mono flex flex-col items-center gap-1">
        <p>Hệ thống học tập mô phỏng full-stack • Phát triển bởi AI Studio</p>
        <p>Phiên bản: 1.1.0 • Thời gian máy chủ: 2026</p>
      </div>
    </div>
  );
}
