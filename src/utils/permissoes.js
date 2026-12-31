
import { config } from '../config/ambiente.js';

export function ehProprietaria(usuarioId) {
  return usuarioId === config.ownerId;
}

export function verificarProprietaria(interacao) {
  return ehProprietaria(interacao.user.id);
}

export function verificarProprietariaMensagem(message) {
  return ehProprietaria(message.author.id);
}
