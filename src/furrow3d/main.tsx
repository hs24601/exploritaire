// Furrow in 3D: the same farm and the same golf as furrow.html, in a valley you can stand in. Both pages share one save.
import { createRoot } from 'react-dom/client';
import { DragLayer } from '../village/ui/drag';
import { Furrow } from '../furrow/Page';
import { Graphics } from './Graphics';
import { World3D } from './World3D';
import './furrow3d.css';

createRoot(document.getElementById('root')!).render(<DragLayer><Furrow World={World3D} look=" is-3d" fanfare={5200} settings={<Graphics />} /></DragLayer>);
