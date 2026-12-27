
/**
 * Social links — configurable via environment variables.
 * Set VITE_SOCIAL_* in your .env to override defaults.
 */
export const SOCIAL_LINKS = [
  {
    name: 'LinkedIn',
    href: import.meta.env.VITE_SOCIAL_LINKEDIN || 'https://www.linkedin.com/in/aditya-s-tawde',
  },
  {
    name: 'GitHub',
    href: import.meta.env.VITE_SOCIAL_GITHUB || 'https://github.com/adityatawde9699',
  },
  {
    name: 'Instagram',
    href: import.meta.env.VITE_SOCIAL_INSTAGRAM || 'https://www.instagram.com/adityasuniltawde',
  },
  {
    name: 'Twitter',
    href: import.meta.env.VITE_SOCIAL_TWITTER || '#',
  },
].filter(link => link.href && link.href !== '#');

export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'adityatawde9699@gmail.com';

/** The PDF is exported from the Word file; see the README when updating it. */
export const RESUME_PATH = '/Aditya_Tawde_Resume.pdf';
export const RESUME_WORD_PATH = '/Aditya_Tawde_Resume.docx';

/** The blog (separate site). Shown in the main navigation. */
export const BLOG_URL = import.meta.env.VITE_BLOG_URL || 'https://coffeenme.vercel.app/';

export const GITHUB_USERNAME = import.meta.env.VITE_GITHUB_USERNAME || 'adityatawde9699';
