# Rule: Apple SF Symbols Iconography Standard

## 1. Iconography Standard
- The sole design system and visual reference for icons in this project is **Apple SF Symbols** (https://developer.apple.com/sf-symbols/).
- Do not re-install legacy icon libraries (`lucide-react`, `@fortawesome/*`, `react-icons`) unless explicitly directed by the user.

## 2. Web Implementation Rules
SF Symbols are native Apple vector resources. When bringing SF Symbols into this Next.js project:
1. **Component Pattern**: Implement symbols as lightweight, typed SVG React components (e.g., in `src/components/icons/` or dedicated UI component files).
2. **Color Invariant**: Always use `currentColor` for `fill` and/or `stroke` attributes so icons inherit parent typography colors and Tailwind text utilities (e.g. `text-[var(--text-muted)]`, `hover:text-white`).
3. **Dimensions & Sizing**: Use consistent Tailwind size classes (`w-4 h-4`, `w-5 h-5`) with standard `viewBox` coordinates (typically `0 0 24 24` or `0 0 16 16`).
4. **Accessibility**: Include `aria-hidden="true"` on decorative icons and provide `<span className="sr-only">` or `aria-label` for standalone icon buttons.

## 3. Apple Licensing Guardrail
- SF Symbols are subject to Apple license agreements (primarily intended for Apple platform experiences and mockups). Custom web SVGs representing SF Symbol glyphs should avoid Apple-trademarked hardware symbols (e.g., Apple logo, FaceID, AirPods).
