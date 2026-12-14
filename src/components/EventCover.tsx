import { BookOpen, Briefcase, Code2, Layers, Terminal, Users } from 'lucide-react';
import { useState } from 'react';
import type { AcademicEvent } from '../types.ts';

function categoryIcon(categoryName?: string) {
  const key = (categoryName || '').toLowerCase();
  if (key.includes('hack')) return Code2;
  if (key.includes('seminar')) return BookOpen;
  if (key.includes('coding')) return Terminal;
  if (key.includes('club') || key.includes('cultural') || key.includes('study')) return Users;
  if (key.includes('career')) return Briefcase;
  return Layers;
}

export function EventCover({
  event,
  className = 'aspect-[16/9] w-full',
}: {
  event: Pick<AcademicEvent, 'title' | 'coverImageUrl' | 'categoryName' | 'department'>;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = categoryIcon(event.categoryName);

  if (event.coverImageUrl && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#530A13] ${className}`}>
        <img
          src={event.coverImageUrl}
          alt={event.title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2A050A]/55 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between p-5 bg-gradient-to-br from-[#6B0F1A] via-[#580C15] to-[#3E1F1F] text-[#F8EFE6] ${className}`}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 text-[#E7C9A9]/12"
        viewBox="0 0 120 120"
        fill="none"
      >
        <circle cx="60" cy="60" r="50" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="60" cy="60" r="34" stroke="currentColor" strokeWidth="1.2" />
        <path d="M60 8V112M8 60H112" stroke="currentColor" strokeWidth="0.9" />
      </svg>
      <div className="relative z-10 flex items-center justify-between text-xs text-[#E7C9A9]">
        <span className="font-medium tracking-wide">{event.categoryName || 'Student Event'}</span>
        <Icon className="w-4 h-4 opacity-80" />
      </div>
      <div className="relative z-10 max-w-[90%]">
        <p className="font-editorial text-lg leading-snug text-[#F8EFE6] line-clamp-2">{event.title}</p>
        <p className="mt-1 text-xs text-[#E5B2BE]">{event.department}</p>
      </div>
    </div>
  );
}
