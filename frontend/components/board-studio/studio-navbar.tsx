'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CurrentUser } from '@/lib/api';
import { ShieldCheck, UserCheck, LogOut, TrainFront, HelpCircle, Store, BookmarkPlus, ArrowLeft, PackageCheck, FileText } from 'lucide-react';
import { clearAuth } from '@/lib/api';

interface StudioNavbarProps {
  currentView: 'home' | 'editor' | 'admin';
  activeStoreTab?: 'store' | 'my-store';
  savedBoardsCount?: number;
  isAdmin: boolean;
  currentUser: CurrentUser | null;
  onNavigateHome: () => void;
  onNavigateStore?: (tab: 'store' | 'my-store') => void;
  onOpenHelp: () => void;
  onToggleAdmin: () => void;
  onLogout?: () => void;
}

export const StudioNavbar: React.FC<StudioNavbarProps> = ({
  currentView,
  activeStoreTab = 'store',
  savedBoardsCount = 0,
  isAdmin,
  currentUser,
  onNavigateHome,
  onNavigateStore,
  onOpenHelp,
  onToggleAdmin,
  onLogout
}) => {
  const handleGoStore = (tab: 'store' | 'my-store') => {
    if (onNavigateStore) {
      onNavigateStore(tab);
    } else {
      onNavigateHome();
    }
  };

  return (
    <header className="main-navbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Link
          href="/"
          className="btn-nav-icon"
          title="Back to MSTS-GJS Store"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', textDecoration: 'none' }}
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="navbar-brand" onClick={() => handleGoStore('store')} style={{ cursor: 'pointer' }} title="Go to Template Store">
          <div className="brand-logo-icon overflow-hidden p-0.5">
            <Image
              src="/gjs-pro-logo.png"
              alt="GJS Production Logo"
              width={32}
              height={32}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="brand-titles">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <h1>GJS PRODUCTION</h1>
              <span className="online-tag">BOARD STUDIO</span>
            </div>
          </div>
        </div>
      </div>

      <div className="navbar-controls">
        {/* Easy Access: Template Store & My Store buttons */}
        {!isAdmin && (
          <div className="nav-store-group">
            <button
              type="button"
              className={`btn-nav-switch ${currentView === 'home' && activeStoreTab === 'store' ? 'active-home' : ''}`}
              onClick={() => handleGoStore('store')}
              title="Browse All Name Boards & Simulator Textures"
            >
              <Store size={14} /> Template Store
            </button>
            <button
              type="button"
              className={`btn-nav-switch ${currentView === 'home' && activeStoreTab === 'my-store' ? 'active-home' : ''}`}
              onClick={() => handleGoStore('my-store')}
              title="Access your saved creations in My Store"
            >
              <BookmarkPlus size={14} /> My Store {savedBoardsCount > 0 && <span className="nav-store-badge">{savedBoardsCount}</span>}
            </button>
          </div>
        )}

        {/* Role status pill */}
        <div className={`role-indicator ${isAdmin ? 'admin' : 'user'}`}>
          {isAdmin ? (
            <>
              <ShieldCheck size={14} />
              <span>Admin Mode (Template Creator)</span>
            </>
          ) : (
            <>
              <UserCheck size={14} />
              <span>User Mode (Locked UV Content)</span>
            </>
          )}
        </div>

        {/* PDF User Manual button */}
        <a
          href="/manuals/board-studio-user-manual.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-nav-switch"
          style={{
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'rgba(245, 158, 11, 0.16)',
            borderColor: 'rgba(245, 158, 11, 0.45)',
            color: '#fde68a',
          }}
          title="Open Board Studio PDF User Manual"
        >
          <FileText size={14} /> PDF Manual
        </a>

        {/* Help button */}
        <button
          type="button"
          className="btn-nav-icon"
          onClick={onOpenHelp}
          title="How it works (Admin vs User guide)"
        >
          <HelpCircle size={16} />
        </button>

        {/* Railway User Profile or Sign In / Register */}
        {currentUser ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link
              href="/dashboard/purchases"
              className="btn-nav-switch"
              style={{ textDecoration: 'none' }}
              title="View your paid assets & nameboard templates in MSTS Store"
            >
              <PackageCheck size={14} /> My Purchases
            </Link>

            <Link
              href={currentUser.is_staff ? "/admin-dashboard" : "/dashboard"}
              className="nav-user-profile"
              style={{ textDecoration: 'none', cursor: 'pointer' }}
              title={`Signed in as ${currentUser.username || currentUser.email} · ID: USR-${currentUser.id} (Click to open Dashboard)`}
            >
              <div className="user-avatar-circle" style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, borderWidth: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #ef3b2d, #ff8a1f)', color: '#fff', fontWeight: 800, borderRadius: '50%', boxShadow: '0 0 12px rgba(239, 59, 45, 0.4)' }}>
                <span>{(currentUser.username || 'U').charAt(0).toUpperCase()}</span>
              </div>
              <div className="nav-user-info">
                <span className="nav-user-name">{currentUser.username}</span>
                <span className="nav-user-id-badge" title="Unique Store User ID">USR-{currentUser.id}</span>
              </div>
            </Link>

            <button
              type="button"
              className="btn-nav-icon"
              onClick={() => {
                clearAuth();
                if (onLogout) onLogout();
              }}
              title="Log out of MSTS Store"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <Link
            href="/login?redirect=/board-studio"
            className="btn-nav-google-login"
            style={{ textDecoration: 'none' }}
            title="Sign in or Create Account to keep your unlocked templates safe"
          >
            <span>Sign In / Register</span>
          </Link>
        )}

        {/* Admin Login / Logout Switcher */}
        {isAdmin ? (
          <button
            type="button"
            className="btn-nav-switch admin-active"
            onClick={onToggleAdmin}
            title="Switch back to standard User content mode"
          >
            <LogOut size={14} /> Switch to User View
          </button>
        ) : (
          <button
            type="button"
            className="btn-nav-switch"
            onClick={onToggleAdmin}
            title="Access Admin Template Studio"
          >
            <ShieldCheck size={14} /> Admin Studio
          </button>
        )}
      </div>
    </header>
  );
};

