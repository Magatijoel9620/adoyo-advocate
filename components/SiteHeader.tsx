
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";

const links = [
  { href: "#approach", label: "Our approach" },
  { href: "#services", label: "Practice areas" },
  { href: "#how-we-work", label: "Our process" },
  { href: "#firm", label: "The firm" },
  { href: "#contact", label: "Contact" },
];

type Theme = "light" | "dark";

const THEME_EVENT = "adoyo-theme-change";

function getThemeSnapshot(): Theme {
  const stored = window.localStorage.getItem("adoyo-theme");

  if (stored === "dark" || stored === "light") {
    return stored;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function subscribeToTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

export default function SiteHeader() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const navHref = (href: string) => (onHome ? href : `/${href}`);

  const [open, setOpen] = useState(false);

  const theme = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let previousY = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      const header = headerRef.current;

      if (header) {
        if (currentY < 40) {
          header.classList.remove("header-hidden");
        } else if (currentY > previousY + 5 && currentY > 140) {
          header.classList.add("header-hidden");
        } else if (currentY < previousY - 3) {
          header.classList.remove("header-hidden");
        }
      }

      previousY = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";

    window.localStorage.setItem("adoyo-theme", next);
    document.documentElement.dataset.theme = next;

    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <header ref={headerRef} className="site-header">
      <a
        href={navHref("#home")}
        className="brand"
        aria-label="Adoyo J & Company Advocates home"
      >
        <Image
          src="/logo-landscape-trimmed.png"
          alt="Adoyo J & Company Advocates"
          width={228}
          height={50}
          priority
        />
      </a>

      <nav className="desktop-nav" aria-label="Main navigation">
        {links.map((l) => (
          <a key={l.href} href={navHref(l.href)}>
            {l.label}
          </a>
        ))}
      </nav>

      <div className="header-actions">
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          <span>{theme === "light" ? "Dark" : "Light"}</span>
        </button>

        <a data-magnetic className="header-cta" href={navHref("#contact")}>
          Arrange a consultation <ArrowUpRight size={16} />
        </a>
      </div>

      <button
        className="mobile-toggle"
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>

      {open && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {links.map((l) => (
            <a
              key={l.href}
              href={navHref(l.href)}
              onClick={() => setOpen(false)}
            >
              {l.label}
              <ArrowUpRight size={16} />
            </a>
          ))}

          <button
            className="mobile-theme-toggle"
            type="button"
            onClick={toggleTheme}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            Switch to {theme === "light" ? "dark" : "light"} mode
          </button>

          <a
            className="mobile-nav-cta"
            href={navHref("#contact")}
            onClick={() => setOpen(false)}
          >
            Arrange a consultation
          </a>
        </nav>
      )}
    </header>
  );
}

