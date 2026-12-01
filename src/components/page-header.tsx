"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShoppingBag, Menu, X, ClipboardList } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

const navLinks = [
  { label: "Beranda", href: "/" },
  { label: "Katalog", href: "/katalog" },
  { label: "Refill", href: "/refill" },
  { label: "Tentang", href: "/about" },
  { label: "Kontak", href: "/kontak" },
  { label: "FAQ", href: "/faq" },
];

export function PageHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [clickedRoute, setClickedRoute] = useState<string | null>(null);
  const { totalItems } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    
    const fetchProfile = async (userId: string) => {
      const { data } = await supabase
        .from('customer_profiles')
        .select('avatar_url')
        .eq('id', userId)
        .single();
      if (data?.avatar_url) {
        if (data.avatar_url.startsWith('http')) {
          setAvatarUrl(data.avatar_url);
        } else {
          setAvatarUrl(supabase.storage.from('avatars').getPublicUrl(data.avatar_url).data.publicUrl);
        }
      } else {
        setAvatarUrl(null);
      }

      // Track online status max once per 5 minutes per session
      const lastUpdate = sessionStorage.getItem('last_seen_update');
      const now = Date.now();
      if (!lastUpdate || now - parseInt(lastUpdate) > 5 * 60 * 1000) {
        sessionStorage.setItem('last_seen_update', now.toString());
        await supabase.from('customer_profiles').upsert({
          id: userId,
          last_seen_at: new Date().toISOString()
        }, { onConflict: 'id' });
      }
    };

    supabase.auth.getUser().then((response: any) => {
      const u = response.data.user;
      setUser(u);
      if (u) fetchProfile(u.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event: any, session: any) => {
        const u = session?.user || null;
        setUser(u);
        if (u) {
          fetchProfile(u.id);
        } else {
          setAvatarUrl(null);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <header className="topbar">
        <Link href="/" className="topbar__brand">
          <img src="/assets/Ela Parfum.svg" alt="Ela Parfum Logo" style={{ height: "36px", width: "auto" }} />
          <div>
            <div className="brand-name">Ela Parfum</div>
            <div className="brand-sub">Artisan Perfumery</div>
          </div>
        </Link>

        <div className="topbar__spacer" />

        <nav className="topbar__nav" style={{ gap: "2px" }}>
          {navLinks.map((link) => {
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href.replace("/#", "/"));
            return (
              <Link
                key={link.href}
                href={link.href}
                className="topbar__nav-link"
                style={
                  isActive
                    ? { color: "var(--c-gold)", background: "var(--c-gold-dim)" }
                    : undefined
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="topbar__actions">
          <ThemeToggle />
          
          {user ? (
            <Link href="/profil" className="btn-icon" aria-label="Profil Saya">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--c-gold)' }} />
              ) : (
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--c-gold)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600 }}>
                  {user.user_metadata?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
            </Link>
          ) : (
            <Link href="/login" className="btn topbar__login-btn" style={{ padding: '0 16px', height: '36px', fontSize: '0.85rem', background: 'rgba(255,255,255,0.06)' }}>
              Masuk
            </Link>
          )}

          {user && (
            <Link
              href="/riwayat-pesanan"
              className="btn-icon topbar__orders-shortcut"
              aria-label="Riwayat Pesanan"
            >
              <ClipboardList size={18} />
            </Link>
          )}

          <Link
            href="/keranjang"
            className="btn-icon"
            aria-label="Keranjang belanja"
            style={{ position: "relative" }}
          >
            <ShoppingBag size={18} />
            {totalItems > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "-4px",
                  right: "-4px",
                  width: "18px",
                  height: "18px",
                  borderRadius: "50%",
                  background: "var(--c-gold)",
                  color: "#0a0c0b",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  display: "grid",
                  placeItems: "center",
                  lineHeight: 1,
                }}
              >
                {totalItems}
              </span>
            )}
          </Link>

          {/* Mobile hamburger */}
          <button
            className="btn-icon topbar__hamburger"
            aria-label="Menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => { setMobileOpen(!mobileOpen); if (!mobileOpen) setClickedRoute(null); }}
            style={{ display: "none" }}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>


      </header>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 999,
              display: "flex",
            }}
          >
            <div 
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                backdropFilter: "blur(4px)",
              }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              id="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              style={{
                position: "relative",
                width: "280px",
                height: "100%",
                background: "var(--c-bg)",
                borderRight: "1px solid var(--c-border)",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <img src="/assets/Ela Parfum.svg" alt="Ela Parfum Logo" style={{ height: "32px", width: "auto" }} />
                  <span className="brand-name" style={{ fontSize: "1.15rem" }}>Ela Parfum</span>
                </div>
                <button className="btn-icon" aria-label="Tutup menu" onClick={() => setMobileOpen(false)}>
                  <X size={20} />
                </button>
              </div>
              
              {navLinks.map((link) => {
                const isActive = clickedRoute 
                  ? link.href === clickedRoute
                  : (link.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(link.href.replace("/#", "/")));
                
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={(e) => {
                      if (!isActive && link.href !== pathname) {
                        e.preventDefault();
                        setClickedRoute(link.href);
                        setTimeout(() => {
                          setMobileOpen(false);
                          setTimeout(() => router.push(link.href), 50);
                        }, 300);
                      } else {
                        setMobileOpen(false);
                      }
                    }}
                    style={{
                      position: "relative",
                      padding: "14px 16px",
                      borderRadius: "var(--r-md)",
                      fontSize: "1rem",
                      fontWeight: 500,
                      color: isActive ? "var(--c-gold)" : "var(--c-ink-muted)",
                      transition: "color 200ms",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      zIndex: 1
                    }}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="mobile-sidebar-active"
                        style={{
                          position: "absolute",
                          inset: 0,
                          borderRadius: "var(--r-md)",
                          background: "var(--c-gold-dim)",
                          zIndex: -1
                        }}
                        transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                      />
                    )}
                    {link.label}
                  </Link>
                );
              })}

              {user && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--c-border)", display: "flex", flexDirection: "column", gap: 4 }}>
                  <Link
                    href="/riwayat-pesanan"
                    onClick={() => setMobileOpen(false)}
                    style={{ padding: "12px 16px", borderRadius: "var(--r-md)", fontSize: "0.95rem", color: pathname.startsWith("/riwayat-pesanan") ? "var(--c-gold)" : "var(--c-ink-muted)", display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <ClipboardList size={17} />
                    Riwayat Pesanan
                  </Link>
                  <Link
                    href="/profil"
                    onClick={() => setMobileOpen(false)}
                    style={{ padding: "12px 16px", borderRadius: "var(--r-md)", fontSize: "0.95rem", color: pathname.startsWith("/profil") ? "var(--c-gold)" : "var(--c-ink-muted)", display: "flex", alignItems: "center", gap: 10 }}
                  >
                    Profil Saya
                  </Link>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
