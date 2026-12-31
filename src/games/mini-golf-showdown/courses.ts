export const COURSE_WIDTH = 160
export const COURSE_HEIGHT = 100

export type Point = { x: number; y: number }
export type Rect = { x: number; y: number; w: number; h: number }
export type Bumper = { x: number; y: number; r: number }

export type Course = {
  name: string
  tee: Point
  cup: Point
  walls: Rect[]
  bumpers: Bumper[]
  sand: Rect[]
  water: Rect[]
}

const point = (x: number, y: number): Point => ({ x, y })
const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })
const bumper = (x: number, y: number, r: number): Bumper => ({ x, y, r })

function course(name: string, tee: Point, cup: Point, extras: Partial<Pick<Course, 'walls' | 'bumpers' | 'sand' | 'water'>> = {}): Course {
  return { name, tee, cup, walls: [], bumpers: [], sand: [], water: [], ...extras }
}

export const COURSES: Course[] = [
  course('First Putt', point(20, 50), point(135, 50)),
  course('The Post', point(20, 50), point(140, 50), { walls: [rect(76, 38, 8, 24)] }),
  course('Sand Strip', point(20, 50), point(140, 50), { sand: [rect(70, 0, 22, 100)] }),
  course('Dog Leg', point(20, 80), point(135, 20), { walls: [rect(0, 45, 100, 6)] }),
  course('Pond', point(20, 50), point(140, 50), { water: [rect(65, 30, 30, 40)] }),
  course('Pinball', point(18, 50), point(142, 50), { bumpers: [bumper(60, 50, 7), bumper(92, 30, 6), bumper(92, 70, 6)] }),
  course('The Gate', point(20, 25), point(140, 75), { walls: [rect(78, 0, 6, 38), rect(78, 62, 6, 38)] }),
  course('Zigzag', point(15, 20), point(145, 80), { walls: [rect(50, 0, 6, 65), rect(105, 35, 6, 65)] }),
  course('Moat', point(20, 50), point(135, 50), { water: [rect(108, 26, 48, 10), rect(108, 64, 48, 10)] }),
  course('Beach', point(20, 80), point(140, 20), { sand: [rect(60, 20, 40, 60)], walls: [rect(76, 40, 8, 20)] }),
  course('Corridor', point(15, 50), point(145, 50), { walls: [rect(40, 30, 80, 5), rect(40, 65, 80, 5)], sand: [rect(70, 35, 20, 30)] }),
  course('Island Hop', point(15, 50), point(145, 50), { water: [rect(45, 0, 14, 38), rect(45, 62, 14, 38), rect(100, 0, 14, 38), rect(100, 62, 14, 38)] }),
  course('Bumper Wall', point(20, 50), point(140, 50), { bumpers: [bumper(80, 24, 8), bumper(80, 50, 8), bumper(80, 76, 8)] }),
  course('U-Turn', point(20, 78), point(20, 22), { walls: [rect(0, 47, 115, 6)] }),
  course('Box Canyon', point(15, 50), point(125, 50), { walls: [rect(105, 30, 40, 5), rect(105, 65, 40, 5), rect(105, 35, 5, 7), rect(105, 58, 5, 7)] }),
  course('Lake Side', point(20, 20), point(140, 80), { water: [rect(0, 55, 90, 45)], walls: [rect(110, 30, 6, 30)] }),
  course('Maze', point(12, 15), point(148, 15), { walls: [rect(35, 0, 5, 70), rect(75, 30, 5, 70), rect(115, 0, 5, 70)] }),
  course('Grand Finale', point(15, 50), point(145, 50), {
    walls: [rect(50, 25, 6, 50)],
    bumpers: [bumper(85, 22, 6), bumper(85, 78, 6)],
    sand: [rect(95, 35, 16, 30)],
    water: [rect(120, 0, 12, 34), rect(120, 66, 12, 34)],
  }),
]
