import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { OverviewDashboard } from './pages/OverviewDashboard';
import { EarlyPrediction } from './pages/EarlyPrediction';
import { ComparisonLab } from './pages/ComparisonLab';
import { ExplainableAI } from './pages/ExplainableAI';
import { WhatIfSimulator } from './pages/WhatIfSimulator';
import { DatasetExplorer } from './pages/DatasetExplorer';
import { ModelEvaluation } from './pages/ModelEvaluation';
import { InterventionIntelligence } from './pages/InterventionIntelligence';
import { ResearchInsights } from './pages/ResearchInsights';
import { ModelTransparency } from './pages/ModelTransparency';

export function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<OverviewDashboard />} />
              <Route path="/predict" element={<EarlyPrediction />} />
              <Route path="/comparison" element={<ComparisonLab />} />
              <Route path="/explainability" element={<ExplainableAI />} />
              <Route path="/simulator" element={<WhatIfSimulator />} />
              <Route path="/dataset" element={<DatasetExplorer />} />
              <Route path="/evaluation" element={<ModelEvaluation />} />
              <Route path="/interventions" element={<InterventionIntelligence />} />
              <Route path="/insights" element={<ResearchInsights />} />
              <Route path="/transparency" element={<ModelTransparency />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}

export default App;
