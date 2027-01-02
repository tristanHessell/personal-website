import { Layout } from './components/Layout'
import { About } from './pages/About'
import { Art } from './pages/Art'
import { Home } from './pages/Home'
import { MagnetTiles } from './pages/MagnetTiles'
import { NotFound } from './pages/NotFound'
import { Projects } from './pages/Projects'
import { Puzzles } from './pages/Puzzles'
import { Thirteen } from './pages/Thirteen'
import { ThoughtPage } from './pages/ThoughtPage'
import { Thoughts } from './pages/Thoughts'
import { Router, useRouter } from './router'
import { isPagePath, type PagePath } from './routes'
import { thoughtPath, THOUGHTS } from './thoughts'

const PAGES: Record<PagePath, () => React.JSX.Element> = {
  '/': Home,
  '/about': About,
  '/art': Art,
  '/projects': Projects,
  '/projects/13': Thirteen,
  '/thoughts': Thoughts,
  '/puzzles': Puzzles,
  '/puzzles/magnet-tiles': MagnetTiles,
}

function Page({ path }: { path: string }) {
  if (isPagePath(path)) {
    const Component = PAGES[path]
    return <Component />
  }
  const thought = THOUGHTS.find((t) => thoughtPath(t) === path)
  return thought ? <ThoughtPage thought={thought} /> : <NotFound />
}

function Routes() {
  const { path } = useRouter()
  return (
    <Layout>
      <Page path={path} />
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
