import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { AuthProvider, useAuth } from './AuthProvider';
import { WarehouseProvider } from './WarehouseProvider';
import { App } from './App';
import './styles.css';

function SessionWorkspace() {
  const { sessionGeneration } = useAuth();
  return <WarehouseProvider key={sessionGeneration}><App /></WarehouseProvider>;
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter><AuthProvider><SessionWorkspace /></AuthProvider></BrowserRouter>,
);
