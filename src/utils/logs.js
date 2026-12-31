import { banco } from '../database/conexao.js';

export async function registrarLog(tipo, discordId = null, detalhes = {}) {
  try {
    await banco.query(
      `INSERT INTO logs (tipo, discord_id, detalhes)
       VALUES ($1, $2, $3)`,
      [tipo, discordId, JSON.stringify(detalhes)]
    );

  } catch (erro) {
    console.error('Não foi possível registrar o log:', erro.message);
  }
}
