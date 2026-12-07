import React, { useEffect, useState } from 'react';
import { BrandMark } from './ui/BrandMark';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFading(true);
      setTimeout(onComplete, 350);
    }, 850);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0B0D] text-[#F4F0EB] transition-opacity duration-300 font-sans select-none ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center">
        <BrandMark size="lg" className="mb-4" />

        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#F4F0EB] leading-tight">
          ChatPilot <span className="italic text-[#C51F3A] font-normal">AI</span>
        </h1>
        <div className="flex items-center gap-2 mt-2.5 font-mono text-[10px] text-[#96939A] font-semibold tracking-[0.16em] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C51F3A] animate-pulse" />
          <span>Conversation Intelligence Workspace</span>
        </div>
      </div>

      <div className="absolute bottom-10 font-mono text-[10px] text-[#6B6870] font-semibold uppercase tracking-[0.16em]">
        Supabase Authenticated Gateway
      </div>
    </div>
  );
};
