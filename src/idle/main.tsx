import React from 'react';
import ReactDOM from 'react-dom/client';
import '../village/village.css';
import './idle.css';
import { IdleApp } from './IdleApp';
import { CardJumboProvider } from '../proto/components/CardJumbo';
import { GameTooltip } from '../proto/components/GameTooltip';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <CardJumboProvider><IdleApp /></CardJumboProvider>
    <GameTooltip enableTitles />
  </React.StrictMode>,
);
