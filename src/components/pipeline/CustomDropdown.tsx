'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';

export interface DropdownOption {
  value: string;
  label: string;
  color?: string;
  bg?: string;
}

interface CustomDropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  isStatus?: boolean;
  width?: string;
}

export default function CustomDropdown({
  value,
  options,
  onChange,
  placeholder,
  className = '',
  isStatus = false,
  width,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuHeight = 220; // approximate max height
      const spaceBelow = window.innerHeight - rect.bottom;
      
      let top = rect.bottom + 4;
      if (spaceBelow < menuHeight && rect.top > menuHeight) {
        top = rect.top - menuHeight - 4;
      }
      
      setCoords({
        top: Math.max(8, top),
        left: Math.max(8, rect.left),
      });
    }
  };

  const toggleDropdown = () => {
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen(!isOpen);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }

    function handleScrollOrResize() {
      if (isOpen) {
        updatePosition();
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const isColored = isStatus && selectedOption?.bg && selectedOption?.color;
  const buttonWidth = width || (isStatus ? '108px' : '135px');

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleDropdown}
        className={`inline-flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold transition-all cursor-pointer select-none hover:shadow-sm ${
          isColored
            ? 'hover:brightness-95'
            : 'hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-focus)]'
        } ${isOpen ? 'ring-2 ring-[var(--color-primary)]/20 border-[var(--border-focus)]' : ''}`}
        style={{
          backgroundColor: isColored ? selectedOption.bg : 'var(--bg-app)',
          borderColor: isColored ? 'transparent' : 'var(--border-subtle)',
          color: isColored ? selectedOption.color : 'var(--text-secondary)',
          width: buttonWidth,
          minWidth: buttonWidth,
        }}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder || 'Select'}</span>
        <FontAwesomeIcon
          icon={faChevronDown}
          className={`w-2 h-2 opacity-60 flex-shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && mounted &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed w-48 z-[9999] rounded-[var(--radius-lg)] border shadow-2xl p-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: '0 12px 28px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div className="max-h-56 overflow-y-auto flex flex-col gap-1">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full flex items-center px-3 py-2 text-xs font-medium text-left rounded-[var(--radius-md)] transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)] font-semibold hover:bg-[var(--color-primary-subtle)]/80'
                        : 'text-[var(--text-primary)] hover:bg-[var(--color-primary-subtle)]/60 hover:text-[var(--color-primary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {opt.bg && opt.color && (
                        <span
                          className="w-2 h-2 rounded-full flex-none"
                          style={{ backgroundColor: opt.color }}
                        />
                      )}
                      <span>{opt.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
