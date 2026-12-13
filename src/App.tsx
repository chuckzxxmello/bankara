import { LocalApp } from './local/LocalApp';
import { AppRouter } from './routes/AppRouter';
import '@carbon/styles/css/styles.css';
import './App.css';

function App() {
  return import.meta.env.MODE === 'legacy' ? <AppRouter /> : <LocalApp />;
}

export default App;
