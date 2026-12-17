import React from 'react';
import { Tool } from '../types';
import { CronGen } from './tools/cron-gen';
import { JsonSuite } from './tools/json-suite';
import { UuidGen } from './tools/uuid-gen';
import { JwtAnalyzer } from './tools/jwt-analyzer';
import { RegexPlayground } from './tools/regex-playground';
import { Base64Tool } from './tools/base64-tool';
import { ImageCompressor } from './tools/image-compressor';
import { CaseTransform } from './tools/case-transform';
import { LatencyVisualizer } from './tools/latency-visualizer';
import { UuidExtractor } from './tools/uuid-extractor';
import { MermaidEditor } from './tools/mermaid-editor';
import { DefaultTool } from './tools/default-tool';

interface ToolWorkspaceProps {
  tool: Tool;
  onBack: () => void;
}

export const ToolWorkspace: React.FC<ToolWorkspaceProps> = ({ tool, onBack }) => {
  switch (tool.id) {
    case 'cron-gen':
      return <CronGen tool={tool} onBack={onBack} />;
    case 'json-suite':
      return <JsonSuite tool={tool} onBack={onBack} />;
    case 'uuid-gen':
      return <UuidGen tool={tool} onBack={onBack} />;
    case 'jwt-analyzer':
      return <JwtAnalyzer tool={tool} onBack={onBack} />;
    case 'regex-playground':
      return <RegexPlayground tool={tool} onBack={onBack} />;
    case 'base64':
      return <Base64Tool tool={tool} onBack={onBack} />;
    case 'image-compressor':
      return <ImageCompressor tool={tool} onBack={onBack} />;
    case 'case-transform':
      return <CaseTransform tool={tool} onBack={onBack} />;
    case 'latency-visualizer':
      return <LatencyVisualizer tool={tool} onBack={onBack} />;
    case 'uuid-extractor':
      return <UuidExtractor tool={tool} onBack={onBack} />;
    case 'mermaid-editor':
      return <MermaidEditor tool={tool} onBack={onBack} />;
    default:
      return <DefaultTool tool={tool} onBack={onBack} />;
  }
};
