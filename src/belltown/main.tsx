import { createRoot } from 'react-dom/client';
import { Graphics } from '../furrow3d/Graphics';
import { DragLayer } from '../village/ui/drag';
import { Belltown } from './Page';

createRoot(document.getElementById('root')!).render(<DragLayer><Belltown settings={<Graphics />} /></DragLayer>);
