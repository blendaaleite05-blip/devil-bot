
import { Pool } from 'pg';
import { config } from '../config/ambiente.js';

export const banco = new Pool({
  connectionString: config.databaseUrl
});

banco.on('error', (erro) => {
  console.error('Erro inesperado no PostgreSQL:', erro.message);
});

export async function testarConexao() {
  try {
    const resultado = await banco.query('SELECT NOW()');

    console.log('PostgreSQL conectado com sucesso!');
    return resultado.rows[0];
  } catch (erro) {
    console.error('Falha ao conectar ao PostgreSQL:', erro.message);
    throw erro;
  }
}
