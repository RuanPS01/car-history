/** Arquivo guardado, baixado só quando a tela que o mostra abre. */
import { useEffect, useState } from 'react';
import { useApp } from '../app-context';
import { errorMessage } from '../services/store';
import type { FileRef } from '../types';

export function useFileUrl(ref: FileRef): { url: string; error: string } {
  const { store, session } = useApp();
  const [state, setState] = useState({ url: '', error: '' });
  useEffect(() => {
    let url = '';
    let alive = true;
    store.getFile(session, ref).then(
      (blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setState({ url, error: '' });
      },
      (err: unknown) => alive && setState({ url: '', error: errorMessage(err) }),
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // Só o id: a cada gravação a lista de registros é refeita, com objetos novos
    // para os mesmos arquivos, e comparar o objeto baixaria tudo de novo.
  }, [store, session, ref.id]);
  return state;
}
