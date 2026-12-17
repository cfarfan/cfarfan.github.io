import React from 'react';
import { Tool } from '../types';

interface ToolCardProps {
  tool: Tool;
  colorIndex?: number;
}

const BADGE_MAP: Record<string, string> = {
  'cron-gen': 'CRON',
  'json-suite': 'JSON',
  'uuid-gen': 'UUID',
  'jwt-analyzer': 'JWT',
  'regex-playground': 'REGX',
  'base64': 'B64',
  'image-compressor': 'IMG',
  'case-transform': 'CASE',
  'latency-visualizer': 'PING',
  'uuid-extractor': 'FIND',
  'mermaid-editor': 'FLOW',
};

export const ToolCard: React.FC<ToolCardProps> = ({ tool, colorIndex = 0 }) => {
  const shortCode = BADGE_MAP[tool.id] || tool.id.slice(0, 4).toUpperCase();

  return (
    <div className={`util-card c-${colorIndex % 5}`}>
      <div className="util-card-top">
        <span className="util-badge">{shortCode}</span>
        <span className="util-tag">{tool.badge || tool.category}</span>
      </div>

      <h3>{tool.name}</h3>
      <p>{tool.description}</p>

      <span className="lbtn sm mt-auto">Open tool →</span>
    </div>
  );
};
