import { h, render } from 'preact';
import { GameBridge } from './bridge';
import { createGame } from './game/createGame';
import { App } from './ui/App';
import './ui/styles.css';

const gameContainer = document.getElementById('game-root');
const uiContainer = document.getElementById('ui-root');

if (!gameContainer || !uiContainer) {
  throw new Error('Missing #game-root or #ui-root mount element');
}

const bridge = new GameBridge();
createGame(gameContainer, bridge);
render(h(App, { bridge }), uiContainer);
