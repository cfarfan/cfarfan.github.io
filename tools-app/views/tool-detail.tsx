import React from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { TOOLS_DATA } from '../lib/constants';
import { ToolWorkspace } from '../components/tool-workspace';

export const ToolDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const tool = TOOLS_DATA.find((t) => t.id === id);

  if (!tool) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="w-full">
      <ToolWorkspace tool={tool} onBack={() => navigate('/')} />
    </div>
  );
};
