import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import heroImage from "@/assets/hero-header.png";
import heroVideo from "@/assets/hero-loop.mp4.asset.json";
import heroWebp768 from "@/assets/hero-header-768.webp.asset.json";
import heroWebp1280 from "@/assets/hero-header-1280.webp.asset.json";
import heroWebp1920 from "@/assets/hero-header-1920.webp.asset.json";
import { Helmet } from "react-helmet-async";
import { shouldLoadHeroVideo } from "@/lib/hero-video";
import Logo from "./Logo";

// WebP renditions of hero-header.png; the PNG stays as the fallback for browsers without WebP.
const HERO_SRCSET = `${heroWebp768.url} 768w, ${heroWebp1280.url} 1280w, ${heroWebp1920.url} 1920w`;
// The still covers the full viewport height, so on tall screens its rendered width is about
// 1.8x the viewport height rather than the viewport width.
const HERO_SIZES = "(max-aspect-ratio: 16/9) 180vh, 100vw";

const Hero = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  // The film is not part of the first render: it is mounted only after the page has finished
  // loading, and never for visitors with Save-Data or reduced motion.
  const [loadVideo, setLoadVideo] = useState(false);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const allowed = shouldLoadHeroVideo({
      saveData: connection?.saveData === true,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    if (!allowed) return;

    const start = () => setLoadVideo(true);
    if (document.readyState === "complete") {
      start();
      return;
    }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  useEffect(() => {
    if (!loadVideo) return;
    const v = videoRef.current;
    if (!v) return;

    // Safari can defer background video startup after page restoration or when
    // the source is assigned after mount. Keep the element explicitly muted
    // and retry when the page becomes active.
    v.muted = true;
    v.defaultMuted = true;
    const tryPlay = () => {
      if (document.visibilityState === "visible") {
        void v.play().catch(() => undefined);
      }
    };

    v.load();
    tryPlay();
    v.addEventListener("canplay", tryPlay);
    window.addEventListener("pageshow", tryPlay);
    document.addEventListener("visibilitychange", tryPlay);
    document.addEventListener("touchstart", tryPlay, { once: true, passive: true });

    return () => {
      v.removeEventListener("canplay", tryPlay);
      window.removeEventListener("pageshow", tryPlay);
      document.removeEventListener("visibilitychange", tryPlay);
      document.removeEventListener("touchstart", tryPlay);
    };
  }, [loadVideo]);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      {/* Preload the LCP still in the home page head */}
      <Helmet>
        <link
          rel="preload"
          as="image"
          type="image/webp"
          {...({ imagesrcset: HERO_SRCSET, imagesizes: HERO_SIZES, fetchpriority: "high" } as Record<string, string>)}
        />
      </Helmet>
      {/* Background - LCP image, eager + high priority */}
      <picture>
        <source type="image/webp" srcSet={HERO_SRCSET} sizes={HERO_SIZES} />
        <img
          src={heroImage}
          alt=""
          aria-hidden="true"
          width={1920}
          height={1071}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
        />
      </picture>
      {/* Ambient brand film, muted + looping, layered subtly over the still */}
      {loadVideo && (
        <video
          ref={videoRef}
          src={heroVideo.url}
          aria-hidden="true"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => setVideoReady(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[2000ms] ${
            videoReady ? "opacity-85" : "opacity-0"
          }`}
        />
      )}
      <div className="absolute inset-0 hero-overlay" />
      <div className="absolute inset-x-0 top-0 h-[60vh] glow-radial pointer-events-none" />

      {/* Content */}
      <div className="relative z-20 text-center max-w-5xl mx-auto px-6 pt-24 pb-16 lg:pb-32">
        {/* Eyebrow */}
        <div className="reveal inline-flex items-center gap-3 px-4 py-2 rounded-full border border-lime/40 bg-lime/10 backdrop-blur-sm mb-10">
          <span className="w-1.5 h-1.5 rounded-full bg-lime animate-pulse" />
          <span className="text-[11px] tracking-[0.22em] uppercase text-lime font-medium">
            Officially launched · Calgary, Alberta
          </span>
        </div>

        {/* Logo */}
        <Logo
          variant="light"
          showTagline={false}
          className="reveal w-full max-w-[240px] md:max-w-xs lg:max-w-sm mx-auto mb-8"
        />

        {/* Headline */}
        <h1 className="reveal-delayed text-4xl md:text-6xl lg:text-7xl font-light text-architectural text-white mb-8">
          Solar panel installation
          <br />
          <span className="lime-underline">in Calgary.</span>
        </h1>

        <p className="reveal-delayed-2 text-lg md:text-xl text-white/75 font-light max-w-2xl mx-auto mb-10 leading-relaxed">
          Rooftop solar designed around your home, your roof and your electricity use.
          Start with a free, no-obligation consultation and receive an individual proposal.
          German engineering from SMB Solartechnik GmbH, installing integrated systems since 2024,
          with Alberta-licensed electrical partners.
        </p>

        {/* CTAs */}
        <div className="reveal-delayed-2 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link to="/contact" className="btn-lime" data-cta="Reserve your free site visit" data-cta-position="hero-primary">
            Request your free solar consultation
            <span aria-hidden>→</span>
          </Link>
          <a href="#estimate" className="btn-ghost !text-white !border-white/30 hover:!border-lime hover:!text-lime" data-cta="See your price" data-cta-position="hero-secondary">
            Explore your system size
          </a>
        </div>

        {/* Trust row */}
        <ul className="reveal-delayed-2 mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[11px] tracking-[0.18em] uppercase text-white/60">
          <li>Free site assessment</li>
          <li>Fixed-price proposal</li>
          <li>Alberta-licensed master electrician partners</li>
          <li>Tier-1 modules, 25-year product warranty</li>
        </ul>
      </div>

      {/* Scroll indicator - desktop only, never overlapping the CTAs */}
      <div className="pointer-events-none hidden lg:flex absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex-col items-center gap-3 reveal-delayed-2">
        <span className="text-[10px] tracking-[0.3em] uppercase text-white/50">Scroll</span>
        <div className="w-px h-10 bg-gradient-to-b from-white/50 to-transparent" />
      </div>
    </section>
  );
};

export default Hero;
