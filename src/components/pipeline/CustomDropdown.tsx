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
  buttonClassName?: string;
  isStatus?: boolean;
  width?: string;
  size?: 'sm' | 'md';
  minMenuWidth?: string;
  disabled?: boolean;
}

export default function CustomDropdown({
  value,
  options,
  onChange,
  placeholder,
  className = '',
  buttonClassName = '',
  isStatus = false,
  width,
  size = 'sm',
  minMenuWidth,
  disabled = false,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [coords, setCoords] = useState<{ top: number; left: number; buttonWidth: number }>({ top: 0, left: 0, buttonWidth: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value) || (placeholder ? undefined : options[0]);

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
        buttonWidth: rect.width,
      });
    }
  };

  const toggleDropdown = () => {
    if (disabled) return;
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
  const isMd = size === 'md';
  const defaultWidth = width || (isStatus ? 'clamp(76px, 5.5vw, 96px)' : 'clamp(92px, 7vw, 120px)');
  const buttonWidth = isMd ? width || '100%' : defaultWidth;

  return (
    <div className={`relative inline-block text-left ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={toggleDropdown}
        className={`inline-flex items-center justify-between gap-1.5 rounded-[var(--radius-sm)] border font-semibold transition-all select-none ${
          disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:shadow-sm'
        } ${
          isMd ? 'px-3 py-2 text-xs' : 'px-1.5 sm:px-2 py-0.5 sm:py-1'
        } ${
          isColored
            ? disabled ? '' : 'hover:brightness-95'
            : disabled ? '' : 'hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-focus)]'
        } ${isOpen ? 'ring-2 ring-[var(--color-primary)]/20 border-[var(--border-focus)]' : ''} ${buttonClassName}`}
        style={{
          backgroundColor: isColored ? selectedOption.bg : 'var(--bg-app)',
          borderColor: isColored
            ? selectedOption.value === 'new' || selectedOption.value === 'passed'
              ? 'var(--border-subtle)'
              : 'transparent'
            : 'var(--border-subtle)',
          color: isColored ? selectedOption.color : selectedOption ? 'var(--text-primary)' : 'var(--text-muted)',
          width: buttonWidth,
          minWidth: isMd ? undefined : buttonWidth,
          fontSize: isMd ? 'var(--text-xs)' : 'clamp(9.5px, 0.65vw + 2px, 11.5px)',
        }}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder || 'Select'}</span>
        {!disabled && (
          <FontAwesomeIcon
            icon={faChevronDown}
            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 opacity-60 flex-shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {isOpen && mounted &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-[9999] rounded-[var(--radius-lg)] border shadow-2xl p-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              minWidth: minMenuWidth || (isMd ? `${coords.buttonWidth || 192}px` : '12rem'),
              width: isMd ? `${coords.buttonWidth || 192}px` : undefined,
              maxWidth: '90vw',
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
