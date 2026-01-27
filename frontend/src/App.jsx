import { Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Home from './components/pages/Home';
import Marketplace from './components/pages/Marketplace';
import AssetDetail from './components/pages/AssetDetail';
import CreateAsset from './components/pages/CreateAsset';
import Staking from './components/pages/Staking';
import Governance from './components/pages/Governance';
import Portfolio from './components/pages/Portfolio';
import Profile from './components/pages/Profile';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/asset/:id" element={<AssetDetail />} />
        <Route path="/create" element={<CreateAsset />} />
        <Route path="/staking" element={<Staking />} />
        <Route path="/governance" element={<Governance />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </Layout>
  );
}

export default App;
