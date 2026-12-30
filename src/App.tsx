import { Layout } from './components/Layout'
import { About } from './pages/About'
import { Art } from './pages/Art'
import { Home } from './pages/Home'
import { MagnetTiles } from './pages/MagnetTiles'
import { NotFound } from './pages/NotFound'
import { Projects } from './pages/Projects'
import { Puzzles } from './pages/Puzzles'
import { Thirteen } from './pages/Thirteen'
import { Router, useRouter } from './router'
import { ROUTES, type Path } from './routes'

const PAGES: Record<Path, () => React.JSX.Element> = {
  '/': Home,
  '/about': About,
  '/art': Art,
  '/projects': Projects,
  '/projects/13': Thirteen,
  '/puzzles': Puzzles,
  '/puzzles/magnet-tiles': MagnetTiles,
}

const isPath = (path: string): path is Path => Object.hasOwn(ROUTES, path)

function Routes() {
  const { path } = useRouter()
  const known = isPath(path)
  const Page = known ? PAGES[path] : NotFound
  return (
    <Layout title={known ? ROUTES[path] : 'Page not found'}>
      <Page />
    </Layout>
  )
}

export default function App() {
  return (
    <Router>
      <Routes />
    </Router>
  )
}
