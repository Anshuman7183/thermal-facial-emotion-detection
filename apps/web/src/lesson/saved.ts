/** Saves and opens lessons. These are the exact fields that leave the browser. */
import { headsIn } from '../engine/counting'
import { askApi, ApiProblem } from '../lib/api'
import type { Lesson, LessonHead, LessonSource } from './lesson'

interface ApiLessonHead {
  id: string
  title: string
  source: LessonSource
  started_at: string
  duration_seconds: number
}

interface ApiLesson extends ApiLessonHead {
  note: string
  minutes: {
    minute: number
    frames: number
    heads_found: number
    facing_front: number
    turned_away: number
    unclear: number
  }[]
}

type OnWaking = () => void

const address = (id: string) => `/lessons/${encodeURIComponent(id)}`

export function toApi(lesson: Lesson): Omit<ApiLesson, 'id'> {
  return {
    title: lesson.title,
    note: lesson.note,
    source: lesson.source,
    started_at: lesson.startedAt,
    duration_seconds: lesson.seconds,
    minutes: lesson.minutes.map(({ minute, frames, sum }) => ({
      minute,
      frames,
      heads_found: headsIn(sum),
      facing_front: sum.front,
      turned_away: sum.away,
      unclear: sum.unsure,
    })),
  }
}

const headFromApi = (lesson: ApiLessonHead): LessonHead => ({
  id: lesson.id,
  title: lesson.title,
  source: lesson.source,
  startedAt: lesson.started_at,
  seconds: lesson.duration_seconds,
})

export const fromApi = (lesson: ApiLesson): Lesson => ({
  ...headFromApi(lesson),
  note: lesson.note,
  minutes: lesson.minutes.map((m) => ({
    minute: m.minute,
    frames: m.frames,
    sum: { front: m.facing_front, away: m.turned_away, unsure: m.unclear },
  })),
})

export async function listLessons(onWaking?: OnWaking): Promise<LessonHead[]> {
  return (await askApi<ApiLessonHead[]>('GET', '/lessons', undefined, onWaking)).map(headFromApi)
}

export async function openLesson(id: string, onWaking?: OnWaking): Promise<Lesson> {
  return fromApi(await askApi<ApiLesson>('GET', address(id), undefined, onWaking))
}

export async function saveLesson(lesson: Lesson, onWaking?: OnWaking): Promise<void> {
  await askApi('PUT', address(lesson.id), toApi(lesson), onWaking)
}

export async function changeLesson({ id, title, note }: Lesson, onWaking?: OnWaking) {
  await askApi('PATCH', address(id), { title, note }, onWaking)
}

export async function deleteLesson(id: string, onWaking?: OnWaking): Promise<void> {
  try {
    await askApi('DELETE', address(id), undefined, onWaking)
  } catch (error) {
    // It is gone already, for example after a try whose answer got lost.
    if (!(error instanceof ApiProblem && error.status === 404)) throw error
  }
}
