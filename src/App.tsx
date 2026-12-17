import React, { useState } from "react";
import RoleSelector from "./components/RoleSelector";
import StudentView from "./components/StudentView";
import TeacherView from "./components/TeacherView";
import ParentView from "./components/ParentView";

export default function App() {
  const [role, setRole] = useState<"student" | "teacher" | "parent" | null>(null);
  const [studentId, setStudentId] = useState<string>("student-1");

  const handleSelectRole = (selectedRole: "student" | "teacher" | "parent", id?: string) => {
    setRole(selectedRole);
    if (id) {
      setStudentId(id);
    }
  };

  const handleBackToSelector = () => {
    setRole(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans antialiased selection:bg-sky-500 selection:text-white" id="app-root">
      {role === null && (
        <RoleSelector onSelectRole={handleSelectRole} />
      )}

      {role === "student" && (
        <StudentView studentId={studentId} onBack={handleBackToSelector} />
      )}

      {role === "teacher" && (
        <TeacherView onBack={handleBackToSelector} />
      )}

      {role === "parent" && (
        <ParentView onBack={handleBackToSelector} />
      )}
    </div>
  );
}
