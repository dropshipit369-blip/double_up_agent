import React from 'react';
import { soundEngine } from '../services/soundEngine';
import {
  AUSTRALIAN_CITY_PRESETS,
  UserLocationProfile,
  findNearestAustralianCity,
} from '../services/locationService';
import { Menu, X, MapPin, Navigation, ChevronRight } from 'lucide-react';

interface HeaderProps {
  menuLabel: string;
  subMenuLabel: string;
  activeLocation: UserLocationProfile;
  onSelectLocationProfile: (loc: UserLocationProfile) => void;
  onGoHome: () => void;
  isCopilotOpen: boolean;
  onToggleCopilot: () => void;
  isMobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  menuLabel,
  subMenuLabel,
  activeLocation,
  onSelectLocationProfile,
  onGoHome,
  isCopilotOpen,
  onToggleCopilot,
  isMobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const handleDetectGps = () => {
    soundEngine.playMechanicalClick();
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const matched = findNearestAustralianCity(
            pos.coords.latitude,
            pos.coords.longitude
          );
          onSelectLocationProfile(matched);
        },
        () => {
          // Keep current preset if denied
        }
      );
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A0C10]/90 backdrop-blur-md border-b border-[#232936]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark + Mobile Menu Toggle + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playMechanicalClick();
              onToggleMobileMenu();
            }}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            className="lg:hidden p-2 border border-[#232936] bg-[#141821] text-[#F3F5F8] hover:border-[#B8F25A] cursor-pointer shrink-0 transition-colors"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playMechanicalClick();
              onGoHome();
            }}
            className="text-lg font-extrabold tracking-tight text-[#F3F5F8] font-display whitespace-nowrap shrink-0 cursor-pointer text-left hover:text-[#B8F25A] transition-colors"
          >
            FlipManifest
          </button>

          <nav
            aria-label="Current Location Breadcrumb"
            className="hidden sm:flex items-center gap-1.5 text-xs text-[#7C879B] pl-3 border-l border-[#232936] min-w-0"
          >
            <span className="font-mono text-[#9AA5B8] whitespace-nowrap">{menuLabel}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#4B566B] shrink-0" />
            <span className="font-medium text-[#F3F5F8] truncate">{subMenuLabel}</span>
          </nav>
        </div>

        {/* Zone 2: Compact Australian City & GPS Control */}
        <div className="hidden md:flex items-center bg-[#141821] border border-[#232936] px-2.5 py-1.5 text-xs shrink-0 hover:border-[#353F54] transition-colors">
          <MapPin className="w-3.5 h-3.5 text-[#B8F25A] mr-1.5 shrink-0" />
          <select
            aria-label="Select Australian Sourcing City"
            value={activeLocation.id}
            onChange={(e) => {
              const next = AUSTRALIAN_CITY_PRESETS[e.target.value];
              if (next) {
                soundEngine.playMechanicalClick();
                onSelectLocationProfile(next);
              }
            }}
            className="bg-transparent text-[#F3F5F8] font-medium focus:outline-none cursor-pointer pr-1"
          >
            {Object.values(AUSTRALIAN_CITY_PRESETS).map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.city}, {preset.state}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDetectGps}
            title="Use GPS location"
            className="ml-2 pl-2 border-l border-[#232936] text-[#7EB4FF] hover:text-[#B8F25A] font-mono text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Navigation className="w-3 h-3" />
            <span>GPS</span>
          </button>
        </div>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playMechanicalClick();
              onToggleCopilot();
            }}
            className={`px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCopilotOpen
                ? 'bg-[#1A1F2B] text-[#F3F5F8] border border-[#B8F25A]'
                : 'manifest-btn-primary'
            }`}
          >
            {isCopilotOpen ? 'Close Copilot' : 'Ask Copilot'}
          </button>
        </div>
      </div>
    </header>
  );
};
