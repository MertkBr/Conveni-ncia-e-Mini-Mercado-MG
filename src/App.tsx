import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Index from './pages/Index';

// HashRouter: funciona em qualquer subpasta (GitHub Pages) e dentro de
// WebViews de APK/EXE, sem precisar de configuração de servidor.
function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Index />} />
      </Routes>
    </Router>
  );
}

export default App;
