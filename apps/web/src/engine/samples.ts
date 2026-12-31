/** The sample clips. A clip downloads only when its button is pressed. See docs/DATA.md. */
import type { ClassSize } from './boxes'
import type { BigFile } from './files'
import { PLACES } from './room'

/** The name of each file holds the start of its SHA-256. files.test.ts checks it. */
export interface Sample extends BigFile {
  /** For links: /class-view?sample=lecture-hall */
  id: string
  name: string
  /** Where the camera stands in this clip. */
  place: (typeof PLACES)[number]
  size: ClassSize
  title: string
  maker: string
  page: string
  /** What we did to the clip. */
  changes: string
  /** What to know about its counts. */
  note: string
}

export const SAMPLES: Sample[] = [
  {
    id: 'lecture-hall',
    name: 'Full lecture hall',
    url: '/samples/lecture-hall-9c41a803.mp4',
    bytes: 3_461_149,
    place: 'Back wall',
    size: 'large',
    title: 'Lecture Hall with Engaged University Students',
    maker: 'This And No Internet 25',
    page: 'https://www.pexels.com/video/lecture-hall-with-engaged-university-students-37451040/',
    changes:
      'We used only the first 1.5 seconds, before the camera turns away. We cut off the ceiling and the nearest row, held the picture still, and made it smaller. It plays at half speed, forwards and then backwards.',
    note: 'Heads that are behind someone, cut off at the edge or very close to the camera can be missed.',
  },
  {
    id: 'small-class',
    name: 'Small class',
    url: '/samples/small-class-8a162665.mp4',
    bytes: 1_901_290,
    place: 'At the board',
    size: 'small',
    title: 'Students Listening to the Professor',
    maker: 'Yan Krukau',
    page: 'https://www.pexels.com/video/students-listening-to-the-professor-8198513/',
    changes: 'We only made the picture and the file smaller.',
    note: 'The lecturer is counted too, whenever their head is in the picture. To leave them out, tick “Count only inside a box”. For a moment, the model also takes a bag and a hand for heads.',
  },
]
