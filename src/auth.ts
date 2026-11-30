// Credenciais da sessão atual.
// Os fluxos do Power Automate conferem usuário e senha em TODA chamada,
// então o painel precisa reenviá-los. Ficam no sessionStorage (apagado ao
// fechar a aba), nunca no localStorage.

const KEY = 'gestao_cred';

export interface Credentials {
  username: string;
  password: string;
}

export const saveCredentials = (username: string, password: string) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ username, password }));
  } catch {
    /* navegador sem sessionStorage: segue só em memória */
  }
  memory = { username, password };
};

let memory: Credentials | null = null;

export const getCredentials = (): Credentials | null => {
  if (memory) return memory;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) memory = JSON.parse(raw);
  } catch {
    memory = null;
  }
  return memory;
};

export const clearCredentials = () => {
  memory = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
};

/** Campo `auth` que vai no corpo de toda chamada aos fluxos. */
export const authBody = () => ({ auth: getCredentials() });

/** Disparado quando um fluxo responde 401/403 (sessão inválida). */
export const SESSION_EXPIRED_EVENT = 'gcrp:session-expired';

export const checkAuthResponse = (response: Response) => {
  if (response.status === 401 || response.status === 403) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new Error(response.status === 401 ? 'Sessão expirada. Faça login novamente.' : 'Acesso não permitido para o seu perfil.');
  }
};
