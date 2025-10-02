// Typography utilities matching Figma design system
// Font family: Onest

export const typography = {
  // Caption (Bold): SemiBold, 12px, weight 600, lineHeight 20
  captionBold: 'font-semibold text-xs leading-5 tracking-[-0.3px]',
  
  // Caption: Regular, 12px, weight 400, lineHeight 20
  caption: 'font-normal text-xs leading-5 tracking-[-0.3px]',
  
  // Paragraph: Regular, 16px, weight 400, lineHeight 24
  paragraph: 'font-normal text-base leading-6 tracking-[-0.32px]',
  
  // Paragraph (Bold): SemiBold, 16px, weight 600, lineHeight 24
  paragraphBold: 'font-semibold text-base leading-6 tracking-[-0.32px]',
  
  // Heading: SemiBold, 24px, weight 600, lineHeight 32
  heading: 'font-semibold text-2xl leading-8 tracking-[-0.6px]',
  
  // Heading Large (Bold): SemiBold, 32px, weight 600, lineHeight 40
  headingLarge: 'font-semibold text-3xl leading-10 tracking-[-1.28px]',
  
  // Overline: Bold, 12px, weight 700, lineHeight 16
  overline: 'font-bold text-xs leading-4 tracking-[0.24px] uppercase',
} as const;

export const colors = {
  // Neutral colors
  neutral: {
    0: '#ffffff',      // Neutral/0
    200: '#f0edeb',    // Neutral/200
    300: '#d3ccc5',    // Neutral/300
    400: '#a8a199',    // Neutral/400
    500: '#7f7871',    // Neutral/500
    700: '#3f3d3b',    // Neutral/700
    900: '#0b0a0a',    // Neutral/900
  },
  
  // Brand colors
  lime: {
    700: '#109317',    // Lime/700
  },
  
  // Blue colors
  blue: {
    200: '#d1ddff',    // Blue/200
    500: '#527fff',    // Blue/500
    700: '#1440b8',    // Blue/700
  },
} as const;
