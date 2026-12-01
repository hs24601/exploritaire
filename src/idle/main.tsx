import React from 'react';
import ReactDOM from 'react-dom/client';
import '../village/village.css';
import './idle.css';
import { IdleApp } from './IdleApp';
import { GameTooltip } from '../proto/components/GameTooltip';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <IdleApp />
    <GameTooltip enableTitles />
  </React.StrictMode>,
);
