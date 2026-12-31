/** The title and description of each page. pages-plugin.ts puts them into the finished HTML. */

export const SITE_NAME = 'Thermal Facial Emotion Detection'

export const PAGES = {
  '/': {
    title: 'Home',
    description:
      'A research demo that counts how many students face the front, and tries to read an acted emotion from the heat of a face. Everything runs in your browser.',
  },
  '/class-view': {
    title: 'Class view',
    description:
      'Count how many students in a video face the front, as totals for the whole class. The video never leaves your browser. Two sample clips are ready to try.',
  },
  '/thermal-close-up': {
    title: 'Thermal close-up',
    description:
      'Can a computer read an acted emotion from the heat of a face? Try our own small model, and see its whole test on people it had never seen, next to guessing.',
  },
  '/lessons': {
    title: 'Lessons',
    description:
      'Save the class totals of a lesson and open them later. No email address is needed, and nothing about one student is ever saved.',
  },
  '/lessons/example': {
    title: 'Example lesson',
    description:
      'A lesson report with made-up numbers: averages, a timeline by minute, and the minutes that are worth a look.',
  },
  '/how-it-works': {
    title: 'How it works',
    description:
      'How the class view counts, how the thermal model was tested, what both get wrong, and the privacy rules.',
  },
} as const

export type PagePath = keyof typeof PAGES

export const fullTitle = (page: string) => `${page} | ${SITE_NAME}`
