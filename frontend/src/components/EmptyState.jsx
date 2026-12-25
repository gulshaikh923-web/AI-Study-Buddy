import { GraduationCap, Sparkles } from "lucide-react";

const SAMPLE_PROMPTS = [
  {
    language: "english",
    label: "English",
    text: "Explain Newton's Second Law of Motion with a simple real-life example.",
  },
  {
    language: "english",
    label: "English",
    text: "What is the difference between RAM and ROM in a computer?",
  },
  {
    language: "roman_urdu",
    label: "Roman Urdu",
    text: "Photosynthesis kya hota hai? Asaan alfaz mein samjha dein.",
  },
  {
    language: "roman_urdu",
    label: "Roman Urdu",
    text: "Object-Oriented Programming (OOP) ke 4 main pillars kya hain?",
  },
];

export default function EmptyState({ onSelectPrompt }) {
  return (
    <div className="h-full flex flex-col items-center justify-center px-4 py-10 text-center max-w-2xl mx-auto">
      <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-4 shadow-xs">
        <GraduationCap className="w-8 h-8 text-indigo-600" />
      </div>

      <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
        Welcome to AI Study Buddy
      </h2>
      <p className="mt-2 text-sm text-slate-600 max-w-md leading-relaxed">
        Ask any academic question and get clear, step-by-step explanations in{" "}
        <span className="font-semibold text-slate-800">English</span> or{" "}
        <span className="font-semibold text-slate-800">Roman Urdu</span>.
      </p>

      <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        {SAMPLE_PROMPTS.map((item, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectPrompt(item.text, item.language)}
            className="group p-3.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 transition-all shadow-2xs cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 mb-1">
              <Sparkles className="w-3 h-3" />
              <span>{item.label}</span>
            </div>
            <p className="text-xs text-slate-700 group-hover:text-slate-900 leading-relaxed">
              {item.text}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
