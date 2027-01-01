/**
 * Rotas pelo hash (`#/registro/abc`). Existem para o botão voltar do Android
 * voltar uma tela em vez de fechar o app, e pelo hash porque o GitHub Pages
 * responde 404 a qualquer caminho que não seja um arquivo.
 */
import { useEffect, useState } from 'react';

export interface Route {
  /** Primeiro pedaço do caminho; vazio vira `historico`. */
  screen: string;
  /** O resto, na ordem. */
  args: string[];
}

function parse(): Route {
  const [screen = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { screen: screen || 'historico', args };
}

/**
 * Cada tela aberta dentro do app ganha um número na entrada do histórico do
 * navegador. É assim que o voltar sabe se há uma tela nossa atrás ou se o
 * usuário chegou direto por um link, quando voltar o tiraria do app.
 */
let depth = 0;

function markEntry(): void {
  const known = (history.state as { depth?: number } | null)?.depth;
  if (known === undefined) {
    depth += 1;
    history.replaceState({ depth }, '');
  } else {
    depth = known;
  }
}

export function go(path: string, options?: { replace?: boolean }): void {
  const url = `#/${path}`;
  if (options?.replace) {
    history.replaceState(history.state, '', url);
    // `replaceState` não dispara `hashchange`.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = url;
  }
}

export function goBack(fallback: string): void {
  if (depth > 1) history.back();
  else go(fallback, { replace: true });
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    markEntry();
    const onChange = () => {
      markEntry();
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
