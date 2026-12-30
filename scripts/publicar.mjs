// Gera o site e envia a pasta dist para o branch gh-pages, que o GitHub Pages publica.
// Não troca de branch nem mexe nos arquivos em edição.
import { execFileSync, execSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const indice = resolve('.git/indice-publicacao');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', env: { ...process.env, GIT_INDEX_FILE: indice }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

execSync('npx vite build', { stdio: 'inherit' });
writeFileSync('dist/.nojekyll', '');
rmSync(indice, { force: true });
try {
  git('-c', 'core.autocrlf=false', '--work-tree=dist', 'add', '-A', '-f', '.');
  const arvore = git('write-tree');
  let anterior = '';
  if (git('ls-remote', '--heads', 'origin', 'gh-pages')) {
    git('fetch', 'origin', 'gh-pages');
    anterior = git('rev-parse', 'FETCH_HEAD');
  }
  if (anterior && git('rev-parse', `${anterior}^{tree}`) === arvore) {
    console.log('Nada mudou desde a última publicação.');
  } else {
    const commit = git('commit-tree', arvore, ...(anterior ? ['-p', anterior] : []), '-m', 'deploy(pages): publicar o site');
    git('push', 'origin', `${commit}:refs/heads/gh-pages`);
    console.log('Enviado. O GitHub leva cerca de um minuto para atualizar o site.');
  }
} finally {
  rmSync(indice, { force: true });
}
