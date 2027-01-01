/**
 * Publica em `--keyboard-inset` a altura da janela coberta pelo teclado. No
 * Safari do iPhone o teclado encolhe só o viewport visual, e a navegação fixa
 * ficaria embaixo dele. No Chrome do Android quem resolve é o
 * `interactive-widget=resizes-content` do index.html, e aqui o valor fica 0.
 */
import { useEffect } from 'react';

export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      // Abaixo disso é a barra do navegador aparecendo, não o teclado.
      document.documentElement.style.setProperty('--keyboard-inset', `${covered > 80 ? covered : 0}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
}
