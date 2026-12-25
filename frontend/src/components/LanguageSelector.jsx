import { Languages } from "lucide-react";

const OPTIONS = [
  { id: "english", label: "English" },
  { id: "roman_urdu", label: "Roman Urdu" },
];

export default function LanguageSelector({ language, onChange, disabled = false }) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Languages className="w-3.5 h-3.5" />
        Language:
      </span>
      <div
        className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200"
        role="group"
        aria-label="Language selector"
      >
        {OPTIONS.map((opt) => {
          const active = language === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer disabled:opacity-60 ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
