import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { SpriteCache } from './render/spriteCache';
import { requestPersistentStorage } from './storage/db';
import { HomeScreen } from './ui/home';
import { EditorShell } from './ui/shell';
import './ui/styles.css';

async function initNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.hide();
  } catch {
    // Ignorar si la plataforma no soporta StatusBar
  }
}

async function bootstrap(): Promise<void> {
  await requestPersistentStorage();
  await initNativeChrome();

  const root = document.getElementById('app');
  if (!root) return;

  const spriteCache = new SpriteCache();

  const home = new HomeScreen(spriteCache, {
    onOpenProject: (project) => {
      home.root.classList.add('hidden');
      shell.root.classList.remove('hidden');
      shell.openProject(project);
    },
  });

  const shell = new EditorShell(spriteCache, {
    onBackHome: () => {
      shell.root.classList.add('hidden');
      home.root.classList.remove('hidden');
      void home.refresh();
    },
  });

  shell.root.classList.add('hidden');
  root.append(home.root, shell.root);
  await home.refresh();
}

void bootstrap();
