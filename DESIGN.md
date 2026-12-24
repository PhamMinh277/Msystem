# MSystem — Design System

## 1. Visual Theme & Atmosphere

MSystem is a calm, warm personal ecosystem for an overview dashboard, news, scheduling, and manual finance. Keep the interface focused and friendly rather than corporate or gamified, with a custom MSystem mark and recognizable section accents.

The calendar and all controls remain conventional, two-dimensional UI. Decorative 3D scenes vary by section (time orbit, news globe, finance coin) but never carry essential information or reduce readability.

## 2. Color Palette & Roles

```css
:root {
  --color-background: #f5f7f2;
  --color-background-rgb: 245 247 242;
  --color-surface: #ffffff;
  --color-surface-rgb: 255 255 255;
  --color-primary: #174e3a;
  --color-primary-rgb: 23 78 58;
  --color-accent: #f26a4b;
  --color-accent-rgb: 242 106 75;
  --color-text: #17231c;
  --color-text-rgb: 23 35 28;
  --color-muted: #5e6d64;
  --color-border: #dde5dd;
  --color-focus: #236bc2;
  --color-success: #237a57;
  --color-danger: #b33a32;
}
```

Use semantic variables in components. Check text, focus, and control contrast against their actual backgrounds; do not rely on color alone for status.

## 3. Typography Rules

- Use Be Vietnam Pro for Vietnamese interface text, with `system-ui`, sans-serif fallbacks.
- Use a clear type scale: 12px metadata, 14px secondary controls, 16px body, 20–24px section headings, 30–36px page heading.
- Body line-height is at least 1.5; Vietnamese long-form text uses at least 1.7.
- Keep calendar labels compact but never truncate dates or task names without an accessible full-value path.

## 4. Component Stylings

- Buttons: primary forest-green, secondary surface with border, destructive red text; each has default, hover, active, focus-visible, and disabled states.
- Calendar day: visible selected outline, today marker, and event indicators with text/shape in addition to color.
- Task/event card: title, local time, type, and completion state in a predictable order.
- Forms: persistent labels, concise help text, inline validation, and errors adjacent to the relevant field.
- Dialogs: semantic controls, keyboard-operable dismissal, managed focus, and a visible close action.
- Notification permission is requested only after the user enables reminders.

## 5. Layout Principles

- Desktop: compact left navigation and a clear central workspace for each ecosystem section.
- Mobile: compact four-item navigation and single-column module layouts; preserve all actions without horizontal scrolling.
- Calendar supports day, month, and year navigation. Selecting a day reveals that day's agenda.
- Use a consistent 4px spacing base with 8px rhythm for major gaps; content panels use fluid widths and a readable maximum.
- Keep the primary “Add schedule” action visible without obscuring calendar navigation.

## 6. Depth & Elevation

- Use one restrained shadow level for floating panels and dialogs; cards otherwise rely on surface contrast and borders.
- Ambient objects use layered CSS perspective, translucent rings, soft glows, and sparse particles; do not add a full-screen WebGL scene.
- Avoid blur-heavy surfaces and shadows that reduce text contrast.

## 7. Animation & Interaction

- Use slow, low-contrast ambient drift and a dimensional orbit object behind the interface.
- Use short opacity/transform transitions for state changes; do not animate layout dimensions.
- Keep ambient background motion running continuously without an in-app pause toggle; slow its animations when `prefers-reduced-motion` is enabled.
- Preserve the final semantic state and keyboard focus if an animation is interrupted.

## 8. Do's and Don'ts

### Do

1. Keep the overview concise and each module immediately usable.
2. Show the selected date and timezone context clearly.
3. Use native date/time semantics and localized formatting.
4. Provide keyboard access and visible focus for every control.
5. Ask for notification permission only in response to a user action.
6. Make empty, loading, saved, and error states explicit.
7. Respect reduced-motion and narrow-screen layouts.
8. Explain when Firebase or RSS configuration is missing and when data remains local.

### Don't

1. Don't make the calendar itself a 3D scene.
2. Don't use color alone to distinguish event types or status.
3. Don't claim a reminder was scheduled if notification permission or scheduling failed.
4. Don't claim cross-device sync or closed-tab push before the user configures and enables the relevant service.
5. Don't trigger browser permission prompts on page load.
6. Don't shrink text or controls to force a dense calendar onto mobile.
7. Don't let ambient animation compete with tasks, flash, or block the productivity view.
8. Don't silently discard invalid or unavailable local data.

## 9. Responsive Behavior

- Verify at 360px, 390px, 768px, 1024px, and 1440px widths.
- At narrow widths, collapse side panels into agenda sections and preserve date navigation.
- Use touch targets of at least 44×44px where practical.
- Support browser zoom and text scaling without clipping or horizontal overflow.
- Keep all essential calendar and schedule actions available when motion is disabled.

