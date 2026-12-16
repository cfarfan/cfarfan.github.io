
import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/layout';
import { Tools } from './views/tools';
import { ToolDetail } from './views/tool-detail';
import { Blog } from './views/blog';
import { About } from './views/about';

const App: React.FC = () => {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Tools />} />
          <Route path="/tools/:id" element={<ToolDetail />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/about" element={<About />} />
          {/* Use Navigate for cleaner catch-all behavior */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
};

export default App;
