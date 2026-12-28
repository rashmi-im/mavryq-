import { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import type { NavItem } from '@/types'
import './AppLayout.css'

interface AppLayoutProps {
  navItems: NavItem[]
  roleLabel: string
}

export function AppLayout({ navItems, roleLabel }: AppLayoutProps) {
  // Start open on desktop (>= 1025px), closed on mobile (< 1025px)
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1025 : true
  })
  const location = useLocation()

  // Keep responsive on window resize
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 1025) {
        // Optional: keep user's explicit preference or stay open
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const activeItem = navItems.find((item) =>
    item.path === '/' || item.path === '/manager'
      ? location.pathname === item.path
      : location.pathname.startsWith(item.path)
  )

  return (
    <div className={`app-shell ${sidebarOpen ? 'app-shell--sidebar-open' : 'app-shell--sidebar-closed'}`}>
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        items={navItems}
        roleLabel={roleLabel}
      />

      <div className="app-shell__main">
        <Header
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          pageTitle={activeItem?.label ?? 'Dashboard'}
        />
        <main className="app-shell__content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
