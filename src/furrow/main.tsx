// Furrow: a farm that runs on golf, seen as a painted map.
import { createRoot } from 'react-dom/client';
import { DragLayer } from '../village/ui/drag';
import { Furrow } from './Page';
import { World } from './ui/World';

createRoot(document.getElementById('root')!).render(<DragLayer><Furrow World={World} /></DragLayer>);
