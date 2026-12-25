import React from 'react';
import { Eye } from 'lucide-react';
import { AccessibilitySettings, LanguageCode } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface Props {
  settings: AccessibilitySettings;
  onUpdateSettings: (newSettings: Partial<AccessibilitySettings>) => void;
  language: LanguageCode;
}

export const AccessibilityToolbar: React.FC<Props> = ({
  settings,
  onUpdateSettings,
  language,
}) => {
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  return (
    <div 
      className="bg-[#FFFFFF]/95 dark:bg-[#100D1C]/95 text-[#6E6B7B] dark:text-slate-100 border-b border-[#8D65EC]/20 px-2 sm:px-4 py-1.5 sm:py-2 text-xs backdrop-blur-md shadow-xs transition-colors w-full"
      role="region"
      aria-label="Accessibility and preference options"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <Eye className="w-4 h-4 text-[#5E17EB] shrink-0" />
          <span className="font-bold text-[#1D1B28] dark:text-slate-200">{t.accessibility}:</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 overflow-x-auto pb-0.5 sm:pb-0 w-full sm:w-auto no-scrollbar">
          {/* Dyslexic Font Toggle */}
          <button
            onClick={() => onUpdateSettings({ dyslexicFont: !settings.dyslexicFont })}
            className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
              settings.dyslexicFont 
                ? 'bg-purple-600 text-white font-bold' 
                : 'bg-white dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
            }`}
            title="Toggle high-legibility font for dyslexic readers"
            aria-pressed={settings.dyslexicFont}
          >
            <span className="hidden md:inline">{t.dyslexicFont}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
