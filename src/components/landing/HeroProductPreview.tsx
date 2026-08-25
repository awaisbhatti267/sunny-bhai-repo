"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const SLIDES = [
  { src: "/images/screenshots/dashboard.png", alt: "EmpHCM dashboard" },
  { src: "/images/screenshots/attendance.png", alt: "Attendance module" },
  { src: "/images/screenshots/tasks.png", alt: "Project tasks module" },
  { src: "/images/screenshots/payroll.png", alt: "Payroll module" },
];

export function HeroProductPreview() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative aspect-video bg-slate-100">
      {SLIDES.map((slide, i) => (
        <Image
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          fill
          priority={i === 0}
          className={`object-cover object-top transition-opacity duration-700 ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
          sizes="(max-width: 1024px) 100vw, 50vw"
        />
      ))}

      <video
        className="absolute inset-0 z-10 w-full h-full object-cover opacity-0 pointer-events-none"
        autoPlay
        loop
        muted
        playsInline
        poster={SLIDES[0].src}
        onCanPlay={(e) => {
          const v = e.currentTarget;
          if (v.readyState >= 2 && v.videoWidth > 0) {
            v.classList.remove("opacity-0");
            v.classList.add("opacity-100");
          }
        }}
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      >
        <source src="/videos/emphcm-hero.mp4" type="video/mp4" />
      </video>

      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
        {SLIDES.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? "w-5 bg-blue-600" : "w-1.5 bg-white/80"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
