import { describe, expect, it } from 'vitest';
import { api } from './services/api';

describe('EduRisk AI Frontend API Client', () => {
  it('exposes all required backend endpoint methods', () => {
    expect(typeof api.health).toBe('function');
    expect(typeof api.dashboard).toBe('function');
    expect(typeof api.predict).toBe('function');
    expect(typeof api.comparison).toBe('function');
    expect(typeof api.simulate).toBe('function');
    expect(typeof api.datasetSummary).toBe('function');
    expect(typeof api.researchInsights).toBe('function');
  });
});
