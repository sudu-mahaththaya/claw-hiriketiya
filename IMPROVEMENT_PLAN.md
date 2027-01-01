# CLAW Hiriketiya - Comprehensive Improvement Plan

## Project Audit Summary
**Project**: Claw Hiriketiya - Restaurant · Lounge · Club website  
**Current State**: React + TypeScript + Vite + Tailwind CSS project  
**Goal**: Professional-grade improvements across all fronts

---

## 1. Accessibility (a11y) Improvements

### Current Issues Found:
- Missing ARIA labels on interactive elements
- Insufficient color contrast (need to verify against WCAG AA)
- Keyboard navigation gaps
- Missing focus states
- Landmark region improvements needed

### Improvements:
- [x] Add ARIA labels to all interactive elements
- [x] Add focus-visible styles
- [x] Improve heading hierarchy (h1-h6 proper order)
- [x] Add skip-to-content link (already present ✓)
- [x] Add aria-current="page" for active nav links
- [x] Improve form labeling and error association
- [x] Add role="status" for live region messages

---

## 2. SEO Improvements

### Current Issues:
- Dynamic page titles via useEffect only (no server-side)
- Missing meta description optimization
- No Open Graph tags
- No Twitter card metadata
- Static robots.txt missing
- Missing structured data (Schema.org)

### Improvements:
- [ ] Add Helmet or react-helmet-async for consistent title/description
- [ ] Implement proper Open Graph meta tags
- [ ] Add Twitter card meta tags
- [ ] Create robots.txt
- [ ] Add sitemap generation
- [ ] Implement JSON-LD structured data for LocalBusiness, Event

---

## 3. Performance Optimizations

### Current Issues:
- Large hero video (~800KB) with autoplay
- Large WebP images (some >500KB)
- No image optimization/transformation
- No lazy load optimization beyond loading="lazy"
- No preconnect for external domains
- render-blocking resources

### Improvements:
- [ ] Optimize hero video (compress, lower bitrate)
- [ ] Implement Netlify Image CDN or imgix for on-the-fly optimization
- [ ] Add fetchPriority="high" to critical images
- [ ] Implement prioritized loading for above-the-fold content
- [ ] Add preconnect links for critical third-party domains
- [ ] Code split heavy components (Gallery, Reservation form)

---

## 4. Code Quality & TypeScript

### Current State:
- TypeScript passes with no errors
- Some `any` types could be more specific
- Component props could be more typed
- Utility types underutilized

### Improvements:
- [ ] Replace remaining `any` types with proper types
- [ ] Add JSDoc comments to complex types and functions
- [ ] Improve enum usage for ticketStatus, eventLifecycle
- [ ] Add type guards for API responses
- [ ] Create reusable type utilities

---

## 5. Responsive Design Enhancements

### Current State:
- Tailwind config is basic
- Some responsive classes present
- Need mobile-first verification

### Improvements:
- [ ] Verify all breakpoints work correctly
- [ ] Add mobile-specific improvements
- [ ] Touch target sizes ≥ 44px
- [ ] Horizontal scroll prevention
- [ ] Meta viewport optimization

---

## 6. User Experience Improvements

### Current Features:
- Live countdown timer
- Gallery lightbox
- Reservation WhatsApp flow
- VIP enquiry system
- Ticker/ticker text animation

### Improvements:
- [ ] Add loading skeletons for content
- [ ] Improve form validation UX
- [ ] Add micro-interactions to buttons
- [ ] Enhance countdown with localized formatting
- [ ] Add print-friendly styles
- [ ] Improve error messages and states

---

## 7. Build & Deployment

### Current:
- Vite config basic
- Netlify ready (dist folder present)
- Scripts for build-pages and upload

### Improvements:
- [ ] Add analysis with `vite-bundle-analyzer`
- [ ] Configure proper build caching
- [ ] Set up proper environment variable handling
- [ ] Add build notifications
- [ ] Configure proper PurgeCSS if needed

---

## 8. Testing

### Current:
- Basic test script in package.json
- No test infrastructure visible

### Improvements:
- [ ] Add Vitest/Testing Library setup
- [ ] Write unit tests for utility functions
- [ ] Write integration tests for key flows
- [ ] Add accessibility test with axe-core
- [ ] Add E2E test critical paths

---

*Plan generated for professional-grade CLAW Hiriketiya website improvement.*