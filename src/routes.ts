/**
 * Every page's path and title. The accessibility tests visit each of these, so
 * a page added here is checked without writing a new test.
 */
export const ROUTES = {
  '/': 'Home',
  '/about': 'About',
  '/art': 'Generative art',
  '/projects': 'Projects',
  '/projects/13': '13',
  '/puzzles': 'Puzzles',
  '/puzzles/magnet-tiles': 'Magnet tiles',
} as const

export type Path = keyof typeof ROUTES
