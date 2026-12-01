"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Package, LayoutDashboard, Users, Settings, LogOut, MessageCircle, ChevronLeft, TrendingUp, Archive, Store, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import "../admin.css";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient(true);
  
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileOpen(false);
        hamburgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileOpen]);

  const closeMobileDrawer = () => {
    setIsMobileOpen(false);
    hamburgerRef.current?.focus();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
  };

  const toggleSubmenu = (menuName: string) => {
    setOpenMenus(prev => ({
      ...prev,
      [menuName]: !prev[menuName]
    }));
  };

  const navItems = [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { name: "Kasir (POS)", href: "/admin/kasir", icon: Store },
    { 
      name: "Pesanan", 
      href: "/admin/pesanan", 
      icon: Package 
    },
    { name: "Chat", href: "/admin/chat", icon: MessageCircle },
    { 
      name: "Statistik", 
      href: "/admin/statistik", 
      icon: TrendingUp,
      subItems: [
        { name: "Penjualan", href: "/admin/statistik/penjualan" },
        { name: "Barang", href: "/admin/statistik/barang" }
      ]
    },
    { name: "Stok", href: "/admin/stok", icon: Archive },
    { 
      name: "Katalog", 
      href: "/admin/bibit", 
      icon: Package,
      subItems: [
        { name: "Bibit", href: "/admin/bibit" },
        { name: "Botol", href: "/admin/botol" },
        { name: "Produk", href: "/admin/produk" },
        { name: "Kategori", href: "/admin/kategori" },
        { name: "Voucher", href: "/admin/voucher" },
      ]
    },
    { name: "Pelanggan", href: "/admin/pelanggan", icon: Users },
    { name: "Karyawan", href: "/admin/karyawan", icon: Users },
    { 
      name: "Pengaturan", 
      href: "/admin/pengaturan", 
      icon: Settings,
      subItems: [
        { name: "Personalisasi AI", href: "/admin/pengaturan/ai" },
        { name: "Integrasi API", href: "/admin/pengaturan/api" },
        { name: "Metode Pembayaran", href: "/admin/pengaturan/pembayaran" },
        { name: "Webhook Logs", href: "/admin/pengaturan/mayar-debug" },
        { name: "Akun Saya", href: "/admin/pengaturan/akun" },
      ]
    },
  ];

  return (
    <div className="admin-layout" style={{ display: "flex", overflow: "hidden", background: "var(--bg-color)" }}>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="pro-sidebar-overlay" 
          onClick={closeMobileDrawer}
          aria-hidden="true"
        />
      )}
      <aside id="admin-sidebar" className={`pro-sidebar ${isCollapsed ? "collapsed" : ""} ${isMobileOpen ? "mobile-open" : ""}`} aria-label="Navigasi Admin">
        <button
          type="button"
          className="sidebar-collapser"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          aria-expanded={!isCollapsed}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        
        <div className="sidebar-layout">
          <div className="sidebar-header" style={{ justifyContent: "space-between" }}>
            <Link href="/admin" className="pro-sidebar-logo">
              <div className="logo-icon">E</div>
              <h5>Ela Parfum</h5>
            </Link>
            <button
              type="button"
              className="admin-sidebar-close"
              onClick={closeMobileDrawer}
              aria-label="Tutup menu navigasi"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="sidebar-content">
            <nav className="menu">
              <ul>
                <li className="menu-header"><span>UTAMA</span></li>
                {navItems.map((item) => {
                  const hasSubItems = !!item.subItems;
                  const isRouteActive = item.href === "/admin" 
                    ? pathname === "/admin" 
                    : hasSubItems
                      ? item.subItems!.some(sub => pathname.startsWith(sub.href)) || pathname.startsWith(item.href)
                      : pathname.startsWith(item.href);
                      
                  const isOpen = openMenus[item.name] || isRouteActive; 
                  
                  const Icon = item.icon;
                  
                  return (
                    <li key={item.name} className={`menu-item ${hasSubItems ? 'sub-menu' : ''} ${isOpen && hasSubItems ? 'open' : ''} ${isRouteActive && !hasSubItems ? 'active' : ''}`}>
                      <a onClick={() => hasSubItems ? toggleSubmenu(item.name) : (() => { router.push(item.href); setIsMobileOpen(false); })()}>
                        <span className="menu-icon">
                          <Icon size={18} />
                        </span>
                        <span className="menu-title">{item.name}</span>
                      </a>
                      
                      {hasSubItems && (
                        <div className="sub-menu-list">
                          <ul>
                            {item.subItems!.map(sub => {
                              const isSubActive = pathname === sub.href;
                              return (
                                <li key={sub.name} className={`menu-item ${isSubActive ? 'active' : ''}`}>
                                  <Link href={sub.href} onClick={() => setIsMobileOpen(false)}>
                                    <span className="menu-title">{sub.name}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
          
          <div className="sidebar-footer">
            <button 
              onClick={handleLogout}
              style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--c-rose)", background: "transparent", border: "none", cursor: "pointer", fontSize: "0.9rem", fontWeight: 500, width: "100%" }}
            >
              <LogOut size={18} />
              <span style={{ display: isCollapsed ? "none" : "block" }}>Keluar Dasbor</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-content-wrapper" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <header className="admin-header" style={{ height: 72, flexShrink: 0, background: "var(--c-surface-1)", borderBottom: "1px solid var(--c-border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 var(--admin-pad-x, 32px)", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <button 
              ref={hamburgerRef}
              type="button"
              className="admin-hamburger"
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              aria-label="Buka menu navigasi"
              aria-expanded={isMobileOpen}
              aria-controls="admin-sidebar"
              style={{ display: "none", background: "none", border: "none", color: "var(--c-ink)", cursor: "pointer", padding: 0, flexShrink: 0 }}
            >
              <Menu size={22} aria-hidden="true" />
            </button>
            <div style={{ fontWeight: 500, color: "var(--c-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {navItems.find(n => pathname === n.href || pathname.startsWith(n.href + "/"))?.name || "Dashboard"}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
            <ThemeToggle />
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--c-border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.85rem", fontWeight: 600, color: "var(--c-ink)" }}>
              A
            </div>
          </div>
        </header>
        
        <div className="admin-scroll-body" style={{ padding: "var(--admin-pad-x, 32px)", flex: 1, overflowY: "auto", overflowX: "hidden", background: "var(--bg-color)" }}>
          {children}
        </div>
      </main>
    </div>
  );
}
