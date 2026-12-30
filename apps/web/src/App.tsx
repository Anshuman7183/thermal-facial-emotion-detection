import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { ClassView } from './pages/ClassView'
import { Home } from './pages/Home'
import { HowItWorks } from './pages/HowItWorks'
import { ExampleLesson, NewLesson, SavedLesson } from './pages/Lesson'
import { Lessons } from './pages/Lessons'
import { NotFound } from './pages/NotFound'
import { ThermalCloseUp } from './pages/ThermalCloseUp'

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="class-view" element={<ClassView />} />
        <Route path="thermal-close-up" element={<ThermalCloseUp />} />
        <Route path="lessons" element={<Lessons />} />
        <Route path="lessons/new" element={<NewLesson />} />
        <Route path="lessons/example" element={<ExampleLesson />} />
        <Route path="lessons/:id" element={<SavedLesson />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
