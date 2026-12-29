import { Layout } from './components/Layout'
import { About } from './pages/About'
import { Art } from './pages/Art'
import { Home } from './pages/Home'
import { MagnetTiles } from './pages/MagnetTiles'
import { NotFound } from './pages/NotFound'
import { Projects } from './pages/Projects'
import { Puzzles } from './pages/Puzzles'
import { Thirteen } from './pages/Thirteen'
import { Tilt } from './pages/Tilt'
import { Router, useRouter } from './router'

const ROUTES: Record<string, { title: string; Page: () => React.JSX.Element }> = {
  '/': { title: 'Home', Page: Home },
  '/about': { title: 'About', Page: About },
  '/art': { title: 'Generative art', Page: Art },
  '/projects': { title: 'Projects', Page: Projects },
  '/projects/13': { title: '13', Page: Thirteen },
  '/puzzles': { title: 'Puzzles', Page: Puzzles },
  '/puzzles/magnet-tiles': { title: 'Magnet tiles', Page: MagnetTiles },
  '/puzzles/tilt': { title: 'Tilt', Page: Tilt },
}

function Routes() {
  const { path } = useRouter()
  const route = ROUTES[path] ?? { title: 'Page not found', Page: NotFound }
  return (
    <Layout title={route.title}>
      <route.Page />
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
