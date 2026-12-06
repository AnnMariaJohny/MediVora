import React, { useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactNode;
  variant?: 'fade-up' | 'fade-left' | 'fade-right' | 'scale-up';
  delayMs?: number;
  className?: string;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  variant = 'fade-up',
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hiddenTransform: Record<NonNullable<ScrollRevealProps['variant']>, string> = {
    'fade-up': 'translate-y-8 opacity-0',
    'fade-left': '-translate-x-8 opacity-0',
    'fade-right': 'translate-x-8 opacity-0',
    'scale-up': 'scale-95 opacity-0',
  };

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'translate-y-0 translate-x-0 scale-100 opacity-100' : hiddenTransform[variant]
      } ${className}`}
    >
      {children}
    </div>
  );
};

interface KineticTextProps {
  text: string;
  className?: string;
  wordDelayMs?: number;
  highlightWords?: string[];
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
}

/**
 * Kinetic word-by-word writing reveal triggered when scrolled into view.
 */
export const KineticText: React.FC<KineticTextProps> = ({
  text,
  className = '',
  wordDelayMs = 65,
  highlightWords = [],
  as: Tag = 'p',
}) => {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const words = text.split(' ');
  const highlightSet = new Set(highlightWords.map((w) => w.toLowerCase()));

  return (
    <Tag ref={ref as React.RefObject<never>} className={className}>
      {words.map((word, idx) => {
        const clean = word.replace(/[.,!?"]/g, '').toLowerCase();
        const isHighlighted = highlightSet.has(clean);
        return (
          <span
            key={`${word}-${idx}`}
            style={{ transitionDelay: `${idx * wordDelayMs}ms` }}
            className={`inline-block mr-[0.28em] transition-all duration-500 ease-out ${
              visible
                ? 'opacity-100 translate-y-0 blur-0'
                : 'opacity-0 translate-y-3 blur-[3px]'
            } ${
              isHighlighted
                ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-teal-400 font-extrabold'
                : ''
            }`}
          >
            {word}
          </span>
        );
      })}
    </Tag>
  );
};

export const ScrollProgressBar: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      setProgress(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-1 bg-transparent pointer-events-none"
    >
      <div
        className="h-full bg-gradient-to-r from-amber-400 via-teal-400 to-cyan-400 transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};
