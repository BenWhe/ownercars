"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signOutAndClearSession } from "@/lib/auth/client";
import { BRAND } from "@/lib/site/brand";

export default function Header() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [isDealer, setIsDealer] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  async function fetchUnreadCount() {
    const res = await fetch("/api/messages/unread");
    const result = await res.json();

    if (res.ok) {
      setUnreadCount(result.unreadCount || 0);
    }
  }

  useEffect(() => {
    async function checkSession() {
      const res = await fetch("/api/account");
      const result = await res.json();
      const user = result.user;
      setLoggedIn(!!user);
      setIsDealer(result.profile?.seller_type === "trade");

      if (user) {
        await fetchUnreadCount();
      } else {
        setUnreadCount(0);
      }
    }

    function handleMessagesRead() {
      fetchUnreadCount();
    }

    checkSession();

    window.addEventListener("ownercars:messages-read", handleMessagesRead);
    window.addEventListener("ownercars:auth-changed", checkSession);
    window.addEventListener("focus", checkSession);

    return () => {
      window.removeEventListener("ownercars:messages-read", handleMessagesRead);
      window.removeEventListener("ownercars:auth-changed", checkSession);
      window.removeEventListener("focus", checkSession);
    };
  }, []);

  async function handleMenuClick() {
    const nextState = !menuOpen;
    setMenuOpen(nextState);

    if (nextState && loggedIn) {
      await fetchUnreadCount();
    }
  }

  async function handleLogout() {
    setLoggedIn(false);
    setUnreadCount(0);
    setMenuOpen(false);
    await signOutAndClearSession();
  }

  // Someone with a dealer account has already registered, so point them to it.
  const cta = (loggedIn && isDealer && BRAND.ctaSignedIn) || BRAND.cta;

  return (
    <header className="site-header">
      <div className="site-brand">
        <Link href="/" className="site-logo" onClick={() => setMenuOpen(false)}>
          {BRAND.wordmark}<span>.co.uk</span>
        </Link>
        <p className="site-tagline">{BRAND.tagline}</p>
      </div>

      <nav className="site-nav">
        {BRAND.headerLinks.map((link) => (
          <Link key={link.href} href={link.href} className="mk-nav-link">
            {link.label}
          </Link>
        ))}

        <Link href={cta.href} className="nav-cta">
          {cta.label}
        </Link>

        <button
          className={menuOpen ? "nav-menu-button active" : "nav-menu-button"}
          onClick={handleMenuClick}
          aria-label="Open menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? "Close" : "Menu"}
          {loggedIn && unreadCount > 0 && (
            <span className="nav-unread-dot">{unreadCount}</span>
          )}
        </button>
      </nav>

      {menuOpen && (
        <div className="apple-menu">
          <div className="apple-menu-inner">
            {/* Phones only: the header has no room for it there. */}
            <Link href={cta.href} className="apple-menu-cta" onClick={() => setMenuOpen(false)}>
              {cta.label}
            </Link>

            {BRAND.menuColumns.map((column) => (
              <div className="apple-menu-column" key={column.label}>
                <p className="apple-menu-label">{column.label}</p>
                {column.links.map((link) => (
                  <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}

            <div className="apple-menu-column">
              <p className="apple-menu-label">Account</p>

              {loggedIn ? (
                <>
                  <Link href="/messages" onClick={() => setMenuOpen(false)}>
                    Messages
                    {unreadCount > 0 && (
                      <span className="menu-unread-badge">{unreadCount}</span>
                    )}
                  </Link>

                  <Link href={BRAND.accountHome} onClick={() => setMenuOpen(false)}>
                    Dashboard
                  </Link>

                  <Link href="/account" onClick={() => setMenuOpen(false)}>
                    Account
                  </Link>

                  <button
                    type="button"
                    className="apple-menu-logout"
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMenuOpen(false)}>
                    Login
                  </Link>

                  {BRAND.signupLabel && (
                    <Link href="/create-account" onClick={() => setMenuOpen(false)}>
                      {BRAND.signupLabel}
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}