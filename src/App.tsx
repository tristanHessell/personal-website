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
import { isPath, type Path } from './routes'

const PAGES: Record<Path, () => React.JSX.Element> = {
  '/': Home,
  '/about': About,
  '/art': Art,
  '/projects': Projects,
  '/projects/13': Thirteen,
  '/puzzles': Puzzles,
  '/puzzles/magnet-tiles': MagnetTiles,
}

function Routes() {
  const { path } = useRouter()
  const Page = isPath(path) ? PAGES[path] : NotFound
  return (
    <Layout>
      <Page />
    </Layout>
  )
}

/** `initialPath` is for prerendering, where there is no address bar to read. */
export default function App({ initialPath }: { initialPath?: string }) {
  return (
    <Router initialPath={initialPath}>
      <Routes />
    </Router>
  )
}
